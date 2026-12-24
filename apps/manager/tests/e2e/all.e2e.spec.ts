import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import {
  seedTestUser,
  cleanupTestUser,
  seedBotUser,
  cleanupBotUser,
  testUser,
} from '../helpers/seedUser'
import { login } from '../helpers/login'

// Resolve config with import.meta.url so tsx/esm handles .ts extension
const _configURL = new URL('../../src/payload.config.ts', import.meta.url)
let configModule: any

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000'

async function loadConfig(): Promise<any> {
  if (!configModule) {
    const mod = await import(_configURL.href)
    configModule = typeof mod.default === 'object' ? mod.default : mod
  }
  return configModule
}

/** Returns a fresh, authenticated Payload SDK instance via HTTP login. */
async function getAuthedPayload(): Promise<any> {
  const cfg = await loadConfig()
  const p = await getPayload({ config: cfg })

  // Authenticate via HTTP (the SDK local-login has known quirks in v3.85.0).
  const res = await fetch(`${baseURL}/api/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testUser.email, password: testUser.password }),
  })

  if (!res.ok) {
    throw new Error(`HTTP login failed (${res.status}): ${await res.text()}`)
  }

  const body = await res.json()

  // Build a minimal request-like object that Payload's accessControl recognises.
  const authReq = {
    user: { id: body?.user?.id ?? testUser.email, collection: 'users' },
    token: body.token,
    locale: 'fallback',
    cookies: {},
    headers: new Headers(),
  }

  // Store references to the ORIGINAL methods *before* we override them (avoids infinite recursion).
  const origFind = p.find.bind(p)
  const origFindByID = p.findByID.bind(p)
  const origCreate = p.create.bind(p)
  const origUpdate = p.update.bind(p)
  const origDelete = p.delete.bind(p)

  ;(p as any).find = async (opts: any) => origFind({ ...opts, req: authReq })
  ;(p as any).findByID = async (opts: any) => origFindByID({ ...opts, req: authReq })
  ;(p as any).create = async (opts: any) => origCreate({ ...opts, req: authReq })
  ;(p as any).update = async (opts: any) => origUpdate({ ...opts, req: authReq })
  ;(p as any).delete = async (opts: any) => origDelete({ ...opts, req: authReq })

  return p
}

// ===========================================================================
// Frontend
// ===========================================================================
test.describe('Frontend', () => {
  test('can go on homepage', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/Payload Blank Template/)
    const heading = page.locator('h1').first()
    await expect(heading).toHaveText('Welcome to your new project.')
  })

  test('can access the custom my-route endpoint', async ({ page }) => {
    await page.goto('/my-route')
    await expect(page).toHaveURL('/my-route')
    const body = await page.textContent('body')
    expect(body).toContain('custom route')
  })
})

// ===========================================================================
// Admin Panel
// ===========================================================================
test.describe('Admin Panel', () => {
  test.beforeAll(async () => {
    await seedTestUser()
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  // ---------------------------------------------------------------------------
  // Dashboard & Users
  // ---------------------------------------------------------------------------
  test('can navigate to dashboard', async ({ page }) => {
    await login({ page, user: testUser })
    const dashboardArtifact = page.locator('span[title="Dashboard"]').first()
    await expect(dashboardArtifact).toBeVisible()
  })

  test('can navigate to list view', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/users')
    await expect(page).toHaveURL('/admin/collections/users')
    const listViewArtifact = page.locator('h1', { hasText: 'Users' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/users/create')
    await expect(page).toHaveURL(/\/admin\/collections\/users\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="email"]')
    await expect(editViewArtifact).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Media
  // ---------------------------------------------------------------------------
  test('can navigate to list view of Media', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/media')
    await expect(page).toHaveURL('/admin/collections/media')
    const listViewArtifact = page.locator('h1', { hasText: 'Media' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view of Media', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/media/create')
    await expect(page).toHaveURL(/\/admin\/collections\/media\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="alt"]')
    await expect(editViewArtifact).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Questions
  // ---------------------------------------------------------------------------
  test('can navigate to list view of Questions', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/questions')
    await expect(page).toHaveURL('/admin/collections/questions')
    const listViewArtifact = page.locator('h1', { hasText: 'Questions' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view of Questions', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/questions/create')
    await expect(page).toHaveURL(/\/admin\/collections\/questions\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="description"]')
    await expect(editViewArtifact).toBeVisible()
  })

  test('can create a Question with custom options', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/questions/create')
    await expect(page).toHaveURL(/\/admin\/collections\/questions\/[a-zA-Z0-9-_]+/)

    await page.locator('input[name="description"]').fill('What is the secret of the universe?')

    const addOptionBtn = page
      .locator(
        'button:has-text("Add option"), button:has-text("Add Option"), button:has-text("Add Row"), button:has-text("Add row")',
      )
      .first()
    await addOptionBtn.click()
    await addOptionBtn.click()

    await page.locator('input[name="options.0.text"]').fill('42')
    await page.locator('input[name="options.1.text"]').fill('Payload CMS')

    const firstOptionCheckbox = page.locator('input[name="options.0.isCorrect"]')
    await firstOptionCheckbox.check()

    const saveBtn = page
      .locator('button[id="action-save"], button:has-text("Save"), button[type="submit"]')
      .first()
    await saveBtn.click()

    await page.waitForURL(
      (url) => !url.href.endsWith('/create') && url.href.includes('/admin/collections/questions/'),
      { timeout: 15000 },
    )

    await expect(page.locator('input[name="description"]')).toHaveValue(
      'What is the secret of the universe?',
      { timeout: 10000 },
    )
  })

  // ---------------------------------------------------------------------------
  // Answers
  // ---------------------------------------------------------------------------
  test('can navigate to list view of Answers', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/answers')
    await expect(page).toHaveURL('/admin/collections/answers')
    const listViewArtifact = page.locator('h1', { hasText: 'Answers' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('blocks admin from creating Answers (only the bot writes them)', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/answers/create')
    await expect(page.locator('input[name="poll_id"]')).toHaveCount(0)
    await expect(page.locator('h1', { hasText: 'Unauthorized' })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Classes
  // ---------------------------------------------------------------------------
  test('can navigate to list view of Classes', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/classes')
    await expect(page).toHaveURL('/admin/collections/classes')
    const listViewArtifact = page.locator('h1', { hasText: 'Classes' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view of Classes', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/classes/create')
    await expect(page).toHaveURL(/\/admin\/collections\/classes\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="name"]')
    await expect(editViewArtifact).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Students
  // ---------------------------------------------------------------------------
  test('can navigate to list view of Students', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/students')
    await expect(page).toHaveURL('/admin/collections/students')
    const listViewArtifact = page.locator('h1', { hasText: 'Students' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view of Students', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/students/create')
    await expect(page).toHaveURL(/\/admin\/collections\/students\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="displayName"]')
    await expect(editViewArtifact).toBeVisible()
  })

  test('shows the Telegram access panel and unlinks a linked student', async ({ page }) => {
    const payload = await getPayload({ config: await loadConfig() })
    const telegramId = 9100000000 + Math.floor(Math.random() * 99_999_999)
    const student = await payload.create({
      collection: 'students',
      data: {
        displayName: 'E2E Panel Student',
        fullName: 'E2E Panel Student',
        email: `e2e-panel-${Date.now()}@payloadcms.com`,
        telegramId,
      },
    })

    try {
      await login({ page, user: testUser })
      await page.goto(`/admin/collections/students/${student.id}`)
      await expect(page.getByText('Telegram access')).toBeVisible()
      await expect(page.getByText(/^Linked to Telegram/)).toBeVisible()
      await expect(page.getByRole('button', { name: 'Reissue invite' })).toBeDisabled()

      page.once('dialog', (dialog) => dialog.accept())
      await page.getByRole('button', { name: 'Unlink Telegram' }).click()

      await expect(page.getByText('Not linked. No active invite code.')).toBeVisible({
        timeout: 15000,
      })
      const unlinked = await payload.findByID({ collection: 'students', id: student.id, depth: 0 })
      expect(unlinked.telegramId).toBeFalsy()
    } finally {
      await payload.delete({ collection: 'students', id: student.id }).catch(() => {})
    }
  })

  // ---------------------------------------------------------------------------
  // Paths
  // ---------------------------------------------------------------------------
  test('can navigate to list view of Paths', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/paths')
    await expect(page).toHaveURL('/admin/collections/paths')
    const listViewArtifact = page.locator('h1', { hasText: 'Paths' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view of Paths', async ({ page }) => {
    await login({ page, user: testUser })
    await page.goto('/admin/collections/paths/create')
    await expect(page).toHaveURL(/\/admin\/collections\/paths\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="title"]')
    await expect(editViewArtifact).toBeVisible()
  })
})

// ===========================================================================
// Custom Endpoints — uses Payload SDK directly (no browser session fragility)
// ===========================================================================
test.describe('Custom Endpoints', () => {
  // Pre-created data IDs shared across tests
  let telegramStudentId: string | null = null
  let e2eQuestionIds: string[] = []
  // API key of the bot user, sent the same way the Telegram bot does it
  let botApiKey = ''
  const botHeaders = () => ({ Authorization: `users API-Key ${botApiKey}` })

  test.beforeAll(async () => {
    // Always ensure fresh user + auth — admin panel's afterAll cleanup can fail silently due to isAdmin access control
    await seedTestUser()
    botApiKey = await seedBotUser()

    const p = await getAuthedPayload()

    // Cleanup previous run data
    // Users
    for (const doc of (
      await p.find({ collection: 'users', where: { name: { equals: 'E2E Endpoint Test User' } } })
    ).docs) {
      if (!doc.name.includes('Dev'))
        await p.delete({ collection: 'users', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({ collection: 'users', where: { email: { contains: 'e2e-endpoint-test@' } } })
    ).docs) {
      await p.delete({ collection: 'users', id: doc.id }).catch(() => {})
    }
    // Questions — catch all E2E-created questions by description keywords
    for (const doc of (
      await p.find({ collection: 'questions', where: { description: { contains: 'E2E' } } })
    ).docs) {
      await p.delete({ collection: 'questions', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({
        collection: 'questions',
        where: { description: { contains: 'How much water' } },
      })
    ).docs) {
      await p.delete({ collection: 'questions', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({
        collection: 'questions',
        where: { description: { contains: 'Which food group' } },
      })
    ).docs) {
      await p.delete({ collection: 'questions', id: doc.id }).catch(() => {})
    }
    // Students
    for (const doc of (
      await p.find({
        collection: 'students',
        where: { displayName: { equals: 'E2E Telegram Student' } },
      })
    ).docs) {
      await p.delete({ collection: 'students', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({ collection: 'students', where: { email: { contains: 'e2e-temp-' } } })
    ).docs) {
      await p.delete({ collection: 'students', id: doc.id }).catch(() => {})
    }
    // Paths
    for (const doc of (
      await p.find({ collection: 'paths', where: { title: { equals: 'Cuidados com a Saúde' } } })
    ).docs) {
      await p.delete({ collection: 'paths', id: doc.id }).catch(() => {})
    }
    // Classes
    for (const doc of (
      await p.find({ collection: 'classes', where: { name: { contains: 'E2E' } } })
    ).docs) {
      await p.delete({ collection: 'classes', id: doc.id }).catch(() => {})
    }
    // Answers
    for (const doc of (
      await p.find({ collection: 'answers', where: { poll_id: { contains: 'E2E' } } })
    ).docs) {
      await p.delete({ collection: 'answers', id: doc.id }).catch(() => {})
    }

    // Create student for progress tracking
    const student = await p.create({
      collection: 'students',
      data: {
        displayName: 'E2E Telegram Student',
        fullName: 'E2E Telegram Full Name',
        email: 'e2e-telegram-student@payloadcms.com',
        password: 'e2e123',
        telegram: {
          id: 9001234567,
          username: 'e2e_student',
          firstName: 'E2E',
          lastName: 'Student',
          locale: 'pt',
          isActive: true,
        },
      },
    })
    telegramStudentId = student.id

    // Build test path with embedded sections and lessons
    const pathDoc = await p.create({
      collection: 'paths',
      data: {
        title: 'Cuidados com a Saúde',
        description: 'Test health path for e2e',
        isActive: true,
        sections: [
          {
            title: 'Hydration Basics',
            slug: 'hydration-basics',
            themeIcon: '💧',
            description: 'Learn about water intake',
            order: 1,
            lessons: [{ title: 'Water Intake Guide', order: 1, xpReward: 30 }],
          },
          {
            title: 'Nutrition',
            slug: 'nutrition',
            themeIcon: '🥗',
            description: 'Healthy eating basics',
            order: 2,
            lessons: [{ title: 'Healthy Eating Tips', order: 1, xpReward: 30 }],
          },
        ],
      },
    })

    await p.update({
      collection: 'paths',
      id: pathDoc.id,
      data: { usersProgress: [{ user: student.id, completedLessonIds: [], questionsAnswered: 0 }] },
    })

    // Create test questions referencing the path lessons
    const waterQuestion = await p.create({
      collection: 'questions',
      data: {
        description: 'How much water should you drink daily?',
        options: [
          { text: '8 glasses', isCorrect: true },
          { text: '2 liters', isCorrect: false },
          { text: 'Only when thirsty', isCorrect: false },
        ],
        lessonKeys: [{ ref: `${pathDoc.id}|hydration-basics|1` }],
      },
    })

    const proteinQuestion = await p.create({
      collection: 'questions',
      data: {
        description: 'Which food group provides protein?',
        options: [
          { text: 'Dairy', isCorrect: true },
          { text: 'Grains', isCorrect: false },
        ],
        lessonKeys: [{ ref: `${pathDoc.id}|nutrition|1` }],
      },
    })

    e2eQuestionIds = [waterQuestion.id, proteinQuestion.id]
  })

  test.afterAll(async () => {
    const p = await getAuthedPayload()

    // Cleanup test data
    for (const doc of (
      await p.find({ collection: 'users', where: { name: { equals: 'E2E Endpoint Test User' } } })
    ).docs) {
      await p.delete({ collection: 'users', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({ collection: 'users', where: { email: { contains: 'e2e-endpoint-test@' } } })
    ).docs) {
      await p.delete({ collection: 'users', id: doc.id }).catch(() => {})
    }
    // Delete tracked E2E questions by ID (covers both water and protein questions)
    for (const id of e2eQuestionIds) {
      await p.delete({ collection: 'questions', id }).catch(() => {})
    }
    if (telegramStudentId) {
      await p.delete({ collection: 'students', id: telegramStudentId }).catch(() => {})
    }
    await cleanupBotUser()
    for (const doc of (
      await p.find({ collection: 'paths', where: { title: { equals: 'Cuidados com a Saúde' } } })
    ).docs) {
      await p.delete({ collection: 'paths', id: doc.id }).catch(() => {})
    }
    // Cleanup any remaining E2E data
    for (const doc of (
      await p.find({ collection: 'students', where: { email: { contains: 'e2e-temp-' } } })
    ).docs) {
      await p.delete({ collection: 'students', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({ collection: 'classes', where: { name: { contains: 'E2E' } } })
    ).docs) {
      await p.delete({ collection: 'classes', id: doc.id }).catch(() => {})
    }
    for (const doc of (
      await p.find({ collection: 'answers', where: { poll_id: { contains: 'E2E' } } })
    ).docs) {
      await p.delete({ collection: 'answers', id: doc.id }).catch(() => {})
    }
  })

  // ---------------------------------------------------------------------------
  // POST /api/students/onboarding
  // ---------------------------------------------------------------------------
  test.describe('POST /api/students/onboarding', () => {
    test('rejects missing code', async () => {
      const response = await fetch(`${baseURL}/api/students/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegramId: 9001234567 }),
      })
      expect(response.status).toBe(400)
    })

    test('rejects unknown invite code', async () => {
      const response = await fetch(`${baseURL}/api/students/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'ZZZZZZZZ', telegramId: 9001234567 }),
      })
      expect(response.status).toBe(401)
    })
  })

  // ---------------------------------------------------------------------------
  // POST /api/students/:id/reissue-invite and /unlink-telegram
  // ---------------------------------------------------------------------------
  test.describe('Coordinator student actions', () => {
    test('reissue-invite requires authentication', async () => {
      const response = await fetch(
        `${baseURL}/api/students/000000000000000000000000/reissue-invite`,
        {
          method: 'POST',
        },
      )
      expect(response.status).toBe(401)
    })

    test('unlink-telegram requires authentication', async () => {
      const response = await fetch(
        `${baseURL}/api/students/000000000000000000000000/unlink-telegram`,
        {
          method: 'POST',
        },
      )
      expect(response.status).toBe(401)
    })
  })

  // ---------------------------------------------------------------------------
  // GET /api/questions/random
  // ---------------------------------------------------------------------------
  test.describe('GET /api/questions/random', () => {
    test('returns 401 when no user is authenticated', async () => {
      const response = await fetch(`${baseURL}/api/questions/random`)
      expect(response.status).toBe(401)
    })

    test('returns a question when authenticated with telegram_id', async () => {
      const response = await fetch(`${baseURL}/api/questions/random?telegram_id=9001234567`, {
        headers: botHeaders(),
      })
      expect(response.status).toBe(200)
      const body = await response.json()
      expect(body.description).toBeDefined()
      expect(body.options).toBeDefined()
      expect(body.options.length).toBeGreaterThanOrEqual(2)
    })

    test('returns 400 for invalid telegram_id', async () => {
      const response = await fetch(`${baseURL}/api/questions/random?telegram_id=-1`, {
        headers: botHeaders(),
      })
      expect(response.status).toBe(400)
    })

    test('returns a question with lesson_ref filter', async () => {
      const p = await getAuthedPayload()
      const paths = await p.find({
        collection: 'paths',
        where: { 'sections.lessons.title': { equals: 'Water Intake Guide' } },
        limit: 1,
      })
      expect(paths.docs.length).toBeGreaterThan(0)
      const pathDoc = paths.docs[0] as any
      const section = pathDoc.sections?.find((s: any) => s.title === 'Hydration Basics')
      const lessonRef = `${pathDoc.id}|${section.slug}|1`

      const response = await fetch(
        `${baseURL}/api/questions/random?telegram_id=9001234567&lesson_ref=${lessonRef}`,
        { headers: botHeaders() },
      )
      expect(response.status).toBe(200)
      const body = await response.json()
      expect(body.description).toBeDefined()
    })

    test('returns 404 when no questions exist', async () => {
      const p = await getAuthedPayload()

      // Temporarily remove all questions
      const allQuestions = await p.find({ collection: 'questions', limit: 1000 })
      const savedQuestions = allQuestions.docs.map((q: any) => ({
        id: q.id,
        description: q.description,
        options: q.options,
        lessonKeys: q.lessonKeys || [],
      }))
      for (const q of savedQuestions) {
        await p.delete({ collection: 'questions', id: q.id }).catch(() => {})
      }

      try {
        const response = await fetch(`${baseURL}/api/questions/random?telegram_id=9001234567`, {
          headers: botHeaders(),
        })
        expect(response.status).toBe(404)
      } finally {
        // Restore questions even if assertion fails
        for (const q of savedQuestions) {
          await p.create({ collection: 'questions', data: q }).catch(() => {})
        }
      }
    })
  })

  // ---------------------------------------------------------------------------
  // POST /api/answers
  // ---------------------------------------------------------------------------
  test.describe('POST /api/answers', () => {
    test('creates an answer and marks is_correct', async () => {
      const p = await getAuthedPayload()

      const questions = await p.find({
        collection: 'questions',
        where: { description: { contains: 'How much water' } },
      })
      expect(questions.docs.length).toBeGreaterThan(0)
      const questionId = questions.docs[0].id

      const student = (
        await p.find({
          collection: 'students',
          where: { displayName: { equals: 'E2E Telegram Student' } },
        })
      ).docs[0]

      const answerPayload = {
        poll_id: `E2E-ANSWER-${Date.now()}`,
        question: questionId,
        user: student.id,
        selected_option: 0,
        is_correct: true,
      }

      const response = await fetch(`${baseURL}/api/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...botHeaders() },
        body: JSON.stringify(answerPayload),
      })

      expect(response.status).toBe(201)
      const body = await response.json()
      expect(body.doc.poll_id).toBe(answerPayload.poll_id)
      expect(body.doc.is_correct).toBe(true)

      await p.delete({ collection: 'answers', id: body.doc.id }).catch(() => {})
    })

    test('rejects answer creation without bot credentials', async () => {
      const response = await fetch(`${baseURL}/api/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selected_option: 0 }),
      })
      expect([401, 403]).toContain(response.status)
    })

    test('rejects bot answer without required fields', async () => {
      const response = await fetch(`${baseURL}/api/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...botHeaders() },
        body: JSON.stringify({ selected_option: 0 }),
      })
      expect(response.status).toBe(400)
    })
  })

  // ---------------------------------------------------------------------------
  // Access Control
  // ---------------------------------------------------------------------------
  test.describe('Access Control', () => {
    test('rejects unauthenticated access to protected collection endpoints', async () => {
      const response = await fetch(`${baseURL}/api/questions`)
      // Payload returns 403 for non-authenticated access to restricted collections
      expect([401, 403]).toContain(response.status)
    })

    test('rejects anonymous reads of students (email and telegramId are personal data)', async () => {
      const response = await fetch(`${baseURL}/api/students`)
      expect([401, 403]).toContain(response.status)
    })

    test('lets the bot read students with its API key', async () => {
      const response = await fetch(`${baseURL}/api/students?where[telegramId][equals]=9001234567`, {
        headers: botHeaders(),
      })
      expect(response.status).toBe(200)
    })

    test('rejects unauthenticated access to protected custom endpoints', async () => {
      const response2 = await fetch(`${baseURL}/api/students/leaderboard`)
      expect(response2.status).toBe(401)
    })
  })

  // ---------------------------------------------------------------------------
  // Write Operations via API
  // ---------------------------------------------------------------------------
  test.describe('Write Operations via API', () => {
    test('creates a class via API', async () => {
      const p = await getAuthedPayload()

      const cls = await p.create({
        collection: 'classes',
        data: {
          name: `E2E API Class ${Date.now()}`,
          description: 'Class created via API test',
        },
      })
      expect(cls.id).toBeDefined()
      expect(cls.name).toMatch(/^E2E API Class/)

      await p.delete({ collection: 'classes', id: cls.id }).catch(() => {})
    })

    test('creates a path with embedded sections and lessons via API', async () => {
      const p = await getAuthedPayload()

      const path = await p.create({
        collection: 'paths',
        data: {
          title: `E2E Test Path ${Date.now()}`,
          description: 'Path with nested lessons',
          isActive: true,
          sections: [
            {
              title: 'E2E Section',
              slug: `e2e-section-${Date.now()}`,
              order: 1,
              lessons: [{ title: 'E2E Lesson', order: 1, xpReward: 30 }],
            },
          ],
        },
      })
      expect(path.id).toBeDefined()
      expect(path.title).toMatch(/^E2E Test Path/)
      const section = (path as any).sections?.[0]
      expect(section).toBeDefined()
      expect((section as any).slug).toMatch(/^e2e-section-/)
      expect((section as any).lessons?.[0]?.title).toBe('E2E Lesson')

      await p.delete({ collection: 'paths', id: path.id }).catch(() => {})
    })

    test('creates a path via API', async () => {
      const p = await getAuthedPayload()

      const path = await p.create({
        collection: 'paths',
        data: {
          title: `E2E Test Path ${Date.now()}`,
          description: 'Path created via API test',
          isActive: true,
        },
      })
      expect(path.id).toBeDefined()
      expect(path.title).toMatch(/^E2E Test Path/)

      await p.delete({ collection: 'paths', id: path.id }).catch(() => {})
    })

    test('creates a student via API', async () => {
      const p = await getAuthedPayload()

      const student = await p.create({
        collection: 'students',
        data: {
          displayName: `E2E API Student ${Date.now()}`,
          fullName: `E2E API Full Name ${Date.now()}`,
          email: `e2e-api-student-${Date.now()}@payloadcms.com`,
          password: 'e2e123',
        },
      })
      expect(student.id).toBeDefined()
      expect(student.displayName).toMatch(/^E2E API Student/)

      await p.delete({ collection: 'students', id: student.id }).catch(() => {})
    })
  })
})
