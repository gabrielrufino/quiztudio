import { describe, expect, it } from 'vitest'
import { isAdmin } from '@/access/isAdmin'

const makeArgs = (user: any) => ({ req: { user } }) as any

describe(isAdmin.name, () => {
  it('returns false when user is null', () => {
    expect(isAdmin(makeArgs(null))).toBe(false)
  })

  it('returns false when user collection is not "users"', () => {
    expect(isAdmin(makeArgs({ collection: 'learners', role: 'admin' }))).toBe(false)
  })

  it('returns true for admin role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'admin' }))).toBe(true)
  })

  it('returns false for author role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'author' }))).toBe(false)
  })

  it('returns false for bot role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'bot' }))).toBe(false)
  })
})
