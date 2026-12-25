import type { Context } from 'grammy'
import type { LearnersClient } from '../clients/learners.client'
import process from 'node:process'
import { bot } from '../config/bot'
import { logger } from '../config/logger'

async function sendLeaderboard(ctx: any): Promise<void> {
  const leaderboardRes = await fetch(
    `${process.env.MANAGER_BASE_URL}/api/learners/leaderboard`,
    {
      headers: { Authorization: `users API-Key ${process.env.MANAGER_TOKEN}` },
    },
  )

  const leaderboard = await leaderboardRes.json()

  if (!Array.isArray(leaderboard) || leaderboard.length === 0) {
    await ctx.reply('No learners on the leaderboard yet.')
    return
  }

  let message = '🏆 LEADERBOARD 🏆\n\n'
  for (let i = 0; i < leaderboard.length; i++) {
    const entry = leaderboard[i]
    message += `${i + 1}. ${entry.displayName || 'Unknown'} — ${entry.totalXP} XP\n`
  }

  await ctx.reply(message)
}

export function setupCommandsHandlers(
  learnersClient: LearnersClient,
  keyboard: any,
): void {
  bot.command('start', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser) {
      await ctx.reply('Could not identify you.')
      return
    }

    try {
      const existingLearner = await learnersClient.getByTelegramId(telegramUser.id.toString())

      if (existingLearner?.telegramId) {
        await ctx.reply('👋 Welcome back!', { reply_markup: keyboard })
        return
      }

      // Self-register the learner
      const displayName = telegramUser.first_name || telegramUser.username || 'Learner'
      const result = await learnersClient.register({
        telegramId: telegramUser.id,
        displayName,
      })

      if (result.success) {
        await ctx.reply(
          `🎉 Welcome to the quiz bot, ${displayName}!\n\n`
          + 'You are now registered. Use the menu below to start learning! 🚀',
          { reply_markup: keyboard },
        )
      }
      else {
        await ctx.reply('Error registering. Please try again later.')
      }
    }
    catch (error) {
      logger.error(error, 'Error in /start:')
      await ctx.reply('Error processing your request.')
    }
  })

  bot.command('leaderboard', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    try {
      const learner = await learnersClient.getByTelegramId(telegramUser.id.toString())
      if (!learner) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      await sendLeaderboard(ctx)
    }
    catch (error) {
      logger.error(error, 'Error fetching leaderboard:')
      await ctx.reply('Error loading leaderboard.')
    }
  })

  bot.on('message:text', async (ctx) => {
    await ctx.reply('Send a valid command like `/start` or click a menu option.', { parse_mode: 'Markdown' })
  })
}
