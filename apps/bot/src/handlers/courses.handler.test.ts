import type { LearnersClient } from '../clients/learners.client'
import type { PathsClient } from '../clients/paths.client'
import type { QuestionsClient } from '../clients/questions.client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupCoursesHandlers } from './courses.handler'

vi.mock('../config/bot', () => ({
  bot: {
    hears: vi.fn(),
    callbackQuery: vi.fn(),
    api: { sendPoll: vi.fn().mockResolvedValue({ poll: { id: 'poll-1' } }) },
  },
}))

const { bot } = await import('../config/bot')

describe('setupCoursesHandlers', () => {
  const mockLearners = { getByTelegramId: vi.fn() } as unknown as LearnersClient
  const mockPaths = { getAll: vi.fn() } as unknown as PathsClient
  const mockQuestions = { getRandomQuestion: vi.fn() } as unknown as QuestionsClient
  const mockAnswers = { createAnswer: vi.fn() }
  const mockKeyboard = {}

  const captured: Record<string, any> = {}

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    vi.clearAllMocks()

    vi.mocked(bot.hears).mockImplementation((_text, handler) => {
      captured.courses = handler
      return undefined as never
    })

    vi.mocked(bot.callbackQuery).mockImplementation((pattern, handler) => {
      if (pattern instanceof RegExp) {
        if (pattern.source.startsWith('^path:'))
          captured.pathDetails = handler
        else if (pattern.source.startsWith('^section:'))
          captured.sectionLessons = handler
        else if (pattern.source.startsWith('^lesson:'))
          captured.lessonQuestion = handler
      }
      return undefined as never
    })

    setupCoursesHandlers(mockLearners, mockPaths, mockQuestions, mockAnswers, mockKeyboard)
  })

  describe('📚 Courses button', () => {
    it('should require registration first', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      const ctx = { from: { id: 100 }, reply: vi.fn() } as any
      await captured.courses(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should show all available paths', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockPaths.getAll.mockResolvedValueOnce([
        { id: 'p1', title: 'JavaScript Basics' },
        { id: 'p2', title: 'English Grammar' },
      ])
      const ctx = { from: { id: 100 }, reply: vi.fn() } as any
      await captured.courses(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('📚 Choose a course:', expect.any(Object))
    })

    it('should show message when no paths available', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockPaths.getAll.mockResolvedValueOnce([])
      const ctx = { from: { id: 100 }, reply: vi.fn() } as any
      await captured.courses(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('No courses available yet.')
    })

    it('should handle fetch error', async () => {
      mockLearners.getByTelegramId.mockRejectedValueOnce(new Error('API down'))
      const ctx = { from: { id: 100 }, reply: vi.fn() } as any
      await captured.courses(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Error loading courses.')
    })
  })

  describe('path: callback', () => {
    const originalFetch = globalThis.fetch
    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should require registration', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      const ctx = { from: { id: 100 }, match: ['p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.pathDetails(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should display path sections', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({
          id: 'p1',
          title: 'JavaScript',
          description: 'Learn JS',
          sections: [{ title: 'Basics', id: 's1' }],
        }),
      }) as any
      const ctx = { from: { id: 100 }, match: ['p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.pathDetails(ctx)
      expect(ctx.answerCallbackQuery).toHaveBeenCalled()
      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringContaining('JavaScript'),
        expect.any(Object),
      )
    })

    it('should display path without description', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({
          id: 'p1',
          title: 'JS',
          sections: [{ title: 'Intro' }],
        }),
      }) as any
      const ctx = { from: { id: 100 }, match: ['p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.pathDetails(ctx)
      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringContaining('JS'),
        expect.any(Object),
      )
    })

    it('should handle fetch error', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error')) as any
      const ctx = { from: { id: 100 }, match: ['p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.pathDetails(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Error loading course details.')
    })
  })

  describe('section: callback', () => {
    const originalFetch = globalThis.fetch
    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should require registration', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      const ctx = { from: { id: 100 }, match: ['section:Basics:p1', 'Basics', 'p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.sectionLessons(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should display section lessons', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({
          id: 'p1',
          sections: [{ title: 'Basics', lessons: [{ title: 'Variables', order: 1 }, { title: 'Functions', order: 2 }] }],
        }),
      }) as any
      const ctx = { from: { id: 100 }, match: ['section:Basics:p1', 'Basics', 'p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.sectionLessons(ctx)
      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringContaining('Variables'),
        expect.any(Object),
      )
    })

    it('should handle missing section', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ id: 'p1', sections: [] }),
      }) as any
      const ctx = { from: { id: 100 }, match: ['section:Missing:p1', 'Missing', 'p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.sectionLessons(ctx)
      expect(ctx.editMessageText).toHaveBeenCalledWith('📝 Lessons:\n\n\n', expect.any(Object))
    })

    it('should handle fetch error', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('err')) as any
      const ctx = { from: { id: 100 }, match: ['section:Basics:p1', 'Basics', 'p1'], reply: vi.fn(), answerCallbackQuery: vi.fn(), editMessageText: vi.fn() } as any
      await captured.sectionLessons(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Error loading lessons.')
    })
  })

  describe('lesson: callback', () => {
    const originalFetch = globalThis.fetch
    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should require registration', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      const ctx = { from: { id: 100 }, match: ['lesson:p1:Basics:1', 'p1', 'Basics', '1'], reply: vi.fn() } as any
      await captured.lessonQuestion(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should send a poll with the question', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({
          id: 'p1',
          sections: [{ title: 'Basics', slug: 'basics', lessons: [{ title: 'Variables', order: 1 }] }],
        }),
      }) as any
      mockQuestions.getRandomQuestion = vi.fn().mockResolvedValueOnce({
        id: 'q1',
        description: 'What is a variable?',
        options: [
          { text: 'A container', isCorrect: true },
          { text: 'A function', isCorrect: false },
        ],
      })
      mockAnswers.createAnswer.mockResolvedValueOnce({ id: 'a1' })

      const ctx = { from: { id: 100 }, match: ['lesson:p1:Basics:1', 'p1', 'Basics', '1'], reply: vi.fn() } as any
      await captured.lessonQuestion(ctx)

      expect(bot.api.sendPoll).toHaveBeenCalledWith(
        100,
        expect.stringContaining('What is a variable?'),
        ['A container', 'A function'],
        expect.objectContaining({ type: 'quiz', correct_option_ids: [0] }),
      )
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Answer registered'), { reply_markup: mockKeyboard })
    })

    it('should handle no question available', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({
          id: 'p1',
          sections: [{ title: 'Basics', slug: 'basics', lessons: [{ title: 'Variables', order: 1 }] }],
        }),
      }) as any
      mockQuestions.getRandomQuestion = vi.fn().mockResolvedValueOnce(null)

      const ctx = { from: { id: 100 }, match: ['lesson:p1:Basics:1', 'p1', 'Basics', '1'], reply: vi.fn() } as any
      await captured.lessonQuestion(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('No questions available in this lesson yet.')
    })

    it('should handle lesson not found', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ id: 'p1', sections: [{ title: 'Basics', lessons: [] }] }),
      }) as any

      const ctx = { from: { id: 100 }, match: ['lesson:p1:Basics:99', 'p1', 'Basics', '99'], reply: vi.fn() } as any
      await captured.lessonQuestion(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Lesson not found.')
    })

    it('should use section title as slug when no slug', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({
          id: 'p1',
          sections: [{ title: 'My Section', lessons: [{ title: 'Variables', order: 1 }] }],
        }),
      }) as any
      mockQuestions.getRandomQuestion = vi.fn().mockResolvedValueOnce({
        id: 'q1',
        description: 'Test',
        options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }],
      })
      mockAnswers.createAnswer.mockResolvedValueOnce({})

      const ctx = { from: { id: 100 }, match: ['lesson:p1:My Section:1', 'p1', 'My Section', '1'], reply: vi.fn() } as any
      await captured.lessonQuestion(ctx)
      expect(mockQuestions.getRandomQuestion).toHaveBeenCalledWith(
        '100',
        expect.objectContaining({ lessonId: 'p1|my-section|1' }),
      )
    })

    it('should handle fetch error', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('err')) as any
      const ctx = { from: { id: 100 }, match: ['lesson:p1:Basics:1', 'p1', 'Basics', '1'], reply: vi.fn() } as any
      await captured.lessonQuestion(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Error sending question.')
    })
  })
})
