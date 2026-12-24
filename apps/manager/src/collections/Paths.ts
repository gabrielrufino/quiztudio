import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAuthorOrAdminOrCoordinator } from '../access/isAuthorOrAdminOrCoordinator'

export const Paths: CollectionConfig = {
  slug: 'paths',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'description'],
  },
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: isAuthorOrAdminOrCoordinator,
    delete: isAuthorOrAdminOrCoordinator,
  },
  versions: {
    drafts: true,
  },
  hooks: {
    beforeChange: [
      ({ req, operation, data }) => {
        if (operation === 'create' && req.user) {
          data.author = req.user.id
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        readOnly: true,
        description: 'User who created this learning path',
      },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'Display name of the learning path (e.g., "Cuidados com a Saúde")',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Short description shown to users',
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Only one active path should exist at a time.\nMark this as the primary learning path.',
      },
    },
    // --- Hierarquia aninhada: Seções com lições embutidas ---
    {
      name: 'sections',
      type: 'array',
      labels: {
        singular: 'Section',
        plural: 'Sections',
      },
      admin: {
        description: 'Section structure within this learning path',
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          admin: {
            description: 'Section name (e.g., "Hydration")',
          },
        },
        {
          name: 'slug',
          type: 'text',
          admin: {
            description: 'Friendly identifier for future URLs',
          },
        },
        {
          name: 'themeIcon',
          type: 'text',
          admin: {
            description: 'Emoji or icon representing this section',
            placeholder: '💧',
          },
        },
        {
          name: 'description',
          type: 'textarea',
          admin: {
            description: 'Brief section description',
          },
        },
        {
          name: 'order',
          type: 'number',
          required: true,
          admin: {
            description: 'Position within the path (lower = first)',
          },
        },
        {
          name: 'xpReward',
          type: 'number',
          min: 0,
          admin: {
            description:
              'XP bonus awarded once per student who completes any lesson in this section for the first time.',
          },
        },
        // --- Lições embutidas na seção (não reutilizadas entre paths) ---
        {
          name: 'lessons',
          type: 'array',
          labels: {
            singular: 'Lesson',
            plural: 'Lessons',
          },
          admin: {
            description: 'Lessons belonging to this section',
          },
          minRows: 0,
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              admin: {
                description: 'Lesson title (e.g., "Water and human body")',
              },
            },
            {
              name: 'order',
              type: 'number',
              required: true,
              admin: {
                description: 'Position within the section (lower = earlier)',
              },
            },
            {
              name: 'xpReward',
              type: 'number',
              required: true,
              min: 0,
              admin: {
                description: 'XP awarded upon lesson completion.',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'usersProgress',
      type: 'array',
      admin: {
        description: 'Individual progress for each student in this learning path',
        hidden: true,
      },
      fields: [
        {
          name: 'user',
          type: 'relationship',
          relationTo: 'students',
          required: true,
          hasMany: false,
          admin: {
            description: 'Student whose progress is being tracked',
          },
        },
        {
          name: 'lessonStats',
          type: 'array',
          labels: {
            singular: 'Lesson Stat',
            plural: 'Lesson Stats',
          },
          admin: {
            hidden: true,
          },
          fields: [
            {
              name: 'lessonKey',
              type: 'text',
              required: true,
              admin: {
                description: 'Composite key: pathId|sectionSlug|order',
              },
            },
            {
              name: 'questionsAttempted',
              type: 'number',
              defaultValue: 0,
              admin: {
                description: 'Number of questions answered in this lesson',
              },
            },
            {
              name: 'questionsCorrect',
              type: 'number',
              defaultValue: 0,
              admin: {
                description: 'Number of correct answers in this lesson',
              },
            },
            {
              name: 'attemptStartedAt',
              type: 'date',
              admin: {
                description:
                  'When the current attempt at this lesson started. Answers before this date are ignored.',
              },
            },
            {
              name: 'completedAt',
              type: 'date',
              admin: {
                description: 'When the lesson was completed',
              },
            },
          ],
        },
        {
          name: 'questionsAnswered',
          type: 'number',
          defaultValue: 0,
          admin: {
            description: 'Total number of questions answered by the user in this path',
          },
        },
        {
          name: 'currentPathSectionOrder',
          type: 'number',
          admin: {
            description: 'Current section order within the path (for hierarchical navigation)',
          },
        },
      ],
    },
  ],
}
