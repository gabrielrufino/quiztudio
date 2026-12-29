import { describe, it, expect, vi, beforeEach } from 'vitest'
import { updateContestEntryScoreHandler } from '@/handlers/contest-entries/updateScore'
import * as dbModule from '@/lib/db'

vi.mock('@/lib/db', () => ({
  getDb: vi.fn(),
}))

describe(updateContestEntryScoreHandler.name, () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when user is not authenticated', async () => {
    const request = { user: null } as any

    const response = await updateContestEntryScoreHandler(request, 'entry-1')
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Unauthorized' })
  })

  it('returns 403 when user is not a bot', async () => {
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      body: { points: 10, questionsAttempted: 1, questionsCorrect: 1 },
    } as any

    const response = await updateContestEntryScoreHandler(request, 'entry-1')
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data).toEqual({ error: 'Forbidden' })
  })

  it('returns 400 when points is negative', async () => {
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: -5, questionsAttempted: 1, questionsCorrect: 0 },
    } as any

    const response = await updateContestEntryScoreHandler(request, 'entry-1')
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'Invalid score payload.' })
  })

  it('returns 400 when questionsAttempted is negative', async () => {
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: -1, questionsCorrect: 0 },
    } as any

    const response = await updateContestEntryScoreHandler(request, 'entry-1')
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'Invalid score payload.' })
  })

  it('returns 400 when questionsCorrect is negative', async () => {
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: 1, questionsCorrect: -1 },
    } as any

    const response = await updateContestEntryScoreHandler(request, 'entry-1')
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'Invalid score payload.' })
  })

  it('returns 400 when questionsAttempted is not an integer', async () => {
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: 1.5, questionsCorrect: 1 },
    } as any

    const response = await updateContestEntryScoreHandler(request, 'entry-1')
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data).toEqual({ error: 'Invalid score payload.' })
  })

  it('returns 404 when entryId is invalid ObjectId', async () => {
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: 1, questionsCorrect: 1 },
    } as any

    const response = await updateContestEntryScoreHandler(request, 'invalid-id')
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toEqual({ error: 'Contest entry not found.' })
  })

  it('returns 404 when entry does not exist in database', async () => {
    const mockCollection = {
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: 1, questionsCorrect: 1 },
    } as any

    // Valid ObjectId format
    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await updateContestEntryScoreHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toEqual({ error: 'Contest entry not found.' })
  })

  it('updates score successfully and returns updated entry', async () => {
    const mockUpdatedEntry = {
      id: 'entry-1',
      score: 10,
      questionsAttempted: 1,
      questionsCorrect: 1,
    }
    const mockCollection = {
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue(mockUpdatedEntry),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: 1, questionsCorrect: 1 },
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await updateContestEntryScoreHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual(mockUpdatedEntry)
    expect(mockCollection.updateOne).toHaveBeenCalledWith(
      { _id: expect.any(Object) },
      expect.objectContaining({
        $inc: { score: 10, questionsAttempted: 1, questionsCorrect: 1 },
      }),
    )
  })

  it('handles correct answer (points > 0)', async () => {
    const mockUpdatedEntry = {
      id: 'entry-1',
      score: 5,
      questionsAttempted: 1,
      questionsCorrect: 1,
    }
    const mockCollection = {
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue(mockUpdatedEntry),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 5, questionsAttempted: 1, questionsCorrect: 1 },
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await updateContestEntryScoreHandler(request, validObjectId)

    expect(response.status).toBe(200)
    expect(mockCollection.updateOne).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        $inc: { score: 5, questionsAttempted: 1, questionsCorrect: 1 },
      }),
    )
  })

  it('handles incorrect answer (points = 0)', async () => {
    const mockUpdatedEntry = {
      id: 'entry-1',
      score: 0,
      questionsAttempted: 1,
      questionsCorrect: 0,
    }
    const mockCollection = {
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const payloadMock = {
      findByID: vi.fn().mockResolvedValue(mockUpdatedEntry),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 0, questionsAttempted: 1, questionsCorrect: 0 },
      payload: payloadMock,
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await updateContestEntryScoreHandler(request, validObjectId)

    expect(response.status).toBe(200)
    expect(mockCollection.updateOne).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        $inc: { score: 0, questionsAttempted: 1, questionsCorrect: 0 },
      }),
    )
  })

  it('returns 500 on database error', async () => {
    vi.spyOn(dbModule, 'getDb').mockRejectedValue(new Error('DB connection failed'))

    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      body: { points: 10, questionsAttempted: 1, questionsCorrect: 1 },
    } as any

    const validObjectId = '507f1f77bcf86cd799439011'
    const response = await updateContestEntryScoreHandler(request, validObjectId)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Internal error.' })
  })
})
