import type { ContestEntry } from '../types'
import { Client } from './client'

export class ContestEntriesClient extends Client {
  async create(data: { contest: string, learner: string }): Promise<ContestEntry> {
    const response = await this.client.post<ContestEntry>('/contest-entries', data)
    return response.data
  }

  async findByContestAndLearner(contestId: string, learnerId: string): Promise<ContestEntry | null> {
    const response = await this.client.get<{ docs: ContestEntry[] }>('/contest-entries', {
      params: {
        'where[contest][equals]': contestId,
        'where[learner][equals]': learnerId,
        'limit': 1,
      },
    })
    return response.data.docs[0] ?? null
  }

  async findActiveByLearner(learnerId: string): Promise<ContestEntry[]> {
    const response = await this.client.get<{ docs: ContestEntry[] }>('/contest-entries', {
      params: {
        'where[learner][equals]': learnerId,
        'where[contest.isActive][equals]': true,
        'depth': 1,
      },
    })
    return response.data.docs
  }

  async updateScore(
    entryId: string,
    data: { points: number, questionsAttempted: number, questionsCorrect: number },
  ): Promise<ContestEntry> {
    const response = await this.client.patch<ContestEntry>(
      `/contest-entries/${entryId}/score`,
      data,
    )
    return response.data
  }
}
