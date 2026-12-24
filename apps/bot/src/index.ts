import { Keyboard } from 'grammy'
import { AnswersClient } from './clients/answers.client'
import { ClassJoinClient } from './clients/class-join.client'
import { ContestEntriesClient } from './clients/contest-entries.client'
import { ContestsClient } from './clients/contests.client'
import { InstitutionClient } from './clients/institution.client'
import { PathsClient } from './clients/paths.client'
import { QuestionsClient } from './clients/questions.client'
import { StudentsClient } from './clients/students.client'
import { bot } from './config/bot'
import { logger } from './config/logger'
import { setupCommandsHandlers } from './handlers/commands.handler'
import { setupContestHandlers } from './handlers/contest.handler'
import { setupCoursesHandlers } from './handlers/courses.handler'
import { setupPollAnswerHandler } from './handlers/poll-answer.handler'
import { AnnouncementJob } from './jobs/announcement.job'
import { LessonReminderJob } from './jobs/lesson-reminder.job'
import { rateLimit } from './middleware/rate-limit.middleware'

async function main(): Promise<void> {
  const studentsClient = new StudentsClient()
  const classJoinClient = new ClassJoinClient()
  const answersClient = new AnswersClient()
  const questionsClient = new QuestionsClient()
  const pathsClient = new PathsClient()
  const institutionClient = new InstitutionClient()
  const contestsClient = new ContestsClient()
  const contestEntriesClient = new ContestEntriesClient()

  logger.info('Bot is starting...')

  // --- Setup handlers ---
  const keyboard = new Keyboard().text('📚 Cursos').resized()

  setupCommandsHandlers(studentsClient, classJoinClient, keyboard)
  setupCoursesHandlers(studentsClient, pathsClient, questionsClient, answersClient, keyboard)
  setupPollAnswerHandler(studentsClient, answersClient, questionsClient, institutionClient, keyboard, contestEntriesClient, contestsClient)
  setupContestHandlers(studentsClient, contestsClient, contestEntriesClient)

  bot.use(rateLimit())

  bot.start()

  const lessonReminderJob = new LessonReminderJob()
  lessonReminderJob.start()

  const announcementJob = new AnnouncementJob()
  announcementJob.start()
}

void main()
