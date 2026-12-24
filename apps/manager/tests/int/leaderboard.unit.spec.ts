import { describe, it, expect, vi, beforeEach } from 'vitest'
import { leaderboardHandler } from '@/handlers/students/leaderboard'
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

  it('returns 403 when teacher attempts to access unauthorized class', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }),
    }
    const request = {
      query: { class_id: 'class-999' },
      user: { collection: 'users', role: 'teacher', id: 'teacher-1' },
      payload: payloadMock,
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data).toEqual({ error: 'Access denied.' })
  })

  it('returns empty array when no students are found', async () => {
    const payloadMock = {
      find: vi.fn().mockResolvedValue({ docs: [] }),
      findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }),
    }
    const request = {
      query: {},
      user: { collection: 'students', id: 'student-1' },
      payload: payloadMock,
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toEqual([])
  })

  it('returns ranked students for a teacher within their own class', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([
          { _id: 's1', totalXP: 200 },
          { _id: 's2', totalXP: 100 },
        ]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const findMock = vi
      .fn()
      .mockResolvedValueOnce({ docs: [{ id: 'class-1' }] }) // teacher's classes
      .mockResolvedValueOnce({ docs: [{ id: 'class-1', students: ['s1', 's2'] }] }) // class students
      .mockResolvedValueOnce({
        docs: [
          { id: 's1', displayName: 'Alice', streak: 5, classes: ['class-1'] },
          { id: 's2', displayName: 'Bob', streak: 2, classes: ['class-1'] },
        ],
      }) // students batch
      .mockResolvedValueOnce({ docs: [{ id: 'class-1', name: 'Turma A' }] }) // class names

    const request = {
      query: { class_id: 'class-1' },
      user: { collection: 'users', role: 'teacher', id: 'teacher-1' },
      payload: { find: findMock, findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }) },
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({ id: 's1', displayName: 'Alice', totalXP: 200, position: 1 })
    expect(data[1]).toMatchObject({ id: 's2', displayName: 'Bob', totalXP: 100, position: 2 })
    expect(data[0].classNames).toContain('Turma A')
  })

  it('filters students by path_id when provided', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: 's1', totalXP: 150 }]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const findMock = vi
      .fn()
      .mockResolvedValueOnce({ docs: [{ id: 'class-1', students: ['s1', 's2'] }] }) // class students
      .mockResolvedValueOnce({ docs: [{ id: 'path-1', usersProgress: [{ user: 's1' }] }] }) // path filter
      .mockResolvedValueOnce({
        docs: [{ id: 's1', displayName: 'Alice', streak: 3, classes: ['class-1'] }],
      })
      .mockResolvedValueOnce({ docs: [{ id: 'class-1', name: 'Class A' }] })

    const request = {
      query: { class_id: 'class-1', path_id: 'path-1' },
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      payload: { find: findMock, findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }) },
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(1)
    expect(data[0].id).toBe('s1')
  })

  it('returns 500 on unexpected error', async () => {
    vi.spyOn(dbModule, 'getDb').mockRejectedValue(new Error('DB down'))

    const findMock = vi.fn().mockResolvedValueOnce({ docs: [{ id: 'class-1', students: ['s1'] }] })

    const request = {
      query: { class_id: 'class-1' },
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      payload: { find: findMock, findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }) },
    } as any

    const response = await leaderboardHandler(request)
    expect(response.status).toBe(500)
  })

  it('returns all teacher students when no class_id is specified', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: 's1', totalXP: 200 }]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const findMock = vi
      .fn()
      .mockResolvedValueOnce({ docs: [{ id: 'c1' }, { id: 'c2' }] }) // teacher's classes
      .mockResolvedValueOnce({
        docs: [
          { id: 'c1', students: ['s1', { id: 's2' }] },
          { id: 'c2', students: ['s3'] },
        ],
      }) // all classes with students
      .mockResolvedValueOnce({
        docs: [{ id: 's1', displayName: 'Alice', streak: 5, classes: ['c1'] }],
      }) // students batch
      .mockResolvedValueOnce({ docs: [{ id: 'c1', name: 'Class A' }] }) // class names

    const request = {
      query: {},
      user: { collection: 'users', role: 'teacher', id: 'teacher-1' },
      payload: { find: findMock, findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }) },
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(1)
    expect(data[0]).toMatchObject({ id: 's1', displayName: 'Alice', totalXP: 200 })
  })

  it('filters by path_id without class_id', async () => {
    const mockCollection = {
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: 's1', totalXP: 300 }]),
      }),
    }
    vi.spyOn(dbModule, 'getDb').mockResolvedValue({
      collection: vi.fn().mockReturnValue(mockCollection),
    } as any)

    const findMock = vi
      .fn()
      .mockResolvedValueOnce({
        docs: [{ id: 'path-1', usersProgress: [{ user: 's1' }, { user: { id: 's2' } }] }],
      })
      .mockResolvedValueOnce({ docs: [{ id: 's1', displayName: 'Alice', streak: 5, classes: [] }] })
      .mockResolvedValueOnce({ docs: [] }) // no classes to fetch

    const request = {
      query: { path_id: 'path-1' },
      user: { collection: 'users', role: 'admin', id: 'admin-1' },
      payload: { find: findMock, findGlobal: vi.fn().mockResolvedValue({ timezone: 'UTC' }) },
    } as any

    const response = await leaderboardHandler(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveLength(1)
    expect(data[0].id).toBe('s1')
  })
})
