import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BotConfigClient } from './bot-config.client'

describe(BotConfigClient.name, () => {
  let client: BotConfigClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new BotConfigClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe(BotConfigClient.prototype.getConfig.name, () => {
    it('should return bot config when available', async () => {
      const mockConfig = { id: 'cfg1', botName: 'QuizBot', timezone: 'America/Sao_Paulo' }
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: mockConfig })

      const result = await client.getConfig()
      expect(result).toEqual(mockConfig)
      expect((client as any).client.get).toHaveBeenCalledWith('/globals/bot-config')
    })

    it('should return null when request fails', async () => {
      vi.spyOn((client as any).client, 'get').mockRejectedValue(new Error('Not found'))

      const result = await client.getConfig()
      expect(result).toBeNull()
    })
  })
})
