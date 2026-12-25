import { describe, it, expect, vi, beforeEach } from 'vitest'
import { balanceHandler } from '@/handlers/learners/balance'
import * as dbModule from '@/lib/db'

vi.mock('@/lib/db', () => ({
  getDb: vi.fn(),
}))

describe(balanceHandler.name, () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the total XP for a student', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ total: 150 }]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const request = {
      user: { id: 'user-1', collection: 'users' },
    }
    const response = await balanceHandler(request, '123')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual({ total: 150 })
    expect(mockDb.collection).toHaveBeenCalledWith('xp-transactions')
  })

  it('returns 0 when no xp transactions exist', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    }
    const mockDb = {
      collection: vi.fn().mockReturnValue(mockCollection),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue(mockDb as any)

    const request = {
      user: { id: 'user-1', collection: 'users' },
    }
    const response = await balanceHandler(request, '123')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual({ total: 0 })
  })

  it('returns 500 status on database error', async () => {
    vi.spyOn(dbModule, 'getDb').mockRejectedValue(new Error('DB connection failed'))

    const request = {
      user: { id: 'user-1', collection: 'users' },
    }
    const response = await balanceHandler(request, '123')
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Internal error.' })
  })

  it('returns 401 when user is not authenticated', async () => {
    const request = {
      user: null,
    }
    const response = await balanceHandler(request, '123')
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Unauthorized' })
  })
})
