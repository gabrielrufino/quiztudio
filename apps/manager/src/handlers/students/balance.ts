import { getDb } from '@/lib/db'

/**
 * Handler for GET /students/:studentId/balance — returns the student's XP total
 * aggregated from the xp-transactions collection.
 */
export async function balanceHandler(request: any, studentId: string): Promise<Response> {
  try {
    if (!request.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const xpDb = await getDb()
    const xpCollection = xpDb.collection('xp-transactions')

    const result = await xpCollection
      .aggregate([
        { $match: { user: studentId } },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' },
          },
        },
      ])
      .toArray()

    const total = (result as unknown as { total?: number }[])[0]?.total ?? 0

    return Response.json({ total })
  } catch (error) {
    console.error('Error fetching XP balance:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
