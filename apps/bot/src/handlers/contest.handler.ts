import type { ContestEntriesClient } from '../clients/contest-entries.client'
import type { ContestsClient } from '../clients/contests.client'
import type { StudentsClient } from '../clients/students.client'
import { bot } from '../config/bot'
import { logger } from '../config/logger'

function formatTimeRemaining(endsAt: string): string {
  const now = new Date()
  const end = new Date(endsAt)
  const diffMs = end.getTime() - now.getTime()
  if (diffMs <= 0)
    return 'Ended'
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays > 0)
    return `${diffDays}d ${diffHours % 24}h remaining`
  const diffMins = Math.floor(diffMs / (1000 * 60))
  return `${diffHours}h ${diffMins % 60}m remaining`
}

export function setupContestHandlers(
  studentsClient: StudentsClient,
  contestsClient: ContestsClient,
  contestEntriesClient: ContestEntriesClient,
): void {
  bot.command('contest', async (ctx) => {
    const telegramUser = ctx.from
    if (!telegramUser)
      return

    const args = ctx.message?.text?.split(' ').slice(1) || []
    const subcommand = args[0]

    try {
      const student = await studentsClient.getUserByTelegramId(telegramUser.id.toString())
      if (!student) {
        await ctx.reply('Please use /start to register first.')
        return
      }

      if (subcommand === 'join') {
        const contestId = args[1]
        if (!contestId) {
          await ctx.reply('Usage: /contest join <contestId>')
          return
        }

        const contest = await contestsClient.getContestById(contestId)
        if (!contest || !contest.isActive) {
          await ctx.reply('Contest not found or not active.')
          return
        }

        const now = new Date()
        const startsAt = new Date(contest.startsAt)
        const endsAt = new Date(contest.endsAt)
        if (now < startsAt || now > endsAt) {
          await ctx.reply('This contest is not currently active.')
          return
        }

        if (contest.classes && contest.classes.length > 0) {
          const studentClassIds = (student.classes || []).map(c =>
            typeof c === 'string' ? c : c.id,
          )
          const eligibleClassIds = contest.classes.map(c =>
            typeof c === 'string' ? c : c.id,
          )
          const isEligible = studentClassIds.some(id => eligibleClassIds.includes(id))
          if (!isEligible) {
            await ctx.reply('You are not eligible for this contest (class restriction).')
            return
          }
        }

        const existingEntry = await contestEntriesClient.findByContestAndStudent(contestId, student.id)
        if (existingEntry) {
          await ctx.reply('You have already joined this contest.')
          return
        }

        await contestEntriesClient.create({ contest: contestId, student: student.id })
        await ctx.reply(`You joined ${contest.name}! Good luck! 🎯`)
        return
      }

      if (subcommand === 'leaderboard') {
        const contestId = args[1]
        if (!contestId) {
          await ctx.reply('Usage: /contest leaderboard <contestId>')
          return
        }

        const contest = await contestsClient.getContestById(contestId)
        if (!contest) {
          await ctx.reply('Contest not found.')
          return
        }

        if (!contest.leaderboardVisible) {
          await ctx.reply('Leaderboard not available.')
          return
        }

        const leaderboard = await contestsClient.getLeaderboard(contestId)
        if (leaderboard.length === 0) {
          await ctx.reply('No entries yet. Be the first to join!')
          return
        }

        let message = `🏆 ${contest.name} — Leaderboard 🏆\n\n`
        for (const entry of leaderboard) {
          message += `${entry.position}. ${entry.displayName} — ${entry.score} pts (${entry.questionsCorrect}/${entry.questionsAttempted} correct)\n`
        }
        await ctx.reply(message)
        return
      }

      if (subcommand === 'my') {
        const entries = await contestEntriesClient.findActiveByStudent(student.id)
        if (entries.length === 0) {
          await ctx.reply('You haven\'t joined any active contests.')
          return
        }

        let message = '📋 Your active contests:\n\n'
        for (const entry of entries) {
          const contest = typeof entry.contest === 'object'
            ? entry.contest
            : await contestsClient.getContestById(entry.contest as string)

          const contestName = contest && typeof contest === 'object' ? contest.name : 'Unknown'
          const endsAt = contest && typeof contest === 'object' ? contest.endsAt : ''
          const timeRemaining = endsAt ? formatTimeRemaining(endsAt) : ''

          message += `• ${contestName}\n`
          message += `  Score: ${entry.score || 0} | Questions: ${entry.questionsCorrect || 0}/${entry.questionsAttempted || 0}\n`
          if (timeRemaining) {
            message += `  ⏰ ${timeRemaining}\n`
          }
          message += '\n'
        }
        await ctx.reply(message)
        return
      }

      // Default: list active contests
      const activeContests = await contestsClient.getActive()
      if (activeContests.length === 0) {
        await ctx.reply('No active contests right now.')
        return
      }

      let message = '🎯 Active Contests:\n\n'
      for (const contest of activeContests) {
        message += `• ${contest.name}\n`
        if (contest.description) {
          message += `  ${contest.description}\n`
        }
        message += `  ⏰ ${formatTimeRemaining(contest.endsAt)}\n`
        message += `  ✨ XP Multiplier: ×${contest.xpMultiplier || 1}\n`
        message += `  /contest join ${contest.id}\n`
        message += `  /contest leaderboard ${contest.id}\n\n`
      }
      await ctx.reply(message)
    }
    catch (error) {
      logger.error(error, 'Error in /contest handler:')
      await ctx.reply('Error processing contest command.')
    }
  })
}
