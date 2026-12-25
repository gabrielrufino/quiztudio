import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LessonReminderJob } from './lesson-reminder.job'

vi.mock('../config/bot', () => ({
  bot: {
    api: { sendMessage: vi.fn().mockResolvedValue({ ok: true }) },
  },
}))

describe('LessonReminderJob', () => {
  let job: LessonReminderJob

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    job = new LessonReminderJob()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should instantiate without errors', () => {
    expect(job).toBeInstanceOf(LessonReminderJob)
  })
})
