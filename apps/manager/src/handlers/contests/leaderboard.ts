import type { PayloadRequest } from 'payload'
import { ObjectId } from 'mongodb'
import { getDb } from '@/lib/db'

interface LeaderboardEntry {
  _id: string
  score: number
  questionsAttempted: number
  questionsCorrect: number
  student: string | { _id: string }
}

/**
 * Handler for GET /contests/:id/leaderboard — returns the contest leaderboard
 * sorted by score descending. Supports optional `limit` query param (default 10, max 50).
 */
export async function contestLeaderboardHandler(
  req: PayloadRequest,
  contestId: string,
): Promise<Response> {
  try {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify contest exists
    const contest = await req.payload
      .findByID({
        collection: 'contests',
        id: contestId,
        depth: 0,
      })
      .catch(() => null)

    if (!contest) {
      return Response.json({ error: 'Contest not found.' }, { status: 404 })
    }

    const contestDoc = contest as { leaderboardVisible?: boolean; minQuestions?: number | null }

    // Check leaderboard visibility (admins can always see)
    if (!contestDoc.leaderboardVisible) {
      const user = req.user as { role?: string }
      if (user?.role !== 'admin') {
        return Response.json({ error: 'Leaderboard not available.' }, { status: 403 })
      }
    }

    const query = req.query as Record<string, string>
    const limit = Math.min(Math.max(Number.parseInt(query.limit || '10', 10) || 10, 1), 50)

    const db = await getDb()
    const entriesCollection = db.collection('contest-entries')

    const pipeline = [
      {
        $match: {
          contest: new ObjectId(contestId),
          questionsAttempted: { $gte: contestDoc.minQuestions ?? 0 },
        },
      },
      { $sort: { score: -1 } },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          score: 1,
          questionsAttempted: 1,
          questionsCorrect: 1,
          student: 1,
        },
      },
    ]

    const results = (await entriesCollection.aggregate(pipeline).toArray()) as LeaderboardEntry[]

    // Batch-fetch student names
    const studentIds = results
      .map((r) => {
        const s = r.student
        return typeof s === 'object'
          ? (s as any)?._id?.toString() || (s as any)?.toString()
          : s?.toString()
      })
      .filter(Boolean) as string[]

    let studentMap = new Map<string, string>()
    if (studentIds.length > 0) {
      const studentsRes = await req.payload.find({
        collection: 'students',
        where: { id: { in: studentIds } },
        depth: 0,
      })

      for (const s of studentsRes.docs) {
        const student = s as { id: string; displayName?: string }
        studentMap.set(student.id, student.displayName || 'Unknown')
      }
    }

    const leaderboard = results.map((entry, index) => ({
      position: index + 1,
      studentId: studentIds[index] || entry._id,
      displayName: studentMap.get(studentIds[index] || '') || 'Unknown',
      score: entry.score,
      questionsAttempted: entry.questionsAttempted,
      questionsCorrect: entry.questionsCorrect,
    }))

    return Response.json(leaderboard)
  } catch (error) {
    console.error('Error fetching contest leaderboard:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
