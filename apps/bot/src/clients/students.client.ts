import type { EngagementResult, Student } from '../types'
import { isAxiosError } from 'axios'
import { logger } from '../config/logger'
import { Client } from './client'

export interface OnboardResult {
  status: number
  success?: boolean
  requiresConfirmation?: boolean
  message?: string
  student?: {
    displayName?: string
    fullName?: string
    classNames?: string[]
  }
}

export class StudentsClient extends Client {
  /**
   * Buscar aluno por Telegram ID na cole\u00e7\u00e3o students.
   */
  async findStudentByTelegramId(telegramId: string | number): Promise<Student[]> {
    const response = await this.client.get(`/students`, {
      params: {
        'where[telegramId][equals]': String(telegramId),
      },
    })
    return response.data.docs as Student[]
  }

  /**
   * Buscar aluno pelo ID direto da cole\u00e7\u00e3o students.
   */
  async findStudentById(id: string): Promise<Student | null> {
    try {
      const response = await this.client.get<Student>(`/students/${id}`)
      return response.data
    }
    catch (error) {
      logger.error(error, `Error fetching student by id ${id}:`)
      return null
    }
  }

  /**
   * Listar todos os alunos.
   */
  async findAll(): Promise<Student[]> {
    const response = await this.client.get(`/students`, {
      params: { limit: 10000 },
    })
    return response.data.docs as Student[]
  }

  /**
   * Helper para buscar aluno por Telegram ID.
   */
  async getUserByTelegramId(telegramId: string | number): Promise<Student | null> {
    try {
      const students = await this.findStudentByTelegramId(telegramId)
      if (students.length > 0)
        return students[0]
    }
    catch (error) {
      logger.error(error, 'Error querying students collection:')
    }

    return null
  }

  /**
   * Update streak and lastActiveDate after a lesson is completed.
   */
  async updateEngagement(studentId: string, result: EngagementResult): Promise<Student> {
    const response = await this.client.patch<Student>(`/students/${studentId}`, {
      streak: result.streak,
      lastActiveDate: result.lastActiveDate,
    })
    return response.data
  }

  /**
   * Award XP to a student by creating an XPTransaction.
   */
  async awardXP(
    studentId: string,
    amount: number,
    reason: string,
    context: Record<string, unknown>,
  ): Promise<void> {
    await this.client.post('/xp-transactions', {
      user: studentId,
      amount,
      reason,
      context,
    })
  }

  /**
   * Check whether an XPTransaction with the given reason and context key already exists.
   */
  async hasXPTransaction(
    studentId: string,
    reason: string,
    contextKey: string,
    contextValue: string,
  ): Promise<boolean> {
    const response = await this.client.get<{ totalDocs: number }>(`/xp-transactions`, {
      params: {
        'where[user][equals]': studentId,
        'where[reason][equals]': reason,
        [`where[context.${contextKey}][equals]`]: contextValue,
        'limit': 1,
      },
    })
    return response.data.totalDocs > 0
  }

  /**
   * Validate an invite code and, when confirmed, link the Telegram account.
   * HTTP errors are returned with their status instead of thrown.
   */
  async onboard(params: {
    code: string
    telegramId: number | string
    confirm?: boolean
  }): Promise<OnboardResult> {
    try {
      const response = await this.client.post('/students/onboarding', {
        code: params.code,
        telegramId: String(params.telegramId),
        confirm: Boolean(params.confirm),
      })
      return { ...response.data, status: response.status } as OnboardResult
    }
    catch (error) {
      if (isAxiosError(error) && error.response) {
        return { success: false, status: error.response.status }
      }
      throw error
    }
  }
}
