import type { AnswersClient } from '../clients/answers.client'
import type { BotConfigClient } from '../clients/bot-config.client'
import type { ContestEntriesClient } from '../clients/contest-entries.client'
import type { ContestsClient } from '../clients/contests.client'
import type { QuestionsClient } from '../clients/questions.client'
import type { LearnersClient } from '../clients/learners.client'
import type { LessonStat, Path, UserProgress } from '../types'
import process from 'node:process'
import { bot } from '../config/bot'
import { logger } from '../config/logger'
import { calculateEngagement } from '../utils/engagement'

const MAX_LESSON_ERRORS = 5
const MAX_SAVE_ATTEMPTS = 3

type LessonOutcome = 'in_progress' | 'completed' | 'restarted' | 'skipped'

interface LessonResult {
  outcome: LessonOutcome
  title: string
  lessonXpReward: number
}

function getUserId(user: UserProgress['user']): string {
  return typeof user === 'object' ? user.id : user
}

async function fetchPath(pathId: string): Promise<Path> {
  const res = await fetch(`${process.env.MANAGER_BASE_URL}/api/paths/${pathId}`, {
    headers: { Authorization: `users API-Key ${process.env.MANAGER_TOKEN}` },
  })
  if (!res.ok)
    throw new Error(`Failed to fetch path ${pathId}: ${res.status}`)
  return res.json() as Promise<Path>
}

/**
 * Saves usersProgress only if the path was not modified since it was read.
 * Returns false when the update matched no document (concurrent write).
 */
