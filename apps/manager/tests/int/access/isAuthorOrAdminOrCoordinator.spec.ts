import { describe, expect, it, vi } from 'vitest'
import { isAuthorOrAdminOrCoordinator } from '@/access/isAuthorOrAdminOrCoordinator'

const makePayload = (findByIDImpl?: (args: any) => any) => ({
  findByID: vi.fn(
    findByIDImpl ??
      (async () => {
        throw new Error('not found')
      }),
  ),
})

const makeArgs = (user: any, payload: any, id?: string) => ({ req: { user, payload }, id }) as any

describe(isAuthorOrAdminOrCoordinator.name, () => {
  it('returns false when user is null', async () => {
    const payload = makePayload()
    expect(await isAuthorOrAdminOrCoordinator(makeArgs(null, payload, 'q1'))).toBe(false)
  })

  it('returns false when user collection is not "users"', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdminOrCoordinator(
        makeArgs({ collection: 'students', role: 'admin' }, payload, 'q1'),
      ),
    ).toBe(false)
  })

  it('returns true for admin role', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdminOrCoordinator(
        makeArgs({ collection: 'users', role: 'admin' }, payload, 'q1'),
      ),
    ).toBe(true)
  })

  it('returns true for coordinator role', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdminOrCoordinator(
        makeArgs({ collection: 'users', role: 'coordinator' }, payload, 'q1'),
      ),
    ).toBe(true)
  })

  it('returns false for non-teacher, non-admin, non-coordinator role', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdminOrCoordinator(
        makeArgs({ collection: 'users', role: 'bot' }, payload, 'q1'),
      ),
    ).toBe(false)
  })

  describe('teacher role with no id (create)', () => {
    it('returns true', async () => {
      const payload = makePayload()
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload),
        ),
      ).toBe(true)
      expect(payload.findByID).not.toHaveBeenCalled()
    })
  })

  describe('teacher role with id', () => {
    it('returns true when author matches user id (string)', async () => {
      const payload = makePayload(async () => ({ author: 'u1' }))
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        ),
      ).toBe(true)
    })

    it('returns false when author does not match (string)', async () => {
      const payload = makePayload(async () => ({ author: 'u2' }))
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        ),
      ).toBe(false)
    })

    it('returns true when author is object with matching id', async () => {
      const payload = makePayload(async () => ({ author: { id: 'u1' } }))
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        ),
      ).toBe(true)
    })

    it('returns false when author object id does not match', async () => {
      const payload = makePayload(async () => ({ author: { id: 'u2' } }))
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        ),
      ).toBe(false)
    })

    it('returns true when document is not found in any collection', async () => {
      const payload = makePayload()
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'missing'),
        ),
      ).toBe(true)
    })

    it('returns false when author field is missing/undefined', async () => {
      const payload = makePayload(async () => ({}))
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        ),
      ).toBe(false)
    })

    it('finds document in questions collection', async () => {
      const payload = makePayload(async ({ collection }: any) => {
        if (collection === 'questions') return { author: 'u1' }
        throw new Error('not found')
      })
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        ),
      ).toBe(true)
      expect(payload.findByID).toHaveBeenCalledWith({ collection: 'questions', id: 'q1', depth: 0 })
    })

    it('falls back to paths collection when not found in questions', async () => {
      const payload = makePayload(async ({ collection }: any) => {
        if (collection === 'paths') return { author: 'u1' }
        throw new Error('not found')
      })
      expect(
        await isAuthorOrAdminOrCoordinator(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'p1'),
        ),
      ).toBe(true)
      expect(payload.findByID).toHaveBeenCalledWith({ collection: 'paths', id: 'p1', depth: 0 })
    })
  })
})
