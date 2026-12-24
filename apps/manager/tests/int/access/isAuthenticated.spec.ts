import { describe, expect, it } from 'vitest'
import { isAuthenticated } from '@/access/isAuthenticated'

const makeArgs = (user: any) => ({ req: { user } }) as any

describe(isAuthenticated.name, () => {
  it('returns false when user is null', () => {
    expect(isAuthenticated(makeArgs(null))).toBe(false)
  })

  it('returns false when user is undefined', () => {
    expect(isAuthenticated(makeArgs(undefined))).toBe(false)
  })

  it('returns true when user exists', () => {
    expect(isAuthenticated(makeArgs({ collection: 'users', role: 'teacher' }))).toBe(true)
  })

  it('returns true for any authenticated user regardless of role', () => {
    for (const role of ['admin', 'coordinator', 'teacher', 'bot', 'student']) {
      expect(isAuthenticated(makeArgs({ collection: 'users', role }))).toBe(true)
    }
  })
})
