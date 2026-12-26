import { getDb } from '@/lib/db'
import { PayloadRequest } from 'payload'

interface AggregationResult {
  _id: string
  totalXP: number
}

function resolveTimezone(value: string | null | undefined): string {
  if (!value) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: value })
    return value
  } catch {
    return 'UTC'
  }
}

/**
 * Handler for GET /learners/leaderboard — returns ranked learners by XP.
 * Supports optional path_id filter.
 */
export async function leaderboardHandler(request: PayloadRequest): Promise<Response> {
  try {
    if (!request.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const query = request.query as Record<string, string>

    // Fetch bot-config timezone for streak calculation
    const botConfig = (await request.payload.findGlobal({ slug: 'bot-config' })) as {
      timezone?: string
    }
    const timezone = resolveTimezone(botConfig?.timezone)

    // Build match filters
    const matchFilters: Record<string, { in: string[] }> = {}
    let learnerIds: string[] = []

    if (query.path_id) {
      const pathDoc = await request.payload.find({
        collection: 'paths',
        where: { id: { equals: query.path_id } },
        depth: 0,
      })

      if (pathDoc.docs.length > 0) {
        const userProgress =
          (pathDoc.docs[0] as { usersProgress?: { user: string | { id: string } }[] })
            .usersProgress || []

        learnerIds = userProgress.map((up) => {
          const userId = typeof up.user === 'object' ? up.user.id : up.user
          return userId
        })
      }
    }

    if (learnerIds.length > 0) {
      matchFilters._id = { in: learnerIds }
    }

    const xpDb = await getDb()
    const xpCollection = xpDb.collection('xp-transactions')

    const pipeline = []
    if (Object.keys(matchFilters).length > 0) {
      pipeline.push({ $match: matchFilters })
    }
    pipeline.push(
      {
        $group: {
          _id: '$user',
          totalXP: { $sum: '$amount' },
        },
      },
      { $sort: { totalXP: -1 } },
    )

    const results = await xpCollection.aggregate(pipeline).toArray()

    // Batch-fetch all learners to avoid N+1 queries
    const learnerIdsFromResults = (results as AggregationResult[]).map((r) => r._id)

    if (learnerIdsFromResults.length === 0) {
      return Response.json([])
    }

    let learnerMap = new Map<
      string,
      { displayName: string; streak: number; lastActiveDate: string | null }
    >()

    const learnersRes = await request.payload.find({
      collection: 'learners',
      where: { id: { in: learnerIdsFromResults } },
      depth: 0,
    })

    for (const l of learnersRes.docs) {
      const learner = l as {
        id: string
        displayName?: string
        streak?: number
        lastActiveDate?: string
      }
      learnerMap.set(learner.id, {
        displayName: learner.displayName || 'Unknown',
        streak: learner.streak ?? 0,
        lastActiveDate: learner.lastActiveDate || null,
      })
    }

    // Enrich results — recalculate streak from lastActiveDate to avoid stale cache
    const enriched = (results as AggregationResult[]).map((doc, i) => {
      const learner = learnerMap.get(doc._id) || {
        displayName: 'Unknown',
        streak: 0,
        lastActiveDate: null,
      }

      // Recalculate real streak from lastActiveDate using bot timezone
      let realStreak = learner.streak
      if (learner.lastActiveDate) {
        const dateInTz = new Date().toLocaleDateString('en-CA', { timeZone: timezone })
        const today = new Date(`${dateInTz}T00:00:00.000Z`)

        // lastActiveDate is stored as the local day at UTC midnight; do not convert it again
        const lastActiveDay = new Date(learner.lastActiveDate)
        lastActiveDay.setUTCHours(0, 0, 0, 0)

        const diffDays = Math.floor(
          (today.getTime() - lastActiveDay.getTime()) / (1000 * 60 * 60 * 24),
        )
        if (diffDays > 1) {
          realStreak = 0 // streak broken
        }
      } else {
        realStreak = 0
      }

      return {
        id: doc._id,
        displayName: learner.displayName,
        totalXP: doc.totalXP,
        position: i + 1,
        streak: realStreak,
      }
    })

    return Response.json(enriched)
  } catch (error) {
    console.error('Error fetching leaderboard:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
