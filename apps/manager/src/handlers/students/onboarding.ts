import type { Payload, PayloadRequest } from 'payload'

import { OnboardingSchema } from '@/schemas/students/onboarding'
import { rateLimit } from '@/lib/rateLimit'
import { hashInviteCode } from '@/lib/inviteCode'

const CHAT_ATTEMPTS_MAX = 5
const CHAT_ATTEMPTS_WINDOW_SECONDS = 15 * 60
const GLOBAL_ATTEMPTS_MAX = 100
const GLOBAL_ATTEMPTS_WINDOW_SECONDS = 60

interface StudentDoc {
  id: string
  telegramId?: number | null
  displayName?: string
  fullName?: string
  inviteCodeExpiresAt?: string | null
  inviteCodeUsedAt?: string | null
  classes?: Array<{ id: string, name?: string } | string> | null
}

function isCodeActive(student: StudentDoc, now: Date): boolean {
  if (student.telegramId || student.inviteCodeUsedAt || !student.inviteCodeExpiresAt) return false
  return new Date(student.inviteCodeExpiresAt).getTime() > now.getTime()
}

async function findTelegramOwner(payload: Payload, telegramId: number): Promise<string | null> {
  const res = await payload.find({
    collection: 'students',
    where: { telegramId: { equals: telegramId } },
    depth: 0,
  })
  return res.docs.length > 0 ? String(res.docs[0].id) : null
}

function telegramTakenResponse(): Response {
  return Response.json(
    { error: 'This Telegram ID is already linked to another account.' },
    { status: 409 },
  )
}

/**
 * Handler for POST /students/onboarding.
 *
 * Without `confirm`, validates the code and returns the student's name and classes,
 * so the bot can ask the user to confirm. With `confirm: true`, links the Telegram
 * account and invalidates the code.
 */
export async function onboardingHandler(request: PayloadRequest): Promise<Response> {
  try {
    const body = request.json && (await request.json())

    const parseResult = OnboardingSchema.safeParse(body)
    if (!parseResult.success) {
      return Response.json(
        {
          error: 'Invalid data.',
          details: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 },
      )
    }

    const { code, telegramId, confirm } = parseResult.data
    const tgId = Number(telegramId)
    if (!Number.isFinite(tgId) || tgId <= 0) {
      return Response.json({ error: 'Invalid Telegram ID.' }, { status: 400 })
    }

    const attemptsLimited = rateLimit(
      `onboarding-chat:${tgId}`,
      CHAT_ATTEMPTS_MAX,
      CHAT_ATTEMPTS_WINDOW_SECONDS,
    ) || rateLimit('onboarding-global', GLOBAL_ATTEMPTS_MAX, GLOBAL_ATTEMPTS_WINDOW_SECONDS)
    if (attemptsLimited) {
      return Response.json(
        { error: 'Too many attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(attemptsLimited.retryAfter) } },
      )
    }

    const studentsRes = await request.payload.find({
      collection: 'students',
      where: { inviteCodeHash: { equals: hashInviteCode(code) } },
      limit: 1,
      depth: 1,
    })

    const student = studentsRes.docs[0] as unknown as StudentDoc | undefined
    if (!student || !isCodeActive(student, new Date())) {
      return Response.json({ error: 'Invalid invite code.' }, { status: 401 })
    }

    const owner = await findTelegramOwner(request.payload, tgId)
    if (owner && owner !== String(student.id)) {
      return telegramTakenResponse()
    }

    if (!confirm) {
      const classNames = (student.classes || [])
        .map(c => (typeof c === 'object' && c !== null ? c.name : undefined))
        .filter((name): name is string => Boolean(name))

      return Response.json({
        success: true,
        requiresConfirmation: true,
        student: {
          displayName: student.displayName,
          fullName: student.fullName,
          classNames,
        },
      })
    }

    try {
      await request.payload.update({
        collection: 'students',
        id: student.id,
        data: {
          telegramId: tgId,
          inviteCodeHash: null,
          inviteCodeExpiresAt: null,
          inviteCodeUsedAt: new Date().toISOString(),
        },
      })
    }
    catch (error) {
      // A concurrent request may have linked this Telegram ID after the check above.
      const raceOwner = await findTelegramOwner(request.payload, tgId)
      if (raceOwner && raceOwner !== String(student.id)) {
        return telegramTakenResponse()
      }
      throw error
    }

    return Response.json({ success: true, message: 'Telegram linked successfully!' })
  }
  catch (error) {
    console.error('Error onboarding student:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
