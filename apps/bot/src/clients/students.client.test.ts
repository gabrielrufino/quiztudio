import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentsClient } from './students.client'

describe('studentsClient', () => {
  let client: StudentsClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new StudentsClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('findStudentByTelegramId', () => {
    it('should return student by telegram id', async () => {
      const mockStudent = { id: '1', telegram: { user: { id: 12345 } }, displayName: 'testuser' }
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [mockStudent] } })

      const result = await client.findStudentByTelegramId(12345)
      expect(result).toEqual([mockStudent])
    })
  })

  describe('findAll', () => {
    it('should return all students', async () => {
      const mockStudents = [{ id: '1', telegram: { user: { id: 12345 } } }]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: mockStudents } })

      const result = await client.findAll()
      expect(result).toEqual(mockStudents)
    })
  })

  describe('getUserByTelegramId', () => {
    it('should return student when found', async () => {
      const mockStudent = { id: 's1', telegram: { user: { id: 12345 } } }
      vi.spyOn((client as any).client, 'get')
        .mockResolvedValueOnce({ data: { docs: [mockStudent] } })

      const result = await client.getUserByTelegramId(12345)
      expect(result?.id).toBe('s1')
    })

    it('should return null when no student found', async () => {
      vi.spyOn((client as any).client, 'get')
        .mockResolvedValueOnce({ data: { docs: [] } })

      const result = await client.getUserByTelegramId(12345)
      expect(result).toBeNull()
    })

    it('should return null when API throws', async () => {
      vi.spyOn((client as any).client, 'get')
        .mockRejectedValueOnce(new Error('DB Error'))

      const result = await client.getUserByTelegramId(12345)
      expect(result).toBeNull()
    })
  })

  describe('onboard', () => {
    it('should return the student preview when confirmation is required', async () => {
      const response = {
        success: true,
        requiresConfirmation: true,
        student: { displayName: 'Ana', fullName: 'Ana Costa', classNames: ['Turma A'] },
      }
      const post = vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: response, status: 200 })

      const result = await client.onboard({ code: 'K7QM2XRT', telegramId: 12345 })

      expect(post).toHaveBeenCalledWith('/students/onboarding', {
        code: 'K7QM2XRT',
        telegramId: '12345',
        confirm: false,
      })
      expect(result.requiresConfirmation).toBe(true)
      expect(result.student?.classNames).toEqual(['Turma A'])
    })

    it('should link the account when confirm is true', async () => {
      const response = { success: true, message: 'Linked!' }
      const post = vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: response, status: 200 })

      const result = await client.onboard({ code: 'K7QM2XRT', telegramId: 12345, confirm: true })

      expect(post).toHaveBeenCalledWith('/students/onboarding', {
        code: 'K7QM2XRT',
        telegramId: '12345',
        confirm: true,
      })
      expect(result.success).toBe(true)
      expect(result.status).toBe(200)
    })

    it('should return the HTTP status when the manager rejects the request', async () => {
      const error = Object.assign(new Error('Request failed'), {
        isAxiosError: true,
        response: { status: 401, data: { error: 'Invalid invite code.' } },
      })
      vi.spyOn((client as any).client, 'post').mockRejectedValue(error)

      const result = await client.onboard({ code: 'WRONG', telegramId: 12345 })

      expect(result).toEqual({ success: false, status: 401 })
    })
  })

  describe('hasXPTransaction', () => {
    it('should return true when a matching transaction exists', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { totalDocs: 1 } })

      const result = await client.hasXPTransaction('s1', 'lesson_complete', 'lessonKey', 'path|sec|1')
      expect(result).toBe(true)
    })

    it('should return false when no matching transaction exists', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { totalDocs: 0 } })

      const result = await client.hasXPTransaction('s1', 'lesson_complete', 'lessonKey', 'path|sec|1')
      expect(result).toBe(false)
    })
  })

  describe(StudentsClient.prototype.findStudentById.name, () => {
    it('should return a student by id', async () => {
      const mockStudent = { id: 's1', displayName: 'Test' }
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockStudent })

      const result = await client.findStudentById('s1')
      expect(result).toEqual(mockStudent)
    })

    it('should return null and log when API throws', async () => {
      vi.spyOn((client as any).client, 'get').mockRejectedValue(new Error('Not found'))

      const result = await client.findStudentById('s-bad')
      expect(result).toBeNull()
    })
  })

  describe(StudentsClient.prototype.updateEngagement.name, () => {
    it('should update streak and lastActiveDate', async () => {
      const mockStudent = { id: 's1', streak: 5, lastActiveDate: '2026-01-01' }
      vi.spyOn((client as any).client, 'patch').mockResolvedValue({ data: mockStudent })

      const result = await client.updateEngagement('s1', { streak: 5, lastActiveDate: '2026-01-01' })
      expect(result).toEqual(mockStudent)
    })
  })

  describe(StudentsClient.prototype.awardXP.name, () => {
    it('should post an XP transaction', async () => {
      const postSpy = vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: { id: 'xp-1' } })

      await client.awardXP('s1', 50, 'lesson_complete', { lessonKey: 'path|sec|1' })

      expect(postSpy).toHaveBeenCalledWith('/xp-transactions', {
        user: 's1',
        amount: 50,
        reason: 'lesson_complete',
        context: { lessonKey: 'path|sec|1' },
      })
    })
  })
})
