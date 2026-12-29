import type { EngagementResult, Learner } from '../types'
import { isAxiosError } from 'axios'
import { logger } from '../config/logger'
import { Client } from './client'

export interface RegisterResult {
  status: number
  success?: boolean
  message?: string
  learner?: Learner
}

export class LearnersClient extends Client {
  /**
   * Find learner by Telegram ID.
   */
  async findLearnerByTelegramId(telegramId: string | number): Promise<Learner[]> {
    const response = await this.client.get(`/learners`, {
      params: {
        'where[telegramId][equals]': String(telegramId),
      },
    })
    return response.data.docs as Learner[]
  }

  /**
   * Find learner by ID.
   */
  async findLearnerById(id: string): Promise<Learner | null> {
    try {
      const response = await this.client.get<Learner>(`/learners/${id}`)
      return response.data
    }
    catch (error) {
      logger.error(error, `Error fetching learner by id ${id}:`)
      return null
    }
  }

  /**
   * List all learners.
   */
  async findAll(): Promise<Learner[]> {
    const response = await this.client.get(`/learners`, {
      params: { limit: 10000 },
    })
    return response.data.docs as Learner[]
  }

  /**
   * Helper to find learner by Telegram ID (returns first match or null).
   */
  async getByTelegramId(telegramId: string | number): Promise<Learner | null> {
    try {
      const learners = await this.findLearnerByTelegramId(telegramId)
      if (learners.length > 0)
        return learners[0]
    }
    catch (error) {
      logger.error(error, 'Error querying learners collection:')
    }

    return null
  }

  /**
   * Update streak and lastActiveDate after a lesson is completed.
   */
  async updateEngagement(learnerId: string, result: EngagementResult): Promise<Learner> {
    const response = await this.client.patch<Learner>(`/learners/${learnerId}`, {
      streak: result.streak,
      lastActiveDate: result.lastActiveDate,
    })
    return response.data
  }

  /**
   * Award XP to a learner by creating an XPTransaction.
   */
  async awardXP(
    learnerId: string,
    amount: number,
    reason: string,
    context: Record<string, unknown>,
  ): Promise<void> {
    await this.client.post('/xp-transactions', {
      user: learnerId,
      amount,
      reason,
      context,
    })
  }

  /**
   * Check whether an XPTransaction with the given reason and context key already exists.
   */
  async hasXPTransaction(
    learnerId: string,
    reason: string,
    contextKey: string,
    contextValue: string,
  ): Promise<boolean> {
    const response = await this.client.get<{ totalDocs: number }>(`/xp-transactions`, {
      params: {
        'where[user][equals]': learnerId,
        'where[reason][equals]': reason,
        [`where[context.${contextKey}][equals]`]: contextValue,
        'limit': 1,
      },
    })
    return response.data.totalDocs > 0
  }

  /**
   * Self-register a learner via Telegram ID.
   * HTTP errors are returned with their status instead of thrown.
   */
  async register(params: {
    telegramId: number | string
    displayName?: string
  }): Promise<RegisterResult> {
    try {
      const response = await this.client.post('/learners/register', {
        telegramId: String(params.telegramId),
        displayName: params.displayName,
      })
      return { ...response.data, status: response.status } as RegisterResult
    }
    catch (error) {
      if (isAxiosError(error) && error.response) {
        return { success: false, status: error.response.status }
      }
      throw error
    }
  }
}
