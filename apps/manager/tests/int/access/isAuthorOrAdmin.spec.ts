import { describe, expect, it, vi } from 'vitest'
import { isAuthorOrAdmin } from '@/access/isAuthorOrAdmin'

const makePayload = (overrides: Partial<{ findByID: any }> = {}) => ({
  findByID: vi.fn(
    overrides.findByID ??
      (async () => {
        throw new Error('not found')
      }),
  ),
})

const makeArgs = (user: any, payload: any, id?: string) => ({ req: { user, payload }, id }) as any

describe(isAuthorOrAdmin.name, () => {
  it('returns false when user is null', async () => {
    const payload = makePayload()
    expect(await isAuthorOrAdmin(makeArgs(null, payload, 'doc1'))).toBe(false)
  })

  it('returns false when user collection is not "users"', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdmin(makeArgs({ collection: 'learners', role: 'admin' }, payload, 'doc1')),
    ).toBe(false)
  })

  it('returns true for admin role', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdmin(makeArgs({ collection: 'users', role: 'admin' }, payload, 'doc1')),
    ).toBe(true)
  })

  it('returns true for admin role without id', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdmin(makeArgs({ collection: 'users', role: 'admin' }, payload)),
    ).toBe(true)
  })

  it('returns false for bot role', async () => {
    const payload = makePayload()
    expect(
      await isAuthorOrAdmin(makeArgs({ collection: 'users', role: 'bot' }, payload, 'doc1')),
    ).toBe(false)
  })

  describe('author role', () => {
    it('returns true when author matches user id (string)', async () => {
      const payload = makePayload({ findByID: async () => ({ author: 'u1' }) })
      expect(
        await isAuthorOrAdmin(makeArgs({ collection: 'users', id: 'u1', role: 'author' }, payload, 'doc1')),
      ).toBe(true)
    })

    it('returns false when author does not match (string)', async () => {
      const payload = makePayload({ findByID: async () => ({ author: 'u2' }) })
      expect(
        await isAuthorOrAdmin(makeArgs({ collection: 'users', id: 'u1', role: 'author' }, payload, 'doc1')),
      ).toBe(false)
    })

    it('returns true when author is object with matching id', async () => {
      const payload = makePayload({ findByID: async () => ({ author: { id: 'u1' } }) })
      expect(
        await isAuthorOrAdmin(makeArgs({ collection: 'users', id: 'u1', role: 'author' }, payload, 'doc1')),
      ).toBe(true)
    })

    it('returns false when author object id does not match', async () => {
      const payload = makePayload({ findByID: async () => ({ author: { id: 'u2' } }) })
      expect(
        await isAuthorOrAdmin(makeArgs({ collection: 'users', id: 'u1', role: 'author' }, payload, 'doc1')),
      ).toBe(false)
    })

    it('returns true for author role without id (create)', async () => {
      const payload = makePayload()
      expect(
        await isAuthorOrAdmin(makeArgs({ collection: 'users', id: 'u1', role: 'author' }, payload)),
      ).toBe(true)
    })

    it('returns true when findByID throws', async () => {
      const payload = makePayload({
        findByID: async () => {
          throw new Error('boom')
        },
      })
      expect(
        await isAuthorOrAdmin(makeArgs({ collection: 'users', id: 'u1', role: 'author' }, payload, 'doc1')),
      ).toBe(true)
    })
  })
})
