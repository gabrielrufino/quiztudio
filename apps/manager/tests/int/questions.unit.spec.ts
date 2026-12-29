import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Questions } from '@/collections/Questions'

describe('Questions collection', () => {
  describe('options field validation', () => {
    const validate = (Questions.fields.find((f: any) => f.name === 'options') as any).validate

    it('returns error when options is empty', () => {
      expect(validate([])).toBe('Between 2 and 5 options are required')
    })

    it('returns error when there is only one option', () => {
      expect(validate([{ text: 'A', isCorrect: true }])).toBe(
        'Between 2 and 5 options are required',
      )
    })

    it('returns error when no option is marked as correct', () => {
      expect(
        validate([
          { text: 'A', isCorrect: false },
          { text: 'B', isCorrect: false },
        ]),
      ).toBe('Exactly one option must be marked as correct')
    })

    it('returns error when more than one option is marked as correct', () => {
      expect(
        validate([
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: true },
        ]),
      ).toBe('Only one option can be correct, but 2 were marked')
    })

    it('returns true when exactly one option is correct with 2 options', () => {
      expect(
        validate([
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
        ]),
      ).toBe(true)
    })

    it('returns true with 5 options and exactly one correct', () => {
      expect(
        validate([
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
          { text: 'C', isCorrect: false },
          { text: 'D', isCorrect: false },
          { text: 'E', isCorrect: false },
        ]),
      ).toBe(true)
    })

    it('returns error when there are more than 5 options', () => {
      expect(
        validate([
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
          { text: 'C', isCorrect: false },
          { text: 'D', isCorrect: false },
          { text: 'E', isCorrect: false },
          { text: 'F', isCorrect: false },
        ]),
      ).toBe('Between 2 and 5 options are required')
    })

    it('returns error when options is null', () => {
      expect(validate(null)).toBe('Between 2 and 5 options are required')
    })
  })

  describe('beforeChange hook', () => {
    const beforeChangeHook = (Questions.hooks?.beforeChange as any)?.[0]

    it('sets author on create operation', () => {
      const data: any = { description: 'Test question' }
      const result = beforeChangeHook({
        req: { user: { id: 'user-1' } },
        operation: 'create',
        data,
      })
      expect(result.author).toBe('user-1')
    })

    it('does not set author on update operation', () => {
      const data: any = { description: 'Updated question' }
      const result = beforeChangeHook({
        req: { user: { id: 'user-1' } },
        operation: 'update',
        data,
      })
      expect(result.author).toBeUndefined()
    })

    it('does not set author when user is null', () => {
      const data: any = { description: 'Test' }
      const result = beforeChangeHook({
        req: { user: null },
        operation: 'create',
        data,
      })
      expect(result.author).toBeUndefined()
    })
  })

  describe('/random endpoint', () => {
    const endpoint = Questions.endpoints?.find((e: any) => e.path === '/random')
    const handler = endpoint?.handler

    it('returns 401 when user is not authenticated', async () => {
      const req = { user: null } as any
      const response = await handler(req)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data).toEqual({ error: 'Unauthorized' })
    })

    it('returns 400 when telegram_id is invalid', async () => {
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: { telegram_id: 'abc' },
        payload: {},
      } as any

      const response = await handler(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data).toEqual({ error: 'Invalid Telegram ID.' })
    })

    it('returns 400 when telegram_id is negative', async () => {
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: { telegram_id: '-123' },
        payload: {},
      } as any

      const response = await handler(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data).toEqual({ error: 'Invalid Telegram ID.' })
    })

    it('returns 404 when no questions found', async () => {
      const payloadMock = {
        find: vi.fn()
          .mockResolvedValueOnce({ docs: [] }) // findLearnerByTelegram -> find learner
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // resolveTargetKey -> find paths
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // findUnansweredQuestion strategy 1
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // findUnansweredQuestion strategy 2
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }), // findUnansweredQuestion strategy 3
      }
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: { telegram_id: '12345' },
        payload: payloadMock,
      } as any

      const response = await handler(req)
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data).toEqual({ error: 'No questions found' })
    })

    it('returns a random question when found via learner', async () => {
      const mockQuestion = { id: 'q1', description: 'What is TypeScript?' }
      const payloadMock = {
        find: vi.fn()
          .mockResolvedValueOnce({ docs: [{ id: 'learner-1' }] }) // find learner
          .mockResolvedValueOnce({ docs: [], totalDocs: 0, limit: 10000 }) // find answers
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // resolveTargetKey -> find paths
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // findUnansweredQuestion strategy 1
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }) // strategy 2
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }), // selectRandomQuestion
      }
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: { telegram_id: '12345' },
        payload: payloadMock,
      } as any

      const response = await handler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data).toEqual(mockQuestion)
    })

    it('works without telegram_id parameter', async () => {
      const mockQuestion = { id: 'q1', description: 'What is TypeScript?' }
      const payloadMock = {
        find: vi.fn()
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // resolveTargetKey -> find paths
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }) // findUnansweredQuestion strategy 2
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }), // selectRandomQuestion
      }
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: {},
        payload: payloadMock,
      } as any

      const response = await handler(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data).toEqual(mockQuestion)
    })

    it('extracts telegram_id from URL when not in query', async () => {
      const mockQuestion = { id: 'q1', description: 'Test' }
      const payloadMock = {
        find: vi.fn()
          .mockResolvedValueOnce({ docs: [{ id: 'learner-1' }] }) // find learner
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // find answers
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // resolveTargetKey
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // strategy 1
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }) // strategy 2
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }), // selectRandom
      }
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: {},
        url: '/api/questions/random?telegram_id=12345',
        payload: payloadMock,
      } as any

      const response = await handler(req)

      expect(response.status).toBe(200)
    })

    it('extracts lesson_ref from query', async () => {
      const mockQuestion = { id: 'q1', description: 'Test' }
      const payloadMock = {
        find: vi.fn()
          .mockResolvedValueOnce({ docs: [{ id: 'learner-1' }] }) // find learner
          .mockResolvedValueOnce({ docs: [], totalDocs: 0, limit: 10000 }) // find answers
          .mockResolvedValueOnce({ docs: [{ id: 'path-1', sections: [{ slug: 'intro', order: 1, lessons: [{ title: 'L1', order: 1 }] }], usersProgress: [{ user: 'learner-1', lessonStats: [] }] }], totalDocs: 1 }) // resolveTargetKey -> find paths
          .mockResolvedValueOnce({ docs: [], totalDocs: 0 }) // getAttemptStartedAt -> find paths
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }) // findLessonQuestion -> find questions
          .mockResolvedValueOnce({ docs: [mockQuestion], totalDocs: 1 }), // selectRandomQuestion
      }
      const req = {
        user: { id: 'user-1', collection: 'users' },
        query: { telegram_id: '12345', lesson_ref: 'path-1|intro|1' },
        payload: payloadMock,
      } as any

      const response = await handler(req)

      // Handler should have processed without error
      expect(response.status).toBe(200)
    })
  })
})
