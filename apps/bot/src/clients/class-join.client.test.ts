import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClassJoinClient } from './class-join.client'

describe(ClassJoinClient.name, () => {
  let client: ClassJoinClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new ClassJoinClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should get my classes when user has classes', async () => {
    const mockStudent = { id: 'user-1', classes: [{ id: 'class-1', name: 'Mathematics' }, { id: 'class-2', name: 'Physics' }] }
    const mockClass1 = { id: 'class-1', name: 'Mathematics', createdAt: '', updatedAt: '' }
    const mockClass2 = { id: 'class-2', name: 'Physics', createdAt: '', updatedAt: '' }

    vi.spyOn((client as any).client, 'get')
      .mockImplementation(async (url: string) => {
        if (url === '/students') {
          return { data: { docs: [mockStudent] } }
        }
        if (url === '/classes') {
          return { data: { docs: [mockClass1, mockClass2] } }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

    const result = await client.getMyClasses('123456')

    expect(result.isEmpty).toBe(false)
    expect(result.classes).toHaveLength(2)
    expect(result.classes[0].name).toBe('Mathematics')
    expect(result.classes[1].name).toBe('Physics')
  })

  it('should return empty when user has no classes', async () => {
    const mockStudent = { id: 'user-1', classes: null }

    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [mockStudent] } })

    const result = await client.getMyClasses('999999')

    expect(result.isEmpty).toBe(true)
    expect(result.classes).toHaveLength(0)
  })

  it('should return empty when user is not found', async () => {
    vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [] } })

    const result = await client.getMyClasses('999999')

    expect(result.isEmpty).toBe(true)
    expect(result.classes).toHaveLength(0)
  })

  it('should handle classes with string references in array', async () => {
    const mockStudent = { id: 'user-1', classes: ['class-1', 'class-2'] }
    const mockClass1 = { id: 'class-1', name: 'History', createdAt: '', updatedAt: '' }
    const mockClass2 = { id: 'class-2', name: 'Geography', createdAt: '', updatedAt: '' }

    vi.spyOn((client as any).client, 'get')
      .mockImplementation(async (url: string) => {
        if (url === '/students') {
          return { data: { docs: [mockStudent] } }
        }
        if (url === '/classes') {
          return { data: { docs: [mockClass1, mockClass2] } }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

    const result = await client.getMyClasses('123456')

    expect(result.isEmpty).toBe(false)
    expect(result.classes).toHaveLength(2)
  })

  it('should filter out classes not in the student classes list', async () => {
    const mockStudent = { id: 'user-1', classes: [{ id: 'class-1' }] }
    const mockClass1 = { id: 'class-1', name: 'History', createdAt: '', updatedAt: '' }
    const mockClass2 = { id: 'class-2', name: 'Physics', createdAt: '', updatedAt: '' }

    vi.spyOn((client as any).client, 'get')
      .mockImplementation(async (url: string) => {
        if (url === '/students') {
          return { data: { docs: [mockStudent] } }
        }
        if (url === '/classes') {
          return { data: { docs: [mockClass1, mockClass2] } }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

    const result = await client.getMyClasses('123456')

    expect(result.isEmpty).toBe(false)
    expect(result.classes).toHaveLength(1)
    expect(result.classes[0].id).toBe('class-1')
  })
})
