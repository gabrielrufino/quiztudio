import type { ContestEntriesClient } from '../clients/contest-entries.client'
import type { ContestsClient } from '../clients/contests.client'
import type { LearnersClient } from '../clients/learners.client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setupContestHandlers } from './contest.handler'

vi.mock('../config/bot', () => ({
  bot: {
    command: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

describe('setupContestHandlers', () => {
  const mockLearners = { getByTelegramId: vi.fn() } as unknown as LearnersClient
  const mockContests = { getActive: vi.fn(), getContestById: vi.fn(), getLeaderboard: vi.fn() } as unknown as ContestsClient
  const mockEntries = {
    create: vi.fn(),
    findByContestAndLearner: vi.fn(),
    findActiveByLearner: vi.fn(),
  } as unknown as ContestEntriesClient

  let capturedHandler: any

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(bot.command).mockImplementation((_cmd, handler) => {
      capturedHandler = handler
      return undefined as never
    })
    setupContestHandlers(mockLearners, mockContests, mockEntries)
  })

  it('should require registration first', async () => {
    mockLearners.getByTelegramId.mockResolvedValueOnce(null)
    const ctx = {
      from: { id: 100 },
      message: { text: '/contest' },
      reply: vi.fn(),
    } as any

    await capturedHandler(ctx)
    expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
  })

  it('should show no active contests message', async () => {
    mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
    mockContests.getActive.mockResolvedValueOnce([])
    const ctx = {
      from: { id: 100 },
      message: { text: '/contest' },
      reply: vi.fn(),
    } as any

    await capturedHandler(ctx)
    expect(ctx.reply).toHaveBeenCalledWith('No active contests right now.')
  })
})
