import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateEngagement } from './engagement'

describe('calculateEngagement', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-15T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should start a new streak on first answer', () => {
    const result = calculateEngagement({
      currentStreak: 0,
      lastActiveDate: null,
    })

    expect(result.streak).toBe(1)
  })

  it('should increment streak when answering the next day', () => {
    const result = calculateEngagement({
      currentStreak: 5,
      lastActiveDate: '2026-01-14T00:00:00.000Z',
    })

    expect(result.streak).toBe(6)
  })

  it('should not increment streak when answering the same day', () => {
    const result = calculateEngagement({
      currentStreak: 5,
      lastActiveDate: '2026-01-15T08:00:00.000Z',
    })

    expect(result.streak).toBe(5)
  })

  it('should reset streak when gap is more than one day', () => {
    const result = calculateEngagement({
      currentStreak: 5,
      lastActiveDate: '2026-01-12T00:00:00.000Z',
    })

    expect(result.streak).toBe(1)
  })

  it('should update lastActiveDate to today', () => {
    const result = calculateEngagement({
      currentStreak: 0,
      lastActiveDate: null,
    })

    expect(result.lastActiveDate).toBe('2026-01-15T00:00:00.000Z')
  })

  describe('with a negative UTC offset timezone', () => {
    const timezone = 'America/Sao_Paulo'

    it('should continue streak when last active yesterday', () => {
      const result = calculateEngagement({
        currentStreak: 5,
        lastActiveDate: '2026-01-14T00:00:00.000Z',
        timezone,
      })

      expect(result.streak).toBe(6)
    })

    it('should not increment streak when answering again the same day', () => {
      const result = calculateEngagement({
        currentStreak: 5,
        lastActiveDate: '2026-01-15T00:00:00.000Z',
        timezone,
      })

      expect(result.streak).toBe(5)
    })

    it('should store lastActiveDate as the local day at UTC midnight', () => {
      const result = calculateEngagement({
        currentStreak: 0,
        lastActiveDate: null,
        timezone,
      })

      expect(result.lastActiveDate).toBe('2026-01-15T00:00:00.000Z')
    })
  })
})
