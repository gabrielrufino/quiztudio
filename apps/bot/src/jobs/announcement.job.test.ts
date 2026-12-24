import type { Announcement } from '../types/announcement'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bot } from '../config/bot'
import { AnnouncementJob } from './announcement.job'

vi.mock('../config/bot', () => ({
  bot: {
    api: {
      sendMessage: vi.fn(),
    },
  },
}))

describe('announcementJob.name', () => {
  it('should export class with correct name', () => {
    expect(AnnouncementJob.name).toBe('AnnouncementJob')
  })
})

describe('announcementJob.prototype', () => {
  let job: AnnouncementJob

  beforeEach(() => {
    process.env.MANAGER_BASE_URL = 'http://localhost:3000'
    process.env.MANAGER_TOKEN = 'test-token'
    job = new AnnouncementJob()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('should instantiate successfully', () => {
    expect(job).toBeInstanceOf(AnnouncementJob)
  })

  describe('concurrency guard', () => {
    it('should allow sequential invocations after previous one finishes', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([])

      await job.handle()
      await job.handle()

      // Sequential calls are allowed — only overlapping calls are skipped
      expect((job as any).announcementsClient.getPending).toHaveBeenCalledTimes(2)
    })

    it('should allow a second handle call after first one errors', async () => {
      const getPendingSpy = vi.spyOn((job as any).announcementsClient, 'getPending')
        .mockRejectedValueOnce(new Error('API Error'))
        .mockResolvedValueOnce([])

      await expect(job.handle()).resolves.not.toThrow()
      await job.handle()

      expect(getPendingSpy).toHaveBeenCalledTimes(2)
    })
  })

  describe('resolveRecipients — targetStudents', () => {
    const mockAnnouncement: Announcement = {
      id: 'anc-1',
      title: 'Test Title',
      message: 'Test Message',
      scheduledAt: new Date().toISOString(),
      status: 'pending',
      author: 'Admin',
      targetStudents: [
        { id: 'student-1', telegramId: 111, displayName: 'Student One' },
        { id: 'student-2', telegramId: 222, displayName: 'Student Two' },
      ],
    }

    it('should return students with telegramId from targetStudents', async () => {
      const recipients = await (job as any).resolveRecipients(mockAnnouncement)

      expect(recipients).toHaveLength(2)
      expect(recipients.map(r => r.id)).toContain('student-1')
      expect(recipients.map(r => r.id)).toContain('student-2')
    })

    it('should filter out students without telegramId', async () => {
      const announcementWithoutTelegram: Announcement = {
        id: 'anc-2',
        title: 'Test',
        message: 'Test',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetStudents: [
          { id: 'student-1', telegramId: 111, displayName: 'Has Telegram' },
          { id: 'student-2', displayName: 'No Telegram' },
        ],
      }

      const recipients = await (job as any).resolveRecipients(announcementWithoutTelegram)

      expect(recipients).toHaveLength(1)
      expect(recipients[0].id).toBe('student-1')
    })

    it('should handle empty targetStudents and fallback to all students', async () => {
      const emptyTargetAnnouncement: Announcement = {
        id: 'anc-3',
        title: 'Broadcast',
        message: 'Broadcast message',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetStudents: [],
      }

      const allStudents = [
        { id: 's-a', telegramId: 100, displayName: 'A' },
        { id: 's-b', displayName: 'No TG' },
        { id: 's-c', telegramId: 300, displayName: 'C' },
      ]

      vi.spyOn((job as any).studentsClient, 'findAll').mockResolvedValue(allStudents)

      const recipients = await (job as any).resolveRecipients(emptyTargetAnnouncement)

      expect(recipients).toHaveLength(2)
      expect(recipients.map(r => r.id)).not.toContain('s-b')
    })
  })

  describe('resolveRecipients — targetPaths', () => {
    it('should fetch classes and find students whose classes contain matching paths', async () => {
      const pathAnnouncement: Announcement = {
        id: 'anc-4',
        title: 'Path Announcement',
        message: 'For path students',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetPaths: ['path-1'],
      }

      vi.spyOn((job as any).classesClient, 'findAll').mockResolvedValue([
        {
          id: 'class-1',
          name: 'Class A',
          students: [
            { id: 's-1', telegramId: 100, displayName: 'Student One' },
          ],
          paths: [{ id: 'path-1', title: 'Math Path' }],
        },
        {
          id: 'class-2',
          name: 'Class B',
          students: [
            { id: 's-2', telegramId: 200, displayName: 'Student Two' },
          ],
          paths: [{ id: 'path-2', title: 'Science Path' }],
        },
      ])

      const recipients = await (job as any).resolveRecipients(pathAnnouncement)

      expect(recipients).toHaveLength(1)
      expect(recipients[0].id).toBe('s-1')
    })

    it('should deduplicate students appearing in multiple matching classes', async () => {
      const pathAnnouncement: Announcement = {
        id: 'anc-4',
        title: 'Path Announcement',
        message: 'For path students',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetPaths: ['path-1'],
      }

      vi.spyOn((job as any).classesClient, 'findAll').mockResolvedValue([
        {
          id: 'class-1',
          name: 'Class A',
          students: [
            { id: 's-dup', telegramId: 555, displayName: 'Dup Student' },
          ],
          paths: [{ id: 'path-1', title: 'Math Path' }],
        },
        {
          id: 'class-2',
          name: 'Class B',
          students: [
            { id: 's-dup', telegramId: 555, displayName: 'Dup Student' },
          ],
          paths: [{ id: 'path-1', title: 'Math Path' }],
        },
      ])

      const recipients = await (job as any).resolveRecipients(pathAnnouncement)

      expect(recipients).toHaveLength(1)
    })

    it('should return empty array when no matching path found', async () => {
      const pathAnnouncement: Announcement = {
        id: 'anc-4',
        title: 'Path Announcement',
        message: 'For path students',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetPaths: ['path-1'],
      }

      vi.spyOn((job as any).classesClient, 'findAll').mockResolvedValue([
        {
          id: 'class-1',
          name: 'Class A',
          students: [
            { id: 's-1', telegramId: 100, displayName: 'Student One' },
          ],
          paths: [{ id: 'path-99', title: 'Other Path' }],
        },
      ])

      const recipients = await (job as any).resolveRecipients(pathAnnouncement)

      expect(recipients).toHaveLength(0)
    })

    it('should filter classes with null or missing paths', async () => {
      const pathAnnouncement: Announcement = {
        id: 'anc-4',
        title: 'Path Announcement',
        message: 'For path students',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetPaths: ['path-1'],
      }

      vi.spyOn((job as any).classesClient, 'findAll').mockResolvedValue([
        {
          id: 'class-1',
          name: 'No Paths',
          students: [
            { id: 's-1', telegramId: 100, displayName: 'Student One' },
          ],
        },
        {
          id: 'class-2',
          name: 'Empty Paths',
          students: [
            { id: 's-2', telegramId: 200, displayName: 'Student Two' },
          ],
          paths: [],
        },
      ])

      const recipients = await (job as any).resolveRecipients(pathAnnouncement)

      expect(recipients).toHaveLength(0)
    })

    it('should skip students without telegramId from matching classes', async () => {
      const pathAnnouncement: Announcement = {
        id: 'anc-4',
        title: 'Path Announcement',
        message: 'For path students',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetPaths: ['path-1'],
      }

      vi.spyOn((job as any).classesClient, 'findAll').mockResolvedValue([
        {
          id: 'class-1',
          name: 'Class A',
          students: [
            { id: 's-1', telegramId: 100, displayName: 'Has TG' },
            { id: 's-2', displayName: 'No TG' },
          ],
          paths: [{ id: 'path-1', title: 'Math Path' }],
        },
      ])

      const recipients = await (job as any).resolveRecipients(pathAnnouncement)

      expect(recipients).toHaveLength(1)
      expect(recipients[0].id).toBe('s-1')
    })

    it('should match both string and object-shaped path refs on classes', async () => {
      const pathAnnouncement: Announcement = {
        id: 'anc-str',
        title: 'String Ref',
        message: 'Msg',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetPaths: ['p-str'],
      }

      vi.spyOn((job as any).classesClient, 'findAll').mockResolvedValue([
        {
          id: 'cls-1',
          name: 'Mixed',
          students: [
            { id: 's-ok', telegramId: 999, displayName: 'OK' },
          ],
          paths: ['p-str', { id: 'p-other', title: 'Other' }],
        },
      ])

      const recipients = await (job as any).resolveRecipients(pathAnnouncement)

      expect(recipients).toHaveLength(1)
      expect(recipients[0].id).toBe('s-ok')
    })
  })

  describe('resolveRecipients — targetClasses', () => {
    const mockClassAnnouncement: Announcement = {
      id: 'anc-6',
      title: 'Class Announcement',
      message: 'For class students',
      scheduledAt: new Date().toISOString(),
      status: 'pending',
      author: 'Admin',
      targetClasses: [
        { id: 'class-1', name: 'Class A', students: [
          { id: 's-1', telegramId: 100, displayName: 'Student One' },
        ] },
        { id: 'class-2', name: 'Class B', students: [
          { id: 's-2', telegramId: 200, displayName: 'Student Two' },
        ] },
      ],
    }

    it('should collect students from targeted classes', async () => {
      const recipients = await (job as any).resolveRecipients(mockClassAnnouncement)

      expect(recipients).toHaveLength(2)
      expect(recipients.map(r => r.id)).toContain('s-1')
      expect(recipients.map(r => r.id)).toContain('s-2')
    })

    it('should skip string class references silently', async () => {
      const stringClassAnnouncement: Announcement = {
        id: 'anc-7',
        title: 'String Class Refs',
        message: 'Message',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetClasses: ['class-1', 'class-2'] as unknown as Announcement['targetClasses'],
      }

      const recipients = await (job as any).resolveRecipients(stringClassAnnouncement)

      expect(recipients).toHaveLength(0)
    })

    it('should deduplicate students across classes', async () => {
      const duplicatedClassAnnouncement: Announcement = {
        id: 'anc-8',
        title: 'Duplicated',
        message: 'Message',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetClasses: [
          { id: 'class-1', name: 'Class A', students: [
            { id: 's-dup', telegramId: 555, displayName: 'Dup' },
          ] },
          { id: 'class-2', name: 'Class B', students: [
            { id: 's-dup', telegramId: 555, displayName: 'Dup' },
          ] },
        ],
      }

      const recipients = await (job as any).resolveRecipients(duplicatedClassAnnouncement)

      expect(recipients).toHaveLength(1)
    })

    it('should handle null or missing students array on class object', async () => {
      const partialClassAnnouncement: Announcement = {
        id: 'anc-9',
        title: 'Partial',
        message: 'Message',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetClasses: [
          { id: 'class-1', name: 'No Students' } as any,
        ],
      }

      const recipients = await (job as any).resolveRecipients(partialClassAnnouncement)

      expect(recipients).toHaveLength(0)
    })
  })

  describe('formatMessage', () => {
    it('should format message with object author', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: 'Welcome!',
        message: 'Hello world',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: { id: 'auth-1', name: 'Prof. Smith', role: 'teacher' },
      }

      const message = (job as any).formatMessage(announcement)

      expect(message).toBe('📢 <b>Welcome!</b>\n\nHello world\n\n— Prof. Smith')
    })

    it('should use "Quiztudio" as default when author is string', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: 'Welcome!',
        message: 'Hello world',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Quizmaster',
      }

      const message = (job as any).formatMessage(announcement)

      // When author is a string, .name access returns undefined → defaults to 'Quiztudio'
      expect(message).toBe('📢 <b>Welcome!</b>\n\nHello world\n\n— Quiztudio')
    })

    it('should use "Quiztudio" when author object has empty name', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: 'Test',
        message: 'Msg',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: { id: 'auth-1', name: '', role: 'admin' },
      }

      const message = (job as any).formatMessage(announcement)

      expect(message).toBe('📢 <b>Test</b>\n\nMsg\n\n— Quiztudio')
    })

    it('should escape HTML special characters in title', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: '<script>alert("xss")</script>',
        message: 'Normal text',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
      }

      const message = (job as any).formatMessage(announcement)

      expect(message).toContain('&lt;script&gt;')
      expect(message).not.toContain('<script>')
    })

    it('should escape ampersand in message', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: 'Title',
        message: 'Tom & Jerry',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
      }

      const message = (job as any).formatMessage(announcement)

      expect(message).toContain('Tom &amp; Jerry')
    })

    it('should escape greater-than sign in author name', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: 'Title',
        message: 'Msg',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: { id: 'auth-1', name: 'Captain > Hook', role: 'admin' },
      }

      const message = (job as any).formatMessage(announcement)

      expect(message).toContain('Captain &gt; Hook')
    })

    it('should escape all three HTML entities', () => {
      const announcement: Announcement = {
        id: 'anc-1',
        title: 'A&B<C>D',
        message: '&special<>tags',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: { id: 'a', name: 'A&B', role: 't' },
      }

      const message = (job as any).formatMessage(announcement)

      expect(message).toContain('&amp;')
      expect(message).toContain('&lt;')
      expect(message).toContain('&gt;')
      expect(message).not.toContain('A&B<C>D')
    })
  })

  describe('processAnnouncement', () => {
    const baseAnnouncement: Announcement = {
      id: 'anc-1',
      title: 'Important Update',
      message: 'Check out our new features!',
      scheduledAt: new Date().toISOString(),
      status: 'pending',
      author: 'Admin Team',
      targetStudents: [
        { id: 's-1', telegramId: 100, displayName: 'Alice' },
        { id: 's-2', telegramId: 200, displayName: 'Bob' },
      ],
    }

    it('should mark announcement as sent when at least one message succeeds', async () => {
      const spy = vi.spyOn(bot.api, 'sendMessage').mockResolvedValue({} as any)
      const markAsSentSpy = vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({} as any)

      await (job as any).processAnnouncement(baseAnnouncement)

      expect(spy).toHaveBeenCalledTimes(2)
      expect(markAsSentSpy).toHaveBeenCalledWith('anc-1')
    })

    it('should mark announcement as failed when all messages fail', async () => {
      vi.spyOn(bot.api, 'sendMessage').mockRejectedValue(new Error('User blocked bot'))
      const markAsFailedSpy = vi.spyOn((job as any).announcementsClient, 'markAsFailed').mockResolvedValue({} as any)

      await (job as any).processAnnouncement(baseAnnouncement)

      expect(markAsFailedSpy).toHaveBeenCalledWith('anc-1')
    })

    it('should mark as sent when no recipients with telegramId', async () => {
      const noTelegramAnnouncement: Announcement = {
        id: 'anc-2',
        title: 'Targeted',
        message: 'Msg',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetStudents: [
          { id: 's-1', displayName: 'No Telegram' },
        ],
      }

      const markAsSentSpy = vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({} as any)

      await (job as any).processAnnouncement(noTelegramAnnouncement)

      expect(markAsSentSpy).toHaveBeenCalledWith('anc-2')
    })

    it('should skip already processed announcements', async () => {
      ;(job as any).sentAnnouncements.add('anc-already')

      const alreadyProcessed: Announcement = {
        id: 'anc-already',
        title: 'Already Done',
        message: 'Skipped',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetStudents: [],
      }

      const sendMessageSpy = vi.spyOn(bot.api, 'sendMessage')

      await (job as any).processAnnouncement(alreadyProcessed)

      expect(sendMessageSpy).not.toHaveBeenCalled()
    })

    it('should catch errors without throwing', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending')

      const invalidAnnouncement = { id: 'anc-bad' } as unknown as Announcement

      await expect((job as any).processAnnouncement(invalidAnnouncement)).resolves.not.toThrow()
    })

    it('should add ID to sent set before processing', async () => {
      const markAsSentSpy = vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({} as any)

      await (job as any).processAnnouncement(baseAnnouncement)

      expect((job as any).sentAnnouncements.has('anc-1')).toBe(true)
      expect(markAsSentSpy).toHaveBeenCalled()
    })
  })

  describe('cleanup of deleted announcements', () => {
    it('should remove IDs no longer in pending list', async () => {
      ;(job as any).sentAnnouncements.add('del-1')
      ;(job as any).sentAnnouncements.add('keep-1')

      const keptAnnouncement: Announcement = {
        id: 'keep-1',
        title: 'Kept',
        message: 'Still here',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetStudents: [],
      }

      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([keptAnnouncement])

      await job.handle()

      expect((job as any).sentAnnouncements.has('del-1')).toBe(false)
      expect((job as any).sentAnnouncements.has('keep-1')).toBe(true)
    })
  })

  describe('handle outer error recovery', () => {
    it('should catch network errors and not crash', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending').mockRejectedValue(new Error('ECONNREFUSED'))

      await expect(job.handle()).resolves.not.toThrow()
    })

    it('should return early when no pending announcements', async () => {
      vi.spyOn((job as any).announcementsClient, 'getPending').mockResolvedValue([])
      const markAsSentSpy = vi.spyOn((job as any).announcementsClient, 'markAsSent')

      await job.handle()

      expect(markAsSentSpy).not.toHaveBeenCalled()
    })
  })

  describe('mixed success/failure during sending', () => {
    it('should mark as sent if at least one recipient succeeds', async () => {
      vi.spyOn(bot.api, 'sendMessage')
        .mockRejectedValueOnce(new Error('Blocked'))
        .mockResolvedValueOnce({} as any)

      const announcement: Announcement = {
        id: 'anc-mixed',
        title: 'Mixed Results',
        message: 'Some fail some succeed',
        scheduledAt: new Date().toISOString(),
        status: 'pending',
        author: 'Admin',
        targetStudents: [
          { id: 's-fail', telegramId: 100, displayName: 'Fails' },
          { id: 's-ok', telegramId: 200, displayName: 'Succeeds' },
        ],
      }

      const markAsSentSpy = vi.spyOn((job as any).announcementsClient, 'markAsSent').mockResolvedValue({} as any)

      await (job as any).processAnnouncement(announcement)

      expect(markAsSentSpy).toHaveBeenCalledWith('anc-mixed')
    })
  })
})
