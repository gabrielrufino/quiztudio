import type { PathsClient } from '../clients/paths.client'
import type { QuestionsClient } from '../clients/questions.client'
import type { StudentsClient } from '../clients/students.client'
import process from 'node:process'
import { InlineKeyboard } from 'grammy'
import { bot } from '../config/bot'
import { logger } from '../config/logger'

export function setupCoursesHandlers(
  studentsClient: StudentsClient,
  pathsClient: PathsClient,
  questionsClient: QuestionsClient,
  answersClient: any,
  keyboard: any,
): void {
  bot.hears('📚 Cursos', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      const classId = student.classes?.[0] as string | undefined
      const paths = classId
        ? await pathsClient.getByClass(classId)
        : await pathsClient.getAll()

      if (paths.length === 0) {
        await ctx.reply('No courses available for your class yet.')
        return
      }

      const kb = new InlineKeyboard()
      for (const path of paths) {
        kb.text(path.title, `path:${path.id}`)
      }

      await ctx.reply('📚 Choose a course:', { reply_markup: kb })
    }
    catch (error) {
      logger.error(error, 'Error fetching paths:')
      await ctx.reply('Error loading courses.')
    }
  })

  bot.callbackQuery(/^path:(.+)$/, async (ctx) => {
    const pathId = ctx.match[1]
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      const pathRes = await fetch(
        `${process.env.MANAGER_BASE_URL}/api/paths/${pathId}`,
        {
          headers: { Authorization: `users API-Key ${process.env.MANAGER_TOKEN}` },
        },
      )
      const path = await pathRes.json()

      const sections = (path.sections || []) as Array<{ title: string, id?: string | null }>

      let message = `📖 *${path.title}*\n`
      if (path.description) {
        message += `${path.description}\n\n`
      }

      const kb = new InlineKeyboard()
      for (const section of sections) {
        message += `📌 *${section.title}*\n`
        kb.text(`📌 ${section.title}`, `section:${section.title}:${pathId}`)
      }

      await ctx.answerCallbackQuery()
      await ctx.editMessageText(message, {
        reply_markup: kb,
        parse_mode: 'Markdown',
      })
    }
    catch (error) {
      logger.error(error, 'Error loading path details:')
      await ctx.reply('Error loading course details.')
    }
  })

  bot.callbackQuery(/^section:([^:]+):([^:]+)$/, async (ctx) => {
    const [, sectionTitle, pathId] = ctx.match
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      const pathRes = await fetch(
        `${process.env.MANAGER_BASE_URL}/api/paths/${pathId}`,
        {
          headers: { Authorization: `users API-Key ${process.env.MANAGER_TOKEN}` },
        },
      )
      const path = await pathRes.json()

      const sections = (path.sections || []) as Array<{
        title: string
        lessons?: Array<{ title: string, order: number }>
      }>

      const section = sections.find(s => s.title === sectionTitle)
      const lessons = section?.lessons || []

      let message = `📝 Lessons:\n\n`
      const kb = new InlineKeyboard()

      for (let i = 0; i < lessons.length; i++) {
        const lesson = lessons[i]
        message += `${i + 1}. ${lesson.title}\n`
        kb.text(`${i + 1}. ${lesson.title}`, `lesson:${pathId}:${sectionTitle}:${lesson.order}`)
        kb.row()
      }

      message += '\n'
      kb.text('🔙 Back to sections', `path:${pathId}`)

      await ctx.answerCallbackQuery()
      await ctx.editMessageText(message, {
        reply_markup: kb,
        parse_mode: 'Markdown',
      })
    }
    catch (error) {
      logger.error(error, 'Error loading section lessons:')
      await ctx.reply('Error loading lessons.')
    }
  })

  bot.callbackQuery(/^lesson:([^:]+):([^:]+):(\d+)$/, async (ctx) => {
    const [, pathId, sectionTitle, lessonOrderStr] = ctx.match
    const lessonOrder = Number.parseInt(lessonOrderStr, 10)
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      // Fetch the path to build the lessonKey
      const pathRes = await fetch(
        `${process.env.MANAGER_BASE_URL}/api/paths/${pathId}`,
        {
          headers: { Authorization: `users API-Key ${process.env.MANAGER_TOKEN}` },
        },
      )
      const path = await pathRes.json()

      const sections = (path.sections || []) as Array<{
        title: string
        slug?: string
        lessons?: Array<{ title: string, order: number }>
      }>

      const section = sections.find(s => s.title === sectionTitle)
      const lesson = section?.lessons?.find(l => l.order === lessonOrder)

      if (!lesson) {
        await ctx.reply('Lesson not found.')
        return
      }

      // Build lessonKey: pathId|sectionSlug|order
      const sectionSlug = section?.slug || sectionTitle.toLowerCase().replace(/\s+/g, '-')
      const lessonKey = `${pathId}|${sectionSlug}|${lessonOrder}`

      const question = await questionsClient.getRandomQuestion(
        String(student.telegramId ?? ''),
        { lessonId: lessonKey, pathId },
      )

      if (!question) {
        await ctx.reply('No questions available in this lesson yet.')
        return
      }

      const optionsTexts = question.options.map(opt => opt.text)
      const correctOptionIndex = question.options.findIndex(opt => opt.isCorrect)

      const pollMsg = await bot.api.sendPoll(
        telegramUser.id,
        `📚 ${question.description}`,
        optionsTexts,
        {
          type: 'quiz',
          correct_option_ids: [correctOptionIndex],
          is_anonymous: false,
        },
      )

      await answersClient.createAnswer({
        poll_id: pollMsg.poll.id,
        question: question.id,
        user: student.id,
      })

      await ctx.reply('✅ Resposta registrada! Use o menu para continuar.', {
        reply_markup: keyboard,
      })
    }
    catch (error) {
      logger.error(error, 'Error sending question:')
      await ctx.reply('Error sending question.')
    }
  })
}
