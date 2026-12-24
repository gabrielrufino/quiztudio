import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAdmin } from '../access/isAdmin'
import { isAdminOrCoordinator } from '../access/isAdminOrCoordinator'

export const Classes: CollectionConfig = {
  slug: 'classes',
  admin: {
    useAsTitle: 'name',
  },
  access: {
    read: isAuthenticated,
    create: isAdminOrCoordinator,
    update: isAdminOrCoordinator,
    delete: isAdmin,
  },
  indexes: [
    {
      fields: ['teacher'],
    },
    {
      fields: ['students'],
    },
  ],
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: {
        description: 'Class name',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Class description',
      },
    },
    {
      name: 'teacher',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        description: 'Coordinator or teacher responsible for the class',
      },
    },
    {
      name: 'students',
      type: 'relationship',
      relationTo: 'students',
      hasMany: true,
      admin: {
        description: 'Students enrolled in this class',
      },
    },
    {
      name: 'paths',
      type: 'relationship',
      relationTo: 'paths',
      hasMany: true,
      admin: {
        description: 'Paths available in this class',
      },
    },
  ],
}
