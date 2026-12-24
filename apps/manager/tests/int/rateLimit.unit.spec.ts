import { describe, it, expect, beforeEach } from 'vitest'
import { rateLimit, getClientIP, resetRateLimitStore } from '@/lib/rateLimit'

describe('rateLimit', () => {
  beforeEach(() => {
    resetRateLimitStore()
  })

  it('allows requests within the limit', () => {
    const key = 'test:allow:1'
    expect(rateLimit(key, 5, 60)).toBeNull()
    expect(rateLimit(key, 5, 60)).toBeNull()
    expect(rateLimit(key, 5, 60)).toBeNull()
  })

  it('blocks requests after exceeding the limit', () => {
    const key = 'test:block:1'
    for (let i = 0; i < 5; i++) {
      expect(rateLimit(key, 5, 60)).toBeNull()
    }
    const result = rateLimit(key, 5, 60)
    expect(result).not.toBeNull()
    expect(result?.retryAfter).toBeGreaterThan(0)
    expect(result?.retryAfter).toBeLessThanOrEqual(60)
  })

  it('uses separate counters for different keys', () => {
    const key1 = 'test:separate:1'
    const key2 = 'test:separate:2'

    for (let i = 0; i < 5; i++) {
      expect(rateLimit(key1, 5, 60)).toBeNull()
    }
    expect(rateLimit(key1, 5, 60)).not.toBeNull()
    expect(rateLimit(key2, 5, 60)).toBeNull()
  })

  it('allows requests again after the window expires', () => {
    const key = 'test:expiry:1'
    // Use a 0-second window so the entry is immediately expired
    for (let i = 0; i < 5; i++) {
      expect(rateLimit(key, 5, 0)).toBeNull()
    }
    // The window has passed; this should create a new entry and succeed
    expect(rateLimit(key, 5, 60)).toBeNull()
  })
})

describe('resetRateLimitStore', () => {
  it('clears all counters so the same key can make new requests', () => {
    const key = 'test:reset:1'
    for (let i = 0; i < 5; i++) {
      rateLimit(key, 5, 60)
    }
    expect(rateLimit(key, 5, 60)).not.toBeNull()

    resetRateLimitStore()

    expect(rateLimit(key, 5, 60)).toBeNull()
  })
})

describe('getClientIP', () => {
  it('prefers req.ip over x-forwarded-for', () => {
    const req = {
      ip: '192.168.1.1',
      headers: {
        'x-forwarded-for': '203.0.113.195, 70.41.3.18',
      },
    }
    expect(getClientIP(req)).toBe('192.168.1.1')
  })

  it('extracts IP from x-forwarded-for when req.ip is absent', () => {
    const req = {
      headers: {
        'x-forwarded-for': '203.0.113.195, 70.41.3.18',
      },
    }
    expect(getClientIP(req)).toBe('203.0.113.195')
  })

  it('falls back to connection.remoteAddress when no other IP source', () => {
    const req = {
      headers: {},
      connection: { remoteAddress: '10.0.0.5' },
    }
    expect(getClientIP(req)).toBe('10.0.0.5')
  })

  it('returns "unknown" when no IP can be determined', () => {
    const req = {
      headers: {},
    }
    expect(getClientIP(req)).toBe('unknown')
  })
})
