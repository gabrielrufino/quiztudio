import type { Context } from 'grammy'
import type { ClassJoinClient } from '../clients/class-join.client'
import type { OnboardResult, StudentsClient } from '../clients/students.client'
import process from 'node:process'
import { InlineKeyboard } from 'grammy'
import { bot } from '../config/bot'
import { logger } from '../config/logger'

interface LinkState {
  step: 'awaiting_code' | 'awaiting_confirmation'
  code?: string
}

export const linkStates = new Map<number, LinkState>()

const YES_ANSWERS = new Set(['sim', 's', 'yes', 'y'])
const NO_ANSWERS = new Set(['não', 'nao', 'n', 'no'])

async function sendLeaderboard(ctx: any, classId: string | undefined): Promise<void> {
  const params = new URLSearchParams()
  if (classId) {
    params.set('class_id', classId)
  }

  const leaderboardRes = await fetch(
    `${process.env.MANAGER_BASE_URL}/api/students/leaderboard?${params.toString()}`,
    {
      headers: { Authorization: `users API-Key ${process.env.MANAGER_TOKEN}` },
    },
  )

  const leaderboard = await leaderboardRes.json()

  if (!Array.isArray(leaderboard) || leaderboard.length === 0) {
    await ctx.reply('No students on the leaderboard yet.')
    return
  }

  let message = '🏆 LEADERBOARD 🏆\n\n'
  for (let i = 0; i < leaderboard.length; i++) {
    const entry = leaderboard[i]
    message += `${i + 1}. ${entry.displayName || 'Unknown'} — ${entry.totalXP} XP\n`
  }

  await ctx.reply(message)
}

function linkErrorMessage(result: OnboardResult): string {
  switch (result.status) {
    case 400:
      return '❌ Código inválido. Envie o código de convite que você recebeu por e-mail.'
    case 401:
      return '❌ Código inválido, expirado ou já utilizado. Fale com seu coordenador para receber um novo código.'
    case 409:
      return '❌ Este Telegram já está vinculado a outra conta. Fale com seu coordenador.'
    case 429:
      return '⏳ Muitas tentativas. Aguarde alguns minutos e tente novamente.'
    default:
      return '❌ Erro ao vincular sua conta. Tente novamente mais tarde.'
  }
}

async function handleLinkText(
  ctx: Context,
  telegramId: number,
  state: LinkState,
  text: string,
  studentsClient: StudentsClient,
  keyboard: any,
): Promise<void> {
  if (state.step === 'awaiting_code') {
    const result = await studentsClient.onboard({ code: text, telegramId })

    if (result.requiresConfirmation && result.student) {
      linkStates.set(telegramId, { step: 'awaiting_confirmation', code: text })
      const classes = result.student.classNames?.length
        ? result.student.classNames.join(', ')
        : 'nenhuma turma'
      await ctx.reply(
        `Encontramos seu cadastro:\n\n${result.student.fullName || result.student.displayName}\nTurmas: ${classes}\n\n`
        + 'É você? Responda "sim" para vincular ou "não" para cancelar.',
      )
      return
    }

    await ctx.reply(linkErrorMessage(result))
    return
  }

  const answer = text.toLowerCase()

  if (NO_ANSWERS.has(answer)) {
    linkStates.delete(telegramId)
    await ctx.reply('Vinculação cancelada.')
    return
  }

  if (!YES_ANSWERS.has(answer)) {
    await ctx.reply('Responda "sim" para vincular ou "não" para cancelar.')
    return
  }

  linkStates.delete(telegramId)
  const result = await studentsClient.onboard({
    code: state.code || '',
    telegramId,
    confirm: true,
  })

  if (result.success) {
    await ctx.reply('✅ Conta vinculada com sucesso! Agora você tem acesso aos cursos. 🎉', { reply_markup: keyboard })
    return
  }

  await ctx.reply(linkErrorMessage(result))
}

export function setupCommandsHandlers(
  studentsClient: StudentsClient,
  classJoinClient: ClassJoinClient,
  keyboard: any,
): void {
  bot.command('start', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser) {
      await ctx.reply('Não foi possível identificar você.')
      return
    }

    try {
      const existingStudent = await studentsClient.getUserByTelegramId(telegramUser.id.toString())

      if (existingStudent?.telegramId) {
        linkStates.delete(telegramUser.id)
        await ctx.reply('👋 Bem-vindo de volta!', { reply_markup: keyboard })
        return
      }

      linkStates.set(telegramUser.id, { step: 'awaiting_code' })
      await ctx.reply(
        '🎓 Bem-vindo ao Quiztudio!\n\n'
        + 'Para vincular sua conta, envie o código de convite que você recebeu por e-mail.\n'
        + 'Ele tem 8 caracteres, por exemplo: K7QM-2XRT',
      )
    }
    catch (error) {
      logger.error(error, 'Error in /start:')
      await ctx.reply('Erro ao processar sua solicitação.')
    }
  })

  bot.command('my-class', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Por favor, use /start para se registrar primeiro.')
        return
      }

      const tgId = student.telegramId
      if (!tgId) {
        await ctx.reply('Não é possível buscar turmas sem vincular sua conta Telegram.')
        return
      }

      const result = await classJoinClient.getMyClasses(String(tgId))

      if (result.isEmpty) {
        await ctx.reply('Você ainda não está em nenhuma turma.')
        return
      }

      let message = '📚 Suas turmas:\n\n'
      for (const cls of result.classes) {
        message += `• *${cls.name}*\n`
      }

      await ctx.reply(message, { parse_mode: 'Markdown' })
    }
    catch (error) {
      logger.error(error, 'Error fetching user classes:')
      await ctx.reply('Erro ao buscar suas turmas.')
    }
  })

  bot.command('leaderboard', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      const classIds = (student.classes || []).filter(Boolean) as string[]

      if (classIds.length === 0) {
        // No class — show global leaderboard
        await sendLeaderboard(ctx, undefined)
        return
      }

      if (classIds.length === 1) {
        // Single class — show that class leaderboard directly
        await sendLeaderboard(ctx, classIds[0])
        return
      }

      // Multiple classes — let the student choose
      const kb = new InlineKeyboard()
      kb.text('🌍 Global', 'leaderboard-class:global')
      kb.row()
      for (const classId of classIds) {
        kb.text(`📚 ${classId}`, `leaderboard-class:${classId}`)
        kb.row()
      }

      await ctx.reply('🏆 Choose a class leaderboard:', { reply_markup: kb })
    }
    catch (error) {
      logger.error(error, 'Error fetching leaderboard:')
      await ctx.reply('Error loading leaderboard.')
    }
  })

  bot.callbackQuery(/^leaderboard-class:(.+)$/, async (ctx) => {
    const classId = ctx.match[1]
    try {
      await ctx.answerCallbackQuery()
      await sendLeaderboard(ctx, classId === 'global' ? undefined : classId)
    }
    catch (error) {
      logger.error(error, 'Error loading class leaderboard:')
      await ctx.reply('Error loading leaderboard.')
    }
  })

  bot.on('message:text', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    const text = ctx.message.text?.trim() || ''
    const state = linkStates.get(telegramUser.id)
    if (state) {
      try {
        await handleLinkText(ctx, telegramUser.id, state, text, studentsClient, keyboard)
      }
      catch (error) {
        logger.error(error, 'Error linking student account:')
        await ctx.reply('Erro ao processar sua solicitação. Tente novamente mais tarde.')
      }
      return
    }

    await ctx.reply('Envie um comando válido como `/start` ou clique em uma opção do menu.', { parse_mode: 'Markdown' })
  })
}
