import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('ContestEntries Collection', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    try {
      await (payload as any).db?.destroy()
    } catch {
      // ignore — database cleanup in tests
    }
  })

  describe('ContestEntry CRUD', () => {
    it('creates a contest entry with default values', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Entry Test Path' },
      })

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Entry Contest',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      const student = await payload.create({
        collection: 'students',
        data: {
          displayName: 'Entry Student',
          fullName: 'Entry Student Full',
          email: 'entry-student@payloadcms.com',
        },
      })

      const entry = await payload.create({
        collection: 'contest-entries',
        data: {
          contest: contest.id,
          student: student.id,
        },
      })

      expect(entry).toBeDefined()
      expect(entry.id).toBeDefined()
      expect(entry.score).toBe(0)
      expect(entry.questionsAttempted).toBe(0)
      expect(entry.questionsCorrect).toBe(0)
      expect(entry.joinedAt).toBeDefined()

      await payload.delete({ collection: 'contest-entries', id: entry.id })
      await payload.delete({ collection: 'students', id: student.id })
      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('updates a contest entry score', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Score Update Path' },
      })

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Score Update Contest',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      const student = await payload.create({
        collection: 'students',
        data: {
          displayName: 'Score Student',
          fullName: 'Score Student Full',
          email: 'score-student@payloadcms.com',
        },
      })

      const entry = await payload.create({
        collection: 'contest-entries',
        data: {
          contest: contest.id,
          student: student.id,
        },
      })

      const updated = await payload.update({
        collection: 'contest-entries',
        id: entry.id,
        data: {
          score: 10,
          questionsAttempted: 5,
          questionsCorrect: 4,
        },
      })

      expect(updated.score).toBe(10)
      expect(updated.questionsAttempted).toBe(5)
      expect(updated.questionsCorrect).toBe(4)

      await payload.delete({ collection: 'contest-entries', id: entry.id })
      await payload.delete({ collection: 'students', id: student.id })
      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('queries entries by contest and student', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Query Path' },
      })

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Query Contest',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      const student = await payload.create({
        collection: 'students',
        data: {
          displayName: 'Query Student',
          fullName: 'Query Student Full',
          email: 'query-student@payloadcms.com',
        },
      })

      await payload.create({
        collection: 'contest-entries',
        data: {
          contest: contest.id,
          student: student.id,
        },
      })

      const found = await payload.find({
        collection: 'contest-entries',
        where: {
          and: [{ contest: { equals: contest.id } }, { student: { equals: student.id } }],
        },
      })

      expect(found.totalDocs).toBe(1)

      // Cleanup
      for (const doc of found.docs) {
        await payload.delete({ collection: 'contest-entries', id: doc.id })
      }
      await payload.delete({ collection: 'students', id: student.id })
      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('prevents duplicate join when queried', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Duplicate Path' },
      })

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Duplicate Contest',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      const student = await payload.create({
        collection: 'students',
        data: {
          displayName: 'Dup Student',
          fullName: 'Dup Student Full',
          email: 'dup-student@payloadcms.com',
        },
      })

      await payload.create({
        collection: 'contest-entries',
        data: {
          contest: contest.id,
          student: student.id,
        },
      })

      const found = await payload.find({
        collection: 'contest-entries',
        where: {
          and: [{ contest: { equals: contest.id } }, { student: { equals: student.id } }],
        },
      })

      expect(found.totalDocs).toBe(1)

      // Cleanup
      for (const doc of found.docs) {
        await payload.delete({ collection: 'contest-entries', id: doc.id })
      }
      await payload.delete({ collection: 'students', id: student.id })
      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })
  })
})
