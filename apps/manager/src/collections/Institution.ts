import type { Access, GlobalConfig } from 'payload'
import { isAdminOrCoordinator } from '../access/isAdminOrCoordinator'

const canReadInstitution: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return user.role === 'admin' || user.role === 'coordinator' || user.role === 'bot'
}

export const Institution: GlobalConfig = {
  slug: 'institution',
  access: {
    read: canReadInstitution,
    update: isAdminOrCoordinator,
  },
  fields: [
    {
      name: 'fantasyName',
      type: 'text',
      label: 'Fantasy Name',
      required: true,
    },
    {
      name: 'legalName',
      type: 'text',
      label: 'Legal Name',
      required: true,
    },
    {
      name: 'taxId',
      type: 'text',
      label: 'Tax ID / Registration Number',
    },
    {
      name: 'email',
      type: 'email',
      label: 'Email',
    },
    {
      name: 'phone',
      type: 'text',
      label: 'Phone',
    },
    {
      name: 'timezone',
      type: 'text',
      label: 'Timezone',
      defaultValue: 'America/Sao_Paulo',
      admin: {
        description:
          'IANA timezone identifier (e.g. America/Sao_Paulo). Used for lesson reminders scheduling.',
      },
    },
    {
      name: 'address',
      type: 'group',
      label: 'Address',
      fields: [
        {
          name: 'street',
          type: 'text',
          label: 'Street',
        },
        {
          name: 'city',
          type: 'text',
          label: 'City',
        },
        {
          name: 'state',
          type: 'text',
          label: 'State / Province',
        },
        {
          name: 'postalCode',
          type: 'text',
          label: 'Postal Code',
        },
        {
          name: 'country',
          type: 'text',
          label: 'Country',
        },
      ],
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      label: 'Logo',
    },
    {
      name: 'isActive',
      type: 'checkbox',
      label: 'Active',
      defaultValue: true,
    },
  ],
}
