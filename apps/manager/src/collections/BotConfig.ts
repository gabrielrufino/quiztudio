import type { Access, GlobalConfig } from 'payload'
import { isAdmin } from '../access/isAdmin'

const canReadBotConfig: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return user.role === 'admin' || user.role === 'bot'
}

export const BotConfig: GlobalConfig = {
  slug: 'bot-config',
  label: 'Bot Config',
  access: {
    read: canReadBotConfig,
    update: isAdmin,
  },
  fields: [
    {
      name: 'botName',
      type: 'text',
      label: 'Bot Name',
      required: true,
      admin: {
        description: 'Display name of this quiz bot (e.g., "JavaScript Quiz Bot").',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      admin: {
        description: 'Short description of what this bot is about.',
      },
    },
    {
      name: 'timezone',
      type: 'text',
      label: 'Timezone',
      defaultValue: 'UTC',
      admin: {
        description:
          'IANA timezone identifier (e.g. America/Sao_Paulo). Used for reminders and streak calculation.',
      },
    },
    {
      name: 'welcomeMessage',
      type: 'textarea',
      label: 'Welcome Message',
      admin: {
        description: 'Message sent to new learners when they join via /start.',
      },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      label: 'Logo',
    },
    {
      name: 'language',
      type: 'text',
      label: 'Language',
      defaultValue: 'pt-BR',
      admin: {
        description: 'Default language for bot messages (e.g., pt-BR, en).',
      },
    },
  ],
}
