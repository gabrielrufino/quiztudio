import type { Context } from 'grammy'
import type { ContestEntriesClient } from '../clients/contest-entries.client'
import type { ContestsClient } from '../clients/contests.client'
import type { StudentsClient } from '../clients/students.client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupContestHandlers } from './contest.handler'

vi.mock('../config/bot', () => ({
  bot: {
    command: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

const captured: { contestHandler?: (ctx: any) => Promise<void> } = {}

function captureHandlers(): void {
  vi.mocked(bot.command).mockImplementation((cmd, handler) => {
    if (cmd === 'contest')
      captured.contestHandler = handler as any
    return undefined as never
  })
}

const mockStudents = { getUserByTelegramId: vi.fn() } as unknown as StudentsClient
const mockContests = { getActive: vi.fn(), getContestById: vi.fn(), getLeaderboard: vi.fn() } as unknown as ContestsClient
const mockContestEntries = {
  create: vi.fn(),
  findByContestAndStudent: vi.fn(),
  findActiveByStudent: vi.fn(),
} as unknown as ContestEntriesClient

function makeCtx(from: Record<string, unknown>, text?: string): Partial<Context> {
  return {
    from,
    message: text ? { text } : undefined,
    reply: vi.fn().mockResolvedValue({ ok: true }),
  }
}

describe('setupContestHandlers', () => {
  beforeEach(() => {
    captureHandlers()
    setupContestHandlers(mockStudents, mockContests, mockContestEntries)
  })

  afterEach(() => {
    captured.contestHandler = undefined
  })

  describe('/contest (list active)', () => {
    it('should list active contests', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getActive).mockResolvedValue([
        { id: 'c1', name: 'Contest A', description: 'Desc', endsAt: '2027-01-01T00:00:00Z', xpMultiplier: 1.5 },
      ] as any)

      const ctx = makeCtx({ id: 101 }, '/contest') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Contest A'))
    })

    it('should show no active contests message', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getActive).mockResolvedValue([])

      const ctx = makeCtx({ id: 101 }, '/contest') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No active contests right now.')
    })

    it('should require registration', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue(null)

      const ctx = makeCtx({ id: 101 }, '/contest') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Please use /start to register first.')
    })
  })

  describe('/contest join', () => {
    it('should join a contest', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({
        id: 'c1',
        name: 'Contest A',
        isActive: true,
        startsAt: '2025-01-01T00:00:00Z',
        endsAt: '2027-01-01T00:00:00Z',
        classes: [],
      } as any)
      vi.mocked(mockContestEntries.findByContestAndStudent).mockResolvedValue(null)
      vi.mocked(mockContestEntries.create).mockResolvedValue({ id: 'ce1' })

      const ctx = makeCtx({ id: 101 }, '/contest join c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Good luck'))
      expect(mockContestEntries.create).toHaveBeenCalledWith({ contest: 'c1', student: 's1' })
    })

    it('should not join if already joined', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({
        id: 'c1',
        name: 'Contest A',
        isActive: true,
        startsAt: '2025-01-01T00:00:00Z',
        endsAt: '2027-01-01T00:00:00Z',
      } as any)
      vi.mocked(mockContestEntries.findByContestAndStudent).mockResolvedValue({ id: 'ce1' } as any)

      const ctx = makeCtx({ id: 101 }, '/contest join c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('You have already joined this contest.')
    })

    it('should reject inactive contest', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({ id: 'c1', name: 'Contest A', isActive: false } as any)

      const ctx = makeCtx({ id: 101 }, '/contest join c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Contest not found or not active.')
    })

    it('should reject when contest has no id provided', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })

      const ctx = makeCtx({ id: 101 }, '/contest join') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Usage: /contest join <contestId>')
    })

    it('should reject ineligible class', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: ['c-other'], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({
        id: 'c1',
        name: 'Contest A',
        isActive: true,
        startsAt: '2025-01-01T00:00:00Z',
        endsAt: '2027-01-01T00:00:00Z',
        classes: ['c-eligible'],
      } as any)

      const ctx = makeCtx({ id: 101 }, '/contest join c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('not eligible'))
    })
  })

  describe('/contest leaderboard', () => {
    it('should show leaderboard', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({
        id: 'c1',
        name: 'Contest A',
        leaderboardVisible: true,
      } as any)
      vi.mocked(mockContests.getLeaderboard).mockResolvedValue([
        { position: 1, studentId: 's1', displayName: 'Alice', score: 30, questionsAttempted: 10, questionsCorrect: 10 },
      ])

      const ctx = makeCtx({ id: 101 }, '/contest leaderboard c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Alice'))
    })

    it('should reject when leaderboard is not visible', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({
        id: 'c1',
        name: 'Contest A',
        leaderboardVisible: false,
      } as any)

      const ctx = makeCtx({ id: 101 }, '/contest leaderboard c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('Leaderboard not available.')
    })

    it('should show empty message when no entries', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContests.getContestById).mockResolvedValue({
        id: 'c1',
        name: 'Contest A',
        leaderboardVisible: true,
      } as any)
      vi.mocked(mockContests.getLeaderboard).mockResolvedValue([])

      const ctx = makeCtx({ id: 101 }, '/contest leaderboard c1') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('No entries yet. Be the first to join!')
    })
  })

  describe('/contest my', () => {
    it('should show active contest entries', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContestEntries.findActiveByStudent).mockResolvedValue([
        {
          id: 'ce1',
          contest: { id: 'c1', name: 'Contest A', endsAt: '2027-01-01T00:00:00Z' },
          score: 15,
          questionsAttempted: 10,
          questionsCorrect: 10,
        },
      ] as any)

      const ctx = makeCtx({ id: 101 }, '/contest my') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith(expect.stringContaining('Contest A'))
    })

    it('should show no active contests message', async () => {
      mockStudents.getUserByTelegramId.mockResolvedValue({ id: 's1', classes: [], displayName: 'A' })
      vi.mocked(mockContestEntries.findActiveByStudent).mockResolvedValue([])

      const ctx = makeCtx({ id: 101 }, '/contest my') as unknown as Context
      await captured.contestHandler!(ctx)

      expect(ctx.reply).toHaveBeenCalledWith('You haven\'t joined any active contests.')
    })
  })
})
