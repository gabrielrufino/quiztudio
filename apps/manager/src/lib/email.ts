import type { Payload } from 'payload'

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export interface SendInvitationEmailParams {
  to: string
  displayName: string
  inviteCode: string
  botUrl: string
}

export async function sendInvitationEmail(
  payload: Payload,
  { to, displayName, inviteCode, botUrl }: SendInvitationEmailParams,
): Promise<void> {
  await payload.sendEmail({
    to,
    subject: 'Welcome to Quiztudio — Your Invitation',
    html: `
      <h1>Welcome to Quiztudio, ${escapeHtml(displayName)}!</h1>
      <p>Your coordinator registered you on Quiztudio. To link your Telegram account:</p>
      <ol>
        <li>Open the Quiztudio bot: <a href="${escapeHtml(botUrl)}">${escapeHtml(botUrl)}</a></li>
        <li>Send <code>/start</code> and enter your invite code below.</li>
      </ol>
      <table style="border-collapse: collapse; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 16px; border: 1px solid #ddd; font-weight: bold;">Invite Code</td>
          <td style="padding: 8px 16px; border: 1px solid #ddd; font-family: monospace; font-size: 1.2em;">${escapeHtml(inviteCode)}</td>
        </tr>
      </table>
      <p>The invite code is secret, only you should use it. It expires in 30 days and works only once.</p>
      <p>If you did not expect this email, please ignore it.</p>
    `,
  })
}
