import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReminderSettingsClient } from './reminder-settings.client'

describe(ReminderSettingsClient.name, () => {
  let client: ReminderSettingsClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new ReminderSettingsClient()
  })

  it('should fetch reminder settings', async () => {
    const mockSettings = {
      id: 'settings-1',
      enabled: true,
      daysOfWeek: ['monday', 'wednesday', 'friday'],
      times: ['09:00', '14:00'],
      message: 'Custom message',
    }

    const mockResponse = {
      data: {
        docs: [mockSettings],
      },
    }

    vi.spyOn((client as any).client, 'get').mockResolvedValue(mockResponse)

    const result = await client.getSettings()

    expect(result).toEqual(mockSettings)
    expect((client as any).client.get).toHaveBeenCalledWith('/reminder-settings', {
      params: { limit: 1 },
    })
  })

  it('should return null when no settings found', async () => {
    const mockResponse = {
      data: {
        docs: [],
      },
    }

    vi.spyOn((client as any).client, 'get').mockResolvedValue(mockResponse)

    const result = await client.getSettings()

    expect(result).toBeNull()
  })

  it('should return null when API request fails', async () => {
    vi.spyOn((client as any).client, 'get').mockRejectedValue(new Error('Network error'))

    const result = await client.getSettings()

    expect(result).toBeNull()
  })
})
