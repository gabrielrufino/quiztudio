import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAdmin } from '../access/isAdmin'
import { isAdminOrCoordinator } from '../access/isAdminOrCoordinator'
import { activeContestsHandler } from '@/handlers/contests/active'
import { contestLeaderboardHandler } from '@/handlers/contests/leaderboard'

export const Contests: CollectionConfig = {
  slug: 'contests',
  labels: {
    singular: 'Contest',
    plural: 'Contests',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'isActive', 'startsAt', 'endsAt'],
  },
  access: {
    read: isAuthenticated,
    create: isAdminOrCoordinator,
    update: isAdminOrCoordinator,
    delete: isAdmin,
  },
  indexes: [
    {
      fields: ['startsAt', 'endsAt'],
    },
    {
      fields: ['isActive'],
    },
  ],
  endpoints: [
    {
      path: '/active',
      method: 'get',
      handler: activeContestsHandler,
    },
    {
      path: '/:id/leaderboard',
      method: 'get',
      handler: async (req) => {
        const routeParams = req.routeParams as { id: string }
        return contestLeaderboardHandler(req, routeParams.id)
      },
    },
  ],
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: {
        description: 'Contest display name (e.g., "Semana de Matemática")',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Brief description shown to students',
      },
    },
    {
      name: 'paths',
      type: 'relationship',
      relationTo: 'paths',
      hasMany: true,
      required: true,
      admin: {
        description: 'Paths whose questions count in this contest',
      },
    },
    {
      name: 'classes',
      type: 'relationship',
      relationTo: 'classes',
      hasMany: true,
      admin: {
        description: 'Classes eligible to participate (empty = all classes)',
      },
    },
    {
      name: 'startsAt',
      type: 'date',
      required: true,
      admin: {
        description: 'Contest start datetime',
      },
    },
    {
      name: 'endsAt',
      type: 'date',
      required: true,
      validate: (value, { siblingData }) => {
        const startsAt = (siblingData as { startsAt?: string }).startsAt
        if (value && startsAt && new Date(value) <= new Date(startsAt)) {
          return 'End date must be after the start date.'
        }
        return true
      },
      admin: {
        description: 'Contest end datetime',
      },
    },
    {
      name: 'xpMultiplier',
      type: 'number',
      defaultValue: 1.0,
      min: 0,
      admin: {
        description: 'Multiplier applied to XP earned during contest (e.g., 1.5 = 50% bonus)',
      },
    },
    {
      name: 'minQuestions',
      type: 'number',
      defaultValue: 1,
      min: 0,
      admin: {
        description: 'Minimum questions a student must answer to appear on the leaderboard',
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Whether the contest is currently accepting participants',
      },
    },
    {
      name: 'leaderboardVisible',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: 'Whether students can see the contest leaderboard',
      },
    },
  ],
  timestamps: true,
}
