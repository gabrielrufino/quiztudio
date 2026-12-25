import type { LearnersClient } from '../clients/learners.client'
import type { PathsClient } from '../clients/paths.client'
import type { QuestionsClient } from '../clients/questions.client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setupCoursesHandlers } from './courses.handler'

vi.mock('../config/bot', () => ({
  bot: {
    hears: vi.fn(),
    callbackQuery: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

describe('setupCoursesHandlers', () => {
  const mockLearners = { getByTelegramId: vi.fn() } as unknown as LearnersClient
  const mockPaths = { getAll: vi.fn() } as unknown as PathsClient
  const mockQuestions = {} as unknown as QuestionsClient
  const mockAnswers = { createAnswer: vi.fn() }
  const mockKeyboard = {}

  let capturedCoursesHandler: any

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(bot.hears).mockImplementation((_text, handler) => {
      capturedCoursesHandler = handler
      return undefined as never
    })
    setupCoursesHandlers(mockLearners, mockPaths, mockQuestions, mockAnswers, mockKeyboard)
  })

  it('should require registration first', async () => {
    mockLearners.getByTelegramId.mockResolvedValueOnce(null)
    const ctx = {
      from: { id: 100 },
      reply: vi.fn(),
    } as any

    await capturedCoursesHandler(ctx)
    expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
  })

  it('should show all available paths', async () => {
    mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
    mockPaths.getAll.mockResolvedValueOnce([
      { id: 'p1', title: 'JavaScript Basics' },
      { id: 'p2', title: 'English Grammar' },
    ])
    const ctx = {
      from: { id: 100 },
      reply: vi.fn(),
    } as any

    await capturedCoursesHandler(ctx)
    expect(ctx.reply).toHaveBeenCalledWith('📚 Choose a course:', expect.any(Object))
  })

  it('should show message when no paths available', async () => {
    mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
    mockPaths.getAll.mockResolvedValueOnce([])
    const ctx = {
      from: { id: 100 },
      reply: vi.fn(),
    } as any

    await capturedCoursesHandler(ctx)
    expect(ctx.reply).toHaveBeenCalledWith('No courses available yet.')
  })
})
