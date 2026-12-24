export interface Announcement {
  id: string
  title: string
  message: string
  scheduledAt: string
  status: 'pending' | 'sent' | 'failed'
  targetClasses?: (string | AnnouncementClass)[] | null
  targetPaths?: (string | AnnouncementPath)[] | null
  targetStudents?: (string | AnnouncementStudent)[] | null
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

export interface AnnouncementClass {
  id: string
  name: string
  students?: (string | AnnouncementStudent)[] | null
  paths?: (string | AnnouncementPath)[] | null
}

export interface AnnouncementPath {
  id: string
  title: string
}

export interface AnnouncementStudent {
  id: string
  displayName?: string | null
  telegramId?: number | null
  classes?: (string | AnnouncementClass)[] | null
}
