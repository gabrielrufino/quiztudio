import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import { onboardingHandler } from '@/handlers/students/onboarding'
import { resetRateLimitStore } from '@/lib/rateLimit'

const FUTURE = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
const PAST = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

function makeRequest(body: object, ip: string, payload: object) {
  return {
    json: async () => body,
    payload,
    headers: { 'x-forwarded-for': ip },
  } as any
}

describe(onboardingHandler.name, () => {
  beforeAll(() => {
    process.env.INVITE_CODE_SECRET = 'test-secret'
  })

  beforeEach(() => {
    vi.clearAllMocks()
    resetRateLimitStore()
  })

  it('returns 400 when request body fails validation', async () => {
    const response = await onboardingHandler(makeRequest({}, '192.168.1.1', {}))
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Invalid data.')
  })

  it('returns 400 when telegramId is not a positive number', async () => {
    const response = await onboardingHandler(
      makeRequest({ code: 'K7QM2XRT', telegramId: 'abc' }, '192.168.1.2', {}),
    )
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Invalid Telegram ID.')
  })

  it('returns 401 when no student has this invite code', async () => {
    const payload = { find: vi.fn().mockResolvedValueOnce({ docs: [] }) }

    const response = await onboardingHandler(
      makeRequest({ code: 'WRONG', telegramId: 12345678 }, '192.168.1.3', payload),
    )
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Invalid invite code.' })
  })

  it('returns 401 when the invite code is expired', async () => {
    const payload = {
      find: vi.fn().mockResolvedValueOnce({
        docs: [{ id: 's1', inviteCodeExpiresAt: PAST, inviteCodeUsedAt: null, classes: [] }],
      }),
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'K7QM2XRT', telegramId: 12345678 }, '192.168.1.4', payload),
    )

    expect(response.status).toBe(401)
    expect((await response.json()).error).toBe('Invalid invite code.')
  })

  it('returns 401 when the invite code was already used', async () => {
    const payload = {
      find: vi.fn().mockResolvedValueOnce({
        docs: [
          {
            id: 's1',
            inviteCodeExpiresAt: FUTURE,
            inviteCodeUsedAt: PAST,
            classes: [],
          },
        ],
      }),
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'K7QM2XRT', telegramId: 12345678 }, '192.168.1.5', payload),
    )

    expect(response.status).toBe(401)
  })

  it('returns 409 when the Telegram ID is already linked to another student', async () => {
    const payload = {
      find: vi
        .fn()
        .mockResolvedValueOnce({
          docs: [{ id: 's1', inviteCodeExpiresAt: FUTURE, inviteCodeUsedAt: null, classes: [] }],
        })
        .mockResolvedValueOnce({ docs: [{ id: 's2' }] }),
      update: vi.fn(),
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'K7QM2XRT', telegramId: 99999999, confirm: true }, '192.168.1.6', payload),
    )
    const data = await response.json()

    expect(response.status).toBe(409)
    expect(data.error).toBe('This Telegram ID is already linked to another account.')
    expect(payload.update).not.toHaveBeenCalled()
  })

  it('returns the student name and classes without linking when confirm is not set', async () => {
    const payload = {
      find: vi
        .fn()
        .mockResolvedValueOnce({
          docs: [
            {
              id: 's1',
              displayName: 'Ana',
              fullName: 'Ana Carolina Costa',
              inviteCodeExpiresAt: FUTURE,
              inviteCodeUsedAt: null,
              classes: [{ id: 'c1', name: 'Turma A' }],
            },
          ],
        })
        .mockResolvedValueOnce({ docs: [] }),
      update: vi.fn(),
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'K7QM2XRT', telegramId: 12345678 }, '192.168.1.7', payload),
    )
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual({
      success: true,
      requiresConfirmation: true,
      student: {
        displayName: 'Ana',
        fullName: 'Ana Carolina Costa',
        classNames: ['Turma A'],
      },
    })
    expect(payload.update).not.toHaveBeenCalled()
  })

  it('links the telegram account and invalidates the code when confirmed', async () => {
    const payload = {
      find: vi
        .fn()
        .mockResolvedValueOnce({
          docs: [{ id: 's1', inviteCodeExpiresAt: FUTURE, inviteCodeUsedAt: null, classes: [] }],
        })
        .mockResolvedValueOnce({ docs: [] }),
      update: vi.fn().mockResolvedValue({ id: 's1' }),
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'k7qm-2xrt', telegramId: 12345678, confirm: true }, '192.168.1.8', payload),
    )
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.success).toBe(true)
    expect(payload.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'students',
        id: 's1',
        data: expect.objectContaining({
          telegramId: 12345678,
          inviteCodeHash: null,
          inviteCodeExpiresAt: null,
        }),
      }),
    )
  })

  it('returns 429 after 5 attempts from the same Telegram account', async () => {
    const payload = { find: vi.fn().mockResolvedValue({ docs: [] }) }

    for (let i = 0; i < 5; i++) {
      await onboardingHandler(makeRequest({ code: 'WRONG', telegramId: 55555555 }, `10.1.0.${i}`, payload))
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'WRONG', telegramId: 55555555 }, '10.1.0.99', payload),
    )
    const data = await response.json()

    expect(response.status).toBe(429)
    expect(data.error).toBe('Too many attempts. Please try again later.')
  })

  it('does not limit different Telegram accounts sharing the same IP', async () => {
    const payload = { find: vi.fn().mockResolvedValue({ docs: [] }) }

    for (let i = 0; i < 6; i++) {
      const response = await onboardingHandler(
        makeRequest({ code: 'WRONG', telegramId: 70000000 + i }, '10.0.0.99', payload),
      )
      expect(response.status).toBe(401)
    }
  })

  it('returns 409 when another student links the Telegram ID during confirmation', async () => {
    const payload = {
      find: vi
        .fn()
        .mockResolvedValueOnce({
          docs: [{ id: 's1', inviteCodeExpiresAt: FUTURE, inviteCodeUsedAt: null, classes: [] }],
        })
        .mockResolvedValueOnce({ docs: [] })
        .mockResolvedValueOnce({ docs: [{ id: 's2' }] }),
      update: vi.fn().mockRejectedValue(new Error('duplicate key')),
    }

    const response = await onboardingHandler(
      makeRequest({ code: 'K7QM2XRT', telegramId: 88888888, confirm: true }, '192.168.1.9', payload),
    )

    expect(response.status).toBe(409)
  })

  it('returns 500 on unexpected error', async () => {
    const request = {
      json: async () => {
        throw new Error('Unexpected error')
      },
      payload: {},
      headers: { 'x-forwarded-for': '192.168.100.1' },
    } as any

    const response = await onboardingHandler(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Internal error.')
  })
})
