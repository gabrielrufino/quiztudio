import { describe, expect, it } from 'vitest'
import { isAdminOrCoordinator } from '@/access/isAdminOrCoordinator'

const makeArgs = (user: any) => ({ req: { user } }) as any

describe(isAdminOrCoordinator.name, () => {
  it('returns false when user is null', () => {
    expect(isAdminOrCoordinator(makeArgs(null))).toBe(false)
  })

  it('returns false when user collection is not "users"', () => {
    expect(isAdminOrCoordinator(makeArgs({ collection: 'students', role: 'admin' }))).toBe(false)
  })

  it('returns true for admin role', () => {
    expect(isAdminOrCoordinator(makeArgs({ collection: 'users', role: 'admin' }))).toBe(true)
  })

  it('returns true for coordinator role', () => {
    expect(isAdminOrCoordinator(makeArgs({ collection: 'users', role: 'coordinator' }))).toBe(true)
  })

  it('returns false for teacher role', () => {
    expect(isAdminOrCoordinator(makeArgs({ collection: 'users', role: 'teacher' }))).toBe(false)
  })

  it('returns false for bot role', () => {
    expect(isAdminOrCoordinator(makeArgs({ collection: 'users', role: 'bot' }))).toBe(false)
  })
})
