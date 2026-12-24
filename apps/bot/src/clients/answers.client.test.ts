import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnswersClient } from './answers.client'

describe('answersClient', () => {
  let client: AnswersClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new AnswersClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should create an answer', async () => {
    const mockAnswer = { id: 'ans-1', poll_id: 'poll-1', question: 'q-1', user: 'user-1' }
    vi.spyOn((client as any).client, 'post').mockResolvedValue({ data: mockAnswer })

    const result = await client.createAnswer({
      poll_id: 'poll-1',
      question: 'q-1',
      user: 'user-1',
    })

    expect(result).toEqual(mockAnswer)
  })

  it('should find answer by poll id', async () => {
    const mockAnswers = [{ id: 'ans-1', poll_id: 'poll-1', question: 'q-1', user: 'user-1' }]
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: mockAnswers } })

    const result = await client.findAnswerByPollId('poll-1')

    expect(result).toEqual(mockAnswers)
  })

  it('should update an answer', async () => {
    const mockAnswer = { id: 'ans-1', poll_id: 'poll-1', question: 'q-1', user: 'user-1', isCorrect: true }
    vi.spyOn((client as any).client, 'patch').mockResolvedValue({ data: mockAnswer })

    const result = await client.updateAnswer('ans-1', {
      isCorrect: true,
    })

    expect(result).toEqual(mockAnswer)
  })
})
