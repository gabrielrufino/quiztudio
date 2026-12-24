import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContestEntriesClient } from './contest-entries.client'

describe(ContestEntriesClient.name, () => {
  let client: ContestEntriesClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new ContestEntriesClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe(ContestEntriesClient.prototype.create.name, () => {
    it('should create a contest entry', async () => {
      const mockEntry = { id: 'ce1', contest: 'c1', student: 's1', score: 0 }
      vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: mockEntry })

      const result = await client.create({ contest: 'c1', student: 's1' })
      expect(result).toEqual(mockEntry)
    })
  })

  describe(ContestEntriesClient.prototype.findByContestAndStudent.name, () => {
    it('should return entry when found', async () => {
      const mockEntry = { id: 'ce1', contest: 'c1', student: 's1', score: 5 }
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [mockEntry] } })

      const result = await client.findByContestAndStudent('c1', 's1')
      expect(result).toEqual(mockEntry)
    })

    it('should return null when no entry exists', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [] } })

      const result = await client.findByContestAndStudent('c1', 's1')
      expect(result).toBeNull()
    })
  })

  describe(ContestEntriesClient.prototype.updateScore.name, () => {
    it('should update entry score', async () => {
      const mockEntry = { id: 'ce1', score: 10, questionsAttempted: 5, questionsCorrect: 5 }
      vi.spyOn((client as any).client, 'patch').mockResolvedValue({ data: mockEntry })

      const result = await client.updateScore('ce1', { points: 5, questionsAttempted: 1, questionsCorrect: 1 })
      expect(result).toEqual(mockEntry)
    })
  })

  describe(ContestEntriesClient.prototype.findActiveByStudent.name, () => {
    it('should return active contest entries for student', async () => {
      const mockEntries = [{ id: 'ce1', contest: 'c1', student: 's1' }]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: mockEntries } })

      const result = await client.findActiveByStudent('s1')
      expect(result).toEqual(mockEntries)
    })
  })
})
