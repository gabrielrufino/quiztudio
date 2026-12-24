import { CronJob } from 'cron'

export abstract class Job {
  private readonly job: CronJob

  constructor(protected readonly params: {
    cronTime: string
  }) {
    this.job = new CronJob(
      params.cronTime,
      () => this.handle(),
      null,
      false,
      'America/Sao_Paulo',
    )
  }

  public start(): void {
    this.job.start()
  }

  public async stop(): Promise<void> {
    await this.job.stop()
  }

  abstract handle(): Promise<void>
}
