import type { Context } from 'grammy'
import type { LearnersClient } from '../clients/learners.client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupCommandsHandlers } from './commands.handler'

vi.mock('../config/bot', () => ({
  bot: {
    command: vi.fn(),
    callbackQuery: vi.fn(),
    on: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

const captured: {
  startHandler: (ctx: any) => Promise<void> | undefined
  leaderboardHandler: (ctx: any) => Promise<void> | undefined
  textHandler: (ctx: any) => Promise<void> | undefined
} = {
  startHandler: undefined,
  leaderboardHandler: undefined,
  textHandler: undefined,
}

function captureHandlers(): typeof captured {
  vi.mocked(bot.command).mockImplementation((cmd, handler) => {
    if (cmd === 'start')
      captured.startHandler = handler
    if (cmd === 'leaderboard')
      captured.leaderboardHandler = handler
    return undefined as never
  })

  vi.mocked(bot.on).mockImplementation((_event, handler) => {
    if (_event === 'message:text')
      captured.textHandler = handler
    return undefined as never
  })

  return captured
}

const mockLearners = { getByTelegramId: vi.fn(), register: vi.fn() } as unknown as LearnersClient
const mockKeyboard = {}

function makeCtx(from: Record<string, unknown>, text?: string): Partial<Context> {
  return {
    from,
    message: text ? { text } : undefined,
    reply: vi.fn().mockResolvedValue({ ok: true }),
    match: [],
  }
}

describe('setupCommandsHandlers', () => {
  beforeEach(() => {
    captureHandlers()
    setupCommandsHandlers(mockLearners, mockKeyboard)
  })

  afterEach(() => {
    captured.startHandler = undefined
    captured.leaderboardHandler = undefined
    captured.textHandler = undefined
  })

  describe('registration', () => {
    it('should register expected command listeners', () => {
      expect(bot.command).toHaveBeenCalledWith('start', expect.any(Function))
      expect(bot.command).toHaveBeenCalledWith('leaderboard', expect.any(Function))
      expect(bot.on).toHaveBeenCalledWith('message:text', expect.any(Function))
    })

    it('should not register /my-class command', () => {
      expect(bot.command).not.toHaveBeenCalledWith('my-class', expect.any(Function))
    })
  })

  describe('/start', () => {
    it('should say welcome back when learner already registered', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({
        id: 'l1',
        telegramId: 999,
        displayName: 'John',
      })
      const ctx = makeCtx({ id: 999, first_name: 'John' }) as Context
      await captured.startHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('👋 Welcome back!', { reply_markup: mockKeyboard })
    })

    it('should self-register a new learner', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      mockLearners.register.mockResolvedValueOnce({ success: true, status: 200 })
      const ctx = makeCtx({ id: 777, first_name: 'Newbie' }) as Context
      await captured.startHandler!(ctx)

      expect(mockLearners.register).toHaveBeenCalledWith({
        telegramId: 777,
        displayName: 'Newbie',
      })
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Welcome to the quiz bot'), { reply_markup: mockKeyboard })
    })

    it('should handle API errors gracefully', async () => {
      mockLearners.getByTelegramId.mockRejectedValueOnce(new Error('fail'))
      const ctx = makeCtx({ id: 666 }) as unknown as Context
      await captured.startHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Error processing your request.')
    })
  })

  describe('/leaderboard', () => {
    const originalFetch = globalThis.fetch

    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should require registration first', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      const ctx = makeCtx({ id: 102 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })

    it('should show empty message when no learners', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({
        id: 'l1',
        telegramId: 101,
        displayName: 'Player',
      })
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve([]),
      })
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No learners on the leaderboard yet.')
    })
  })

  describe('message:text handler', () => {
    it('should show help message', async () => {
      const ctx = makeCtx({ id: 606, username: 'help', first_name: 'H' }, 'random message') as unknown as Context
      await captured.textHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(
        'Send a valid command like `/start` or click a menu option.',
        { parse_mode: 'Markdown' },
      )
    })
  })
})
