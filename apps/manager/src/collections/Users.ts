import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAdmin } from '../access/isAdmin'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'name',
  },
  access: {
    read: isAuthenticated,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  auth: {
    useAPIKey: true,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Name',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'teacher',
      options: [
        { label: 'Administrador', value: 'admin' },
        { label: 'Coordenador', value: 'coordinator' },
        { label: 'Professor', value: 'teacher' },
        { label: 'Bot', value: 'bot' },
      ],
      saveToJWT: true,
    },
  ],
}
