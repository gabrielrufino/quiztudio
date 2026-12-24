import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '@/access/isAuthenticated'
import { isAdminOrCoordinator } from '@/access/isAdminOrCoordinator'
import { onboardingHandler } from '@/handlers/students/onboarding'
import { reissueInviteHandler, unlinkTelegramHandler } from '@/handlers/students/invite'
import { leaderboardHandler } from '@/handlers/students/leaderboard'
import { balanceHandler } from '@/handlers/students/balance'
import { issueStudentInvitation } from '@/lib/invitations'

export const Students: CollectionConfig = {
  slug: 'students',
  labels: { plural: 'Students', singular: 'Student' },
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
    {
      name: 'invitePanel',
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '@/components/StudentInvitePanel',
            exportName: 'default',
          },
        },
      },
    },
    // --- Identity & Profile ---
    {
      name: 'displayName',
      type: 'text',
      required: true,
      label: 'Display Name',
    },
    {
      name: 'fullName',
      type: 'text',
      required: true,
      label: 'Full Name',
    },
    {
      name: 'matricula',
      type: 'text',
      label: 'Registration Number',
      admin: {
        description: 'Optional student registration number.',
      },
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
      label: 'Avatar',
    },
    // --- Email (required for student registration and invitation) ---
    {
      name: 'email',
      type: 'email',
      label: 'Email',
      required: true,
    },
    {
      name: 'telegramId',
      type: 'number',
      unique: true,
      label: 'Telegram ID',
      admin: {
        description: 'Telegram user ID — used for authentication and fast lookups.',
      },
      access: {
        update: ({ req }) => isAdminOrCoordinator({ req } as Parameters<typeof isAdminOrCoordinator>[0]) as boolean,
      },
    },
    // --- Engagement ---
    {
      name: 'streak',
      type: 'number',
      defaultValue: 0,
      label: 'Streak',
      admin: {
        description: 'Consecutive days the student has answered questions.',
      },
    },
    {
      name: 'lastActiveDate',
      type: 'date',
      label: 'Last Active Date',
      admin: {
        description: 'Last date the student answered a question.',
      },
    },
    {
      name: 'totalXP',
      type: 'number',
      defaultValue: 0,
      label: 'Total XP',
      admin: {
        description: 'Cached total XP earned by the student.',
      },
    },
    {
      name: 'leaderboardPosition',
      type: 'number',
      admin: {
        description: 'Ranking position across all students.',
      },
    },
    {
      name: 'classes',
      type: 'relationship',
      relationTo: 'classes',
      hasMany: true,
      label: 'Enrolled Classes',
    },
    // --- Invite Code (hashed with HMAC, never stored in plain) ---
    {
      name: 'inviteCodeHash',
      type: 'text',
      saveToJWT: false,
      access: {
        read: () => false,
      },
      admin: {
        hidden: true,
      },
    },
    {
      name: 'inviteCodeExpiresAt',
      type: 'date',
      label: 'Invite Code Expires At',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'inviteCodeUsedAt',
      type: 'date',
      label: 'Telegram Linked At',
      admin: {
        readOnly: true,
        description: 'Date the invite code was used to link the Telegram account.',
      },
    },
  ],
  hooks: {
    afterChange: [
      async ({ operation, doc, previousDoc, req }) => {
        if (!doc.email) {
          if (operation === 'create') {
            console.warn(
              `[Students.afterChange] Student ${doc.id} has no email — invitation email not sent.`,
            )
          }
          return
        }

        const student = doc as { classes?: string[]; inviteCodeHash?: string }
        const classIds: string[] = student.classes || []
        const prevStudent =
          (previousDoc as { classes?: string[]; inviteCodeHash?: string }) || undefined
        const prevClassIds: string[] = prevStudent?.classes || []

        // Determine whether we need to send an invitation:
        // - On create with classes, or
        // - On update when classes were added to a student who has not linked Telegram yet
        //   and has no invite code. Expired codes are reissued by the coordinator.
        const isCreateWithClasses = operation === 'create' && classIds.length > 0
        const hadInviteHash = Boolean(prevStudent?.inviteCodeHash || student.inviteCodeHash)
        const newClassesAdded =
          operation === 'update' &&
          classIds.length > 0 &&
          classIds.length > prevClassIds.length &&
          !hadInviteHash &&
          !doc.telegramId

        if (!isCreateWithClasses && !newClassesAdded) return

        try {
          await issueStudentInvitation(req.payload, {
            id: doc.id,
            email: doc.email,
            displayName: doc.displayName,
          })
        }
        catch (error) {
          console.error(
            `[Students.afterChange] Failed to send invitation email to ${doc.email}:`,
            error,
          )
        }
      },
    ],
  },
  endpoints: [
    {
      path: '/onboarding',
      method: 'post',
      handler: onboardingHandler,
    },
    {
      path: '/:studentId/reissue-invite',
      method: 'post',
      handler: reissueInviteHandler,
    },
    {
      path: '/:studentId/unlink-telegram',
      method: 'post',
      handler: unlinkTelegramHandler,
    },
    {
      path: '/leaderboard',
      method: 'get',
      handler: leaderboardHandler,
    },
    {
      path: '/:studentId/balance',
      method: 'get',
      handler: async (request) => {
        const routeParams = request.routeParams as { studentId: string }
        return balanceHandler(request, routeParams.studentId)
      },
    },
  ],
}
