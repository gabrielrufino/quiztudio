import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAdmin } from '../access/isAdmin'
import { isAdminOrCoordinator } from '../access/isAdminOrCoordinator'
import { isBot } from '../access/isBot'

export const XPTransactions: CollectionConfig = {
  slug: 'xp-transactions',
  labels: {
    singular: 'XP Transaction',
    plural: 'XP Transactions',
  },
  access: {
    read: isAuthenticated,
    create: isBot,
    update: isAdminOrCoordinator,
    delete: isAdmin,
  },
  admin: {
    hidden: true,
    useAsTitle: 'reason',
    defaultColumns: ['amount', 'reason'],
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'students',
      required: true,
      hasMany: false,
      admin: {
        description: 'Student who earned or spent XP.',
      },
    },
    {
      name: 'amount',
      type: 'number',
      required: true,
      admin: {
        description: 'Positive for XP earned, negative for penalties.',
      },
    },
    {
      name: 'reason',
      type: 'select',
      required: true,
      options: [
        { label: 'Lesson Complete', value: 'lesson_complete' },
        { label: 'Section Bonus', value: 'section_bonus' },
        { label: 'Path Bonus', value: 'path_bonus' },
        { label: 'Daily Streak', value: 'daily_streak' },
        { label: 'Contest Bonus', value: 'contest_bonus' },
        { label: 'Penalty', value: 'penalty' },
      ],
      admin: {
        description: 'Reason for the XP transaction.',
      },
    },
    {
      name: 'context',
      type: 'json',
      admin: {
        description: 'Raw data: lesson key, stats, breakdown.',
      },
    },
  ],
  hooks: {
    afterChange: [
      async ({ operation, doc, req }) => {
        if (operation !== 'create') return

        const transaction = doc as { user: string; amount: number }
        const studentId =
          typeof transaction.user === 'object'
            ? (transaction.user as { id: string }).id
            : transaction.user

        if (!studentId) return

        // Recompute totalXP from all transactions for this student
        const allTx = await req.payload.find({
          collection: 'xp-transactions',
          where: { user: { equals: studentId } },
          pagination: false,
          depth: 0,
        })

        const totalXP = allTx.docs.reduce(
          (sum: number, t: any) => sum + (typeof t.amount === 'number' ? t.amount : 0),
          0,
        )

        await req.payload.update({
          collection: 'students',
          id: studentId,
          data: { totalXP },
        })
      },
    ],
  },
  timestamps: true,
}
