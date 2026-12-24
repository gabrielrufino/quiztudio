import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuestionsClient } from './questions.client'

describe('questionsClient', () => {
  let client: QuestionsClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new QuestionsClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should return questions list', async () => {
    const mockData = { docs: [{ id: '1', description: 'What is TypeScript?' }] }
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockData })

    const result = await client.getQuestions()
    expect(result).toEqual(mockData.docs)
  })

  it('should return question by id', async () => {
    const mockQuestion = { id: '1', description: 'What is TypeScript?' }
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockQuestion })

    const result = await client.getQuestionById('1')
    expect(result).toEqual(mockQuestion)
  })

  it('should return random question', async () => {
    const mockQuestion = { id: '1', description: 'Sample question' }
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockQuestion })

    const result = await client.getRandomQuestion('12345')
    expect(result).toEqual(mockQuestion)
  })

  it('should return random question with lesson and path hints', async () => {
    const mockQuestion = { id: '1', description: 'Sample question' }
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockQuestion })

    const result = await client.getRandomQuestion('12345', {
      lessonId: 'lesson-1',
      pathId: 'path-1',
    })
    expect(result).toEqual(mockQuestion)
  })

  it('should return null when getRandomQuestion receives 404', async () => {
    vi.spyOn((client as any).client, 'get').mockRejectedValue({
      response: { status: 404 },
    })

    const result = await client.getRandomQuestion('12345')
    expect(result).toBeNull()
  })

  it('should throw error when getRandomQuestion receives a generic error', async () => {
    const error = new Error('Network Error')
    vi.spyOn((client as any).client, 'get').mockRejectedValue(error)

    await expect(client.getRandomQuestion('12345')).rejects.toThrow('Network Error')
  })

  describe(QuestionsClient.prototype.countByLesson.name, () => {
    it('should return the total number of questions for a lesson', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { totalDocs: 7 } })

      const result = await client.countByLesson('path|sec|1')
      expect(result).toBe(7)
    })

    it('should return zero when no questions match the lesson', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { totalDocs: 0 } })

      const result = await client.countByLesson('path|sec|999')
      expect(result).toBe(0)
    })
  })
})
