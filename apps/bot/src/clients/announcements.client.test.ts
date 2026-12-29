import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnnouncementsClient } from './announcements.client'

describe(AnnouncementsClient.name, () => {
  let client: AnnouncementsClient

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    client = new AnnouncementsClient()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe(AnnouncementsClient.prototype.getPending.name, () => {
    it('should return pending announcements', async () => {
      const mockAnnouncements = [
        { id: 'a1', title: 'Test', status: 'pending' },
        { id: 'a2', title: 'Test 2', status: 'pending' },
      ]
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: mockAnnouncements } })

      const result = await client.getPending()
      expect(result).toEqual(mockAnnouncements)
      expect((client as any).client.get).toHaveBeenCalledWith('/announcements/pending', { params: { limit: 50 } })
    })

    it('should accept custom limit', async () => {
      vi.spyOn((client as any).client, 'get').mockResolvedValue({ data: { docs: [] } })

      await client.getPending(10)
      expect((client as any).client.get).toHaveBeenCalledWith('/announcements/pending', { params: { limit: 10 } })
    })
  })

  describe(AnnouncementsClient.prototype.markAsSent.name, () => {
    it('should mark announcement as sent', async () => {
      const mockAnnouncement = { id: 'a1', status: 'sent', sentAt: '2026-01-01T00:00:00Z' }
      vi.spyOn((client as any).client, 'patch').mockResolvedValue({ data: mockAnnouncement })

      const result = await client.markAsSent('a1')
      expect(result).toEqual(mockAnnouncement)
      expect((client as any).client.patch).toHaveBeenCalledWith('/announcements/a1', expect.objectContaining({ status: 'sent' }))
    })
  })

  describe(AnnouncementsClient.prototype.markAsFailed.name, () => {
    it('should mark announcement as failed', async () => {
      const mockAnnouncement = { id: 'a1', status: 'failed' }
      vi.spyOn((client as any).client, 'patch').mockResolvedValue({ data: mockAnnouncement })

      const result = await client.markAsFailed('a1')
      expect(result).toEqual(mockAnnouncement)
      expect((client as any).client.patch).toHaveBeenCalledWith('/announcements/a1', { status: 'failed' })
    })
  })
})
