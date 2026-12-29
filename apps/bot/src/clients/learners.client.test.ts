import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LearnersClient } from './learners.client'

describe(LearnersClient.name, () => {
  let client: LearnersClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new LearnersClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe(LearnersClient.prototype.findLearnerByTelegramId.name, () => {
    it('should return learners matching telegram id', async () => {
      const mockLearners = [{ id: 'l1', telegramId: 12345 }]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: mockLearners } })

      const result = await client.findLearnerByTelegramId(12345)
      expect(result).toEqual(mockLearners)
    })

    it('should accept string telegram id', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [] } })

      const result = await client.findLearnerByTelegramId('99999')
      expect(result).toEqual([])
      expect((client as any).client.get).toHaveBeenCalledWith('/learners', {
        params: { 'where[telegramId][equals]': '99999' },
      })
    })
  })

  describe(LearnersClient.prototype.findLearnerById.name, () => {
    it('should return learner when found', async () => {
      const mockLearner = { id: 'l1', telegramId: 12345, displayName: 'Alice' }
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockLearner })

      const result = await client.findLearnerById('l1')
      expect(result).toEqual(mockLearner)
    })

    it('should return null when request fails', async () => {
      vi.spyOn((client as any).client, 'get').mockRejectedValue(new Error('Not found'))

      const result = await client.findLearnerById('bad-id')
      expect(result).toBeNull()
    })
  })

  describe(LearnersClient.prototype.findAll.name, () => {
    it('should return all learners', async () => {
      const mockLearners = [
        { id: 'l1', telegramId: 111 },
        { id: 'l2', telegramId: 222 },
      ]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: mockLearners } })

      const result = await client.findAll()
      expect(result).toEqual(mockLearners)
      expect((client as any).client.get).toHaveBeenCalledWith('/learners', { params: { limit: 10000 } })
    })
  })

  describe(LearnersClient.prototype.getByTelegramId.name, () => {
    it('should return first learner when found', async () => {
      const mockLearners = [{ id: 'l1', telegramId: 12345 }]
      vi.spyOn(client, 'findLearnerByTelegramId').mockResolvedValue(mockLearners)

      const result = await client.getByTelegramId(12345)
      expect(result).toEqual(mockLearners[0])
    })

    it('should return null when no learner found', async () => {
      vi.spyOn(client, 'findLearnerByTelegramId').mockResolvedValue([])

      const result = await client.getByTelegramId(99999)
      expect(result).toBeNull()
    })

    it('should return null on error', async () => {
      vi.spyOn(client, 'findLearnerByTelegramId').mockRejectedValue(new Error('fail'))

      const result = await client.getByTelegramId(11111)
      expect(result).toBeNull()
    })
  })

  describe(LearnersClient.prototype.updateEngagement.name, () => {
    it('should update streak and lastActiveDate', async () => {
      const mockLearner = { id: 'l1', streak: 5, lastActiveDate: '2026-01-01' }
      vi.spyOn((client as any).client, 'patch').mockResolvedValue({ data: mockLearner })

      const result = await client.updateEngagement('l1', { streak: 5, lastActiveDate: '2026-01-01' })
      expect(result).toEqual(mockLearner)
      expect((client as any).client.patch).toHaveBeenCalledWith('/learners/l1', {
        streak: 5,
        lastActiveDate: '2026-01-01',
      })
    })
  })

  describe(LearnersClient.prototype.awardXP.name, () => {
    it('should create XP transaction', async () => {
      vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: { id: 'xp1' } })

      await client.awardXP('l1', 25, 'lesson_complete', { lessonKey: 'p|s|1' })
      expect((client as any).client.post).toHaveBeenCalledWith('/xp-transactions', {
        user: 'l1',
        amount: 25,
        reason: 'lesson_complete',
        context: { lessonKey: 'p|s|1' },
      })
    })
  })

  describe(LearnersClient.prototype.hasXPTransaction.name, () => {
    it('should return true when transaction exists', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { totalDocs: 1 } })

      const result = await client.hasXPTransaction('l1', 'lesson_complete', 'lessonKey', 'p|s|1')
      expect(result).toBe(true)
    })

    it('should return false when no transaction exists', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { totalDocs: 0 } })

      const result = await client.hasXPTransaction('l1', 'section_bonus', 'sectionKey', 'p|s')
      expect(result).toBe(false)
    })
  })

  describe(LearnersClient.prototype.register.name, () => {
    it('should register a learner successfully', async () => {
      const mockResult = { success: true, status: 200, learner: { id: 'l1' } }
      vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: mockResult, status: 200 })

      const result = await client.register({ telegramId: 12345, displayName: 'Alice' })
      expect(result.success).toBe(true)
      expect(result.status).toBe(200)
    })

    it('should return failure status on axios error with response', async () => {
      const error = {
        response: { status: 409 },
        isAxiosError: true,
      }
      vi.spyOn((client as any).client, 'post').mockRejectedValue(error)

      const result = await client.register({ telegramId: 12345 })
      expect(result.success).toBe(false)
      expect(result.status).toBe(409)
    })

    it('should rethrow error when no response', async () => {
      const error = new Error('Network Error')
      vi.spyOn((client as any).client, 'post').mockRejectedValue(error)

      await expect(client.register({ telegramId: 12345 })).rejects.toThrow('Network Error')
    })
  })
})
