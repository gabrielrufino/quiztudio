import { MongoClient } from 'mongodb'
import crypto from 'crypto'
import { getPayload } from 'payload'
import config from '@/payload.config'
import 'dotenv/config'

const url = process.env.DATABASE_URL || 'mongodb://127.0.0.1/quiztudio'
const dbName = url.split('/').pop() || 'quiztudio'

function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  return new Promise((resolve, reject) => {
    crypto.randomBytes(32, (err, saltBuffer) => {
      if (err) {
        reject(err)
        return
      }
      const salt = saltBuffer.toString('hex')
      crypto.pbkdf2(password, salt, 25000, 512, 'sha256', (e, hashRaw) => {
        if (e) {
          reject(e)
          return
        }
        resolve({ hash: hashRaw.toString('hex'), salt })
      })
    })
  })
}

async function main() {
  const client = new MongoClient(url)
  await client.connect()
  const db = client.db(dbName)

  const collections = [
    'answers',
    'learners',
    'paths',
    'questions',
    'users',
    'xp-transactions',
    'reminder-settings',
    'contest-entries',
    'contests',
    'announcements',
  ]

  // ── Clear existing data ──────────────────────────────────────────
  console.log('🧹 Clearing existing data...')
  for (const col of collections) {
    await db.collection(col).deleteMany({})
  }

  // ── 1. Users ──────────────────────────────────────────────────────
  console.log('🌱 Seeding users...')
  const adminPwd = await hashPassword('password123')
  const authorPwd = await hashPassword('password123')
  const usersRes = await db.collection('users').insertMany([
    {
      name: 'Admin',
      role: 'admin',
      email: 'admin@seed.local',
      hash: adminPwd.hash,
      salt: adminPwd.salt,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      name: 'Content Author',
      role: 'author',
      email: 'author@seed.local',
      hash: authorPwd.hash,
      salt: authorPwd.salt,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])
  const adminId = usersRes.insertedIds[0]

  // ── 2. Learners ────────────────────────────────────────────────────
  console.log('🌱 Seeding learners...')
  const learnersRes = await db.collection('learners').insertMany([
    {
      displayName: 'Alice',
      telegramId: 1001,
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: 'Bob',
      telegramId: 1002,
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: 'Carol',
      telegramId: 1003,
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: 'Dave',
      telegramId: 1004,
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])
  const learnerIds = Object.values(learnersRes.insertedIds)

  // ── 3. Paths & Questions via Payload API ──────────────────────────
  console.log('🌱 Seeding paths and questions via Payload API...')
  const payload = await getPayload({ config: await config })
  const loginRes = await payload.login({
    collection: 'users',
    data: { email: 'admin@seed.local', password: 'password123' },
  })

  // Create paths via Payload API
  const createdPaths = []
  for (const pathData of [
    {
      title: 'JavaScript Basics',
      description: 'Learn the fundamentals of JavaScript programming.',
      isActive: true,
      sections: [
        {
          title: 'Variables',
          slug: 'variables',
          themeIcon: '📦',
          description: 'Understanding variables and data types.',
          order: 1,
          xpReward: 10,
          lessons: [
            { title: 'What are variables?', order: 1, xpReward: 30 },
            { title: 'let, const, and var', order: 2, xpReward: 30 },
          ],
        },
        {
          title: 'Functions',
          slug: 'functions',
          themeIcon: '⚡',
          description: 'Writing and using functions.',
          order: 2,
          xpReward: 10,
          lessons: [
            { title: 'Function declarations', order: 1, xpReward: 30 },
            { title: 'Arrow functions', order: 2, xpReward: 30 },
            { title: 'Callbacks', order: 3, xpReward: 30 },
          ],
        },
      ],
      usersProgress: [],
    },
    {
      title: 'English Grammar',
      description: 'Master English grammar step by step.',
      isActive: false,
      sections: [
        {
          title: 'Tenses',
          slug: 'tenses',
          themeIcon: '⏰',
          description: 'English verb tenses.',
          order: 1,
          xpReward: 10,
          lessons: [
            { title: 'Present simple', order: 1, xpReward: 30 },
            { title: 'Past simple', order: 2, xpReward: 30 },
          ],
        },
        {
          title: 'Articles',
          slug: 'articles',
          themeIcon: '📝',
          description: 'Using a, an, and the.',
          order: 2,
          xpReward: 10,
          lessons: [
            { title: 'Indefinite articles', order: 1, xpReward: 30 },
            { title: 'Definite article', order: 2, xpReward: 30 },
            { title: 'Zero article', order: 3, xpReward: 30 },
          ],
        },
      ],
      usersProgress: [],
    },
  ]) {
    const result = await payload.create({
      collection: 'paths',
      data: pathData,
      user: loginRes.user,
    })
    createdPaths.push(result)
  }
  const pathAId = createdPaths[0].id // JavaScript Basics
  const pathBId = createdPaths[1].id // English Grammar

  // Publish paths
  for (const path of createdPaths) {
    await payload.update({
      collection: 'paths',
      where: { id: { equals: path.id } },
      data: { _status: 'published' },
      user: loginRes.user,
    })
  }

  // Create questions via Payload API
  const createdQuestions = []
  const questionsData = [
    {
      description: 'Which keyword declares a block-scoped variable that can be reassigned?',
      options: [
        { text: 'const', isCorrect: false },
        { text: 'let', isCorrect: true },
        { text: 'var', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathAId}|variables|2` }],
    },
    {
      description: 'What is the output of: console.log(typeof null)?',
      options: [
        { text: '"null"', isCorrect: false },
        { text: '"undefined"', isCorrect: false },
        { text: '"object"', isCorrect: true },
      ],
      lessonKeys: [{ ref: `${pathAId}|variables|1` }],
    },
    {
      description: 'Which arrow function syntax is correct?',
      options: [
        { text: 'const fn = () => {}', isCorrect: true },
        { text: 'const fn -> () {}', isCorrect: false },
        { text: 'const fn = => ()', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathAId}|functions|2` }],
    },
    {
      description: 'Which tense: "She ___ to school every day"?',
      options: [
        { text: 'go', isCorrect: false },
        { text: 'goes', isCorrect: true },
        { text: 'going', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathBId}|tenses|1` }],
    },
    {
      description: 'Choose the correct article: "I need ___ umbrella."',
      options: [
        { text: 'a', isCorrect: false },
        { text: 'an', isCorrect: true },
        { text: 'the', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathBId}|articles|1` }],
    },
  ]
  for (const qData of questionsData) {
    const result = await payload.create({
      collection: 'questions',
      data: qData,
      user: loginRes.user,
    })
    createdQuestions.push(result)
  }
  const questionIds = createdQuestions.map((q) => q.id)

  // Publish questions
  for (const question of createdQuestions) {
    await payload.update({
      collection: 'questions',
      where: { id: { equals: question.id } },
      data: { _status: 'published' },
      user: loginRes.user,
    })
  }

  await (payload.db as { destroy?: () => void } | null)?.destroy?.()

  // ── 4. Answers ──────────────────────────────────────────────────────
  console.log('🌱 Seeding answers...')
  const now = new Date()
  const pollIdBase = `poll-${Date.now()}`

  const answers = [
    {
      poll_id: `${pollIdBase}-001`,
      question: questionIds[0],
      user: learnerIds[0],
      selected_option: 1,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-002`,
      question: questionIds[1],
      user: learnerIds[0],
      selected_option: 2,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-003`,
      question: questionIds[2],
      user: learnerIds[1],
      selected_option: 0,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-004`,
      question: questionIds[3],
      user: learnerIds[2],
      selected_option: 1,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
  ]

  await db.collection('answers').insertMany(answers)

  // ── 5. XP Transactions ──────────────────────────────────────────────
  console.log('🌱 Seeding XP transactions...')
  const xpTransactions = [
    { user: learnerIds[0], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathAId}|variables|1` } },
    { user: learnerIds[0], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathAId}|variables|2` } },
    { user: learnerIds[0], amount: 10, reason: 'section_bonus', context: { sectionKey: `${pathAId}|variables` } },
    { user: learnerIds[1], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathAId}|functions|2` } },
    { user: learnerIds[2], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathBId}|tenses|1` } },
  ]
  await db.collection('xp-transactions').insertMany(
    xpTransactions.map((tx) => ({ ...tx, createdAt: new Date(), updatedAt: new Date() })),
  )

  const xpByLearner = new Map<string, number>()
  for (const tx of xpTransactions) {
    const key = String(tx.user)
    xpByLearner.set(key, (xpByLearner.get(key) ?? 0) + tx.amount)
  }
  for (const learnerId of learnerIds) {
    await db
      .collection('learners')
      .updateOne(
        { _id: learnerId },
        { $set: { totalXP: xpByLearner.get(String(learnerId)) ?? 0, updatedAt: new Date() } },
      )
  }

  // ── 6. Reminder Settings & Bot Config ───────────────────────────
  console.log('🌱 Seeding reminder settings and bot config...')
  await db.collection('reminder-settings').insertOne({
    enabled: true,
    daysOfWeek: ['monday', 'wednesday', 'friday'],
    times: ['09:00', '14:00'],
    message: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  await db.collection('bot-config').updateOne(
    {},
    {
      $set: {
        botName: 'Quiztudio',
        description: 'Open-source quiz bot platform',
        timezone: 'America/Sao_Paulo',
        welcomeMessage: 'Welcome to Quiztudio! Use /start to begin.',
        language: 'pt-BR',
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true },
  )

  // ── 7. Contests ──────────────────────────────────────────────────────
  console.log('🌱 Seeding contests...')
  const contestNow = new Date()
  const activeStart = new Date(contestNow.getTime() - 24 * 60 * 60 * 1000)
  const activeEnd = new Date(contestNow.getTime() + 7 * 24 * 60 * 60 * 1000)
  const inactiveStart = new Date(contestNow.getTime() + 30 * 24 * 60 * 60 * 1000)
  const inactiveEnd = new Date(contestNow.getTime() + 37 * 24 * 60 * 60 * 1000)

  const contestsRes = await db.collection('contests').insertMany([
    {
      name: 'JavaScript Week',
      description: 'Competition about JavaScript fundamentals.',
      paths: [pathAId],
      startsAt: activeStart,
      endsAt: activeEnd,
      xpMultiplier: 1.5,
      minQuestions: 1,
      isActive: true,
      leaderboardVisible: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      name: 'English Challenge',
      description: 'Upcoming English grammar competition.',
      paths: [pathBId],
      startsAt: inactiveStart,
      endsAt: inactiveEnd,
      xpMultiplier: 2.0,
      minQuestions: 3,
      isActive: false,
      leaderboardVisible: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])
  const activeContestId = contestsRes.insertedIds[0]

  // ── 8. Contest Entries ───────────────────────────────────────────────
  console.log('🌱 Seeding contest entries...')
  await db.collection('contest-entries').insertMany([
    {
      contest: activeContestId,
      learner: learnerIds[0],
      joinedAt: new Date(),
      score: 15,
      questionsAttempted: 10,
      questionsCorrect: 10,
      leaderboardPosition: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      contest: activeContestId,
      learner: learnerIds[1],
      joinedAt: new Date(),
      score: 9,
      questionsAttempted: 8,
      questionsCorrect: 6,
      leaderboardPosition: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])

  // ── 9. Announcements ─────────────────────────────────────────────
  console.log('🌱 Seeding announcements...')
  const futureDate = new Date()
  futureDate.setDate(futureDate.getDate() + 7)

  await db.collection('announcements').insertMany([
    {
      title: 'New JavaScript Questions!',
      message: 'We added new questions to the JavaScript Basics path. Check them out!',
      scheduledAt: futureDate,
      status: 'pending',
      targetPaths: [pathAId],
      author: adminId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      title: 'Weekend Challenge',
      message: 'Complete at least 3 lessons this weekend to earn bonus XP!',
      scheduledAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: 'pending',
      author: adminId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])

  // ── Done ────────────────────────────────────────────────────────────
  console.log('✅ Seed complete!')
  console.log(
    `   Users: 2 | Learners: 4 | Paths: 2 | Questions: 5 | Answers: 4 | XP Transactions: 5 | Contests: 2 | Contest Entries: 2 | Announcements: 2`,
  )

  await client.close()
}

main().catch((err) => {
  console.error('❌ Seed failed:', err)
  process.exit(1)
})
