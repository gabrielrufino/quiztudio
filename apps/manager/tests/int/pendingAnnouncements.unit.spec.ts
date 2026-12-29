import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pendingAnnouncementsHandler } from '@/handlers/announcements/pending'

describe(pendingAnnouncementsHandler.name, () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when user is not authenticated', async () => {
    const request = { user: null } as any

    const response = await pendingAnnouncementsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data).toEqual({ error: 'Unauthorized' })
  })

  it('returns 403 when user is not a bot', async () => {
    const request = {
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
    } as any

    const response = await pendingAnnouncementsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data).toEqual({ error: 'Forbidden' })
  })

  it('returns 403 when user is from a different collection', async () => {
    const request = {
      user: { collection: 'learners', role: 'bot', id: 'bot-1' },
    } as any

    const response = await pendingAnnouncementsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data).toEqual({ error: 'Forbidden' })
  })

  it('returns empty array when no pending announcements exist', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [], totalDocs: 0, limit: 50 }),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      payload: payloadMock,
    } as any

    const response = await pendingAnnouncementsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual({ docs: [], totalDocs: 0, limit: 50 })
  })

  it('returns pending announcements with default limit', async () => {
    const mockAnnouncements = [
      { id: 'a1', title: 'Announcement 1', status: 'pending' },
      { id: 'a2', title: 'Announcement 2', status: 'pending' },
    ]
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: mockAnnouncements, totalDocs: 2, limit: 50 }),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      query: {},
      payload: payloadMock,
    } as any

    const response = await pendingAnnouncementsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.docs).toEqual(mockAnnouncements)
    expect(data.totalDocs).toBe(2)
    expect(data.limit).toBe(50)
  })

  it('respects custom limit parameter', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [], totalDocs: 0, limit: 10 }),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      query: { limit: '10' },
      payload: payloadMock,
    } as any

    const response = await pendingAnnouncementsHandler(request)

    expect(response.status).toBe(200)
    expect(payloadMock.find).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 10,
      }),
    )
  })

  it('defaults to 50 when limit is 0 (falsy)', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [], totalDocs: 0, limit: 50 }),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      query: { limit: '0' },
      payload: payloadMock,
    } as any

    const response = await pendingAnnouncementsHandler(request)

    expect(response.status).toBe(200)
    expect(payloadMock.find).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 50, // '0' is falsy, so it defaults to 50
      }),
    )
  })

  it('clamps limit to maximum of 100', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [], totalDocs: 0, limit: 100 }),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      query: { limit: '200' },
      payload: payloadMock,
    } as any

    const response = await pendingAnnouncementsHandler(request)

    expect(response.status).toBe(200)
    expect(payloadMock.find).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 100,
      }),
    )
  })

  it('returns 500 on database error', async () => {
    const payloadMock = {
      find: vi.fn().mockRejectedValue(new Error('DB connection failed')),
    }
    const request = {
      user: { collection: 'users', role: 'bot', id: 'bot-1' },
      payload: payloadMock,
    } as any

    const response = await pendingAnnouncementsHandler(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Internal error.' })
  })
})
