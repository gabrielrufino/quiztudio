import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isBot } from '../access/isBot'

export const Answers: CollectionConfig = {
  slug: 'answers',
  admin: {
    useAsTitle: 'question',
  },
  access: {
    read: isAuthenticated,
    create: isBot,
    update: isBot,
    delete: isBot,
  },
  fields: [
    {
      name: 'poll_id',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'question',
      type: 'relationship',
      relationTo: 'questions',
      required: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'students',
      required: true,
    },
    {
      name: 'class',
      type: 'relationship',
      relationTo: 'classes',
      required: false,
      admin: {
        description: 'Class associated with this answer session',
      },
    },
    {
      name: 'selected_option',
      type: 'number',
    },
    {
      name: 'is_correct',
      type: 'checkbox',
    },
  ],
}
