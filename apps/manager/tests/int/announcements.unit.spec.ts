import { describe, it, expect, vi } from 'vitest'
import { Announcements } from '@/collections/Announcements'

describe('Announcements collection', () => {
  describe('canReadAnnouncements', () => {
    const accessFn = (Announcements.access as any).read

    it('returns false when user is null', () => {
      const result = accessFn({ req: { user: null } })
      expect(result).toBe(false)
    })

    it('returns false when user collection is not "users"', () => {
      const result = accessFn({ req: { user: { collection: 'learners' } } })
      expect(result).toBe(false)
    })

    it('returns true for admin role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'admin' } } })
      expect(result).toBe(true)
    })

    it('returns where clause for author role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'author', id: 'u1' } } })
      expect(result).toEqual({ author: { equals: 'u1' } })
    })

    it('returns false for student role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'student' } } })
      expect(result).toBe(false)
    })
  })

  describe('canCreateAnnouncement', () => {
    const accessFn = (Announcements.access as any).create

    it('returns false when user is null', () => {
      const result = accessFn({ req: { user: null } })
      expect(result).toBe(false)
    })

    it('returns false when user collection is not "users"', () => {
      const result = accessFn({ req: { user: { collection: 'learners', role: 'admin' } } })
      expect(result).toBe(false)
    })

    it('returns true for admin role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'admin' } } })
      expect(result).toBe(true)
    })

    it('returns true for author role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'author' } } })
      expect(result).toBe(true)
    })

    it('returns false for student role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'student' } } })
      expect(result).toBe(false)
    })

    it('returns false for bot role', () => {
      const result = accessFn({ req: { user: { collection: 'users', role: 'bot' } } })
      expect(result).toBe(false)
    })
  })

  describe('canUpdateAnnouncement', () => {
    const accessFn = (Announcements.access as any).update

    it('returns false when user is null', async () => {
      const result = await accessFn({ req: { user: null, payload: {} }, data: {} })
      expect(result).toBe(false)
    })

    it('returns false for student role', async () => {
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'student' }, payload: {} },
        data: {},
      })
      expect(result).toBe(false)
    })

    it('returns false for bot user trying to update non-bot fields', async () => {
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'bot' }, payload: {} },
        data: { title: 'New Title' },
        id: 'a1',
      })
      expect(result).toBe(false)
    })

    it('returns true for admin when announcement is pending', async () => {
      const payloadMock = {
        findByID: vi.fn().mockResolvedValue({ status: 'pending' }),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin', id: 'admin-1' }, payload: payloadMock },
        data: { title: 'New Title' },
        id: 'a1',
      })
      expect(result).toBe(true)
    })

    it('returns false when announcement is not pending', async () => {
      const payloadMock = {
        findByID: vi.fn().mockResolvedValue({ status: 'sent' }),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin', id: 'admin-1' }, payload: payloadMock },
        data: { title: 'New Title' },
        id: 'a1',
      })
      expect(result).toBe(false)
    })

    it('returns false when findByID throws', async () => {
      const payloadMock = {
        findByID: vi.fn().mockRejectedValue(new Error('Not found')),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin', id: 'admin-1' }, payload: payloadMock },
        data: {},
        id: 'a1',
      })
      expect(result).toBe(false)
    })

    it('returns true for bot updating only allowed fields', async () => {
      const payloadMock = {
        findByID: vi.fn().mockResolvedValue({ status: 'pending' }),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'bot' }, payload: payloadMock },
        data: { status: 'sent', sentAt: '2026-01-01' },
        id: 'a1',
      })
      expect(result).toBe(true)
    })

    it('returns true when no id is provided (create) for non-bot user', async () => {
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin', id: 'admin-1' }, payload: {} },
        data: { title: 'Test' },
      })
      expect(result).toBe(!false) // truthy
    })
  })

  describe('canDeleteAnnouncement', () => {
    const accessFn = (Announcements.access as any).delete

    it('returns false when user is null', async () => {
      const result = await accessFn({ req: { user: null, payload: {} } })
      expect(result).toBe(false)
    })

    it('returns false for non-admin users', async () => {
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'author' }, payload: {} },
      })
      expect(result).toBe(false)
    })

    it('returns true for admin without id (delete check)', async () => {
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin' }, payload: {} },
      })
      expect(result).toBe(true)
    })

    it('returns true for admin when announcement is pending', async () => {
      const payloadMock = {
        findByID: vi.fn().mockResolvedValue({ status: 'pending' }),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin' }, payload: payloadMock },
        id: 'a1',
      })
      expect(result).toBe(true)
    })

    it('returns false when announcement is not pending', async () => {
      const payloadMock = {
        findByID: vi.fn().mockResolvedValue({ status: 'sent' }),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin' }, payload: payloadMock },
        id: 'a1',
      })
      expect(result).toBe(false)
    })

    it('returns false when findByID throws', async () => {
      const payloadMock = {
        findByID: vi.fn().mockRejectedValue(new Error('Not found')),
      }
      const result = await accessFn({
        req: { user: { collection: 'users', role: 'admin' }, payload: payloadMock },
        id: 'a1',
      })
      expect(result).toBe(false)
    })
  })

  describe('scheduledAt field validation', () => {
    const scheduledAtField = (Announcements.fields.find((f: any) => f.name === 'scheduledAt') as any)
    const validate = scheduledAtField.validate

    it('returns error when value is empty', () => {
      expect(validate(null, { operation: 'create' })).toBe('Scheduled date is required.')
    })

    it('returns error when scheduled date is in the past', () => {
      const pastDate = new Date('2020-01-01').toISOString()
      expect(validate(pastDate, { operation: 'create' })).toBe(
        'Scheduled date must be in the future.',
      )
    })

    it('returns true when scheduled date is in the future', () => {
      const futureDate = new Date(Date.now() + 86400000 * 7).toISOString()
      expect(validate(futureDate, { operation: 'create' })).toBe(true)
    })

    it('returns true when updating with same value', () => {
      const pastDate = new Date('2020-01-01').toISOString()
      expect(validate(pastDate, { operation: 'update', previousValue: pastDate })).toBe(true)
    })

    it('returns error when updating with different past value', () => {
      const oldDate = new Date('2020-01-01').toISOString()
      const newDate = new Date('2021-01-01').toISOString()
      expect(validate(newDate, { operation: 'update', previousValue: oldDate })).toBe(
        'Scheduled date must be in the future.',
      )
    })
  })

  describe('beforeChange hook', () => {
    const beforeChangeHook = (Announcements.hooks?.beforeChange as any)?.[0]

    it('sets author on create operation', async () => {
      const data: any = { title: 'Test' }
      const result = await beforeChangeHook({
        data,
        req: { user: { id: 'user-1' } },
        operation: 'create',
      })
      expect(result.author).toBe('user-1')
    })

    it('does not set author on update operation', async () => {
      const data: any = { title: 'Updated' }
      const result = await beforeChangeHook({
        data,
        req: { user: { id: 'user-1' } },
        operation: 'update',
      })
      expect(result.author).toBeUndefined()
    })
  })
})
