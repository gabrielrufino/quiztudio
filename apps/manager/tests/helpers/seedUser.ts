import { randomBytes } from 'crypto'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

export const testUser = {
  name: 'Dev',
  email: 'dev@payloadcms.com',
  password: 'test',
  role: 'admin' as const,
}

/**
 * Seeds a test user for e2e admin tests.
 */
export async function seedTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  // Delete existing test user if any
  await payload
    .delete({
      collection: 'users',
      where: {
        email: {
          equals: testUser.email,
        },
      },
    })
    .catch(() => {
      // ignore cleanup errors
    })

  // Create fresh test user
  await payload.create({
    collection: 'users',
    data: testUser,
  })
}

export const testBot = {
  name: 'E2E Bot',
  email: 'e2e-bot@payloadcms.com',
  password: 'e2e-bot-password',
  role: 'bot' as const,
}

/**
 * Seeds a bot user and returns its API key, the same credential the Telegram bot sends
 * as `Authorization: users API-Key <key>`.
 */
export async function seedBotUser(): Promise<string> {
  const payload = await getPayload({ config })

  await payload
    .delete({ collection: 'users', where: { email: { equals: testBot.email } } })
    .catch(() => {
      // ignore cleanup errors
    })

  const apiKey = randomBytes(24).toString('hex')
  await payload.create({
    collection: 'users',
    data: { ...testBot, enableAPIKey: true, apiKey },
  })

  return apiKey
}

/**
 * Cleans up test bot user
 */
export async function cleanupBotUser(): Promise<void> {
  const payload = await getPayload({ config })

  await payload
    .delete({ collection: 'users', where: { email: { equals: testBot.email } } })
    .catch(() => {
      // ignore cleanup errors
    })
}

/**
 * Cleans up test user after tests
 */
export async function cleanupTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  await payload
    .delete({
      collection: 'users',
      where: {
        email: {
          equals: testUser.email,
        },
      },
    })
    .catch(() => {
      // ignore cleanup errors
    })
}
