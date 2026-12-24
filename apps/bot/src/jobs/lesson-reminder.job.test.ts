import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bot } from '../config/bot'
import { LessonReminderJob } from './lesson-reminder.job'

vi.mock('../config/bot', () => ({
  bot: {
    api: {
      sendMessage: vi.fn(),
    },
  },
}))

describe('lessonReminderJob.prototype', () => {
  let job: LessonReminderJob

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    job = new LessonReminderJob()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should instantiate successfully', () => {
    expect(job).toBeInstanceOf(LessonReminderJob)
  })

  it('should skip when settings is null', async () => {
    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(null)
    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage')

    await job.handle()

    expect(sendMessageSpy).not.toHaveBeenCalled()
  })

  it('should skip when settings is disabled', async () => {
    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue({
      id: 'settings-1',
      enabled: false,
      daysOfWeek: ['monday'],
      times: ['09:00'],
    })
    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage')

    await job.handle()

    expect(sendMessageSpy).not.toHaveBeenCalled()
  })

  it('should send reminder to students who did not complete a lesson today', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
      message: null,
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/Sao_Paulo',
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: null },
      { id: 'student-2', telegramId: 67890, displayName: 'Jane', lastActiveDate: '2026-01-01T00:00:00.000Z' },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)

    await job.handle()

    expect(sendMessageSpy).toHaveBeenCalledTimes(2)
    expect(sendMessageSpy).toHaveBeenNthCalledWith(
      1,
      12345,
      '👋 Olá! Você ainda não completou nenhuma lição hoje. Que tal estudar um pouco? 📚',
    )
    expect(sendMessageSpy).toHaveBeenNthCalledWith(
      2,
      67890,
      '👋 Olá! Você ainda não completou nenhuma lição hoje. Que tal estudar um pouco? 📚',
    )

    vi.useRealTimers()
  })

  it('should not send reminder to students who completed a lesson today', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/Sao_Paulo',
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: '2026-11-03T12:00:00.000Z' },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage')

    await job.handle()

    expect(sendMessageSpy).not.toHaveBeenCalled()

    vi.useRealTimers()
  })

  it('should use custom message when configured', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
      message: 'Custom reminder message!',
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/Sao_Paulo',
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: null },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)

    await job.handle()

    expect(sendMessageSpy).toHaveBeenCalledWith(12345, 'Custom reminder message!')

    vi.useRealTimers()
  })

  it('should not send duplicate reminders in the same time slot', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/Sao_Paulo',
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: null },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)

    await job.handle()
    await job.handle()

    expect(sendMessageSpy).toHaveBeenCalledTimes(1)

    vi.useRealTimers()
  })

  it('should skip students without telegram ID', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/Sao_Paulo',
    }

    const mockStudents = [
      { id: 'student-1', displayName: 'John', lastActiveDate: null },
      { id: 'student-2', telegramId: 67890, displayName: 'Jane', lastActiveDate: null },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)

    await job.handle()

    expect(sendMessageSpy).toHaveBeenCalledTimes(1)
    expect(sendMessageSpy).toHaveBeenCalledWith(67890, expect.any(String))

    vi.useRealTimers()
  })

  it('should handle errors gracefully without stopping flow', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/Sao_Paulo',
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: null },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    vi.spyOn(bot.api, 'sendMessage').mockRejectedValue(new Error('API Error'))

    await expect(job.handle()).resolves.not.toThrow()

    vi.useRealTimers()
  })

  it('should use institution timezone when configured', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/New_York',
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: null },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T14:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)

    await job.handle()

    expect(sendMessageSpy).toHaveBeenCalledTimes(1)

    vi.useRealTimers()
  })

  it('should use default timezone when institution has no timezone', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['tuesday'],
      times: ['09:00'],
    }

    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: null,
    }

    const mockStudents = [
      { id: 'student-1', telegramId: 12345, displayName: 'John', lastActiveDate: null },
    ]

    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockResolvedValue(mockSettings)
    vi.spyOn((job as any).institutionClient, 'getInstitution').mockResolvedValue(mockInstitution)
    vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(mockStudents)

    const now = new Date('2026-11-03T12:00:00.000Z')
    vi.setSystemTime(now)

    const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)

    await job.handle()

    expect(sendMessageSpy).toHaveBeenCalledTimes(1)

    vi.useRealTimers()
  })

  it('should handle outer catch block when getSettings fails', async () => {
    vi.spyOn((job as any).reminderSettingsClient, 'getSettings').mockRejectedValue(new Error('Database Error'))

    await expect(job.handle()).resolves.not.toThrow()
  })
})
