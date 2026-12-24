import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PathsClient } from './paths.client'

describe('pathsClient', () => {
  let client: PathsClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new PathsClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should return paths list', async () => {
    const mockData = { docs: [{ id: '1', title: 'Cuidados com a Sa\u00FADE' }] }
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockData })

    const result = await client.getAll()
    expect(result).toEqual(mockData.docs)
  })

  it('should return paths for a class', async () => {
    const mockClass = {
      id: 'class-1',
      name: 'Math 101',
      paths: [{ id: 'path-1', title: 'Health' }],
    }
    const mockPath = { docs: [{ id: 'path-1', title: 'Health' }] }

    const _clientSpy = vi.spyOn((client as any).client, 'get')
      .mockImplementation(async (url: string) => {
        if (url.startsWith('/classes?')) {
          return { data: { docs: [mockClass] } }
        }
        if (url.startsWith('/paths?')) {
          return { data: mockPath }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

    const result = await client.getByClass('class-1')
    expect(result).toEqual(mockPath.docs)
  })

  it('should return empty array when class is not found', async () => {
    vi.spyOn((client as any).client, 'get')
      .mockResolvedValue({ data: { docs: [] } })

    const result = await client.getByClass('nonexistent')
    expect(result).toEqual([])
  })

  it('should return empty array when class has no paths', async () => {
    const mockClass = { id: 'class-2', name: 'Empty', paths: [] }
    vi.spyOn((client as any).client, 'get')
      .mockResolvedValue({ data: { docs: [mockClass] } })

    const result = await client.getByClass('class-2')
    expect(result).toEqual([])
  })

  it('should handle class with string path IDs', async () => {
    const mockClass = { id: 'class-3', name: 'String IDs', paths: ['path-1', 'path-2'] }
    const mockPaths = { docs: [{ id: 'path-1', title: 'P1' }, { id: 'path-2', title: 'P2' }] }

    vi.spyOn((client as any).client, 'get')
      .mockImplementation(async (url: string) => {
        if (url.startsWith('/classes?')) {
          return { data: { docs: [mockClass] } }
        }
        if (url.startsWith('/paths?')) {
          return { data: mockPaths }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

    const result = await client.getByClass('class-3')
    expect(result).toEqual(mockPaths.docs)
  })
})
