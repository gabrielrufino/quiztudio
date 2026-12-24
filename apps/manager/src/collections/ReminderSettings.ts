import type { Access, CollectionConfig } from 'payload'
import { isAdminOrCoordinator } from '../access/isAdminOrCoordinator'

const canReadReminderSettings: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return user.role === 'admin' || user.role === 'coordinator' || user.role === 'bot'
}

const timeOptions = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2)
    .toString()
    .padStart(2, '0')
  const m = i % 2 === 0 ? '00' : '30'
  const value = `${h}:${m}`
  return { label: value, value }
})

export const ReminderSettings: CollectionConfig = {
  slug: 'reminder-settings',
  labels: {
    singular: 'Reminder Settings',
    plural: 'Reminder Settings',
  },
  admin: {
    useAsTitle: 'id',
  },
  access: {
    read: canReadReminderSettings,
    create: isAdminOrCoordinator,
    update: isAdminOrCoordinator,
    delete: isAdminOrCoordinator,
  },
  fields: [
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'Enabled',
      defaultValue: false,
      admin: {
        description: 'Enable or disable study reminders for all students.',
      },
    },
    {
      name: 'daysOfWeek',
      type: 'select',
      label: 'Days of Week',
      hasMany: true,
      required: true,
      options: [
        { label: 'Monday', value: 'monday' },
        { label: 'Tuesday', value: 'tuesday' },
        { label: 'Wednesday', value: 'wednesday' },
        { label: 'Thursday', value: 'thursday' },
        { label: 'Friday', value: 'friday' },
        { label: 'Saturday', value: 'saturday' },
        { label: 'Sunday', value: 'sunday' },
      ],
      admin: {
        description: 'Days of the week when reminders should be sent.',
      },
    },
    {
      name: 'times',
      type: 'select',
      label: 'Times',
      hasMany: true,
      required: true,
      options: timeOptions,
      admin: {
        description: 'Times (in the institution timezone) when reminders should be sent.',
      },
    },
    {
      name: 'message',
      type: 'textarea',
      label: 'Custom Message',
      admin: {
        description: 'Custom reminder message. Leave empty to use the default message.',
      },
    },
  ],
}
