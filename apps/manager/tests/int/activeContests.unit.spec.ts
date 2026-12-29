import { describe, it, expect, vi, beforeEach } from 'vitest'
import { activeContestsHandler } from '@/handlers/contests/active'

describe(activeContestsHandler.name, () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when user is not authenticated', async () => {
    const request = { user: null } as any

    const response = await activeContestsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Unauthorized' })
  })

  it('returns empty array when no active contests exist', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', id: 'user-1' },
      payload: payloadMock,
    } as any

    const response = await activeContestsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual([])
    expect(payloadMock.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'contests',
        where: expect.objectContaining({
          and: expect.arrayContaining([
            expect.objectContaining({ isActive: { equals: true } }),
          ]),
        }),
        depth: 1,
        sort: '-startsAt',
      }),
    )
  })

  it('returns active contests when they exist', async () => {
    const mockContests = [
      { id: 'c1', name: 'Contest 1', isActive: true },
      { id: 'c2', name: 'Contest 2', isActive: true },
    ]
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: mockContests }),
    }
    const request = {
      user: { collection: 'users', id: 'user-1' },
      payload: payloadMock,
    } as any

    const response = await activeContestsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual(mockContests)
  })

  it('returns 500 on database error', async () => {
    const payloadMock = {
      find: vi.fn().mockRejectedValue(new Error('DB connection failed')),
    }
    const request = {
      user: { collection: 'users', id: 'user-1' },
      payload: payloadMock,
    } as any

    const response = await activeContestsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Internal error.' })
  })
})
