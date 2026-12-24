import type { Access } from 'payload'

/**
 * Grants access to admins, coordinators, or the document's author (a user
 * with role `teacher`). Used for update and delete operations on content
 * documents (questions, paths).
 *
 * Falls back to role-only check when no document ID is available (e.g. `create`).
 */
export const isAuthorOrAdminOrCoordinator: Access = async ({ req: { user, payload }, id }) => {
  if (!user || user.collection !== 'users') return false
  if (user.role === 'admin' || user.role === 'coordinator') return true
  if (user.role !== 'teacher') return false
  if (!id) return true

  let doc: any = null
  for (const collection of ['questions', 'paths'] as const) {
    try {
      doc = await payload.findByID({
        collection,
        id: id as string,
        depth: 0,
      })
      if (doc) break
    } catch {
      // Document not found in this collection, try next
    }
  }

  if (!doc) return true
  if (typeof doc.author === 'string') return doc.author === user.id
  if (typeof doc.author === 'object' && doc.author) return doc.author.id === user.id
  return false
}
