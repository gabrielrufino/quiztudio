import { InstitutionClient } from '../clients/institution.client'
import { ReminderSettingsClient } from '../clients/reminder-settings.client'
import { StudentsClient } from '../clients/students.client'
import { bot } from '../config/bot'
import { logger } from '../config/logger'
import { Job } from './job'

const DEFAULT_REMINDER_MESSAGE = '👋 Olá! Você ainda não completou nenhuma lição hoje. Que tal estudar um pouco? 📚'
const DEFAULT_TIMEZONE = 'America/Sao_Paulo'

export class LessonReminderJob extends Job {
  private readonly studentsClient: StudentsClient
  private readonly reminderSettingsClient: ReminderSettingsClient
  private readonly institutionClient: InstitutionClient
  private readonly sentReminders: Set<string> = new Set()

  constructor() {
    super({ cronTime: '* * * * *' })
    this.studentsClient = new StudentsClient()
    this.reminderSettingsClient = new ReminderSettingsClient()
    this.institutionClient = new InstitutionClient()
  }

  async handle(): Promise<void> {
    logger.info('Running Lesson Reminder Job...')
    try {
      const now = new Date()

      // Limpa entradas antigas antes dos checks para evitar memory leak em dias off
      const cutoff = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      for (const key of Array.from(this.sentReminders)) {
        const keyDate = key.split('|')[0]
        if (keyDate < cutoff) {
          this.sentReminders.delete(key)
        }
      }

      const settings = await this.reminderSettingsClient.getSettings()

      if (!settings || !settings.enabled) {
        logger.info('Reminder settings not found or disabled. Skipping.')
        return
      }

      const institution = await this.institutionClient.getInstitution()
      const timezone = institution?.timezone || DEFAULT_TIMEZONE

      const dayOfWeek = now.toLocaleDateString('en-US', { timeZone: timezone, weekday: 'long' }).toLowerCase()
      const hours = String(now.toLocaleString('en-US', { timeZone: timezone, hour: '2-digit', hour12: false })).padStart(2, '0')
      const minutes = String(now.toLocaleString('en-US', { timeZone: timezone, minute: '2-digit', hour12: false })).padStart(2, '0')
      const currentTime = `${hours}:${minutes}`

      if (!settings.daysOfWeek.includes(dayOfWeek)) {
        logger.info(`Day ${dayOfWeek} not in schedule. Skipping.`)
        return
      }

      if (!settings.times.includes(currentTime)) {
        logger.info(`Time ${currentTime} not in schedule. Skipping.`)
        return
      }

      const students = await this.studentsClient.findAll()
      const todayStr = now.toLocaleDateString('en-CA', { timeZone: timezone })
      const reminderKey = `${todayStr}|${currentTime}`

      logger.info(`Found ${students.length} students to check for reminders.`)

      for (const student of students) {
        try {
          const tgId = student.telegramId

          if (!tgId) {
            logger.warn(`Student ${student.id} has no Telegram ID linked. Skipping.`)
            continue
          }

          const studentKey = `${reminderKey}|${student.id}`
          if (this.sentReminders.has(studentKey)) {
            logger.info(`Reminder already sent to student ${student.id} in this slot. Skipping.`)
            continue
          }

          const lastActive = student.lastActiveDate ? new Date(student.lastActiveDate) : null
          const lastActiveDateStr = lastActive?.toISOString().split('T')[0]

          if (lastActiveDateStr === todayStr) {
            logger.info(`Student ${student.id} already completed a lesson today. Skipping.`)
            continue
          }

          const message = settings.message || DEFAULT_REMINDER_MESSAGE

          await bot.api.sendMessage(Number(tgId), message)

          this.sentReminders.add(studentKey)

          logger.info(`Lesson reminder sent to student ${student.id} (tg:${tgId})`)
        }
        catch (error) {
          logger.error(error, `Error sending lesson reminder to student ${student.id}:`)
        }
      }
    }
    catch (error) {
      logger.error(error, 'Error in LessonReminderJob:')
    }
  }
}
