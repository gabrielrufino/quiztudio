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
    const mockData = { docs: [{ id: '1', title: 'JavaScript Basics' }] }
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockData })

    const result = await client.getAll()
    expect(result).toEqual(mockData.docs)
  })
})
