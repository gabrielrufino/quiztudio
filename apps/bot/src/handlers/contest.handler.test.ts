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

  function makeCtx(text: string) {
    return {
      from: { id: 100 },
      message: { text },
      reply: vi.fn(),
    } as any
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(bot.command).mockImplementation((_cmd, handler) => {
      capturedHandler = handler
      return undefined as never
    })
    setupContestHandlers(mockLearners, mockContests, mockEntries)
  })

  describe('registration', () => {
    it('should require registration first', async () => {
      const ctx = makeCtx('/contest')
      mockLearners.getByTelegramId.mockResolvedValueOnce(null)
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })
  })

  describe('/contest (list active)', () => {
    it('should show no active contests message', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getActive.mockResolvedValueOnce([])
      const ctx = makeCtx('/contest')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('No active contests right now.')
    })

    it('should list active contests with details', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const futureDate = new Date(Date.now() + 86400000).toISOString()
      mockContests.getActive.mockResolvedValueOnce([{
        id: 'c1',
        name: 'Weekly Challenge',
        description: 'Answer questions!',
        endsAt: futureDate,
        xpMultiplier: 2,
      }])
      const ctx = makeCtx('/contest')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Weekly Challenge'))
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('×2'))
    })
  })

  describe('/contest join', () => {
    it('should require a contest id', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const ctx = makeCtx('/contest join')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Usage: /contest join <contestId>')
    })

    it('should reject when contest not found', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getContestById.mockResolvedValueOnce(null)
      const ctx = makeCtx('/contest join c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Contest not found or not active.')
    })

    it('should reject when contest is not active', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getContestById.mockResolvedValueOnce({ id: 'c1', isActive: false })
      const ctx = makeCtx('/contest join c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Contest not found or not active.')
    })

    it('should reject when contest is not yet started', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const futureStart = new Date(Date.now() + 86400000 * 7).toISOString()
      const futureEnd = new Date(Date.now() + 86400000 * 14).toISOString()
      mockContests.getContestById.mockResolvedValueOnce({
        id: 'c1',
        isActive: true,
        startsAt: futureStart,
        endsAt: futureEnd,
      })
      const ctx = makeCtx('/contest join c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('This contest is not currently active.')
    })

    it('should reject when contest has already ended', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const pastStart = new Date(Date.now() - 86400000 * 14).toISOString()
      const pastEnd = new Date(Date.now() - 86400000 * 7).toISOString()
      mockContests.getContestById.mockResolvedValueOnce({
        id: 'c1',
        isActive: true,
        startsAt: pastStart,
        endsAt: pastEnd,
      })
      const ctx = makeCtx('/contest join c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('This contest is not currently active.')
    })

    it('should reject when already joined', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const now = new Date()
      mockContests.getContestById.mockResolvedValueOnce({
        id: 'c1',
        isActive: true,
        startsAt: new Date(now.getTime() - 86400000).toISOString(),
        endsAt: new Date(now.getTime() + 86400000).toISOString(),
      })
      mockEntries.findByContestAndLearner.mockResolvedValueOnce({ id: 'ce1' })
      const ctx = makeCtx('/contest join c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('You have already joined this contest.')
    })

    it('should join contest successfully', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const now = new Date()
      mockContests.getContestById.mockResolvedValueOnce({
        id: 'c1',
        name: 'Weekly',
        isActive: true,
        startsAt: new Date(now.getTime() - 86400000).toISOString(),
        endsAt: new Date(now.getTime() + 86400000).toISOString(),
      })
      mockEntries.findByContestAndLearner.mockResolvedValueOnce(null)
      mockEntries.create.mockResolvedValueOnce({ id: 'ce1' })
      const ctx = makeCtx('/contest join c1')
      await capturedHandler(ctx)
      expect(mockEntries.create).toHaveBeenCalledWith({ contest: 'c1', learner: 'l1' })
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('You joined Weekly'))
    })
  })

  describe('/contest leaderboard', () => {
    it('should require a contest id', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const ctx = makeCtx('/contest leaderboard')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Usage: /contest leaderboard <contestId>')
    })

    it('should show contest not found', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getContestById.mockResolvedValueOnce(null)
      const ctx = makeCtx('/contest leaderboard c-bad')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Contest not found.')
    })

    it('should show leaderboard not available when not visible', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getContestById.mockResolvedValueOnce({ id: 'c1', leaderboardVisible: false })
      const ctx = makeCtx('/contest leaderboard c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Leaderboard not available.')
    })

    it('should show empty leaderboard', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getContestById.mockResolvedValueOnce({ id: 'c1', name: 'Weekly', leaderboardVisible: true })
      mockContests.getLeaderboard.mockResolvedValueOnce([])
      const ctx = makeCtx('/contest leaderboard c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('No entries yet. Be the first to join!')
    })

    it('should display leaderboard entries', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockContests.getContestById.mockResolvedValueOnce({ id: 'c1', name: 'Weekly', leaderboardVisible: true })
      mockContests.getLeaderboard.mockResolvedValueOnce([
        { position: 1, displayName: 'Alice', score: 30, questionsCorrect: 5, questionsAttempted: 6 },
        { position: 2, displayName: 'Bob', score: 20, questionsCorrect: 3, questionsAttempted: 5 },
      ])
      const ctx = makeCtx('/contest leaderboard c1')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Alice'))
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Bob'))
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('30 pts'))
    })
  })

  describe('/contest my', () => {
    it('should show no active contests', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      mockEntries.findActiveByLearner.mockResolvedValueOnce([])
      const ctx = makeCtx('/contest my')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('haven\'t joined any active contests'))
    })

    it('should list my active contests with object contest', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const futureEnd = new Date(Date.now() + 86400000 * 2).toISOString()
      mockEntries.findActiveByLearner.mockResolvedValueOnce([{
        id: 'ce1',
        contest: { name: 'Weekly', endsAt: futureEnd },
        score: 15,
        questionsCorrect: 3,
        questionsAttempted: 5,
      }])
      const ctx = makeCtx('/contest my')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Weekly'))
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('15'))
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('remaining'))
    })

    it('should resolve string contest reference', async () => {
      mockLearners.getByTelegramId.mockResolvedValueOnce({ id: 'l1', telegramId: 100 })
      const pastEnd = new Date(Date.now() - 1000).toISOString()
      mockEntries.findActiveByLearner.mockResolvedValueOnce([{
        id: 'ce1',
        contest: 'c1',
        score: 5,
        questionsCorrect: 1,
        questionsAttempted: 2,
      }])
      mockContests.getContestById.mockResolvedValueOnce({
        name: 'Resolved Contest',
        endsAt: pastEnd,
      })
      const ctx = makeCtx('/contest my')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Resolved Contest'))
    })
  })

  describe('error handling', () => {
    it('should handle unexpected errors', async () => {
      mockLearners.getByTelegramId.mockRejectedValueOnce(new Error('API down'))
      const ctx = makeCtx('/contest')
      await capturedHandler(ctx)
      expect(ctx.reply).toHaveBeenCalledWith('Error processing contest command.')
    })
  })
})
