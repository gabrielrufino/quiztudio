import type { PayloadRequest } from 'payload'
import { rateLimit } from '@/lib/rateLimit'

const CHAT_ATTEMPTS_MAX = 10
const CHAT_ATTEMPTS_WINDOW_SECONDS = 15 * 60
const GLOBAL_ATTEMPTS_MAX = 200
const GLOBAL_ATTEMPTS_WINDOW_SECONDS = 60

/**
 * Handler for POST /learners/register.
 *
 * Self-registration: creates a new learner linked to a Telegram ID,
 * or returns the existing one if already registered.
 */
export async function registerHandler(request: PayloadRequest): Promise<Response> {
  try {
    const body = request.json && (await request.json())

    const telegramId = body?.telegramId
    const displayName = body?.displayName || body?.firstName || 'Learner'

    if (!telegramId) {
      return Response.json(
        { error: 'telegramId is required.' },
        { status: 400 },
      )
    }

    const tgId = Number(telegramId)
    if (!Number.isFinite(tgId) || tgId <= 0) {
      return Response.json({ error: 'Invalid Telegram ID.' }, { status: 400 })
    }

    const attemptsLimited = rateLimit(
      `register-chat:${tgId}`,
      CHAT_ATTEMPTS_MAX,
      CHAT_ATTEMPTS_WINDOW_SECONDS,
    ) || rateLimit('register-global', GLOBAL_ATTEMPTS_MAX, GLOBAL_ATTEMPTS_WINDOW_SECONDS)
    if (attemptsLimited) {
      return Response.json(
        { error: 'Too many attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(attemptsLimited.retryAfter) } },
      )
    }

    // Check if this Telegram ID is already registered
    const existing = await request.payload.find({
      collection: 'learners',
      where: { telegramId: { equals: tgId } },
      limit: 1,
      depth: 0,
    })

    if (existing.docs.length > 0) {
      return Response.json({
        success: true,
        learner: existing.docs[0],
        message: 'Already registered.',
      })
    }

    // Create new learner
    const learner = await request.payload.create({
      collection: 'learners',
      data: {
        telegramId: tgId,
        displayName: String(displayName),
      },
    })

    return Response.json({
      success: true,
      learner,
      message: 'Registration successful!',
    })
  }
  catch (error) {
    console.error('Error registering learner:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
