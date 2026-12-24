import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'

/**
 * Loads `.env.e2e` into `process.env`, overriding anything inherited from the shell.
 * Throws when the test database is the development one from `.env`, so tests never
 * write to development data.
 */
export function loadTestEnv(): Record<string, string> {
  const testEnvPath = path.resolve('.env.e2e')
  if (!fs.existsSync(testEnvPath)) {
    throw new Error('.env.e2e not found. Copy it from the template before running tests.')
  }

  const testEnv = dotenv.parse(fs.readFileSync(testEnvPath))
  if (!testEnv.DATABASE_URL) {
    throw new Error('.env.e2e must define DATABASE_URL.')
  }

  const devEnvPath = path.resolve('.env')
  const devEnv = fs.existsSync(devEnvPath) ? dotenv.parse(fs.readFileSync(devEnvPath)) : {}
  if (testEnv.DATABASE_URL === devEnv.DATABASE_URL) {
    throw new Error(
      '.env.e2e DATABASE_URL is the same as the development DATABASE_URL in .env. Use a separate test database.',
    )
  }

  Object.assign(process.env, testEnv)
  return testEnv
}
