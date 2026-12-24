import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  formatInviteCode,
  generateInviteCode,
  getInviteCodeExpiry,
  hashInviteCode,
  normalizeInviteCode,
} from '@/lib/inviteCode'

const ALLOWED = /^[0-9A-HJKMNP-TV-Z]{8}$/

describe('inviteCode', () => {
  const originalSecret = process.env.INVITE_CODE_SECRET

  beforeEach(() => {
    process.env.INVITE_CODE_SECRET = 'test-secret'
  })

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.INVITE_CODE_SECRET
    }
    else {
      process.env.INVITE_CODE_SECRET = originalSecret
    }
  })

  describe(generateInviteCode.name, () => {
    it('returns 8 characters from the Crockford alphabet', () => {
      for (let i = 0; i < 50; i++) {
        expect(generateInviteCode()).toMatch(ALLOWED)
      }
    })

    it('does not repeat across generations', () => {
      const codes = new Set(Array.from({ length: 200 }, () => generateInviteCode()))
      expect(codes.size).toBe(200)
    })
  })

  describe(formatInviteCode.name, () => {
    it('groups the code in two halves separated by a hyphen', () => {
      expect(formatInviteCode('K7QM2XRT')).toBe('K7QM-2XRT')
    })
  })

  describe(normalizeInviteCode.name, () => {
    it('ignores case, hyphens and spaces', () => {
      expect(normalizeInviteCode(' k7qm-2xrt ')).toBe('K7QM2XRT')
    })

    it('maps look-alike characters to digits', () => {
      expect(normalizeInviteCode('O0IL1')).toBe('00111')
    })
  })

  describe(hashInviteCode.name, () => {
    it('produces the same hash for equivalent inputs', () => {
      expect(hashInviteCode('K7QM-2XRT')).toBe(hashInviteCode('k7qm2xrt'))
    })

    it('produces different hashes for different codes', () => {
      expect(hashInviteCode('K7QM2XRT')).not.toBe(hashInviteCode('K7QM2XRV'))
    })

    it('depends on the secret', () => {
      const withFirst = hashInviteCode('K7QM2XRT')
      process.env.INVITE_CODE_SECRET = 'another-secret'
      expect(hashInviteCode('K7QM2XRT')).not.toBe(withFirst)
    })

    it('throws when the secret is missing', () => {
      delete process.env.INVITE_CODE_SECRET
      expect(() => hashInviteCode('K7QM2XRT')).toThrow('INVITE_CODE_SECRET is not set.')
    })
  })

  describe(getInviteCodeExpiry.name, () => {
    it('expires 30 days after the given date', () => {
      const now = new Date('2026-11-05T00:00:00Z')
      const expiry = getInviteCodeExpiry(now)
      expect(expiry.getTime() - now.getTime()).toBe(30 * 24 * 60 * 60 * 1000)
    })
  })
})
