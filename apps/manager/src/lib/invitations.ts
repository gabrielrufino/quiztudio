import type { Payload } from 'payload'
import { sendInvitationEmail } from './email'
import {
  formatInviteCode,
  generateInviteCode,
  getInviteCodeExpiry,
  hashInviteCode,
} from './inviteCode'

export interface InvitationStudent {
  id: string
  email: string
  displayName?: string | null
}

/**
 * Generates a new invite code for the student, emails it and stores its hash.
 * Replaces any previous code, which stops working immediately.
 */
export async function issueStudentInvitation(
  payload: Payload,
  student: InvitationStudent,
): Promise<{ expiresAt: Date }> {
  const botUrl = process.env.TELEGRAM_BOT_URL
  if (!botUrl) {
    throw new Error('TELEGRAM_BOT_URL is not set.')
  }

  const code = generateInviteCode()
  const inviteCodeHash = hashInviteCode(code)
  const expiresAt = getInviteCodeExpiry()

  await sendInvitationEmail(payload, {
    to: student.email,
    displayName: student.displayName || '',
    inviteCode: formatInviteCode(code),
    botUrl,
  })

  // Persist only after email succeeds so a DB write failure doesn't block retries
  await payload.update({
    collection: 'students',
    id: student.id,
    data: {
      inviteCodeHash,
      inviteCodeExpiresAt: expiresAt.toISOString(),
      inviteCodeUsedAt: null,
    },
  })

  return { expiresAt }
}
