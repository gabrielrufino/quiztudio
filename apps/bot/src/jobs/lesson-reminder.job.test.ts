import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LessonReminderJob } from './lesson-reminder.job'

vi.mock('../config/bot', () => ({
  bot: {
    api: { sendMessage: vi.fn().mockResolvedValue({ ok: true }) },
  },
}))

const { bot } = await import('../config/bot')
const sendMessageMock = vi.mocked(bot.api.sendMessage)

describe(LessonReminderJob.name, () => {
  let job: LessonReminderJob

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    vi.clearAllMocks()
    job = new LessonReminderJob()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should instantiate without errors', () => {
    expect(job).toBeInstanceOf(LessonReminderJob)
  })

  describe(LessonReminderJob.prototype.handle.name, () => {
    it('should skip when settings are disabled', async () => {
      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: false,
        daysOfWeek: ['monday'],
        times: ['09:00'],
      })
      const findAllSpy = vi.spyOn((job as any).learnersClient, 'findAll')

      await job.handle()
      expect(findAllSpy).not.toHaveBeenCalled()
    })

    it('should skip when settings are null', async () => {
      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(null)
      const findAllSpy = vi.spyOn((job as any).learnersClient, 'findAll')

      await job.handle()
      expect(findAllSpy).not.toHaveBeenCalled()
    })

    it('should send reminders to eligible learners', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-06-15T14:30:00Z'))

      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: ['monday'],
        times: ['14:30'],
        message: null,
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: 111, lastActiveDate: '2020-01-01T00:00:00Z' },
      ])

      await job.handle()

      expect(sendMessageMock).toHaveBeenCalledWith(
        111,
        expect.stringContaining('Hey!'),
      )

      vi.useRealTimers()
    })

    it('should skip learners without telegram id', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-06-15T14:30:00Z'))

      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: ['monday'],
        times: ['14:30'],
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: null },
      ])

      await job.handle()

      expect(sendMessageMock).not.toHaveBeenCalled()

      vi.useRealTimers()
    })

    it('should skip learners who already completed a lesson today', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-06-15T14:30:00Z'))

      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: ['monday'],
        times: ['14:30'],
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: 111, lastActiveDate: '2026-06-15' },
      ])

      await job.handle()

      expect(sendMessageMock).not.toHaveBeenCalled()

      vi.useRealTimers()
    })

    it('should use custom message from settings', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-06-15T14:30:00Z'))

      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: ['monday'],
        times: ['14:30'],
        message: 'Custom reminder!',
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: 111, lastActiveDate: '2020-01-01T00:00:00Z' },
      ])

      await job.handle()

      expect(sendMessageMock).toHaveBeenCalledWith(111, 'Custom reminder!')

      vi.useRealTimers()
    })

    it('should skip when day is not in schedule', async () => {
      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: ['nonexistent-day'],
        times: ['00:00'],
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      const findAllSpy = vi.spyOn((job as any).learnersClient, 'findAll')

      await job.handle()

      expect(findAllSpy).not.toHaveBeenCalled()
    })

    it('should skip when time is not in schedule', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-06-15T14:30:00Z'))

      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        times: ['00:00'],
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      const findAllSpy = vi.spyOn((job as any).learnersClient, 'findAll')

      await job.handle()
      expect(findAllSpy).not.toHaveBeenCalled()

      vi.useRealTimers()
    })

    it('should not send duplicate reminders', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-06-15T14:30:00Z'))

      const dayOfWeek = new Date('2026-06-15T14:30:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' }).toLowerCase()
      const currentTime = '14:30'

      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
        id: 's1',
        enabled: true,
        daysOfWeek: [dayOfWeek],
        times: [currentTime],
      })
      vi.spyOn((job as any).botConfigClient, 'getConfig').mockResolvedValue({ timezone: 'UTC' })
      vi.spyOn((job as any).learnersClient, 'findAll').mockResolvedValue([
        { id: 'l1', telegramId: 111, lastActiveDate: '2020-01-01T00:00:00Z' },
      ])

      await job.handle()
      const firstCallCount = sendMessageMock.mock.calls.length

      // Second call should skip because of sentReminders set
      await job.handle()
      expect(sendMessageMock.mock.calls.length).toBe(firstCallCount)

      vi.useRealTimers()
    })

    it('should handle errors in settings gracefully', async () => {
      vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockRejectedValue(new Error('DB error'))

      await expect(job.handle()).resolves.toBeUndefined()
    })
  })
})
