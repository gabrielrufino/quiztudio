import type { Access } from 'payload'

export const isAdminOrCoordinator: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return user.role === 'admin' || user.role === 'coordinator'
}
