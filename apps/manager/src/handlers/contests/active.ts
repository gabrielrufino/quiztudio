import type { PayloadRequest } from 'payload'

/**
 * Handler for GET /contests/active — returns all currently active contests.
 * A contest is active when isActive is true and startsAt <= now <= endsAt.
 */
export async function activeContestsHandler(req: PayloadRequest): Promise<Response> {
  try {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const now = new Date().toISOString()

    const result = await req.payload.find({
      collection: 'contests',
      where: {
        and: [
          { isActive: { equals: true } },
          { startsAt: { less_than_equal: now } },
          { endsAt: { greater_than_equal: now } },
        ],
      },
      depth: 1,
      sort: '-startsAt',
    })

    return Response.json(result.docs)
  } catch (error) {
    console.error('Error fetching active contests:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
