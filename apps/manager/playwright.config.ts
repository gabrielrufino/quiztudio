import { defineConfig, devices } from '@playwright/test'
import { loadTestEnv } from './tests/helpers/testEnv'

/**
 * Loads e2e-specific environment variables (separate database from dev).
 * Overrides anything inherited from the shell and refuses the development database.
 */
const testEnv = loadTestEnv()

/**
 * The e2e server runs on its own port and build directory. This keeps it apart from a
 * developer's `pnpm dev` server on 3000, which must never be reused by the tests.
 */
const E2E_PORT = Number(process.env.E2E_PORT ?? 3100)
const baseURL = `http://localhost:${E2E_PORT}`
process.env.E2E_BASE_URL = baseURL

/** See https://playwright.dev/docs/test-configuration. */
export default defineConfig({
  testDir: './tests/e2e',
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  webServer: {
    command: `rm -rf .next-e2e && cross-env NODE_OPTIONS=--no-deprecation next dev --port ${E2E_PORT}`,
    reuseExistingServer: false,
    url: baseURL,
    timeout: 120_000,
    env: {
      ...testEnv,
      NEXT_DIST_DIR: '.next-e2e',
      // Next.js loads `.env` on its own. Point SMTP at a closed port so no test can send real mail.
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1',
    },
  },
})
