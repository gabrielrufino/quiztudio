import { describe, expect, it } from 'vitest'
import { isAdmin } from '@/access/isAdmin'

const makeArgs = (user: any) => ({ req: { user } }) as any

describe(isAdmin.name, () => {
  it('returns false when user is null', () => {
    expect(isAdmin(makeArgs(null))).toBe(false)
  })

  it('returns false when user collection is not "users"', () => {
    expect(isAdmin(makeArgs({ collection: 'students', role: 'admin' }))).toBe(false)
  })

  it('returns true for admin role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'admin' }))).toBe(true)
  })

  it('returns false for coordinator role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'coordinator' }))).toBe(false)
  })

  it('returns false for teacher role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'teacher' }))).toBe(false)
  })

  it('returns false for bot role', () => {
    expect(isAdmin(makeArgs({ collection: 'users', role: 'bot' }))).toBe(false)
  })
})
