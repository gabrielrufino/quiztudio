import type { Announcement } from '../types/announcement'
import { Client } from './client'

export class AnnouncementsClient extends Client {
  async getPending(limit = 50): Promise<Announcement[]> {
    const response = await this.client.get<{ docs: Announcement[] }>('/announcements/pending', {
      params: { limit },
    })
    return response.data.docs
  }

  async markAsSent(id: string): Promise<Announcement> {
    const response = await this.client.patch<Announcement>(`/announcements/${id}`, {
      status: 'sent',
      sentAt: new Date().toISOString(),
    })
    return response.data
  }

  async markAsFailed(id: string): Promise<Announcement> {
    const response = await this.client.patch<Announcement>(`/announcements/${id}`, {
      status: 'failed',
    })
    return response.data
  }
}
