import { describe, it, expect, vi, beforeEach } from 'vitest'
import { leaderboardHandler } from '@/handlers/learners/leaderboard'
import * as dbModule from '@/lib/db'

vi.mock('@/lib/db', () => ({
  getDb: vi.fn(),
}))

describe(leaderboardHandler.name, () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when user is not authenticated', async () => {
    const request = {
      query: {},
      user: null,
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Unauthorized' })
  })

  it('returns empty array when no learners are found', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }),
    }
    const request = {
      query: {},
      user: { collection: 'users', id: 'user-1' },
      payload: payloadMock,
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual([])
  })

  it('returns ranked learners globally', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([
          { _id: 'l1', totalXP: 200 },
          { _id: 'l2', totalXP: 100 },
        ]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const payloadMock = {
      find: vi.fn().mockResolvedValue({
        docs: [
          { id: 'l1', displayName: 'Alice', streak: 5, lastActiveDate: null },
          { id: 'l2', displayName: 'Bob', streak: 2, lastActiveDate: null },
        ],
      }),
      findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }),
    }

    const request = {
      query: {},
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      payload: payloadMock,
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({ id: 'l1', displayName: 'Alice', totalXP: 200, position: 1 })
    expect(data[1]).toMatchObject({ id: 'l2', displayName: 'Bob', totalXP: 100, position: 2 })
  })

  it('filters learners by path_id when provided', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: 'l1', totalXP: 150 }]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const payloadMock = {
      find: vi.fn()
        .mockResolvedValueOnce({ docs: [{ id: 'path-1', usersProgress: [{ user: 'l1' }, { user: 'l2' }] }] })
        .mockResolvedValueOnce({
          docs: [{ id: 'l1', displayName: 'Alice', streak: 3, lastActiveDate: null }],
        }),
      findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }),
    }

    const request = {
      query: { path_id: 'path-1' },
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      payload: payloadMock,
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(1)
    expect(data[0].id).toBe('l1')
  })

  it('returns 500 on unexpected error', async () => {
    vi.spyOn(dbModule, 'getDb').mockRejectedValue(new Error('DB down'))

    const request = {
      query: {},
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      payload: { find: vi.fn(), findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }) },
    } as any

    const response = await leaderboardHandler(request)
    expect(response.status).toBe(500)
  })
})
