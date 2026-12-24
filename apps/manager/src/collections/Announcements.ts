import type { Access, CollectionConfig } from 'payload'
import { pendingAnnouncementsHandler } from '@/handlers/announcements/pending'

const canReadAnnouncements: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  if (user.role === 'admin' || user.role === 'coordinator') return true
  if (user.role === 'teacher') {
    return {
      author: { equals: user.id },
    }
  }
  return false
}

const canCreateAnnouncement: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return ['admin', 'coordinator', 'teacher'].includes(user.role)
}

const BOT_UPDATABLE_FIELDS = ['status', 'sentAt']

const canUpdateAnnouncement: Access = async ({ req: { user, payload }, id, data }) => {
  if (!user || user.collection !== 'users') return false
  const isBot = user.role === 'bot'
  if (!isBot && user.role !== 'admin' && user.role !== 'coordinator') return false

  if (!id) return !isBot

  if (isBot && Object.keys(data ?? {}).some((key) => !BOT_UPDATABLE_FIELDS.includes(key))) {
    return false
  }

  try {
    const doc = await payload.findByID({
      collection: 'announcements',
      id: id as string,
      depth: 0,
    })
    if ((doc as { status?: string })?.status !== 'pending') return false
    return true
  } catch {
    return false
  }
}

const canDeleteAnnouncement: Access = async ({ req: { user, payload }, id }) => {
  if (!user || user.collection !== 'users') return false
  if (user.role !== 'admin') return false

  if (!id) return true

  try {
    const doc = await payload.findByID({
      collection: 'announcements',
      id: id as string,
      depth: 0,
    })
    if ((doc as { status?: string })?.status !== 'pending') return false
    return true
  } catch {
    return false
  }
}

export const Announcements: CollectionConfig = {
  slug: 'announcements',
  labels: {
    singular: 'Announcement',
    plural: 'Announcements',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'scheduledAt', 'author'],
    description: 'Scheduled messages sent by the bot to selected students.',
  },
  access: {
    read: canReadAnnouncements,
    create: canCreateAnnouncement,
    update: canUpdateAnnouncement,
    delete: canDeleteAnnouncement,
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation }) => {
        if (operation === 'create' && req.user) {
          data.author = req.user.id
        }
        return data
      },
    ],
  },
  indexes: [
    {
      fields: ['scheduledAt', 'status'],
    },
    {
      fields: ['author'],
    },
  ],
  endpoints: [
    {
      path: '/pending',
      method: 'get',
      handler: pendingAnnouncementsHandler,
    },
  ],
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      maxLength: 200,
      admin: {
        description: 'Announcement title shown to students',
      },
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
      maxLength: 4000,
      admin: {
        description: 'Announcement message body',
      },
    },
    {
      name: 'scheduledAt',
      type: 'date',
      required: true,
      validate: (value, { operation, previousValue }) => {
        if (!value) return 'Scheduled date is required.'
        if (
          operation === 'update' &&
          previousValue &&
          new Date(previousValue).getTime() === new Date(value).getTime()
        ) {
          return true
        }
        if (new Date(value) <= new Date()) {
          return 'Scheduled date must be in the future.'
        }
        return true
      },
      admin: {
        description: 'When the announcement should be sent',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Sent', value: 'sent' },
        { label: 'Failed', value: 'failed' },
      ],
      admin: {
        description: 'Delivery status',
        readOnly: true,
      },
    },
    {
      name: 'targetClasses',
      type: 'relationship',
      relationTo: 'classes',
      hasMany: true,
      admin: {
        description: 'Target classes (empty = all, if no paths/students set)',
      },
    },
    {
      name: 'targetPaths',
      type: 'relationship',
      relationTo: 'paths',
      hasMany: true,
      admin: {
        description: 'Target paths (empty = all, if no classes/students set)',
      },
    },
    {
      name: 'targetStudents',
      type: 'relationship',
      relationTo: 'students',
      hasMany: true,
      admin: {
        description: 'Target individual students (overrides classes/paths)',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        description: 'User who created this announcement',
        readOnly: true,
      },
    },
    {
      name: 'sentAt',
      type: 'date',
      admin: {
        description: 'When the announcement was actually sent',
        readOnly: true,
      },
    },
  ],
  timestamps: true,
}
