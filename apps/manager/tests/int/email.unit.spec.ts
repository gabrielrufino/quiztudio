import { describe, expect, it, vi } from 'vitest'
import { sendInvitationEmail } from '@/lib/email'

const BOT_URL = 'https://t.me/quiztudio_bot'

describe('sendInvitationEmail', () => {
  it('calls payload.sendEmail with the correct subject and recipients', async () => {
    const sendEmailSpy = vi.fn().mockResolvedValue(undefined)
    const mockPayload = { sendEmail: sendEmailSpy } as any

    await sendInvitationEmail(mockPayload, {
      to: 'student@example.com',
      displayName: 'Alice',
      inviteCode: 'K7QM-2XRT',
      botUrl: BOT_URL,
    })

    expect(sendEmailSpy).toHaveBeenCalledTimes(1)
    const call = sendEmailSpy.mock.calls[0][0]
    expect(call.to).toBe('student@example.com')
    expect(call.subject).toBe('Welcome to Quiztudio — Your Invitation')
  })

  it('includes the invite code and the bot link', async () => {
    const sendEmailSpy = vi.fn().mockResolvedValue(undefined)
    const mockPayload = { sendEmail: sendEmailSpy } as any

    await sendInvitationEmail(mockPayload, {
      to: 'student@example.com',
      displayName: 'Bob',
      inviteCode: 'K7QM-2XRT',
      botUrl: BOT_URL,
    })

    const html: string = sendEmailSpy.mock.calls[0][0].html
    expect(html).toContain('K7QM-2XRT')
    expect(html).toContain(BOT_URL)
    expect(html).not.toContain('Class Code')
  })

  it('escapes HTML special characters in user-provided values', async () => {
    const sendEmailSpy = vi.fn().mockResolvedValue(undefined)
    const mockPayload = { sendEmail: sendEmailSpy } as any

    await sendInvitationEmail(mockPayload, {
      to: 'student@example.com',
      displayName: '<script>alert("xss")</script>',
      inviteCode: "a'b&c",
      botUrl: 'https://t.me/"><img src=x>',
    })

    const html: string = sendEmailSpy.mock.calls[0][0].html
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img src=x>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('&#39;')
    expect(html).toContain('&amp;')
    expect(html).toContain('&quot;')
  })
})
