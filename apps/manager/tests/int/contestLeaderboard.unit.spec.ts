import { describe, it, expect, vi, beforeEach } from 'vitest'
import { contestLeaderboardHandler } from '@/handlers/contests/leaderboard'
import * as dbModule from '@/lib/db'

vi.mock('@/lib/db', () => ({
  getDb: vi.fn(),
}))

describe(contestLeaderboardHandler.name, () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when user is not authenticated', async () => {
    const request = { user: null } as any

    const response = await contestLeaderboardHandler(request, 'contest-1')
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Unauthorized' })
  })

  it('returns 404 when contest does not exist', async () => {
    const payloadMock = {
      findByID: vi.fn().mockRejectedValue(new Error('Not found')),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const response = await contestLeaderboardHandler(request, 'invalid-contest-id')
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toEqual({ error: 'Contest not found.' })
  })

  it('returns 403 when leaderboard is not visible and user is not admin', async () => {
    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: false,
      }),
    }
    const request = {
      user: { collection: 'users', role: 'student', id: 'student-1' },
      query: {},
      payload: payloadMock,
    } as any

    const response = await contestLeaderboardHandler(request, 'contest-1')
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data).toEqual({ error: 'Leaderboard not available.' })
  })

  it('allows admin to see leaderboard even when not visible', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: false,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)

    expect(response.status).toBe(200)
  })

  it('returns empty leaderboard when no entries exist', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual([])
  })

  it('returns leaderboard with learner names', async () => {
    const mockEntries = [
      { _id: 'entry-1', score: 100, questionsAttempted: 10, questionsCorrect: 8, learner: 'learner-1' },
      { _id: 'entry-2', score: 80, questionsAttempted: 8, questionsCorrect: 6, learner: 'learner-2' },
    ]
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue(mockEntries),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({
        docs: [
          { id: 'learner-1', displayName: 'Alice' },
          { id: 'learner-2', displayName: 'Bob' },
        ],
      }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({
      position: 1,
      learnerId: 'learner-1',
      displayName: 'Alice',
      score: 100,
      questionsAttempted: 10,
      questionsCorrect: 8,
    })
    expect(data[1]).toMatchObject({
      position: 2,
      learnerId: 'learner-2',
      displayName: 'Bob',
      score: 80,
      questionsAttempted: 8,
      questionsCorrect: 6,
    })
  })

  it('respects limit query parameter', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: { limit: '5' },
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)

    expect(response.status).toBe(200)
    // Verify the aggregate pipeline includes $limit
    expect(mockCollection.aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ $limit: 5 }),
      ]),
    )
  })

  it('clamps limit to maximum of 50', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: { limit: '100' },
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)

    expect(response.status).toBe(200)
    expect(mockCollection.aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ $limit: 50 }),
      ]),
    )
  })

  it('uses minQuestions filter from contest config', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 5,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)

    expect(response.status).toBe(200)
    // Verify the aggregate pipeline includes minQuestions filter
    expect(mockCollection.aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          $match: expect.objectContaining({
            questionsAttempted: { $gte: 5 },
          }),
        }),
      ]),
    )
  })

  it('handles learner as object reference', async () => {
    const mockEntries = [
      { _id: 'entry-1', score: 100, questionsAttempted: 10, questionsCorrect: 8, learner: { _id: 'learner-1' } },
    ]
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue(mockEntries),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({
        docs: [{ id: 'learner-1', displayName: 'Alice' }],
      }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data[0].displayName).toBe('Alice')
  })

  it('uses "Unknown" when learner name is not found', async () => {
    const mockEntries = [
      { _id: 'entry-1', score: 100, questionsAttempted: 10, questionsCorrect: 8, learner: 'unknown-learner' },
    ]
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue(mockEntries),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data[0].displayName).toBe('Unknown')
  })

  it('returns 500 on database error', async () => {
    vi.spyOn(dbModule, 'getDb').mockRejectedValue(new Error('DB connection failed'))

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue({
        id: 'contest-1',
        leaderboardVisible: true,
        minQuestions: 0,
      }),
    }
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      query: {},
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await contestLeaderboardHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Internal error.' })
  })
})
