import type { PayloadRequest } from 'payload'

/**
 * Handler for GET /announcements/pending — returns announcements pending delivery.
 * An announcement is pending when status is 'pending' and scheduledAt <= now.
 * Only accessible by the bot.
 */
export async function pendingAnnouncementsHandler(req: PayloadRequest): Promise<Response> {
  try {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (req.user.collection !== 'users' || req.user.role !== 'bot') {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const limitParam = Number(req.query?.limit) || 50
    const limit = Math.min(Math.max(limitParam, 1), 100)

    const now = new Date().toISOString()

    const result = await req.payload.find({
      collection: 'announcements',
      where: {
        and: [{ status: { equals: 'pending' } }, { scheduledAt: { less_than_equal: now } }],
      },
      depth: 1,
      sort: 'scheduledAt',
      limit,
    })

    return Response.json({
      docs: result.docs,
      totalDocs: result.totalDocs,
      limit: result.limit,
    })
  } catch (error) {
    console.error('Error fetching pending announcements:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
