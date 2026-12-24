import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('Classes Collection', () => {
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

  describe('Class CRUD', () => {
    it('creates a class with basic info', async () => {
      const testUsersRes = await payload.find({
        collection: 'users',
        where: {},
        limit: 1,
      })

      let teacherId = undefined
      if (testUsersRes.docs.length > 0) {
        teacherId = testUsersRes.docs[0].id
      }

      const cls = await payload.create({
        collection: 'classes',
        data: {
          name: 'Test Class Basic',
          description: 'A test class',
          teacher: teacherId,
        },
      })

      expect(cls).toBeDefined()
      expect(cls.id).toBeDefined()
      expect(cls.name).toBe('Test Class Basic')
      expect(cls.description).toBe('A test class')

      await payload.delete({ collection: 'classes', id: cls.id })
    })

    it('creates a class without optional fields', async () => {
      const testUsersRes = await payload.find({
        collection: 'users',
        where: {},
        limit: 1,
      })

      let teacherId = undefined
      if (testUsersRes.docs.length > 0) {
        teacherId = testUsersRes.docs[0].id
      }

      const cls = await payload.create({
        collection: 'classes',
        data: {
          name: 'Minimal Class',
          teacher: teacherId,
        },
      })

      expect(cls).toBeDefined()
      expect(cls.name).toBe('Minimal Class')

      await payload.delete({ collection: 'classes', id: cls.id })
    })

    it('updates a class correctly', async () => {
      const testUsersRes = await payload.find({
        collection: 'users',
        where: {},
        limit: 1,
      })

      let teacherId = undefined
      if (testUsersRes.docs.length > 0) {
        teacherId = testUsersRes.docs[0].id
      }

      const created = await payload.create({
        collection: 'classes',
        data: {
          name: 'Original Class Name',
          description: 'Original description',
          teacher: teacherId,
        },
      })

      const updated = await payload.update({
        collection: 'classes',
        id: created.id,
        data: {
          name: 'Updated Class Name',
          description: 'Updated description',
        },
      })

      expect(updated.name).toBe('Updated Class Name')
      expect(updated.description).toBe('Updated description')

      await payload.delete({ collection: 'classes', id: created.id })
    })

    it('deletes a class successfully', async () => {
      const testUsersRes = await payload.find({
        collection: 'users',
        where: {},
        limit: 1,
      })

      let teacherId = undefined
      if (testUsersRes.docs.length > 0) {
        teacherId = testUsersRes.docs[0].id
      }

      const created = await payload.create({
        collection: 'classes',
        data: {
          name: 'Delete Me',
          teacher: teacherId,
        },
      })

      await payload.delete({ collection: 'classes', id: created.id })

      const findResult = await payload.find({
        collection: 'classes',
        where: { id: { equals: created.id } },
      })
      expect(findResult.totalDocs).toBe(0)
    })

    it('joins multiple students to a class', async () => {
      // Create student 1
      const student1 = await payload.create({
        collection: 'students',
        data: {
          displayName: 'Join Student 1',
          fullName: 'Join Student One',
          email: 'join-s1@payloadcms.com',
        },
      })

      // Create student 2
      const student2 = await payload.create({
        collection: 'students',
        data: {
          displayName: 'Join Student 2',
          fullName: 'Join Student Two',
          email: 'join-s2@payloadcms.com',
        },
      })

      // Create class
      const cls = await payload.create({
        collection: 'classes',
        data: {
          name: 'Multi-Student Class',
        },
      })

      // Update class to add both students
      await payload.update({
        collection: 'classes',
        id: cls.id,
        data: {
          students: [student1.id, student2.id],
        },
      })

      // Verify students were added (query without populating)
      const updatedClass = await payload.findByID({
        collection: 'classes',
        id: cls.id,
        depth: 0,
      })

      const studentIds = ((updatedClass.students as string[]) || []).map(String)
      expect(studentIds).toContain(student1.id)
      expect(studentIds).toContain(student2.id)

      // Cleanup
      await payload.delete({ collection: 'classes', id: cls.id })
      await payload.delete({ collection: 'students', id: student1.id })
      await payload.delete({ collection: 'students', id: student2.id })
    })

    it('supports relationship with paths', async () => {
      // Create a path first
      const path = await payload.create({
        collection: 'paths',
        data: {
          title: 'Test Path',
          description: 'Test path description',
          isActive: true,
        },
      })

      const cls = await payload.create({
        collection: 'classes',
        data: {
          name: 'Path Relationship Class',
          paths: [path.id],
        },
      })

      const updated = await payload.findByID({
        collection: 'classes',
        id: cls.id,
        depth: 0,
      })

      const pathIds = ((updated.paths as string[]) || []).map(String)
      expect(pathIds).toContain(path.id)

      await payload.delete({ collection: 'classes', id: cls.id })
      await payload.delete({ collection: 'paths', id: path.id })
    })

    // Skipped: payload.update() on Student/Class requires req.user auth context
    // that isn't available in integration tests using direct Payload API
    it('queries classes by teacher ID', async () => {
      const testUsersRes = await payload.find({
        collection: 'users',
        where: {},
        limit: 1,
      })

      if (testUsersRes.docs.length === 0) return

      const teacherId = testUsersRes.docs[0].id

      await payload.create({
        collection: 'classes',
        data: {
          name: 'Teacher Query Class',
          teacher: teacherId,
        },
      })

      const result = await payload.find({
        collection: 'classes',
        where: { teacher: { equals: teacherId } },
      })

      expect(result.totalDocs).toBeGreaterThan(0)

      // Cleanup
      for (const doc of result.docs) {
        await payload.delete({ collection: 'classes', id: doc.id })
      }
    })
  })
})
