import type { Context } from 'grammy'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupPollAnswerHandler } from './poll-answer.handler'

const registeredPollHandlers: Array<(ctx: any) => Promise<void>> = []

vi.mock('../config/bot', () => ({
  bot: {
    on: vi.fn((_event: string, handler: (ctx: any) => void) => {
      if (_event === 'poll_answer') {
        registeredPollHandlers.push(handler as never)
      }
    }),
  },
}))

const mockStudents = {
  findStudentById: vi.fn(),
  updateEngagement: vi.fn(),
  awardXP: vi.fn(),
  hasXPTransaction: vi.fn().mockResolvedValue(false),
} as unknown as StudentsClient

const mockInstitution = {
  getInstitution: vi.fn().mockResolvedValue({ timezone: 'America/Sao_Paulo' }),
} as unknown as InstitutionClient

function mockPathFetch(pathBody: unknown) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    if (init?.method === 'PATCH')
      return new Response(JSON.stringify({ docs: [{ id: 'path' }] }))
    return new Response(JSON.stringify(pathBody))
  })
}

const mockAnswers = {
  findAnswerByPollId: vi.fn(),
  updateAnswer: vi.fn(),
} as unknown as AnswersClient

const mockQuestions = {
  getQuestionById: vi.fn(),
  countByLesson: vi.fn(),
} as unknown as QuestionsClient

const mockKeyboard = {}

beforeEach(() => {
  vi.clearAllMocks()
  registeredPollHandlers.length = 0
})

