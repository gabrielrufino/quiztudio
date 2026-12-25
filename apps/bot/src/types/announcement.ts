export interface Announcement {
  id: string
  title: string
  message: string
  scheduledAt: string
  status: 'pending' | 'sent' | 'failed'
  targetPaths?: (string | AnnouncementPath)[] | null
  targetLearners?: (string | AnnouncementLearner)[] | null
  author: string | AnnouncementAuthor
  sentAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface AnnouncementAuthor {
  id: string
  name: string
  role: string
}

export interface AnnouncementPath {
  id: string
  title: string
}

export interface AnnouncementLearner {
  id: string
  displayName?: string | null
  telegramId?: number | null
}
