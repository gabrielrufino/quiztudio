import type {
  Announcement,
  AnnouncementClass,
  AnnouncementPath,
  AnnouncementStudent,
} from '../types/announcement'
import { AnnouncementsClient } from '../clients/announcements.client'
import { ClassesClient } from '../clients/classes.client'
import { StudentsClient } from '../clients/students.client'
import { bot } from '../config/bot'
import { logger } from '../config/logger'
import { Job } from './job'

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export class AnnouncementJob extends Job {
  private readonly sentAnnouncements: Set<string> = new Set()
  private readonly announcementsClient: AnnouncementsClient
  private readonly classesClient: ClassesClient
  private readonly studentsClient: StudentsClient
  private isRunning = false

  constructor() {
    super({ cronTime: '* * * * *' })
    this.announcementsClient = new AnnouncementsClient()
    this.classesClient = new ClassesClient()
    this.studentsClient = new StudentsClient()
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

      for (const student of recipients) {
        try {
          await bot.api.sendMessage(Number(student.telegramId), message, {
            parse_mode: 'HTML',
          })

          successCount++
          logger.info(`Announcement ${announcement.id} sent to student ${student.id}`)
        }
        catch (error) {
          failCount++
          logger.error(error, `Error sending announcement ${announcement.id} to student ${student.id}:`)
        }
      }

      if (successCount > 0) {
        await this.announcementsClient.markAsSent(announcement.id)
        logger.info(`Announcement ${announcement.id} sent to ${successCount} students.`)
      }
      else {
        await this.announcementsClient.markAsFailed(announcement.id)
        logger.error(`Announcement ${announcement.id} failed to send to all ${failCount} students.`)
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

  private async resolveRecipients(announcement: Announcement): Promise<AnnouncementStudent[]> {
    const targetStudents = announcement.targetStudents || []
    const targetPaths = announcement.targetPaths || []
    const targetClasses = announcement.targetClasses || []

    if (targetStudents.length > 0) {
      return this.normalizeStudents(targetStudents)
    }

    if (targetPaths.length > 0) {
      return this.getStudentsFromPaths(targetPaths)
    }

    if (targetClasses.length > 0) {
      return this.getStudentsFromClasses(targetClasses)
    }

    const allStudents = await this.studentsClient.findAll()
    return allStudents.filter(s => s.telegramId)
  }

  private normalizeStudents(students: (string | AnnouncementStudent)[]): AnnouncementStudent[] {
    return students.filter((s): s is AnnouncementStudent => typeof s === 'object' && s !== null && Boolean(s.telegramId))
  }

  private async getStudentsFromPaths(paths: (string | AnnouncementPath)[]): Promise<AnnouncementStudent[]> {
    const students = new Map<string, AnnouncementStudent>()
    const pathIds = paths.filter((p): p is string => typeof p === 'string')

    if (pathIds.length === 0)
      return []

    const allClasses = await this.classesClient.findAll()

    for (const cls of allClasses) {
      const classPaths = cls.paths || []
      const hasMatchingPath = classPaths.some((p) => {
        const pathId = typeof p === 'string' ? p : p.id
        return pathIds.includes(pathId)
      })

      if (hasMatchingPath) {
        const classStudents = cls.students || []
        for (const student of classStudents) {
          if (typeof student === 'object' && student !== null) {
            const s = student as AnnouncementStudent
            if (s.telegramId) {
              students.set(s.id, s)
            }
          }
        }
      }
    }

    return Array.from(students.values())
  }

  private async getStudentsFromClasses(classes: (string | AnnouncementClass)[]): Promise<AnnouncementStudent[]> {
    const students = new Map<string, AnnouncementStudent>()

    for (const cls of classes) {
      if (typeof cls === 'string')
        continue
      const classStudents = cls.students || []
      for (const student of classStudents) {
        if (typeof student === 'object' && student !== null) {
          const s = student as AnnouncementStudent
          if (s.telegramId) {
            students.set(s.id, s)
          }
        }
      }
    }

    return Array.from(students.values())
  }
}
