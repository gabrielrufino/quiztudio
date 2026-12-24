import type { Access } from 'payload'

/**
 * Blocks question deletion when at least one answer references the question.
 * When no answers exist, allows admin, coordinator, or the question's author.
 */
export const canDeleteQuestion: Access = async ({ req: { user, payload }, id }) => {
  if (!user || user.collection !== 'users') return false
  if (!id) return false

  const questionId = id as string

  const answersCount = await payload.count({
    collection: 'answers',
    where: { question: { equals: questionId } },
  })

  if (answersCount.totalDocs > 0) return false

  if (user.role === 'admin' || user.role === 'coordinator') return true
  if (user.role !== 'teacher') return false

  let questionDoc: any
  try {
    questionDoc = await payload.findByID({
      collection: 'questions',
      id: questionId,
      depth: 0,
    })
  } catch {
    return false
  }

  if (typeof questionDoc.author === 'string') return questionDoc.author === user.id
  if (typeof questionDoc.author === 'object' && questionDoc.author)
    return questionDoc.author.id === user.id
  return false
}
