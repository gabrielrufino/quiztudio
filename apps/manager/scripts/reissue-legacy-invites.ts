import 'dotenv/config'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { issueStudentInvitation } from '@/lib/invitations'

/**
 * Reissues invite codes that were stored with the old bcrypt scheme.
 *
 * Those codes can no longer be validated, so each affected student gets a new code by email.
 * Students who already linked Telegram are skipped. Students without an email are listed,
 * because they cannot receive a code.
 *
 * Dry run by default. Pass `--apply` to send the emails.
 *   pnpm migrate:invites            # lists what would be reissued
 *   pnpm migrate:invites --apply    # reissues and sends the emails
 */

const BCRYPT_HASH = /^\$2[aby]?\$\d{2}\$/
const DELAY_BETWEEN_EMAILS_MS = 1000

interface LegacyStudent {
  id: string
  displayName?: string | null
  email?: string | null
  inviteCodeHash?: string | null
  telegramId?: number | null
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply')
  const payload = await getPayload({ config: await config })

  const { docs } = await payload.find({
    collection: 'students',
    pagination: false,
    depth: 0,
  })

  const legacy = (docs as unknown as LegacyStudent[]).filter(
    (student) => !student.telegramId && BCRYPT_HASH.test(student.inviteCodeHash ?? ''),
  )
  const withoutEmail = legacy.filter((student) => !student.email)
  const toReissue = legacy.filter((student) => student.email)

  console.log(`Mode: ${apply ? 'APPLY (emails will be sent)' : 'dry run (no changes)'}`)
  console.log(`Students with a legacy bcrypt invite and no Telegram: ${legacy.length}`)
  console.log(`To reissue: ${toReissue.length}`)

  for (const student of toReissue) {
    console.log(`  - ${student.id} ${student.displayName ?? ''} <${student.email}>`)
  }

  if (withoutEmail.length > 0) {
    console.log(`Without email (cannot be reissued, fix the email first): ${withoutEmail.length}`)
    for (const student of withoutEmail) {
      console.log(`  - ${student.id} ${student.displayName ?? ''}`)
    }
  }

  if (!apply) {
    console.log('Dry run finished. Run with --apply to reissue.')
    process.exit(0)
  }

  let succeeded = 0
  const failed: string[] = []
  for (const student of toReissue) {
    try {
      await issueStudentInvitation(payload, {
        id: student.id,
        email: student.email as string,
        displayName: student.displayName,
      })
      succeeded++
    } catch (error) {
      failed.push(student.id)
      console.error(`Failed for ${student.id}:`, error)
    }
    await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_EMAILS_MS))
  }

  console.log(`Reissued: ${succeeded}. Failed: ${failed.length}.`)
  if (failed.length > 0) {
    console.log(`Failed ids: ${failed.join(', ')}. Run the script again to retry them.`)
    process.exit(1)
  }
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
