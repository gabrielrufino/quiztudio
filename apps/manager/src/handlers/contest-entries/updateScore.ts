import type { PayloadRequest } from 'payload'
import { ObjectId } from 'mongodb'
import { getDb } from '@/lib/db'

/** Parse request body safely — handles objects, ReadableStreams, and null */
function parseRequestBody(body: unknown): Record<string, unknown> {
  if (typeof body === 'object' && !Array.isArray(body) && body !== null) {
    return body as Record<string, unknown>
  }
  return {}
}

function isBot(req: PayloadRequest): boolean {
  const user = req.user as { collection?: string; role?: string } | null
  return user?.collection === 'users' && user.role === 'bot'
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0
}

/**
 * Handler for PATCH /contest-entries/:id/score — increments a student's contest score
 * after each answer. Body: { points, questionsAttempted, questionsCorrect }.
 * Restricted to the bot user, since custom endpoints do not inherit collection access rules.
 */
export async function updateContestEntryScoreHandler(
  req: PayloadRequest,
  entryId: string,
): Promise<Response> {
  try {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!isBot(req)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = parseRequestBody(req.body)
    const { points, questionsAttempted, questionsCorrect } = body

    if (
      !isNonNegativeNumber(points) ||
      !isNonNegativeInteger(questionsAttempted) ||
      !isNonNegativeInteger(questionsCorrect)
    ) {
      return Response.json({ error: 'Invalid score payload.' }, { status: 400 })
    }

    if (!ObjectId.isValid(entryId)) {
      return Response.json({ error: 'Contest entry not found.' }, { status: 404 })
    }

    // Atomic increment avoids lost updates when answers for the same entry are processed concurrently
    const db = await getDb()
    const result = await db.collection('contest-entries').updateOne(
      { _id: new ObjectId(entryId) },
      {
        $inc: { score: points, questionsAttempted, questionsCorrect },
        $set: { updatedAt: new Date() },
      },
    )

    if (result.matchedCount === 0) {
      return Response.json({ error: 'Contest entry not found.' }, { status: 404 })
    }

    const updated = await req.payload.findByID({
      collection: 'contest-entries',
      id: entryId,
      depth: 0,
    })

    return Response.json(updated)
  } catch (error) {
    console.error('Error updating contest entry score:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
