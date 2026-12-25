import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAdmin } from '../access/isAdmin'
import { isBot } from '../access/isBot'
import { updateContestEntryScoreHandler } from '@/handlers/contest-entries/updateScore'

export const ContestEntries: CollectionConfig = {
  slug: 'contest-entries',
  labels: {
    singular: 'Contest Entry',
    plural: 'Contest Entries',
  },
  admin: {
    hidden: true,
    useAsTitle: 'contest',
  },
  access: {
    read: isAuthenticated,
    create: isBot,
    update: isBot,
    delete: isAdmin,
  },
  indexes: [
    {
      fields: ['contest', 'learner'],
      unique: true,
    },
  ],
  endpoints: [
    {
      path: '/:id/score',
      method: 'patch',
      handler: async (req) => {
        const routeParams = req.routeParams as { id: string }
        return updateContestEntryScoreHandler(req, routeParams.id)
      },
    },
  ],
  fields: [
    {
      name: 'contest',
      type: 'relationship',
      relationTo: 'contests',
      required: true,
      admin: {
        description: 'The contest',
      },
    },
    {
      name: 'learner',
      type: 'relationship',
      relationTo: 'learners',
      required: true,
      admin: {
        description: 'The learner',
      },
    },
    {
      name: 'joinedAt',
      type: 'date',
      defaultValue: () => new Date().toISOString(),
      admin: {
        description: 'When the learner joined',
      },
    },
    {
      name: 'score',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Contest score (correct answers × xpMultiplier)',
      },
    },
    {
      name: 'questionsAttempted',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Questions answered in this contest',
      },
    },
    {
      name: 'questionsCorrect',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Correct answers in this contest',
      },
    },
    {
      name: 'leaderboardPosition',
      type: 'number',
      admin: {
        description: 'Cached rank position',
      },
    },
  ],
  timestamps: true,
}
