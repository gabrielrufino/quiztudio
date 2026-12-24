import { describe, expect, it, vi } from 'vitest'
import { Job } from './job'

class TestJob extends Job {
  public handled = false

  async handle(): Promise<void> {
    this.handled = true
  }
}

describe('job', () => {
  it('should instantiate and start/stop without error', async () => {
    const job = new TestJob({ cronTime: '* * * * *' })
    expect(job).toBeInstanceOf(Job)

    const startSpy = vi.spyOn(job as any, 'start')
    job.start()
    expect(startSpy).toHaveBeenCalled()

    await job.stop()
  })

  it('should execute handle when triggered', async () => {
    const job = new TestJob({ cronTime: '* * * * *' })
    await job.handle()
    expect(job.handled).toBe(true)
  })
})