describe('setupPollAnswerHandler', () => {
  const makeCtx = <T extends Partial<Context>>(overrides?: T): Context & T =>
    ({ reply: vi.fn().mockResolvedValue({ ok: true }), ...overrides }) as Context & T

  describe('happy path - correct answer', () => {
    let handler: (ctx: any) => Promise<void>

    beforeEach(() => {
      process.env.MANAGER_BASE_URL = 'http://localhost:3000'
      process.env.MANAGER_TOKEN = 'test-token'
      setupPollAnswerHandler(mockStudents, mockAnswers, mockQuestions, mockInstitution, mockKeyboard)
      handler = registeredPollHandlers[0]
    })

    it('should mark answer as correct when option matches', async () => {
      // Correct option is at index 0, user selects option_ids: [0]
      mockStudents.findStudentById.mockResolvedValue({ id: 's1', streak: 5, lastActiveDate: null })
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ans-1',
        poll_id: 'p1',
        user: 's1',
        question: { options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }] },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({
        pollAnswer: { poll_id: 'p1', user: 's1', option_ids: [0] },
      }))

      expect(mockAnswers.updateAnswer).toHaveBeenCalledWith('ans-1', {
        selected_option: 0,
        is_correct: true,
      })
    })

    it('should mark answer as wrong when option does not match', async () => {
      // Correct option is at index 1, user selects option_ids: [0]
      mockStudents.findStudentById.mockResolvedValue({ id: 's2', streak: 3, lastActiveDate: null })
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ans-2',
        poll_id: 'p2',
        user: 's2',
        question: { options: [{ text: 'A', isCorrect: false }, { text: 'B', isCorrect: true }] },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({
        pollAnswer: { poll_id: 'p2', user: 's2', option_ids: [0] },
      }))

      expect(mockAnswers.updateAnswer).toHaveBeenCalledWith('ans-2', {
        selected_option: 0,
        is_correct: false,
      })
    })

    it('should resolve string question IDs', async () => {
      mockStudents.findStudentById.mockResolvedValue({ id: 's3', streak: 1, lastActiveDate: null })
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ans-3',
        poll_id: 'ps',
        user: 's3',
        question: 'q-str-id',
      }])
      mockQuestions.getQuestionById.mockResolvedValue({
        options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }],
      })
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({
        pollAnswer: { poll_id: 'ps', user: 's3', option_ids: [0] },
      }))

      expect(mockQuestions.getQuestionById).toHaveBeenCalledWith('q-str-id')
    })

    it('should skip when no matching answer exists', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValue([])
      await handler(makeCtx({ pollAnswer: { poll_id: 'noop', user: 666, option_ids: [0] } }))
      expect(mockStudents.findStudentById).not.toHaveBeenCalled()
    })

    it('should skip when user mismatch', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ax',
        poll_id: 'pm',
        user: 'other',
        question: { options: [{ text: 'A', isCorrect: true }] },
      }])
      await handler(makeCtx({ pollAnswer: { poll_id: 'pm', user: 999, option_ids: [0] } }))
      expect(mockStudents.findStudentById).not.toHaveBeenCalled()
    })

    it('should skip when removed vote (empty option_ids)', async () => {
      await handler(makeCtx({ pollAnswer: { poll_id: 'pe', user: 555, option_ids: [] } }))
      expect(mockAnswers.findAnswerByPollId).not.toHaveBeenCalled()
    })

    it('should handle missing rawUserId gracefully', async () => {
      await handler(makeCtx({ pollAnswer: {} }))
      expect(mockAnswers.findAnswerByPollId).not.toHaveBeenCalled()
    })
  })

  describe('engagement & XP flow', () => {
    let handler: (ctx: any) => Promise<void>
    const originalFetch = globalThis.fetch

    beforeEach(() => {
      globalThis.fetch = originalFetch
      process.env.MANAGER_BASE_URL = 'http://localhost:3000'
      process.env.MANAGER_TOKEN = 'test-token'
      setupPollAnswerHandler(mockStudents, mockAnswers, mockQuestions, mockInstitution, mockKeyboard)
      handler = registeredPollHandlers[0]
    })

    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should not update engagement when no lesson is completed', async () => {
      mockStudents.findStudentById.mockResolvedValue({ id: 'se', streak: 3, lastActiveDate: null })
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ae',
        poll_id: 'pe',
        user: 'se',
        question: { options: [{ text: 'A', isCorrect: true }] },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({ pollAnswer: { poll_id: 'pe', user: 'se', option_ids: [0] } }))

      expect(mockStudents.updateEngagement).not.toHaveBeenCalled()
    })

    it('should restart the lesson and notify the student after 5 mistakes', async () => {
      const replySpy = vi.fn().mockResolvedValue({ ok: true })
      const fetchSpy = mockPathFetch({
        updatedAt: '2026-01-01T00:00:00.000Z',
        sections: [{ slug: 'sec', lessons: [{ order: 1, title: 'Lesson One', xpReward: 30 }] }],
        usersProgress: [{
          user: 'sr',
          lessonStats: [{ lessonKey: 'path|sec|1', questionsAttempted: 4, questionsCorrect: 0 }],
        }],
      })
      mockStudents.findStudentById.mockResolvedValue({ id: 'sr', streak: 0, lastActiveDate: null })
      mockStudents.updateEngagement.mockResolvedValue({ id: 'sr' })
      mockQuestions.countByLesson.mockResolvedValue(10)
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ar',
        poll_id: 'pr',
        user: 'sr',
        question: {
          options: [{ text: 'A', isCorrect: false }, { text: 'B', isCorrect: true }],
          lessonKeys: [{ ref: 'path|sec|1' }],
        },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({
        pollAnswer: { poll_id: 'pr', user: 'sr', option_ids: [0] },
        reply: replySpy,
      }))

      const patchCall = fetchSpy.mock.calls.find(([, init]) => init?.method === 'PATCH')
      const body = JSON.parse(patchCall?.[1]?.body as string)
      expect(body.usersProgress[0].lessonStats[0]).toMatchObject({ questionsAttempted: 0, questionsCorrect: 0 })
      expect(body.usersProgress[0].lessonStats[0].completedAt).toBeUndefined()
      expect(replySpy).toHaveBeenCalledWith(expect.stringContaining('restarted'), expect.anything())
    })

    it('should complete the lesson, award XP and update streak when all questions are answered', async () => {
      const fetchSpy = mockPathFetch({
        updatedAt: '2026-01-01T00:00:00.000Z',
        sections: [{ slug: 'sec', xpReward: 0, lessons: [{ order: 1, title: 'Lesson One', xpReward: 30 }] }],
        usersProgress: [{
          user: 'sc',
          lessonStats: [{ lessonKey: 'path|sec|1', questionsAttempted: 2, questionsCorrect: 2 }],
        }],
      })
      mockStudents.findStudentById.mockResolvedValue({ id: 'sc', streak: 0, lastActiveDate: null })
      mockStudents.updateEngagement.mockResolvedValue({ id: 'sc' })
      mockQuestions.countByLesson.mockResolvedValue(3)
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ac',
        poll_id: 'pc',
        user: 'sc',
        question: {
          options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }],
          lessonKeys: [{ ref: 'path|sec|1' }],
        },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({ pollAnswer: { poll_id: 'pc', user: 'sc', option_ids: [0] } }))

      const patchCall = fetchSpy.mock.calls.find(([, init]) => init?.method === 'PATCH')
      const body = JSON.parse(patchCall?.[1]?.body as string)
      expect(body.usersProgress[0].lessonStats[0].completedAt).toBeDefined()
      expect(mockStudents.awardXP).toHaveBeenCalledWith('sc', 30, 'lesson_complete', expect.objectContaining({ lessonKey: 'path|sec|1' }))
      expect(mockStudents.updateEngagement).toHaveBeenCalledWith('sc', expect.objectContaining({ streak: 1 }))
    })

    it('should not award XP again when the lesson XP transaction already exists', async () => {
      mockPathFetch({
        updatedAt: '2026-01-01T00:00:00.000Z',
        sections: [{ slug: 'sec', xpReward: 0, lessons: [{ order: 1, title: 'Lesson One', xpReward: 30 }] }],
        usersProgress: [{
          user: 'sd',
          lessonStats: [{ lessonKey: 'path|sec|1', questionsAttempted: 2, questionsCorrect: 2 }],
        }],
      })
      mockStudents.findStudentById.mockResolvedValue({ id: 'sd', streak: 0, lastActiveDate: null })
      mockStudents.updateEngagement.mockResolvedValue({ id: 'sd' })
      mockQuestions.countByLesson.mockResolvedValue(3)
      // lesson_complete and daily_streak checks
      vi.mocked(mockStudents.hasXPTransaction)
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(true)
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ad',
        poll_id: 'pd',
        user: 'sd',
        question: {
          options: [{ text: 'A', isCorrect: true }],
          lessonKeys: [{ ref: 'path|sec|1' }],
        },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({ pollAnswer: { poll_id: 'pd', user: 'sd', option_ids: [0] } }))

      expect(mockStudents.awardXP).not.toHaveBeenCalled()
    })

    it('should retry the save when the path was modified concurrently', async () => {
      let patchCalls = 0
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
        if (init?.method === 'PATCH') {
          patchCalls++
          return new Response(JSON.stringify({ docs: patchCalls === 1 ? [] : [{ id: 'path' }] }))
        }
        return new Response(JSON.stringify({
          updatedAt: '2026-01-01T00:00:00.000Z',
          sections: [{ slug: 'sec', lessons: [{ order: 1, title: 'Lesson One', xpReward: 30 }] }],
          usersProgress: [],
        }))
      })
      mockStudents.findStudentById.mockResolvedValue({ id: 'sx', streak: 0, lastActiveDate: null })
      mockQuestions.countByLesson.mockResolvedValue(10)
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ax',
        poll_id: 'px',
        user: 'sx',
        question: {
          options: [{ text: 'A', isCorrect: true }],
          lessonKeys: [{ ref: 'path|sec|1' }],
        },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({ pollAnswer: { poll_id: 'px', user: 'sx', option_ids: [0] } }))

      expect(patchCalls).toBe(2)
    })

    it('should handle unstructured errors without crashing', async () => {
      mockAnswers.findAnswerByPollId.mockRejectedValue(new Error('DB crash'))
      await expect(
        handler(makeCtx({ pollAnswer: { poll_id: 'err', user: 1003, option_ids: [0] } })),
      ).resolves.toBeUndefined()
    })

    it('should award section XP bonus when the section is completed for the first time', async () => {
      mockPathFetch({
        updatedAt: '2026-01-01T00:00:00.000Z',
        sections: [{ slug: 'sec', xpReward: 100, lessons: [{ order: 1, title: 'Lesson One', xpReward: 30 }] }],
        usersProgress: [{
          user: 'ss',
          lessonStats: [{ lessonKey: 'path|sec|1', questionsAttempted: 2, questionsCorrect: 2 }],
        }],
      })
      mockStudents.findStudentById.mockResolvedValue({ id: 'ss', streak: 0, lastActiveDate: null })
      mockStudents.updateEngagement.mockResolvedValue({ id: 'ss' })
      vi.mocked(mockStudents.hasXPTransaction).mockResolvedValue(false)
      mockQuestions.countByLesson.mockResolvedValue(3)
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'as',
        poll_id: 'ps',
        user: 'ss',
        question: {
          options: [{ text: 'A', isCorrect: true }],
          lessonKeys: [{ ref: 'path|sec|1' }],
        },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await handler(makeCtx({ pollAnswer: { poll_id: 'ps', user: 'ss', option_ids: [0] } }))

      expect(mockStudents.awardXP).toHaveBeenCalledWith(
        'ss',
        100,
        'section_bonus',
        expect.objectContaining({ sectionKey: 'path|sec' }),
      )
    })

    it('should log and continue when lesson progress update throws', async () => {
      mockPathFetch({
        updatedAt: '2026-01-01T00:00:00.000Z',
        sections: [{ slug: 'sec', lessons: [{ order: 1, title: 'Lesson One', xpReward: 30 }] }],
        usersProgress: [],
      })
      vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        throw new Error('Fetch crashed')
      })
      mockStudents.findStudentById.mockResolvedValue({ id: 'se2', streak: 0, lastActiveDate: null })
      mockQuestions.countByLesson.mockResolvedValue(10)
      mockAnswers.findAnswerByPollId.mockResolvedValue([{
        id: 'ae2',
        poll_id: 'pe2',
        user: 'se2',
        question: {
          options: [{ text: 'A', isCorrect: true }],
          lessonKeys: [{ ref: 'path|sec|1' }],
        },
      }])
      mockAnswers.updateAnswer.mockResolvedValue({})

      await expect(
        handler(makeCtx({ pollAnswer: { poll_id: 'pe2', user: 'se2', option_ids: [0] } })),
      ).resolves.toBeUndefined()
    })
  })
})
