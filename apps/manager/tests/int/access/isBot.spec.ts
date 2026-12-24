import { describe, expect, it } from 'vitest'
import { isBot } from '@/access/isBot'

const makeArgs = (user: any) => ({ req: { user } }) as any

describe(isBot.name, () => {
  it('returns false when user is null', () => {
    expect(isBot(makeArgs(null))).toBe(false)
  })

  it('returns false when user collection is not "users"', () => {
    expect(isBot(makeArgs({ collection: 'students', role: 'bot' }))).toBe(false)
  })

  it('returns true for bot role', () => {
    expect(isBot(makeArgs({ collection: 'users', role: 'bot' }))).toBe(true)
  })

  it('returns false for admin role', () => {
    expect(isBot(makeArgs({ collection: 'users', role: 'admin' }))).toBe(false)
  })

  it('returns false for teacher role', () => {
    expect(isBot(makeArgs({ collection: 'users', role: 'teacher' }))).toBe(false)
  })

  it('returns false for coordinator role', () => {
    expect(isBot(makeArgs({ collection: 'users', role: 'coordinator' }))).toBe(false)
  })
})
