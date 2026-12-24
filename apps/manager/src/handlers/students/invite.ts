import type { PayloadRequest } from 'payload'

import { isAdminOrCoordinator } from '@/access/isAdminOrCoordinator'
import { issueStudentInvitation } from '@/lib/invitations'

interface StudentDoc {
  id: string
  email: string
  displayName?: string | null
  telegramId?: number | null
}

interface MongoPayloadDB {
  collections: Record<string, { updateOne: (filter: object, update: object) => Promise<unknown> }>
}

type AccessRequest = Parameters<typeof isAdminOrCoordinator>[0]

function checkCoordinator(request: PayloadRequest): Response | null {
  if (!request.user) {
    return Response.json({ error: 'Unauthorized.' }, { status: 401 })
  }
  if (!isAdminOrCoordinator({ req: request } as AccessRequest)) {
    return Response.json({ error: 'Forbidden.' }, { status: 403 })
  }
  return null
}

async function findStudent(request: PayloadRequest, studentId: string): Promise<StudentDoc | null> {
  const res = await request.payload.find({
    collection: 'students',
    where: { id: { equals: studentId } },
    limit: 1,
    depth: 0,
  })
  return (res.docs[0] as unknown as StudentDoc) || null
}

function getStudentId(request: PayloadRequest): string {
  return (request.routeParams as { studentId: string }).studentId
}

/**
 * Handler for POST /students/:studentId/reissue-invite.
 * Generates a new invite code, invalidating the previous one, and emails it.
 * Only for students without a linked Telegram account.
 */
export async function reissueInviteHandler(request: PayloadRequest): Promise<Response> {
  const denied = checkCoordinator(request)
  if (denied) return denied

  try {
    const student = await findStudent(request, getStudentId(request))
    if (!student) {
      return Response.json({ error: 'Student not found.' }, { status: 404 })
    }
    if (student.telegramId) {
      return Response.json(
        { error: 'Student is already linked. Unlink the Telegram account first.' },
        { status: 409 },
      )
    }

    const { expiresAt } = await issueStudentInvitation(request.payload, student)
    return Response.json({ success: true, expiresAt: expiresAt.toISOString() })
  }
  catch (error) {
    console.error('Error reissuing student invite:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}

/**
 * Handler for POST /students/:studentId/unlink-telegram.
 * Frees the Telegram ID and clears any invite code, so the coordinator must reissue.
 */
export async function unlinkTelegramHandler(request: PayloadRequest): Promise<Response> {
  const denied = checkCoordinator(request)
  if (denied) return denied

  try {
    const studentId = getStudentId(request)
    const student = await findStudent(request, studentId)
    if (!student) {
      return Response.json({ error: 'Student not found.' }, { status: 404 })
    }
    if (!student.telegramId) {
      return Response.json({ error: 'Student has no linked Telegram account.' }, { status: 409 })
    }

    // telegramId is a unique sparse index. Storing null would block a second unlinked student,
    // so the field is removed with $unset through the Mongoose model.
    const { collections } = request.payload.db as unknown as MongoPayloadDB
    await collections.students.updateOne(
      { _id: studentId },
      {
        $unset: { telegramId: '', inviteCodeExpiresAt: '', inviteCodeUsedAt: '' },
        $set: { inviteCodeHash: null },
      },
    )

    return Response.json({ success: true })
  }
  catch (error) {
    console.error('Error unlinking student Telegram:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
