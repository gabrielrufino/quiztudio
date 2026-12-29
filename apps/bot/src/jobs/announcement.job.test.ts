import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnnouncementJob } from './announcement.job'

vi.mock('../config/bot', () => ({
  bot: {
    api: { sendMessage: vi.fn().mockResolvedValue({ ok: true }) },
  },
}))

const { bot } = await import('../config/bot')
const sendMessageMock = vi.mocked(bot.api.sendMessage)

describe(AnnouncementJob.name, () => {
  let job: AnnouncementJob

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    vi.clearAllMocks()
    job = new AnnouncementJob()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should instantiate without errors', () => {
    expect(job).toBeInstanceOf(AnnouncementJob)
  })

  describe(AnnouncementJob.prototype.handle.name, () => {
    it('should skip when no pending announcements', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([])

      await job.handle()
      expect(sendMessageMock).not.toHaveBeenCalled()
    })

    it('should send messages to targeted learners', async () => {
      const announcement = {
        id: 'a1',
        title: 'Hello & Welcome',
        message: '<b>Test</b> message',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: [
          { id: 'l1', displayName: 'Alice', telegramId: 111 },
        ],
        targetPaths: null,
        author: 'user-1',
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({ ...announcement, status: 'sent' })

      await job.handle()

      expect(sendMessageMock).toHaveBeenCalledWith(
        111,
        expect.stringContaining('Hello &amp; Welcome'),
        { parse_mode: 'HTML' },
      )
      expect((job as any).announcementsClient.markAsSent).toHaveBeenCalledWith('a1')
    })

    it('should mark as failed when all sends fail', async () => {
      const announcement = {
        id: 'a2',
        title: 'Test',
        message: 'msg',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: [
          { id: 'l1', displayName: 'Alice', telegramId: 111 },
        ],
        targetPaths: null,
        author: 'user-1',
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      sendMessageMock.mockRejectedValueOnce(new Error('Send failed'))
      vi.spyOn((job as any).announcementsClient, 'markAsFailed').mockResolvedValue({})

      await job.handle()

      expect((job as any).announcementsClient.markAsFailed).toHaveBeenCalledWith('a2')
    })

    it('should mark as sent when no recipients have telegram', async () => {
      const announcement = {
        id: 'a3',
        title: 'Test',
        message: 'msg',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: [
          { id: 'l1', displayName: 'NoTelegram' },
        ],
        targetPaths: null,
        author: 'user-1',
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({})

      await job.handle()

      expect(sendMessageMock).not.toHaveBeenCalled()
      expect((job as any).announcementsClient.markAsSent).toHaveBeenCalledWith('a3')
    })

    it('should resolve recipients from paths', async () => {
      const announcement = {
        id: 'a4',
        title: 'Path Announcement',
        message: 'msg',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: [],
        targetPaths: [{ id: 'p1', title: 'JS' }],
        author: 'user-1',
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: 111 },
      ])
      vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({})

      await job.handle()

      expect(sendMessageMock).toHaveBeenCalledWith(111, expect.any(String), expect.any(Object))
    })

    it('should resolve all learners when no specific targets', async () => {
      const announcement = {
        id: 'a5',
        title: 'All',
        message: 'msg',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: null,
        targetPaths: null,
        author: 'user-1',
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: 111 },
        { id: 'l2', telegramId: null },
      ])
      vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({})

      await job.handle()

      expect(sendMessageMock).toHaveBeenCalledTimes(1)
      expect(sendMessageMock).toHaveBeenCalledWith(111, expect.any(String), expect.any(Object))
    })

    it('should skip already-processed announcements', async () => {
      const announcement = {
        id: 'a6',
        title: 'Duplicate',
        message: 'msg',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: [{ id: 'l1', telegramId: 111 }],
        targetPaths: null,
        author: 'user-1',
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({})

      await job.handle()
      const sendCount = sendMessageMock.mock.calls.length

      // Second run should skip since id is already in sentAnnouncements
      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      await job.handle()

      expect(sendMessageMock.mock.calls.length).toBe(sendCount)
    })

    it('should prevent concurrent executions', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([])
      ;(job as any).isRunning = true

      await job.handle()
      expect((job as any).announcementsClient.getPending).not.toHaveBeenCalled()
    })

    it('should format author name from object', async () => {
      const announcement = {
        id: 'a7',
        title: 'From Author',
        message: 'msg',
        status: 'pending' as const,
        scheduledAt: '2026-01-01T00:00:00Z',
        targetLearners: [{ id: 'l1', telegramId: 111 }],
        targetPaths: null,
        author: { id: 'u1', name: 'John Doe', role: 'admin' },
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([announcement])
      vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({})

      await job.handle()

      const sentMessage = sendMessageMock.mock.calls[0][1]
      expect(sentMessage).toContain('John Doe')
    })

    it('should handle errors in getPending gracefully', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending').mockRejectedValue(new Error('API down'))

      await expect(job.handle()).resolves.toBeUndefined()
      expect((job as any).isRunning).toBe(false)
    })
  })
})
