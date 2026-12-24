import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InstitutionClient } from './institution.client'

describe(InstitutionClient.name, () => {
  let client: InstitutionClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new InstitutionClient()
  })

  it('should fetch institution with timezone', async () => {
    const mockInstitution = {
      id: 'inst-1',
      fantasyName: 'Quiztudio',
      timezone: 'America/New_York',
    }

    const mockResponse = {
      data: mockInstitution,
    }

    vi.spyOn((client as any).client, 'get').mockResolvedValue(mockResponse)

    const result = await client.getInstitution()

    expect(result).toEqual(mockInstitution)
    expect((client as any).client.get).toHaveBeenCalledWith('/globals/institution')
  })

  it('should return null when institution not found', async () => {
    vi.spyOn((client as any).client, 'get').mockRejectedValue(new Error('Not found'))

    const result = await client.getInstitution()

    expect(result).toBeNull()
  })
})
