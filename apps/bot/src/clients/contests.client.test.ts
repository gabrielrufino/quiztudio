import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContestsClient } from './contests.client'

describe(ContestsClient.name, () => {
  let client: ContestsClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new ContestsClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe(ContestsClient.prototype.getActive.name, () => {
    it('should return active contests', async () => {
      const mockContests = [
        { id: 'c1', name: 'Contest A', isActive: true },
        { id: 'c2', name: 'Contest B', isActive: true },
      ]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockContests })

      const result = await client.getActive()
      expect(result).toEqual(mockContests)
    })

    it('should return empty array when no active contests', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: [] })

      const result = await client.getActive()
      expect(result).toEqual([])
    })
  })

  describe(ContestsClient.prototype.getContestById.name, () => {
    it('should return a contest by id', async () => {
      const mockContest = { id: 'c1', name: 'Contest A' }
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockContest })

      const result = await client.getContestById('c1')
      expect(result).toEqual(mockContest)
    })

    it('should return null when contest is not found', async () => {
      vi.spyOn((client as any).client, 'get').mockRejectedValue(new Error('Not found'))

      const result = await client.getContestById('c-bad')
      expect(result).toBeNull()
    })
  })

  describe(ContestsClient.prototype.getLeaderboard.name, () => {
    it('should return leaderboard entries', async () => {
      const mockLeaderboard = [
        { position: 1, studentId: 's1', displayName: 'Alice', score: 30 },
        { position: 2, studentId: 's2', displayName: 'Bob', score: 20 },
      ]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockLeaderboard })

      const result = await client.getLeaderboard('c1', 10)
      expect(result).toEqual(mockLeaderboard)
    })

    it('should use default limit of 10', async () => {
      const getSpy = vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: [] })

      await client.getLeaderboard('c1')
      expect(getSpy).toHaveBeenCalledWith('/contests/c1/leaderboard', { params: { limit: 10 } })
    })
  })
})
