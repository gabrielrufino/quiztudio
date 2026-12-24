import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('Contests Collection', () => {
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

  describe('Contest CRUD', () => {
    it('creates a contest with required fields', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Test Path', description: 'For contest', isActive: true },
      })

      const now = new Date()
      const startsAt = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString()
      const endsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Test Contest',
          description: 'A test contest',
          paths: [path.id],
          startsAt,
          endsAt,
        },
      })

      expect(contest).toBeDefined()
      expect(contest.id).toBeDefined()
      expect(contest.name).toBe('Test Contest')
      expect(contest.description).toBe('A test contest')
      expect(contest.isActive).toBe(false)
      expect(contest.leaderboardVisible).toBe(true)
      expect(contest.xpMultiplier).toBe(1.0)

      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('creates a contest without optional fields', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Minimal Path' },
      })

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Minimal Contest',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      expect(contest).toBeDefined()
      expect(contest.name).toBe('Minimal Contest')

      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('updates a contest', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Update Path' },
      })

      const created = await payload.create({
        collection: 'contests',
        data: {
          name: 'Original Contest',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      const updated = await payload.update({
        collection: 'contests',
        id: created.id,
        data: {
          name: 'Updated Contest',
          isActive: true,
          xpMultiplier: 1.5,
        },
      })

      expect(updated.name).toBe('Updated Contest')
      expect(updated.isActive).toBe(true)
      expect(updated.xpMultiplier).toBe(1.5)

      await payload.delete({ collection: 'contests', id: created.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('deletes a contest', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Delete Path' },
      })

      const created = await payload.create({
        collection: 'contests',
        data: {
          name: 'Delete Me',
          paths: [path.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      await payload.delete({ collection: 'contests', id: created.id })

      const found = await payload.find({
        collection: 'contests',
        where: { id: { equals: created.id } },
      })
      expect(found.totalDocs).toBe(0)

      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('filters active contests by isActive and date range', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Active Filter Path' },
      })

      const now = new Date()

      const activeContest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Active Now',
          paths: [path.id],
          startsAt: new Date(now.getTime() - 86400000).toISOString(),
          endsAt: new Date(now.getTime() + 86400000).toISOString(),
          isActive: true,
        },
      })

      const inactiveContest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Inactive',
          paths: [path.id],
          startsAt: new Date(now.getTime() - 86400000).toISOString(),
          endsAt: new Date(now.getTime() + 86400000).toISOString(),
          isActive: false,
        },
      })

      const futureContest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Future Contest',
          paths: [path.id],
          startsAt: new Date(now.getTime() + 86400000).toISOString(),
          endsAt: new Date(now.getTime() + 2 * 86400000).toISOString(),
          isActive: true,
        },
      })

      const nowISO = now.toISOString()
      const result = await payload.find({
        collection: 'contests',
        where: {
          and: [
            { isActive: { equals: true } },
            { startsAt: { less_than_equal: nowISO } },
            { endsAt: { greater_than_equal: nowISO } },
          ],
        },
      })

      expect(result.totalDocs).toBe(1)
      expect(result.docs[0].name).toBe('Active Now')

      await payload.delete({ collection: 'contests', id: activeContest.id })
      await payload.delete({ collection: 'contests', id: inactiveContest.id })
      await payload.delete({ collection: 'contests', id: futureContest.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    it('supports relationship with classes', async () => {
      const path = await payload.create({
        collection: 'paths',
        data: { title: 'Class Path' },
      })

      const cls = await payload.create({
        collection: 'classes',
        data: { name: 'Contest Class' },
      })

      const contest = await payload.create({
        collection: 'contests',
        data: {
          name: 'Class-Scoped Contest',
          paths: [path.id],
          classes: [cls.id],
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 86400000).toISOString(),
        },
      })

      expect(contest.classes).toBeDefined()

      await payload.delete({ collection: 'contests', id: contest.id })
      await payload.delete({ collection: 'classes', id: cls.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })
  })
})
