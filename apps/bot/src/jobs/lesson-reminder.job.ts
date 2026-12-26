import { BotConfigClient } from '../clients/bot-config.client'
import { LearnersClient } from '../clients/learners.client'
import { ReminderSettingsClient } from '../clients/reminder-settings.client'
import { bot } from '../config/bot'
import { logger } from '../config/logger'
import { Job } from './job'

const DEFAULT_REMINDER_MESSAGE = '👋 Hey! You haven\'t completed any lesson today. How about studying a bit? 📚'
const DEFAULT_TIMEZONE = 'UTC'

export class LessonReminderJob extends Job {
  private readonly learnersClient: LearnersClient
  private readonly reminderSettingsClient: ReminderSettingsClient
  private readonly botConfigClient: BotConfigClient
  private readonly sentReminders: Set<string> = new Set()

  constructor() {
    super({ cronTime: '* * * * *' })
    this.learnersClient = new LearnersClient()
    this.reminderSettingsClient = new ReminderSettingsClient()
    this.botConfigClient = new BotConfigClient()
  }

  async handle(): Promise<void> {
    logger.info('Running Lesson Reminder Job...')
    try {
      const now = new Date()

      // Clean old entries to avoid memory leak on off days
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

      const botConfig = await this.botConfigClient.getConfig()
      const timezone = botConfig?.timezone || DEFAULT_TIMEZONE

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

      const learners = await this.learnersClient.findAll()
      const todayStr = now.toLocaleDateString('en-CA', { timeZone: timezone })
      const reminderKey = `${todayStr}|${currentTime}`

      logger.info(`Found ${learners.length} learners to check for reminders.`)

      for (const learner of learners) {
        try {
          const tgId = learner.telegramId

          if (!tgId) {
            logger.warn(`Learner ${learner.id} has no Telegram ID linked. Skipping.`)
            continue
          }

          const learnerKey = `${reminderKey}|${learner.id}`
          if (this.sentReminders.has(learnerKey)) {
            logger.info(`Reminder already sent to learner ${learner.id} in this slot. Skipping.`)
            continue
          }

          const lastActive = learner.lastActiveDate ? new Date(learner.lastActiveDate) : null
          const lastActiveDateStr = lastActive?.toISOString().split('T')[0]

          if (lastActiveDateStr === todayStr) {
            logger.info(`Learner ${learner.id} already completed a lesson today. Skipping.`)
            continue
          }

          const message = settings.message || DEFAULT_REMINDER_MESSAGE

          await bot.api.sendMessage(Number(tgId), message)

          this.sentReminders.add(learnerKey)

          logger.info(`Lesson reminder sent to learner ${learner.id} (tg:${tgId})`)
        }
        catch (error) {
          logger.error(error, `Error sending lesson reminder to learner ${learner.id}:`)
        }
      }
    }
    catch (error) {
      logger.error(error, 'Error in LessonReminderJob:')
    }
  }
}
