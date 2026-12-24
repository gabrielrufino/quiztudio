import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('Questions Collection', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload API does not provide safe type for db destroy
      await (payload as any).db?.destroy()
    } catch {
      // ignore — database cleanup in tests
    }
  })

  describe('Question CRUD', () => {
    it('creates a question with minimal required fields', async () => {
      const question = await payload.create({
        collection: 'questions',
        data: {
          description: 'What is the capital of Brazil?',
          options: [
            { text: 'Brasília', isCorrect: true },
            { text: 'São Paulo', isCorrect: false },
            { text: 'Rio de Janeiro', isCorrect: false },
          ],
        },
      })

      expect(question).toBeDefined()
      expect(question.id).toBeDefined()
      expect(question.description).toBe('What is the capital of Brazil?')
      expect(question.options).toHaveLength(3)

      // Clean up
      await payload.delete({ collection: 'questions', id: question.id })
    })

    it('creates a question with all 5 options', async () => {
      const question = await payload.create({
        collection: 'questions',
        data: {
          description: 'Which of the following are planets?',
          options: [
            { text: 'Mars', isCorrect: true },
            { text: 'Venus', isCorrect: false },
            { text: 'Jupiter', isCorrect: false },
            { text: 'Saturn', isCorrect: false },
            { text: 'Pluto', isCorrect: false },
          ],
        },
      })

      expect(question).toBeDefined()
      expect(question.options).toHaveLength(5)

      const correctCount = question.options!.filter((o: any) => o.isCorrect).length
      expect(correctCount).toBe(1)

      await payload.delete({ collection: 'questions', id: question.id })
    })

    it('rejects fewer than 2 options', async () => {
      await expect(() =>
        payload.create({
          collection: 'questions',
          data: {
            description: 'Too few options',
            options: [{ text: 'Only one', isCorrect: true }],
          },
        }),
      ).rejects.toThrow()
    })

    it('rejects more than 5 options', async () => {
      await expect(() =>
        payload.create({
          collection: 'questions',
          data: {
            description: 'Too many options',
            options: [
              { text: 'A', isCorrect: true },
              { text: 'B', isCorrect: false },
              { text: 'C', isCorrect: false },
              { text: 'D', isCorrect: false },
              { text: 'E', isCorrect: false },
              { text: 'F', isCorrect: false },
            ],
          },
        }),
      ).rejects.toThrow()
    })

    it('rejects zero correct options', async () => {
      await expect(() =>
        payload.create({
          collection: 'questions',
          data: {
            description: 'No correct answer',
            options: [
              { text: 'A', isCorrect: false },
              { text: 'B', isCorrect: false },
            ],
          },
        }),
      ).rejects.toThrow()
    })

    it('rejects multiple correct options', async () => {
      await expect(() =>
        payload.create({
          collection: 'questions',
          data: {
            description: 'Multiple correct',
            options: [
              { text: 'A', isCorrect: true },
              { text: 'B', isCorrect: true },
            ],
          },
        }),
      ).rejects.toThrow()
    })

    it('updates a question correctly', async () => {
      const question = await payload.create({
        collection: 'questions',
        data: {
          description: 'Original text',
          options: [
            { text: 'Option A', isCorrect: true },
            { text: 'Option B', isCorrect: false },
          ],
        },
      })

      const updated = await payload.update({
        collection: 'questions',
        id: question.id,
        data: {
          description: 'Updated text',
          options: [
            { text: 'New Option A', isCorrect: true },
            { text: 'New Option B', isCorrect: false },
            { text: 'New Option C', isCorrect: false },
          ],
        },
      })

      expect(updated.description).toBe('Updated text')
      expect(updated.options).toHaveLength(3)

      await payload.delete({ collection: 'questions', id: question.id })
    })

    it('deletes a question successfully', async () => {
      const created = await payload.create({
        collection: 'questions',
        data: {
          description: 'To be deleted',
          options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false },
          ],
        },
      })

      await payload.delete({ collection: 'questions', id: created.id })

      const findResult = await payload.find({
        collection: 'questions',
        where: { id: { equals: created.id } },
      })
      expect(findResult.totalDocs).toBe(0)
    })

    it('supports pagination on query results', async () => {
      await payload.create({
        collection: 'questions',
        data: {
          description: 'Paginated Q1',
          options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false },
          ],
        },
      })

      await payload.create({
        collection: 'questions',
        data: {
          description: 'Paginated Q2',
          options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false },
          ],
        },
      })

      const pageRes = await payload.find({
        collection: 'questions',
        where: { description: { like: 'Paginated Q' } },
        limit: 1,
        page: 1,
      })

      expect(pageRes.page).toBe(1)
      expect(pageRes.limit).toBe(1)
      expect(pageRes.totalDocs).toBeGreaterThanOrEqual(2)

      // Cleanup
      for (const doc of pageRes.docs) {
        await payload.delete({ collection: 'questions', id: doc.id })
      }
    })
  })
})
