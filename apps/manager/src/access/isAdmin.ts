import type { Access } from 'payload'

export const isAdmin: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return user.role === 'admin'
}
