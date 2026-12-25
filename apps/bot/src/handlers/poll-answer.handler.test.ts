import type { AnswersClient } from '../clients/answers.client'
import type { BotConfigClient } from '../clients/bot-config.client'
import type { ContestEntriesClient } from '../clients/contest-entries.client'
import type { ContestsClient } from '../clients/contests.client'
import type { QuestionsClient } from '../clients/questions.client'
import type { LearnersClient } from '../clients/learners.client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setupPollAnswerHandler } from './poll-answer.handler'

vi.mock('../config/bot', () => ({
  bot: {
    on: vi.fn(),
  },
}))

const { bot } = await import('../config/bot')

describe('setupPollAnswerHandler', () => {
  const mockLearners = {
    findLearnerById: vi.fn(),
    hasXPTransaction: vi.fn(),
    awardXP: vi.fn(),
    updateEngagement: vi.fn(),
  } as unknown as LearnersClient
  const mockAnswers = {
    findAnswerByPollId: vi.fn(),
    updateAnswer: vi.fn(),
  } as unknown as AnswersClient
  const mockQuestions = {
    getQuestionById: vi.fn(),
    countByLesson: vi.fn(),
  } as unknown as QuestionsClient
  const mockBotConfig = {
    getConfig: vi.fn(),
  } as unknown as BotConfigClient

  let capturedHandler: any

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(bot.on).mockImplementation((_event, handler) => {
      capturedHandler = handler
      return undefined as never
    })
    setupPollAnswerHandler(
      mockLearners,
      mockAnswers,
      mockQuestions,
      mockBotConfig,
      {},
    )
  })

  it('should skip when no user in poll answer', async () => {
    const ctx = {
      pollAnswer: { user: null, poll_id: 'poll1', option_ids: [0] },
    } as any

    await capturedHandler(ctx)
    expect(mockAnswers.findAnswerByPollId).not.toHaveBeenCalled()
  })

  it('should skip when no answer found for poll', async () => {
    mockAnswers.findAnswerByPollId.mockResolvedValueOnce([])
    const ctx = {
      pollAnswer: { user: { id: 100 }, poll_id: 'poll1', option_ids: [0] },
    } as any

    await capturedHandler(ctx)
    expect(mockLearners.findLearnerById).not.toHaveBeenCalled()
  })

  it('should skip when answer user does not match poll user', async () => {
    mockAnswers.findAnswerByPollId.mockResolvedValueOnce([{
      id: 'a1',
      user: 'other-learner-id',
      question: 'q1',
      selected_option: null,
    }])
    const ctx = {
      pollAnswer: { user: { id: 100 }, poll_id: 'poll1', option_ids: [0] },
    } as any

    await capturedHandler(ctx)
    expect(mockLearners.findLearnerById).not.toHaveBeenCalled()
  })
})
