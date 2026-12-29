import { describe, it, expect, vi, beforeEach } from 'vitest'
import { registerHandler } from '@/handlers/learners/register'

// Mock the rateLimit module
vi.mock('@/lib/rateLimit', () => ({
  rateLimit: vi.fn().mockReturnValue(false),
}))

describe(registerHandler.name, () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    // Reset rateLimit mock to default (not limited)
    const { rateLimit } = vi.mocked(await import('@/lib/rateLimit'))
    rateLimit.mockReturnValue(false)
  })

  it('returns 400 when telegramId is missing', async () => {
    const request = {
      json: vi.fn().mockResolvedValue({ displayName: 'Alice' }),
      payload: {
        find: vi.fn(),
        create: vi.fn(),
      },
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'telegramId is required.' })
  })

  it('returns 400 when telegramId is invalid (not a number)', async () => {
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 'abc', displayName: 'Alice' }),
      payload: {
        find: vi.fn(),
        create: vi.fn(),
      },
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'Invalid Telegram ID.' })
  })

  it('returns 400 when telegramId is negative', async () => {
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: -123, displayName: 'Alice' }),
      payload: {
        find: vi.fn(),
        create: vi.fn(),
      },
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'Invalid Telegram ID.' })
  })

  it('returns 400 when telegramId is zero (treated as missing)', async () => {
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 0, displayName: 'Alice' }),
      payload: {
        find: vi.fn(),
        create: vi.fn(),
      },
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'telegramId is required.' }) // 0 is falsy
  })

  it('returns 429 when rate limit is exceeded', async () => {
    const { rateLimit } = vi.mocked(await import('@/lib/rateLimit'))
    rateLimit.mockReturnValue({ retryAfter: 60 })

    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 12345, displayName: 'Alice' }),
      payload: {
        find: vi.fn(),
        create: vi.fn(),
      },
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(429)
    expect(data).toEqual({ error: 'Too many attempts. Please try again later.' })
    expect(response.headers.get('Retry-After')).toBe('60')
  })

  it('returns existing learner when already registered', async () => {
    const existingLearner = {
      id: 'learner-1',
      telegramId: 12345,
      displayName: 'Alice',
    }
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [existingLearner] }),
      create: vi.fn(),
    }
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 12345, displayName: 'Alice' }),
      payload: payloadMock,
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.success).toBe(true)
    expect(data.learner).toEqual(existingLearner)
    expect(data.message).toBe('Already registered.')
    expect(payloadMock.create).not.toHaveBeenCalled()
  })

  it('creates new learner when not already registered', async () => {
    const newLearner = {
      id: 'learner-2',
      telegramId: 67890,
      displayName: 'Bob',
    }
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      create: vi.fn().mockResolvedValue(newLearner),
    }
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 67890, displayName: 'Bob' }),
      payload: payloadMock,
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.success).toBe(true)
    expect(data.learner).toEqual(newLearner)
    expect(data.message).toBe('Registration successful!')
    expect(payloadMock.create).toHaveBeenCalledWith({
      collection: 'learners',
      data: {
        telegramId: 67890,
        displayName: 'Bob',
      },
    })
  })

  it('uses default displayName when not provided', async () => {
    const newLearner = {
      id: 'learner-3',
      telegramId: 11111,
      displayName: 'Learner',
    }
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      create: vi.fn().mockResolvedValue(newLearner),
    }
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 11111 }),
      payload: payloadMock,
    } as any

    const response = await registerHandler(request)

    expect(response.status).toBe(200)
    expect(payloadMock.create).toHaveBeenCalledWith({
      collection: 'learners',
      data: {
        telegramId: 11111,
        displayName: 'Learner',
      },
    })
  })

  it('uses firstName as fallback for displayName', async () => {
    const newLearner = {
      id: 'learner-4',
      telegramId: 22222,
      displayName: 'Charlie',
    }
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      create: vi.fn().mockResolvedValue(newLearner),
    }
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 22222, firstName: 'Charlie' }),
      payload: payloadMock,
    } as any

    const response = await registerHandler(request)

    expect(response.status).toBe(200)
    expect(payloadMock.create).toHaveBeenCalledWith({
      collection: 'learners',
      data: {
        telegramId: 22222,
        displayName: 'Charlie',
      },
    })
  })

  it('handles telegramId as string that can be parsed as number', async () => {
    const newLearner = {
      id: 'learner-5',
      telegramId: 33333,
      displayName: 'David',
    }
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      create: vi.fn().mockResolvedValue(newLearner),
    }
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: '33333', displayName: 'David' }),
      payload: payloadMock,
    } as any

    const response = await registerHandler(request)

    expect(response.status).toBe(200)
    expect(payloadMock.create).toHaveBeenCalledWith({
      collection: 'learners',
      data: {
        telegramId: 33333,
        displayName: 'David',
      },
    })
  })

  it('returns 500 on database error', async () => {
    const payloadMock = {
      find: vi.fn().mockRejectedValue(new Error('DB connection failed')),
      create: vi.fn(),
    }
    const request = {
      json: vi.fn().mockResolvedValue({ telegramId: 44444, displayName: 'Eve' }),
      payload: payloadMock,
    } as any

    const response = await registerHandler(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Internal error.' })
  })
})