async function savePathProgress(
  pathId: string,
  updatedAt: string,
  usersProgress: UserProgress[],
): Promise<boolean> {
  const params = new URLSearchParams({
    'where[id][equals]': pathId,
    'where[updatedAt][equals]': updatedAt,
  })
  const res = await fetch(`${process.env.MANAGER_BASE_URL}/api/paths?${params}`, {
    method: 'PATCH',
    headers: {
      'Authorization': `users API-Key ${process.env.MANAGER_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ usersProgress }),
  })
  if (!res.ok)
    throw new Error(`Failed to save progress for path ${pathId}: ${res.status}`)
  const body = await res.json() as { docs?: unknown[] }
  return (body.docs?.length ?? 0) > 0
}

async function awardLessonCompletion(params: {
  learnersClient: LearnersClient
  learnerId: string
  pathId: string
  sectionSlug: string
  lessonKey: string
  lessonOrder: string
  lessonXpReward: number
  sectionXpReward: number
}): Promise<void> {
  const { learnersClient, learnerId, pathId, sectionSlug, lessonKey, lessonOrder, lessonXpReward, sectionXpReward } = params
  const sectionKey = `${pathId}|${sectionSlug}`

  if (lessonXpReward > 0 && !(await learnersClient.hasXPTransaction(learnerId, 'lesson_complete', 'lessonKey', lessonKey))) {
    await learnersClient.awardXP(learnerId, lessonXpReward, 'lesson_complete', {
      lessonKey,
      pathId,
      sectionSlug,
      lessonOrder,
    })
  }

  if (sectionXpReward > 0 && !(await learnersClient.hasXPTransaction(learnerId, 'section_bonus', 'sectionKey', sectionKey))) {
    await learnersClient.awardXP(learnerId, sectionXpReward, 'section_bonus', {
      sectionKey,
      sectionSlug,
      pathId,
    })
  }
}

async function awardPathBonus(params: {
  learnersClient: LearnersClient
  learnerId: string
  path: Path
}): Promise<void> {
  const { learnersClient, learnerId, path } = params

  const allLessons: string[] = []
  for (const section of path.sections ?? []) {
    for (const lesson of section.lessons ?? []) {
      allLessons.push(`${path.id}|${section.slug}|${lesson.order}`)
    }
  }

  if (allLessons.length === 0)
    return

  const usersProgress = path.usersProgress ?? []
  const progress = usersProgress.find(up => getUserId(up.user) === learnerId)
  const lessonStats = progress?.lessonStats ?? []
  const completedLessons = lessonStats.filter(ls => ls.completedAt).map(ls => ls.lessonKey)
  const allCompleted = allLessons.every(lk => completedLessons.includes(lk))

  if (allCompleted && !(await learnersClient.hasXPTransaction(learnerId, 'path_bonus', 'pathId', path.id))) {
    // Path bonus: 50 XP for completing the entire path
    await learnersClient.awardXP(learnerId, 50, 'path_bonus', { pathId: path.id })
  }
}

async function registerLessonAnswer(params: {
  learnerId: string
  lessonKey: string
  isCorrect: boolean
  answeredAt: string
  learnersClient: LearnersClient
  questionsClient: QuestionsClient
}): Promise<LessonResult> {
  const { learnerId, lessonKey, isCorrect, answeredAt, learnersClient, questionsClient } = params
  const [pathId, sectionSlug, lessonOrder] = lessonKey.split('|')

  for (let attempt = 1; attempt <= MAX_SAVE_ATTEMPTS; attempt++) {
    const path = await fetchPath(pathId)
    if (!path.updatedAt)
      throw new Error(`Path ${pathId} has no updatedAt`)

    const section = path.sections?.find(s => s.slug === sectionSlug)
    const lesson = section?.lessons?.find(l => String(l.order) === lessonOrder)
    if (!section || !lesson)
      return { outcome: 'skipped', title: '', lessonXpReward: 0 }

    const lessonXpReward = lesson.xpReward ?? 0

    const usersProgress = path.usersProgress ?? []
    const progress = usersProgress.find(up => getUserId(up.user) === learnerId)
    const lessonStats = progress?.lessonStats ?? []
    const current = lessonStats.find(ls => ls.lessonKey === lessonKey)

    if (current?.completedAt)
      return { outcome: 'skipped', title: lesson.title, lessonXpReward }

    const now = new Date().toISOString()
    const attempted = (current?.questionsAttempted ?? 0) + 1
    const correct = (current?.questionsCorrect ?? 0) + (isCorrect ? 1 : 0)
    const errors = attempted - correct

    let stat: LessonStat
    let outcome: LessonOutcome

    if (errors >= MAX_LESSON_ERRORS) {
      stat = { lessonKey, questionsAttempted: 0, questionsCorrect: 0, attemptStartedAt: now }
      outcome = 'restarted'
    }
    else {
      const total = await questionsClient.countByLesson(lessonKey)
      stat = {
        lessonKey,
        questionsAttempted: attempted,
        questionsCorrect: correct,
        attemptStartedAt: current?.attemptStartedAt ?? answeredAt,
      }
      if (attempted >= total) {
        stat.completedAt = now
        outcome = 'completed'
      }
      else {
        outcome = 'in_progress'
      }
    }

    if (outcome === 'completed') {
      await awardLessonCompletion({
        learnersClient,
        learnerId,
        pathId,
        sectionSlug,
        lessonKey,
        lessonOrder,
        lessonXpReward: lesson.xpReward ?? 0,
        sectionXpReward: section.xpReward ?? 0,
      })
    }

    const newLessonStats = [...lessonStats.filter(ls => ls.lessonKey !== lessonKey), stat]
    const newUsersProgress = progress
      ? usersProgress.map(up => getUserId(up.user) === learnerId ? { ...up, lessonStats: newLessonStats } : up)
      : [...usersProgress, { user: learnerId, lessonStats: newLessonStats }]

    if (await savePathProgress(pathId, path.updatedAt, newUsersProgress)) {
      // Check path completion AFTER saving, using fresh data
      if (outcome === 'completed') {
        try {
          const updatedPath = await fetchPath(pathId)
          await awardPathBonus({ learnersClient, learnerId, path: updatedPath })
        }
        catch (error) {
          logger.error(error, `Error checking path bonus for ${pathId}:`)
        }
      }
      return { outcome, title: lesson.title, lessonXpReward }
    }

    logger.warn(`Path ${pathId} changed while saving lesson ${lessonKey} (attempt ${attempt}), retrying`)
  }

  throw new Error(`Could not save progress for lesson ${lessonKey} after ${MAX_SAVE_ATTEMPTS} attempts`)
}

export function setupPollAnswerHandler(
  learnersClient: LearnersClient,
  answersClient: AnswersClient,
  questionsClient: QuestionsClient,
  botConfigClient: BotConfigClient,
  keyboard: any,
  contestEntriesClient?: ContestEntriesClient,
  contestsClient?: ContestsClient,
): void {
  bot.on('poll_answer', async (ctx) => {
    try {
      const rawUserId = ctx.pollAnswer.user
      if (!rawUserId)
        return

      const userId = typeof rawUserId === 'object' ? String(rawUserId.id) : String(rawUserId)

      const selectedOption = ctx.pollAnswer.option_ids?.[0]
      if (selectedOption == null) {
        // User removed their vote — skip processing
        return
      }

      const answers = await answersClient.findAnswerByPollId(ctx.pollAnswer.poll_id)
      const answer = answers[0]

      if (!answer)
        return

      // Verify this poll_answer belongs to the same user who sent it
      const answerUserId = typeof answer.user === 'string' ? answer.user : answer.user?.id
      if (answerUserId !== userId)
        return

      let isCorrect = false
      let question = answer.question

      if (typeof question === 'string') {
        question = await questionsClient.getQuestionById(question)
      }

      if (question && question.options) {
        const correctOptionIndex = question.options.findIndex(opt => opt.isCorrect)
        isCorrect = selectedOption === correctOptionIndex
      }

      // Telegram resends poll_answer when the vote changes; only the first answer scores in contests
      const isFirstAnswer = answer.selected_option == null

      await answersClient.updateAnswer(answer.id, {
        selected_option: selectedOption,
        is_correct: isCorrect,
      })

      const learner = await learnersClient.findLearnerById(userId)
      if (learner) {
        const lessonKeys = (question?.lessonKeys ?? []).map(key => key.ref)
        let contestBonusBaseXp = 0
        for (const lessonKey of lessonKeys) {
          try {
            const { outcome, title, lessonXpReward } = await registerLessonAnswer({
              learnerId: learner.id,
              lessonKey,
              isCorrect,
              answeredAt: answer.createdAt ?? new Date().toISOString(),
              learnersClient,
              questionsClient,
            })

            if (outcome === 'completed') {
              const botConfig = await botConfigClient.getConfig()
              const timezone = botConfig?.timezone || 'UTC'
              const engagement = calculateEngagement({
                currentStreak: learner.streak ?? 0,
                lastActiveDate: learner.lastActiveDate ?? null,
                timezone,
              })
              await learnersClient.updateEngagement(learner.id, engagement)

              // Award daily_streak XP when the streak increased
              const streakIncreased = engagement.streak > (learner.streak ?? 0)
              if (streakIncreased) {
                // Use timezone-aware date to match calculateEngagement logic
                const todayInTz = new Date().toLocaleDateString('en-CA', { timeZone: timezone })
                const streakKey = `streak|${todayInTz}`
                if (!(await learnersClient.hasXPTransaction(learner.id, 'daily_streak', 'streakKey', streakKey))) {
                  await learnersClient.awardXP(learner.id, 10, 'daily_streak', {
                    streakKey,
                    streak: engagement.streak,
                  })
                }
              }
            }

            if (contestBonusBaseXp === 0)
              contestBonusBaseXp = lessonXpReward

            if (outcome === 'restarted') {
              await ctx.reply(
                `❌ You made ${MAX_LESSON_ERRORS} mistakes in "${title}". The lesson was restarted, try again!`,
                { reply_markup: keyboard },
              )
            }
          }
          catch (lessonError) {
            logger.error(lessonError, 'Error updating lesson progress:')
          }
        }

        // --- Contest entry updates ---
        if (contestEntriesClient && contestsClient && isFirstAnswer) {
          try {
            const entries = await contestEntriesClient.findActiveByLearner(learner.id)
            if (entries.length > 0 && question) {
              const now = Date.now()
              for (const entry of entries) {
                const contest = typeof entry.contest === 'object'
                  ? entry.contest as any
                  : await contestsClient.getContestById(entry.contest as string)

                if (!contest)
                  continue

                if (now < new Date(contest.startsAt).getTime() || now > new Date(contest.endsAt).getTime())
                  continue

                // Check if this question belongs to a contest path
                const contestPathIds = (contest.paths || []).map((p: any) =>
                  typeof p === 'object' ? p.id : p,
                )
                const questionLessonKeys = (question.lessonKeys || []).map((k: any) => k.ref)
                const belongsToContest = questionLessonKeys.some((ref: string) => {
                  const pathId = ref.split('|')[0]
                  return contestPathIds.includes(pathId)
                })

                if (belongsToContest) {
                  const multiplier = contest.xpMultiplier || 1
                  const points = isCorrect ? multiplier : 0
                  await contestEntriesClient.updateScore(entry.id, {
                    points,
                    questionsAttempted: 1,
                    questionsCorrect: isCorrect ? 1 : 0,
                  })

                  if (isCorrect && contestBonusBaseXp > 0) {
                    const bonusPoints = contestBonusBaseXp * multiplier
                    const bonusKey = `contest|${contest.id}|${question.id}|${learner.id}`
                    if (!(await learnersClient.hasXPTransaction(learner.id, 'contest_bonus', 'bonusKey', bonusKey))) {
                      await learnersClient.awardXP(learner.id, bonusPoints, 'contest_bonus', {
                        bonusKey,
                        contestId: contest.id,
                        questionId: question.id,
                        baseXp: contestBonusBaseXp,
                        multiplier,
                      })
                    }
                  }
                }
              }
            }
          }
          catch (contestError) {
            logger.error(contestError, 'Error updating contest entries:')
          }
        }
      }

      logger.info(`Answer registered for poll ${ctx.pollAnswer.poll_id}`)
    }
    catch (error) {
      logger.error(error, 'Error handling poll answer:')
    }
  })
}
