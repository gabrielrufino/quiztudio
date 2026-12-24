import type { Context } from 'grammy'
import type { PathsClient } from '../clients/paths.client'
import type { QuestionsClient } from '../clients/questions.client'
import type { StudentsClient } from '../clients/students.client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupCoursesHandlers } from './courses.handler'

// Captured bot calls for retrieving handlers
const captured: {
  hears: Array<[string | RegExp, (...args: any[]) => void]>
  callbackQueries: Array<{ pattern: string | RegExp, handler: (...args: any[]) => void }>
} = {
  hears: [],
  callbackQueries: [],
}

vi.mock('../config/bot', () => ({
  bot: {
    hears: vi.fn((_pattern: string | RegExp, handler: (ctx: any) => void) => {
      captured.hears.push([_pattern, handler as never])
    }),
    callbackQuery: vi.fn((pattern: string | RegExp, handler: (ctx: any) => void) => {
      captured.callbackQueries.push({ pattern: pattern as string | RegExp, handler: handler as never })
    }),
    api: { sendPoll: vi.fn() },
  },
}))

const { bot } = await import('../config/bot')

const mockStudents = { getUserByTelegramId: vi.fn() } as unknown as StudentsClient
const mockPaths = { getByClass: vi.fn(), getAll: vi.fn() } as unknown as PathsClient
const mockQuestions = { getRandomQuestion: vi.fn() } as unknown as QuestionsClient
const mockAnswers = { createAnswer: vi.fn() }
const mockKeyboard = {}

function makeCtx(from: Record<string, unknown>, match?: string[]): Partial<Context> {
  return {
    from,
    reply: vi.fn().mockResolvedValue({ ok: true }),
    answerCallbackQuery: vi.fn().mockResolvedValue({ ok: true }),
    editMessageText: vi.fn().mockResolvedValue({ ok: true }),
    match,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  captured.hears.length = 0
  captured.callbackQueries.length = 0
})

