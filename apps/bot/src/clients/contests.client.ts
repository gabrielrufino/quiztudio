import type { Contest, ContestLeaderboardEntry } from '../types'
import { Client } from './client'

export class ContestsClient extends Client {
  async getActive(): Promise<Contest[]> {
    const response = await this.client.get<Contest[]>('/contests/active')
    return response.data
  }

  async getContestById(id: string): Promise<Contest | null> {
    try {
      const response = await this.client.get<Contest>(`/contests/${id}`)
      return response.data
    }
    catch {
      return null
    }
  }

  async getLeaderboard(contestId: string, limit = 10): Promise<ContestLeaderboardEntry[]> {
    const response = await this.client.get<ContestLeaderboardEntry[]>(
      `/contests/${contestId}/leaderboard`,
      { params: { limit } },
    )
    return response.data
  }
}
