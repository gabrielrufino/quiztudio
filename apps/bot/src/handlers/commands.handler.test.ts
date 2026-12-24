import type { Context } from 'grammy'
import type { ClassJoinClient } from '../clients/class-join.client'
import type { StudentsClient } from '../clients/students.client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { linkStates, setupCommandsHandlers } from './commands.handler'

vi.mock('../config/bot', () => ({
  bot: {
    command: vi.fn(),
    callbackQuery: vi.fn(),
    on: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

// Captures are populated each time setupCommandsHandlers is called, survive clearAllMocks
const captured: {
  startHandler: (ctx: any) => Promise<void> | undefined
  myClassHandler: (ctx: any) => Promise<void> | undefined
  leaderboardHandler: (ctx: any) => Promise<void> | undefined
  textHandler: (ctx: any) => Promise<void> | undefined
} = {
  startHandler: undefined,
  myClassHandler: undefined,
  leaderboardHandler: undefined,
  textHandler: undefined,
}

function captureHandlers(): typeof captured {
  vi.mocked(bot.command).mockImplementation((cmd, handler) => {
    if (cmd === 'start')
      captured.startHandler = handler
    if (cmd === 'my-class')
      captured.myClassHandler = handler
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

const mockStudents = { getUserByTelegramId: vi.fn(), onboard: vi.fn() } as unknown as StudentsClient
const mockClassJoin = { getMyClasses: vi.fn() } as unknown as ClassJoinClient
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
    setupCommandsHandlers(mockStudents, mockClassJoin, mockKeyboard)
  })

  afterEach(() => {
    captured.startHandler = undefined
    captured.myClassHandler = undefined
    captured.leaderboardHandler = undefined
    captured.textHandler = undefined
  })

  // --- registration ---
  describe('registration', () => {
    it('should register all expected command listeners', () => {
      expect(bot.command).toHaveBeenCalledWith('start', expect.any(Function))
      expect(bot.command).toHaveBeenCalledWith('my-class', expect.any(Function))
      expect(bot.command).toHaveBeenCalledWith('leaderboard', expect.any(Function))
      expect(bot.on).toHaveBeenCalledWith('message:text', expect.any(Function))
    })

    it('should not register the removed /join command', () => {
      expect(bot.command).not.toHaveBeenCalledWith('join', expect.any(Function))
    })
  })

  // --- /start ---
  describe('/start', () => {
    beforeEach(() => {
      linkStates.clear()
    })

    it('should say welcome back when student has telegram linked', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegramId: 999,
        displayName: 'John',
      })
      const ctx = makeCtx({ id: 999, first_name: 'John' }) as Context
      await captured.startHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('👋 Bem-vindo de volta!', { reply_markup: mockKeyboard })
    })

    it('should ask for the invite code when the student is not linked', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)
      const ctx = makeCtx({ id: 777, first_name: 'Newbie' }) as Context
      await captured.startHandler!(ctx)

      expect(linkStates.get(777)).toEqual({ step: 'awaiting_code' })
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('código de convite'))
    })

    it('should handle API errors gracefully', async () => {
      mockStudents.getUserByTelegramId.mockRejectedValueOnce(new Error('fail'))
      const ctx = makeCtx({ id: 666 }) as unknown as Context
      await captured.startHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Erro ao processar sua solicitação.')
    })
  })

  // --- /my-class ---
  describe('/my-class', () => {
    it('should show classes when user has them', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        telegramId: 333,
        classes: ['c1'],
        displayName: 'Alex',
      })
      mockClassJoin.getMyClasses.mockResolvedValueOnce({
        classes: [{ id: 'c1', name: 'Turma A' }],
        isEmpty: false,
      })
      const ctx = makeCtx({ id: 333 }) as unknown as Context
      await captured.myClassHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(
        expect.stringContaining('Turma A'),
        { parse_mode: 'Markdown' },
      )
    })

    it('should say the student has no classes when empty', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's2',
        telegramId: 222,
        classes: [] as string[],
        displayName: 'Solo',
      })
      mockClassJoin.getMyClasses.mockResolvedValueOnce({ classes: [], isEmpty: true })
      const ctx = makeCtx({ id: 222 }) as unknown as Context
      await captured.myClassHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Você ainda não está em nenhuma turma.')
    })

    it('should error when telegram ID is missing', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's3',
        telegram: null,
        displayName: 'Ghost',
        classes: [],
      })
      const ctx = makeCtx({ id: 111 }) as unknown as Context
      await captured.myClassHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Não é possível buscar turmas sem vincular sua conta Telegram.')
    })

    it('should require registration first', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)
      const ctx = makeCtx({ id: 111 }) as unknown as Context
      await captured.myClassHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Por favor, use /start para se registrar primeiro.')
    })
  })

  // --- /leaderboard ---
  describe('/leaderboard', () => {
    const originalFetch = globalThis.fetch

    beforeEach(() => {
      globalThis.fetch = originalFetch
    })

    afterEach(() => {
      globalThis.fetch = originalFetch
    })

    it('should fetch and render leaderboard for single class', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        classes: ['c1'] as string[],
        displayName: 'Player',
      })
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve([{ displayName: 'Top Player', totalXP: 999 }]),
      })
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('class_id=c1'),
        expect.any(Object),
      )
      expect(ctx.reply).toHaveBeenCalledWith(
        expect.stringContaining('Top Player'),
      )
    })

    it('should show class selection when student has multiple classes', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        classes: ['c1', 'c2'] as string[],
        displayName: 'Player',
      })
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(
        '🏆 Choose a class leaderboard:',
        expect.any(Object),
      )
    })

    it('should handle empty leaderboard response', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        classes: ['c1'] as string[],
        displayName: 'Player',
      })
      globalThis.fetch = vi.fn().mockResolvedValue({ status: 200, json: () => [] })
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No students on the leaderboard yet.')
    })

    it('should handle API errors gracefully', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        classes: ['c1'] as string[],
        displayName: 'Player',
      })
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('network fail'))
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Error loading leaderboard.')
    })

    it('should work without class filter when student has no classes', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        classes: [] as string[],
        displayName: 'Free Agent',
      })
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve([{ displayName: 'A', totalXP: 10 }]),
      })
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(globalThis.fetch).toHaveBeenCalledWith(
        `${process.env.MANAGER_BASE_URL}/api/students/leaderboard?`,
        expect.any(Object),
      )
    })

    it('should show empty message when leaderboard has no entries', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce({
        id: 's1',
        classes: [] as string[],
        displayName: 'Free Agent',
      })
      globalThis.fetch = vi.fn().mockResolvedValue({
        status: 200,
        json: () => Promise.resolve([]),
      })
      const ctx = makeCtx({ id: 101 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No students on the leaderboard yet.')
    })

    it('should require registration first', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValueOnce(null)
      const ctx = makeCtx({ id: 102 }) as unknown as Context
      await captured.leaderboardHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })
  })

  // --- message:text (invite code linking) ---
  describe('message:text handler (invite code linking)', () => {
    beforeEach(() => {
      vi.clearAllMocks()
      linkStates.clear()
    })

    it('should reply with an error when the manager request fails unexpectedly', async () => {
      mockStudents.onboard.mockRejectedValueOnce(new Error('Network Error'))
      linkStates.set(707, { step: 'awaiting_code' })

      const ctx = makeCtx({ id: 707, username: 'net', first_name: 'N' }, 'K7QM-2XRT') as unknown as Context
      await captured.textHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Erro ao processar sua solicitação'))
    })

    it('should show the student and wait for confirmation when the code is valid', async () => {
      mockStudents.onboard.mockResolvedValueOnce({
        status: 200,
        requiresConfirmation: true,
        student: { displayName: 'Ana', fullName: 'Ana Costa', classNames: ['Turma A', 'Turma B'] },
      })
      linkStates.set(202, { step: 'awaiting_code' })

      const ctx = makeCtx({ id: 202, username: 'user', first_name: 'U' }, 'K7QM-2XRT') as unknown as Context
      await captured.textHandler!(ctx)

      expect(mockStudents.onboard).toHaveBeenCalledWith({ code: 'K7QM-2XRT', telegramId: 202 })
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Ana Costa'))
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Turma A, Turma B'))
      expect(linkStates.get(202)).toEqual({ step: 'awaiting_confirmation', code: 'K7QM-2XRT' })
    })

    it('should link the account after the student confirms', async () => {
      mockStudents.onboard.mockResolvedValueOnce({ status: 200, success: true })
      linkStates.set(303, { step: 'awaiting_confirmation', code: 'K7QM-2XRT' })

      const ctx = makeCtx({ id: 303, username: 'user', first_name: 'U' }, 'sim') as unknown as Context
      await captured.textHandler!(ctx)

      expect(mockStudents.onboard).toHaveBeenCalledWith({
        code: 'K7QM-2XRT',
        telegramId: 303,
        confirm: true,
      })
      expect(linkStates.has(303)).toBe(false)
      expect(ctx.reply).toHaveBeenCalledWith(
        expect.stringContaining('Conta vinculada com sucesso'),
        { reply_markup: mockKeyboard },
      )
    })

    it('should cancel linking when the student declines', async () => {
      linkStates.set(404, { step: 'awaiting_confirmation', code: 'K7QM-2XRT' })

      const ctx = makeCtx({ id: 404, username: 'no', first_name: 'N' }, 'não') as unknown as Context
      await captured.textHandler!(ctx)

      expect(mockStudents.onboard).not.toHaveBeenCalled()
      expect(linkStates.has(404)).toBe(false)
      expect(ctx.reply).toHaveBeenCalledWith('Vinculação cancelada.')
    })

    it('should ask again when the answer is neither yes nor no', async () => {
      linkStates.set(405, { step: 'awaiting_confirmation', code: 'K7QM-2XRT' })

      const ctx = makeCtx({ id: 405, username: 'maybe', first_name: 'M' }, 'talvez') as unknown as Context
      await captured.textHandler!(ctx)

      expect(mockStudents.onboard).not.toHaveBeenCalled()
      expect(linkStates.get(405)?.step).toBe('awaiting_confirmation')
    })

    it.each([
      [401, 'Código inválido, expirado ou já utilizado'],
      [409, 'já está vinculado a outra conta'],
      [429, 'Muitas tentativas'],
      [400, 'Código inválido'],
      [500, 'Erro ao vincular sua conta'],
    ])('should map HTTP %i to a helpful message', async (status, expected) => {
      mockStudents.onboard.mockResolvedValueOnce({ status, success: false })
      linkStates.set(505, { step: 'awaiting_code' })

      const ctx = makeCtx({ id: 505, username: 'err', first_name: 'E' }, 'WRONG-CODE') as unknown as Context
      await captured.textHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining(expected))
    })

    it('should show help message when not in linking flow', async () => {
      const ctx = makeCtx({ id: 606, username: 'help', first_name: 'H' }, 'random message') as unknown as Context
      await captured.textHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(
        'Envie um comando válido como `/start` ou clique em uma opção do menu.',
        { parse_mode: 'Markdown' },
      )
      expect(linkStates.has(606)).toBe(false)
    })
  })
})
