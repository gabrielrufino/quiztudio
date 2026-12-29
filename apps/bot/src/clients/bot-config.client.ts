import type { BotConfig } from '../types/bot-config'
import { Client } from './client'

export class BotConfigClient extends Client {
  async getConfig(): Promise<BotConfig | null> {
    try {
      const response = await this.client.get<BotConfig>('/globals/bot-config')
      return response.data
    }
    catch {
      return null
    }
  }
}