describe('setupCoursesHandlers', () => {
  // --- /Cursos ---
  describe('/Cursos', () => {
    let hearHandler: (ctx: any) => Promise<void>

    beforeEach(() => {
      setupCoursesHandlers(mockStudents, mockPaths, mockQuestions, mockAnswers, mockKeyboard)
      hearHandler = captured.hears.find(h => h[0] === '📚 Cursos')?.[1] as any
    })

    it('should show course keyboard when paths exist with class', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 101 },
        classes: ['c1'],
        displayName: 'A',
      })
      mockPaths.getByClass.mockResolvedValueOnce([{ id: 'p1', title: 'Math' }])

      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await hearHandler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('📚 Choose a course:', expect.anything())
    })

    it('should fetch all paths when no class assigned', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 102 },
        classes: [] as string[],
        displayName: 'B',
      })
      mockPaths.getAll.mockResolvedValueOnce([{ id: 'p1', title: 'Science' }])

      const ctx = makeCtx({ id: 102 }) as unknown as Context
      await hearHandler(ctx)

      expect(mockPaths.getAll).toHaveBeenCalled()
    })

    it('should display "no courses" message when empty', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 103 },
        classes: ['c1'] as string[],
        displayName: 'C',
      })
      mockPaths.getByClass.mockResolvedValueOnce([])

      const ctx = makeCtx({ id: 103 }) as unknown as Context
      await hearHandler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No courses available for your class yet.')
    })

    it('should tell unregistered users to use /start', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)

      const ctx = makeCtx({ id: 104 }) as unknown as Context
      await hearHandler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })
  })

  // --- path callback ---
  describe('path callback', () => {
    let handler: (ctx: any) => Promise<void>
    const originalFetch = globalThis.fetch

    beforeAll(() => {
      globalThis.fetch = originalFetch
    })

    beforeEach(() => {
      globalThis.fetch = originalFetch
      setupCoursesHandlers(mockStudents, mockPaths, mockQuestions, mockAnswers, mockKeyboard)
      handler = captured.callbackQueries.find((c) => {
        if (c.pattern instanceof RegExp)
          return c.pattern.test('path:p-1')
        return false
      })?.handler as any
    })

    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should render section list from API response', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 201 },
        classes: [],
        displayName: 'D',
      })
      const mockPathData = {
        id: 'p-1',
        title: 'History',
        description: 'Ancient',
        sections: [{ title: 'Ch1' }, { title: 'Ch2' }],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })

      const ctx = makeCtx({ id: 201 }, ['p-1']) as unknown as Context
      await handler(ctx)

      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringContaining('History'),
        expect.objectContaining({ parse_mode: 'Markdown' }),
      )
      expect(ctx.answerCallbackQuery).toHaveBeenCalled()
    })

    it('should handle missing student', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)
      globalThis.fetch = vi.fn().mockResolvedValue({ status: 200, json: () => ({}) })

      const ctx = makeCtx({ id: 202 }, ['p-999']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })
  })

  // --- section callback ---
  describe('section callback', () => {
    let handler: (ctx: any) => Promise<void>
    const originalFetch = globalThis.fetch

    beforeAll(() => {
      globalThis.fetch = originalFetch
    })

    beforeEach(() => {
      globalThis.fetch = originalFetch
      setupCoursesHandlers(mockStudents, mockPaths, mockQuestions, mockAnswers, mockKeyboard)
      handler = captured.callbackQueries.find((c) => {
        if (c.pattern instanceof RegExp)
          return c.pattern.test('section:X:Y')
        return false
      })?.handler as any
    })

    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should show lessons list from section', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 301 },
        classes: [],
        displayName: 'E',
      })
      const mockPathData = {
        id: 'p-x',
        title: 'Test Path',
        sections: [
          {
            title: 'Core Concepts',
            slug: 'core-concepts',
            lessons: [
              { title: 'Intro', order: 0 },
              { title: 'Advanced', order: 1 },
            ],
          },
        ],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })

      const ctx = makeCtx({ id: 301 }, ['section:Core Concepts:p-x', 'Core Concepts', 'p-x']) as unknown as Context
      await handler(ctx)

      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringContaining('Intro'),
        expect.objectContaining({ parse_mode: 'Markdown' }),
      )
    })

    it('should show empty lessons list when section title does not exist in path', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 304 },
        classes: [],
        displayName: 'H',
      })
      const mockPathData = {
        id: 'p-x',
        title: 'Test Path',
        sections: [
          { title: 'Other Section', lessons: [{ title: 'L', order: 0 }] },
        ],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })

      const ctx = makeCtx({ id: 304 }, ['section:Unknown Section:p-x', 'Unknown Section', 'p-x']) as unknown as Context
      await handler(ctx)

      // Optional chaining prevents crash; shows empty lessons + back button
      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringMatching(/^📝 Lessons:/),
        expect.anything(),
      )
    })

    it('should show empty lessons list when path has no sections', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 305 },
        classes: [],
        displayName: 'I',
      })
      const mockPathData = {
        id: 'p-y',
        title: 'Empty Path',
        sections: [],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })

      const ctx = makeCtx({ id: 305 }, ['section:Solo:p-y', 'Solo', 'p-y']) as unknown as Context
      await handler(ctx)

      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringMatching(/^📝 Lessons:/),
        expect.anything(),
      )
    })

    it('should handle empty lessons array gracefully', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 306 },
        classes: [],
        displayName: 'J',
      })
      const mockPathData = {
        id: 'p-z',
        title: 'Zero Lessons',
        sections: [
          { title: 'Empty', lessons: [] },
        ],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })

      const ctx = makeCtx({ id: 306 }, ['section:Empty:p-z', 'Empty', 'p-z']) as unknown as Context
      await handler(ctx)

      expect(ctx.editMessageText).toHaveBeenCalledWith(
        expect.stringMatching(/^📝 Lessons:/),
        expect.anything(),
      )
    })

    it('should require registration first', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)

      const ctx = makeCtx({ id: 302 }, ['section:Core Concepts:p-x', 'Core Concepts', 'p-x']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should handle errors gracefully', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 303 },
        classes: [],
        displayName: 'E',
      })
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

      const ctx = makeCtx({ id: 303 }, ['section:Core Concepts:p-x', 'Core Concepts', 'p-x']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Error loading lessons.')
    })
  })

  // --- lesson callback ---
  describe('lesson callback', () => {
    let handler: (ctx: any) => Promise<void>
    const originalFetch = globalThis.fetch

    beforeAll(() => {
      globalThis.fetch = originalFetch
    })

    beforeEach(() => {
      globalThis.fetch = originalFetch
      setupCoursesHandlers(mockStudents, mockPaths, mockQuestions, mockAnswers, mockKeyboard)
      handler = captured.callbackQueries.find((c) => {
        if (c.pattern instanceof RegExp)
          return c.pattern.test('lesson:A:B:0')
        return false
      })?.handler as any
    })

    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should send poll and register answer', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegramId: 401,
        classes: [],
        displayName: 'F',
      })
      const mockPathData = {
        id: 'P',
        title: 'Test Path',
        sections: [
          {
            title: 'S',
            slug: 's',
            lessons: [{ title: 'Lesson 1', order: 0 }],
          },
        ],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })
      const mockQ = {
        id: 'q-1',
        description: 'What is X?',
        options: [
          { text: 'A', isCorrect: false },
          { text: 'B', isCorrect: true },
        ],
      }
      mockQuestions.getRandomQuestion.mockResolvedValueOnce(mockQ)
      const mockPollResp = { poll: { id: 'poll-z' } }
      vi.spyOn(bot.api, 'sendPoll').mockResolvedValueOnce(mockPollResp as any)
      mockAnswers.createAnswer.mockResolvedValueOnce({ id: 'a1' })

      const ctx = makeCtx({ id: 401 }, ['lesson:P:S:0', 'P', 'S', '0']) as unknown as Context
      await handler(ctx)

      expect(mockQuestions.getRandomQuestion).toHaveBeenCalledWith(
        '401',
        { lessonId: 'P|s|0', pathId: 'P' },
      )
      expect(bot.api.sendPoll).toHaveBeenCalledWith(401, '📚 What is X?', ['A', 'B'], {
        type: 'quiz',
        correct_option_ids: [1],
        is_anonymous: false,
      })
      expect(mockAnswers.createAnswer).toHaveBeenCalledWith({
        poll_id: 'poll-z',
        question: 'q-1',
        user: 's1',
      })
    })

    it('should say no questions when none found', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegramId: 402,
        classes: [],
        displayName: 'G',
      })
      const mockPathData = {
        id: 'P',
        title: 'Test Path',
        sections: [
          {
            title: 'S',
            slug: 's',
            lessons: [{ title: 'Lesson 1', order: 0 }],
          },
        ],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })
      mockQuestions.getRandomQuestion.mockResolvedValueOnce(null)

      const ctx = makeCtx({ id: 402 }, ['lesson:P:S:0', 'P', 'S', '0']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No questions available in this lesson yet.')
    })

    it('should handle lesson order not matching any lesson', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegramId: 405,
        classes: [],
        displayName: 'H',
      })
      const mockPathData = {
        id: 'P',
        title: 'Test Path',
        sections: [
          {
            title: 'S',
            slug: 's',
            lessons: [{ title: 'Intro', order: 0 }],
          },
        ],
      }
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve(mockPathData),
      })

      // Requesting lesson order 99 which doesn't exist
      const ctx = makeCtx({ id: 405 }, ['lesson:P:S:99', 'P', 'S', '99']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Lesson not found.')
    })

    it('should require registration first', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)

      const ctx = makeCtx({ id: 403 }, ['lesson:P:S:0', 'P', 'S', '0']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should handle errors gracefully', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegram: { id: 404 },
        classes: [],
        displayName: 'Player',
      })
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

      const ctx = makeCtx({ id: 404 }, ['lesson:P:S:0', 'P', 'S', '0']) as unknown as Context
      await handler(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Error sending question.')
    })
  })
})
