import type { AnswersClient } from '../clients/answers.client'
import type { BotConfigClient } from '../clients/bot-config.client'
import type { ContestEntriesClient } from '../clients/contest-entries.client'
import type { ContestsClient } from '../clients/contests.client'
import type { LearnersClient } from '../clients/learners.client'
import type { QuestionsClient } from '../clients/questions.client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupPollAnswerHandler } from './poll-answer.handler'

vi.mock('../config/bot', () => ({
  bot: {
    on: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

// Telegram user ID used across tests (answer.user and ctx.pollAnswer.user must match)
const TELEGRAM_USER_ID = 100
const USER_ID_STR = String(TELEGRAM_USER_ID)

function makePath(overrides: Record<string, any> = {}) {
  return {
    id: 'p1',
    title: 'Test Path',
    updatedAt: '2026-01-01T00:00:00.000Z',
    sections: [
      {
        title: 'Section 1',
        slug: 'section-1',
        xpReward: 10,
        lessons: [
          { title: 'Lesson 1', order: 1, xpReward: 25 },
          { title: 'Lesson 2', order: 2, xpReward: 15 },
        ],
      },
    ],
    usersProgress: [],
    ...overrides,
  }
}

describe('setupPollAnswerHandler', () => {
  const mockLearners = {
    findLearnerById: vi.fn(),
    hasXPTransaction: vi.fn(),
    awardXP: vi.fn(),
    updateEngagement: vi.fn(),
  } as unknown as LearnersClient
  const mockAnswers = {
    findAnswerByPollId: vi.fn(),
    updateAnswer: vi.fn(),
  } as unknown as AnswersClient
  const mockQuestions = {
    getQuestionById: vi.fn(),
    countByLesson: vi.fn(),
  } as unknown as QuestionsClient
  const mockBotConfig = {
    getConfig: vi.fn(),
  } as unknown as BotConfigClient
  const mockContestEntries = {
    findActiveByLearner: vi.fn(),
    updateScore: vi.fn(),
  } as unknown as ContestEntriesClient
  const mockContests = {
    getContestById: vi.fn(),
  } as unknown as ContestsClient

  let capturedHandler: any
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.clearAllMocks()
    mockContestEntries.findActiveByLearner.mockResolvedValue([])
    vi.mocked(bot.on).mockImplementation((_event, handler) => {
      capturedHandler = handler
      return undefined as never
    })
    setupPollAnswerHandler(
      mockLearners,
      mockAnswers,
      mockQuestions,
      mockBotConfig,
      {},
      mockContestEntries,
      mockContests,
    )
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  describe('basic guards', () => {
    it('should skip when no user in poll answer', async () => {
      const ctx = {
        pollAnswer: { user: null, poll_id: 'poll1', option_ids: [0] },
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.findAnswerByPollId).not.toHaveBeenCalled()
    })

    it('should skip when no answer found for poll', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([])
      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
      } as any
      await capturedHandler(ctx)
      expect(mockLearners.findLearnerById).not.toHaveBeenCalled()
    })

    it('should skip when answer user does not match poll user', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: 'other-learner-id',
        question: 'q1',
        selected_option: null,
      }])
      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
      } as any
      await capturedHandler(ctx)
      expect(mockLearners.findLearnerById).not.toHaveBeenCalled()
    })

    it('should skip when option_ids is empty (vote removed)', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }] },
        selected_option: null,
      }])
      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [] },
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.updateAnswer).not.toHaveBeenCalled()
    })

    it('should handle numeric user id', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [] },
        selected_option: null,
      }])
      const ctx = {
        pollAnswer: { user: TELEGRAM_USER_ID, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
    })
  })

  describe('question resolution', () => {
    it('should handle answer with lessonKeys and no learner', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: 'q1',
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockQuestions.getQuestionById.mockResolvedValueOnce({
        id: 'q1',
        description: 'Test?',
        options: [{ text: 'A', isCorrect: true }],
        lessonKeys: [],
      })
      mockLearners.findLearnerById.mockResolvedValueOnce(null)
      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      // When learner is null, handler skips lesson processing
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
    })

    it('should handle object question with lessonKeys', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })
      mockQuestions.countByLesson.mockResolvedValue(5)

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
    })
  })

  describe('lesson progress', () => {
    it('should register lesson in_progress with correct answer', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })

      mockQuestions.countByLesson.mockResolvedValue(5)

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      expect(mockAnswers.updateAnswer).toHaveBeenCalledWith('a1', {
        selected_option: 0,
        is_correct: true,
      })
    })

    it('should register lesson in_progress with wrong answer', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })

      mockQuestions.countByLesson.mockResolvedValue(5)

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [1] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      expect(mockAnswers.updateAnswer).toHaveBeenCalledWith('a1', {
        selected_option: 1,
        is_correct: false,
      })
    })

    it('should restart lesson after 5 errors', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(makePath({
            usersProgress: [{
              user: USER_ID_STR,
              lessonStats: [{
                lessonKey: 'p1|section-1|1',
                questionsAttempted: 4,
                questionsCorrect: 0,
              }],
            }],
          })),
        })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [1] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(
        expect.stringContaining('5 mistakes'),
        expect.any(Object),
      )
    })

    it('should complete lesson and award XP', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0, lastActiveDate: null })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(makePath({
            usersProgress: [{
              user: USER_ID_STR,
              lessonStats: [{
                lessonKey: 'p1|section-1|1',
                questionsAttempted: 2,
                questionsCorrect: 1,
                attemptStartedAt: '2026-01-01T00:00:00Z',
              }],
            }],
          })),
        })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })

      mockQuestions.countByLesson.mockResolvedValue(3)
      mockLearners.hasXPTransaction.mockResolvedValue(false)
      mockBotConfig.getConfig.mockResolvedValue({ timezone: 'UTC' })

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      expect(mockLearners.awardXP).toHaveBeenCalledWith(USER_ID_STR, 25, 'lesson_complete', expect.any(Object))
      expect(mockLearners.updateEngagement).toHaveBeenCalled()
    })

    it('should skip when lesson already completed', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR })

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(makePath({
          usersProgress: [{
            user: USER_ID_STR,
            lessonStats: [{
              lessonKey: 'p1|section-1|1',
              questionsAttempted: 3,
              questionsCorrect: 3,
              completedAt: '2026-01-01T00:00:00Z',
            }],
          }],
        })),
      })

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      expect(mockLearners.awardXP).not.toHaveBeenCalled()
    })

    it('should handle user as object in answer', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: { id: USER_ID_STR },
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR })

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(makePath({
          usersProgress: [{
            user: { id: USER_ID_STR },
            lessonStats: [{
              lessonKey: 'p1|section-1|1',
              questionsAttempted: 3,
              questionsCorrect: 3,
              completedAt: '2026-01-01T00:00:00Z',
            }],
          }],
        })),
      })

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
    })
  })

  describe('save failures', () => {
    it('should handle max save attempts gracefully', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR })

      // All 3 save attempts fail (return empty docs)
      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [] }) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [] }) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [] }) })

      mockQuestions.countByLesson.mockResolvedValue(5)

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await expect(capturedHandler(ctx)).resolves.toBeUndefined()
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
    })
  })

  describe('skipped lesson', () => {
    it('should skip when section not found', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [{ ref: 'p1|nonexistent|1' }] },
        selected_option: null,
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR })

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(makePath()),
      })

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
      expect(mockLearners.awardXP).not.toHaveBeenCalled()
    })
  })

  describe('contest scoring', () => {
    it('should update contest entry score on first correct answer', async () => {
      const activeContest = {
        id: 'c1',
        name: 'Weekly',
        startsAt: new Date(Date.now() - 86400000).toISOString(),
        endsAt: new Date(Date.now() + 86400000).toISOString(),
        paths: [{ id: 'p1' }],
        xpMultiplier: 2,
      }

      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })

      mockQuestions.countByLesson.mockResolvedValue(5)
      mockContestEntries.findActiveByLearner.mockResolvedValueOnce([{
        id: 'ce1',
        contest: activeContest,
      }])
      mockContests.getContestById.mockResolvedValue(activeContest)
      mockLearners.hasXPTransaction.mockResolvedValue(false)
      mockContestEntries.updateScore.mockResolvedValue({})

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      expect(mockContestEntries.updateScore).toHaveBeenCalledWith('ce1', expect.objectContaining({
        points: 2,
        questionsAttempted: 1,
        questionsCorrect: 1,
      }))
    })

    it('should award 0 points on wrong contest answer', async () => {
      const activeContest = {
        id: 'c1',
        name: 'Weekly',
        startsAt: new Date(Date.now() - 86400000).toISOString(),
        endsAt: new Date(Date.now() + 86400000).toISOString(),
        paths: [{ id: 'p1' }],
        xpMultiplier: 2,
      }

      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })

      mockQuestions.countByLesson.mockResolvedValue(5)
      mockContestEntries.findActiveByLearner.mockResolvedValueOnce([{
        id: 'ce1',
        contest: activeContest,
      }])
      mockContestEntries.updateScore.mockResolvedValue({})

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [1] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      expect(mockContestEntries.updateScore).toHaveBeenCalledWith('ce1', expect.objectContaining({
        points: 0,
        questionsCorrect: 0,
      }))
    })

    it('should skip contest scoring when not first answer', async () => {
      // When selected_option is already set, contest block is entirely skipped
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: 0,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR, streak: 0 })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(makePath()) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ docs: [{ id: 'p1' }] }) })

      mockQuestions.countByLesson.mockResolvedValue(5)
      mockContestEntries.updateScore.mockClear()

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)

      // updateScore should NOT be called because isFirstAnswer is false
      expect(mockContestEntries.updateScore).not.toHaveBeenCalled()
    })
  })

  describe('no learner found', () => {
    it('should still update answer when learner not found', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }] },
        selected_option: null,
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce(null)

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await capturedHandler(ctx)
      expect(mockAnswers.updateAnswer).toHaveBeenCalled()
    })
  })

  describe('error handling', () => {
    it('should handle overall error gracefully', async () => {
      mockAnswers.findAnswerByPollId.mockRejectedValueOnce(new Error('API down'))

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await expect(capturedHandler(ctx)).resolves.toBeUndefined()
    })

    it('should handle fetchPath failure', async () => {
      mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
        id: 'a1',
        user: USER_ID_STR,
        question: { id: 'q1', options: [{ text: 'A', isCorrect: true }], lessonKeys: [{ ref: 'p1|section-1|1' }] },
        selected_option: null,
        createdAt: '2026-01-01T00:00:00Z',
      }])
      mockLearners.findLearnerById.mockResolvedValueOnce({ id: USER_ID_STR })

      globalThis.fetch = vi.fn()
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({ ok: false, status: 500 })

      const ctx = {
        pollAnswer: { user: { id: TELEGRAM_USER_ID }, poll_id: 'poll1', option_ids: [0] },
        reply: vi.fn(),
      } as any
      await expect(capturedHandler(ctx)).resolves.toBeUndefined()
      expect(mockAnswers.updateAnswer).not.toHaveBeenCalled()
    })
  })
})
