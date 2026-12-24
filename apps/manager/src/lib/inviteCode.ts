import { createHmac, randomBytes } from 'crypto'

// Crockford base32: no I, L, O or U, so the code is easy to read and type.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CODE_LENGTH = 8
const INVITE_CODE_TTL_MS = 30 * 24 * 60 * 60 * 1000

export function generateInviteCode(): string {
  // 256 is a multiple of 32, so masking each byte with 31 gives an unbiased index.
  let code = ''
  for (const byte of randomBytes(CODE_LENGTH)) {
    code += ALPHABET[byte & 31]
  }
  return code
}

export function formatInviteCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

export function normalizeInviteCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
}

export function hashInviteCode(code: string): string {
  const secret = process.env.INVITE_CODE_SECRET
  if (!secret) {
    throw new Error('INVITE_CODE_SECRET is not set.')
  }
  return createHmac('sha256', secret).update(normalizeInviteCode(code)).digest('hex')
}

export function getInviteCodeExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + INVITE_CODE_TTL_MS)
}
