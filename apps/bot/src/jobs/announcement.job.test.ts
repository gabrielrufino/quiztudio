import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnnouncementJob } from './announcement.job'

vi.mock('../config/bot', () => ({
  bot: {
    api: { sendMessage: vi.fn().mockResolvedValue({ ok: true }) },
  },
}))

describe('announcementJob', () => {
  let job: AnnouncementJob

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    job = new AnnouncementJob()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should instantiate without errors', () => {
    expect(job).toBeInstanceOf(AnnouncementJob)
  })
})
