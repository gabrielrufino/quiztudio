import type {
  Announcement,
  AnnouncementLearner,
  AnnouncementPath,
} from '../types/announcement'
import { AnnouncementsClient } from '../clients/announcements.client'
import { LearnersClient } from '../clients/learners.client'
import { bot } from '../config/bot'
import { logger } from '../config/logger'
import { Job } from './job'

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export class AnnouncementJob extends Job {
  private readonly sentAnnouncements: Set<string> = new Set()
  private readonly announcementsClient: AnnouncementsClient
  private readonly learnersClient: LearnersClient
  private isRunning = false

  constructor() {
    super({ cronTime: '* * * * *' })
    this.announcementsClient = new AnnouncementsClient()
    this.learnersClient = new LearnersClient()
  }

  async handle(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Announcement Job is still running. Skipping this tick.')
      return
    }

    this.isRunning = true
    logger.info('Running Announcement Job...')

    try {
      const announcements = await this.announcementsClient.getPending(50)

      const pendingIds = new Set(announcements.map(a => a.id))
      for (const id of this.sentAnnouncements) {
        if (!pendingIds.has(id))
          this.sentAnnouncements.delete(id)
      }

      if (announcements.length === 0) {
        logger.info('No pending announcements found.')
        return
      }

      logger.info(`Found ${announcements.length} pending announcements.`)

      for (const announcement of announcements) {
        await this.processAnnouncement(announcement)
      }
    }
    catch (error) {
      logger.error(error, 'Error in AnnouncementJob:')
    }
    finally {
      this.isRunning = false
    }
  }

  private async processAnnouncement(announcement: Announcement): Promise<void> {
    try {
      if (this.sentAnnouncements.has(announcement.id)) {
        logger.info(`Announcement ${announcement.id} already processed. Skipping.`)
        return
      }

      const recipients = await this.resolveRecipients(announcement)
      this.sentAnnouncements.add(announcement.id)

      if (recipients.length === 0) {
        logger.warn(`Announcement ${announcement.id} has no recipients with Telegram. Marking as sent.`)
        await this.announcementsClient.markAsSent(announcement.id)
        return
      }

      const message = this.formatMessage(announcement)

      let successCount = 0
      let failCount = 0

      for (const learner of recipients) {
        try {
          await bot.api.sendMessage(Number(learner.telegramId), message, {
            parse_mode: 'HTML',
          })

          successCount++
          logger.info(`Announcement ${announcement.id} sent to learner ${learner.id}`)
        }
        catch (error) {
          failCount++
          logger.error(error, `Error sending announcement ${announcement.id} to learner ${learner.id}:`)
        }
      }

      if (successCount > 0) {
        await this.announcementsClient.markAsSent(announcement.id)
        logger.info(`Announcement ${announcement.id} sent to ${successCount} learners.`)
      }
      else {
        await this.announcementsClient.markAsFailed(announcement.id)
        logger.error(`Announcement ${announcement.id} failed to send to all ${failCount} learners.`)
      }
    }
    catch (error) {
      logger.error(error, `Error processing announcement ${announcement.id}:`)
    }
  }

  private formatMessage(announcement: Announcement): string {
    const authorName = typeof announcement.author === 'object' && announcement.author?.name
      ? announcement.author.name
      : 'Quiztudio'

    return `📢 <b>${escapeHtml(announcement.title)}</b>\n\n${escapeHtml(announcement.message)}\n\n— ${escapeHtml(authorName)}`
  }

  private async resolveRecipients(announcement: Announcement): Promise<AnnouncementLearner[]> {
    const targetLearners = announcement.targetLearners || []
    const targetPaths = announcement.targetPaths || []

    if (targetLearners.length > 0) {
      return this.normalizeLearners(targetLearners)
    }

    if (targetPaths.length > 0) {
      return this.getLearnersFromPaths(targetPaths)
    }

    const allLearners = await this.learnersClient.findAll()
    return allLearners.filter(l => l.telegramId)
  }

  private normalizeLearners(learners: (string | AnnouncementLearner)[]): AnnouncementLearner[] {
    return learners.filter((l): l is AnnouncementLearner => typeof l === 'object' && l !== null && Boolean(l.telegramId))
  }

  private async getLearnersFromPaths(_paths: (string | AnnouncementPath)[]): Promise<AnnouncementLearner[]> {
    // For now, return all learners with Telegram — path-based targeting can be refined later
    const allLearners = await this.learnersClient.findAll()
    return allLearners.filter(l => l.telegramId)
  }
}
