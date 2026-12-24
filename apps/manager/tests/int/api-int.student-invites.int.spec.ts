import { getPayload, type Payload, type PayloadRequest } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { onboardingHandler } from '@/handlers/students/onboarding'
import { reissueInviteHandler, unlinkTelegramHandler } from '@/handlers/students/invite'
import { generateInviteCode, getInviteCodeExpiry, hashInviteCode } from '@/lib/inviteCode'

let payload: Payload
const createdStudentIds: string[] = []
const coordinator = { id: 'coordinator-int', collection: 'users', role: 'coordinator' }
const teacher = { id: 'teacher-int', collection: 'users', role: 'teacher' }

function randomTelegramId(): number {
  return 900_000_000 + Math.floor(Math.random() * 99_999_999)
}

function jsonRequest(body: unknown): PayloadRequest {
  return { json: async () => body, payload, headers: new Headers() } as unknown as PayloadRequest
}

function userRequest(user: unknown, studentId: string): PayloadRequest {
  return {
    user,
    payload,
    routeParams: { studentId },
    headers: new Headers(),
  } as unknown as PayloadRequest
}

async function createStudent(label: string): Promise<string> {
  const student = await payload.create({
    collection: 'students',
    data: {
      displayName: `Invite ${label}`,
      fullName: `Invite ${label} Full`,
      email: `invite-${Math.random().toString(36).slice(2)}@payloadcms.com`,
    },
  })
  createdStudentIds.push(student.id)
  return student.id
}

/** Gives the student an active invite code, as the coordinator flow does, and returns the code. */
async function giveActiveInvite(studentId: string): Promise<string> {
  const code = generateInviteCode()
  await payload.update({
    collection: 'students',
    id: studentId,
    data: {
      inviteCodeHash: hashInviteCode(code),
      inviteCodeExpiresAt: getInviteCodeExpiry().toISOString(),
      inviteCodeUsedAt: null,
    },
  })
  return code
}

async function confirmLink(code: string, telegramId: number): Promise<Response> {
  return onboardingHandler(jsonRequest({ code, telegramId, confirm: true }))
}

describe('Student invites: link and unlink against MongoDB', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    for (const id of createdStudentIds) {
      await payload.delete({ collection: 'students', id }).catch(() => {})
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload API does not provide safe type for db destroy
      await (payload as any).db?.destroy()
    } catch {
      // ignore — database cleanup in tests
    }
  })

  describe('unlink-telegram', () => {
    it('frees the Telegram ID so another student can link it', async () => {
      const telegramId = randomTelegramId()
      const firstId = await createStudent('First')
      const secondId = await createStudent('Second')

      const firstCode = await giveActiveInvite(firstId)
      const linkResponse = await confirmLink(firstCode, telegramId)
      expect(linkResponse.status).toBe(200)

      const linked = await payload.findByID({ collection: 'students', id: firstId, depth: 0 })
      expect(linked.telegramId).toBe(telegramId)

      const unlinkResponse = await unlinkTelegramHandler(userRequest(coordinator, firstId))
      expect(unlinkResponse.status).toBe(200)

      const unlinked = await payload.findByID({ collection: 'students', id: firstId, depth: 0 })
      expect(unlinked.telegramId).toBeFalsy()
      expect(unlinked.inviteCodeHash).toBeFalsy()
      expect(unlinked.inviteCodeExpiresAt).toBeFalsy()
      expect(unlinked.inviteCodeUsedAt).toBeFalsy()

      const secondCode = await giveActiveInvite(secondId)
      const secondLinkResponse = await confirmLink(secondCode, telegramId)
      expect(secondLinkResponse.status).toBe(200)

      const second = await payload.findByID({ collection: 'students', id: secondId, depth: 0 })
      expect(second.telegramId).toBe(telegramId)
    })

    it('keeps other unlinked students valid when one is unlinked (sparse unique index)', async () => {
      const firstId = await createStudent('Sparse A')
      const secondId = await createStudent('Sparse B')
      const firstCode = await giveActiveInvite(firstId)
      await confirmLink(firstCode, randomTelegramId())
      await unlinkTelegramHandler(userRequest(coordinator, firstId))

      const secondResponse = await unlinkTelegramHandler(userRequest(coordinator, secondId))
      expect(secondResponse.status).toBe(409)
    })

    it('returns 409 when the student has no linked Telegram account', async () => {
      const studentId = await createStudent('Never Linked')
      const response = await unlinkTelegramHandler(userRequest(coordinator, studentId))
      expect(response.status).toBe(409)
    })

    it('returns 403 for a teacher', async () => {
      const studentId = await createStudent('Teacher Denied')
      const code = await giveActiveInvite(studentId)
      await confirmLink(code, randomTelegramId())

      const response = await unlinkTelegramHandler(userRequest(teacher, studentId))
      expect(response.status).toBe(403)

      const stillLinked = await payload.findByID({
        collection: 'students',
        id: studentId,
        depth: 0,
      })
      expect(stillLinked.telegramId).toBeTruthy()
    })
  })

  describe('reissue-invite', () => {
    it('refuses to reissue for a student who already linked Telegram', async () => {
      const studentId = await createStudent('Already Linked')
      const code = await giveActiveInvite(studentId)
      await confirmLink(code, randomTelegramId())

      const response = await reissueInviteHandler(userRequest(coordinator, studentId))
      expect(response.status).toBe(409)
    })
  })
})
