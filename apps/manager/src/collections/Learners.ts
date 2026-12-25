import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '@/access/isAuthenticated'
import { isAdmin } from '@/access/isAdmin'
import { registerHandler } from '@/handlers/learners/register'
import { leaderboardHandler } from '@/handlers/learners/leaderboard'
import { balanceHandler } from '@/handlers/learners/balance'

export const Learners: CollectionConfig = {
  slug: 'learners',
  labels: { plural: 'Learners', singular: 'Learner' },
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: isAuthenticated,
    delete: ({ req }) => Boolean(req.user),
  },
  admin: {
    useAsTitle: 'displayName',
  },
  fields: [
    // --- Identity & Profile ---
    {
      name: 'displayName',
      type: 'text',
      required: true,
      label: 'Display Name',
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
      label: 'Avatar',
    },
    {
      name: 'telegramId',
      type: 'number',
      unique: true,
      label: 'Telegram ID',
      admin: {
        description: 'Telegram user ID — set automatically when the learner joins via the bot.',
      },
      access: {
        update: ({ req }) => Boolean(req.user && req.user.collection === 'users' && (req.user as any).role === 'admin'),
      },
    },
    // --- Engagement ---
    {
      name: 'streak',
      type: 'number',
      defaultValue: 0,
      label: 'Streak',
      admin: {
        description: 'Consecutive days the learner has answered questions.',
      },
    },
    {
      name: 'lastActiveDate',
      type: 'date',
      label: 'Last Active Date',
      admin: {
        description: 'Last date the learner answered a question.',
      },
    },
    {
      name: 'totalXP',
      type: 'number',
      defaultValue: 0,
      label: 'Total XP',
      admin: {
        description: 'Cached total XP earned by the learner.',
      },
    },
    {
      name: 'leaderboardPosition',
      type: 'number',
      admin: {
        description: 'Ranking position across all learners.',
      },
    },
  ],
  endpoints: [
    {
      path: '/register',
      method: 'post',
      handler: registerHandler,
    },
    {
      path: '/leaderboard',
      method: 'get',
      handler: leaderboardHandler,
    },
    {
      path: '/:learnerId/balance',
      method: 'get',
      handler: async (request) => {
        const routeParams = request.routeParams as { learnerId: string }
        return balanceHandler(request, routeParams.learnerId)
      },
    },
  ],
}
