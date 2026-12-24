import type { ReminderSettings } from '../types'
import { Client } from './client'

export class ReminderSettingsClient extends Client {
  async getSettings(): Promise<ReminderSettings | null> {
    try {
      const response = await this.client.get<{ docs: ReminderSettings[] }>('/reminder-settings', {
        params: { limit: 1 },
      })
      const docs = response.data.docs
      return docs.length > 0 ? docs[0] : null
    }
    catch {
      return null
    }
  }
}
