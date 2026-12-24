import { MongoClient } from 'mongodb'
import crypto from 'crypto'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { formatInviteCode, hashInviteCode } from '@/lib/inviteCode'
import 'dotenv/config'

const url = process.env.DATABASE_URL || 'mongodb://127.0.0.1/quiztudio'
const dbName = url.split('/').pop() || 'quiztudio'

// Payload CMS v3 uses pbkdf2 (sha256, 25000 iterations, 512-byte key) for password hashing.
// This helper matches the same algorithm so that `authenticateLocalStrategy` can verify them.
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
    'students',
    'classes',
    'paths',
    'questions',
    'users',
    'xp-transactions',
    'reminder-settings',
    'contest-entries',
    'contests',
    'announcements',
  ]

  // ── Clear existing data (reverse dependency order) ──────────────
  console.log('🧹 Clearing existing data...')
  for (const col of collections) {
    await db.collection(col).deleteMany({})
  }

  // ── 1. Users ──────────────────────────────────────────────────────
  console.log('🌱 Seeding users...')
  const adminPwd = await hashPassword('password123')
  const coordinatorPwd = await hashPassword('password123')
  const teacherPwd = await hashPassword('password123')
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
      name: 'Coordinator',
      role: 'coordinator',
      email: 'coordinator@seed.local',
      hash: coordinatorPwd.hash,
      salt: coordinatorPwd.salt,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      name: 'Professor Silva',
      role: 'teacher',
      email: 'teacher@seed.local',
      hash: teacherPwd.hash,
      salt: teacherPwd.salt,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])
  const adminId = usersRes.insertedIds[0]
  const coordinatorId = usersRes.insertedIds[1]
  const teacherId = usersRes.insertedIds[2]

  // ── 2. Students ────────────────────────────────────────────────────
  console.log('🌱 Seeding students...')

  // Linked students have no pending invite. Eva still needs to link her Telegram account.
  const pendingInvite = {
    displayName: 'Eva Pereira',
    fullName: 'Eva Pires Pereira',
    email: 'eva@example.com',
    code: 'K7QM2XRT',
  }
  const pendingInviteHash = hashInviteCode(pendingInvite.code)
  const pendingInviteExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  const studentsRes = await db.collection('students').insertMany([
    {
      displayName: 'Ana Costa',
      fullName: 'Ana Carolina Costa',
      email: 'ana@example.com',
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      classes: [],
      telegramId: 1001,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: 'Bruno Lima',
      fullName: 'Bruno Henrique Lima',
      email: 'bruno@example.com',
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      classes: [],
      telegramId: 1002,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: 'Carla Souza',
      fullName: 'Carla Mendes Souza',
      email: 'carla@example.com',
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      classes: [],
      telegramId: 1003,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: 'Diego Ramos',
      fullName: 'Diego Alves Ramos',
      email: 'diego@example.com',
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      classes: [],
      telegramId: 1004,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      displayName: pendingInvite.displayName,
      fullName: pendingInvite.fullName,
      email: pendingInvite.email,
      inviteCodeHash: pendingInviteHash,
      inviteCodeExpiresAt: pendingInviteExpiresAt,
      inviteCodeUsedAt: null,
      streak: 0,
      lastActiveDate: null,
      totalXP: 0,
      classes: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])
  const studentIds = Object.values(studentsRes.insertedIds)

  // Invite code for the pending student (no real email sent)
  console.log('📧 Pending invite (seed context):')
  console.log(
    `   ${pendingInvite.displayName} (${pendingInvite.email}): ${formatInviteCode(pendingInvite.code)}`,
  )

  // ── 3. Classes ──────────────────────────────────────────────────────
  console.log('🌱 Seeding classes...')
  const classesRes = await db.collection('classes').insertMany([
    {
      name: 'Turma A — Ciências',
      description: 'Turma do ensino fundamental focada em ciências.',
      teacher: teacherId,
      students: [],
      paths: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      name: 'Turma B — Matemática',
      description: 'Turma do ensino fundamental focada em matemática.',
      teacher: teacherId,
      students: [],
      paths: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])
  const classAId = classesRes.insertedIds[0]
  const classBId = classesRes.insertedIds[1]

  // ── 5. Paths & Questions via Payload API (creates version entries) ──
  console.log('🌱 Seeding paths and questions via Payload API...')
  const payload = await getPayload({ config: await config })
  const loginRes = await payload.login({
    collection: 'users',
    data: { email: 'admin@seed.local', password: 'password123' },
  })
  console.log(
    'Login response:',
    JSON.stringify({ userId: loginRes.user?.id, collection: loginRes.user?.collection }, null, 2),
  )

  // Create paths via Payload API
  const createdPaths = []
  for (const pathData of [
    {
      title: 'Healthy Habits',
      description: 'Learn about healthy living and daily habits.',
      isActive: true,
      sections: [
        {
          title: 'Hydration',
          slug: 'hydration',
          themeIcon: '💧',
          description: 'Everything about water and hydration.',
          order: 1,
          xpReward: 10,
          lessons: [
            { title: 'Water and the human body', order: 1, xpReward: 30 },
            { title: 'Daily water intake', order: 2, xpReward: 30 },
          ],
        },
        {
          title: 'Nutrition',
          slug: 'nutrition',
          themeIcon: '🍎',
          description: 'Understanding food and nutrition.',
          order: 2,
          xpReward: 10,
          lessons: [
            { title: 'Macronutrients explained', order: 1, xpReward: 30 },
            { title: 'Reading food labels', order: 2, xpReward: 30 },
            { title: 'Balanced meals', order: 3, xpReward: 30 },
          ],
        },
      ],
      usersProgress: [],
    },
    {
      title: 'Math Basics',
      description: 'Fundamental math concepts for everyday life.',
      isActive: false,
      sections: [
        {
          title: 'Arithmetic',
          slug: 'arithmetic',
          themeIcon: '🔢',
          description: 'Basic arithmetic operations.',
          order: 1,
          xpReward: 10,
          lessons: [
            { title: 'Addition and subtraction', order: 1, xpReward: 30 },
            { title: 'Multiplication tables', order: 2, xpReward: 30 },
          ],
        },
        {
          title: 'Fractions',
          slug: 'fractions',
          themeIcon: '📐',
          description: 'Understanding fractions and decimals.',
          order: 2,
          xpReward: 10,
          lessons: [
            { title: 'What is a fraction?', order: 1, xpReward: 30 },
            { title: 'Adding fractions', order: 2, xpReward: 30 },
            { title: 'Fractions in daily life', order: 3, xpReward: 30 },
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
  const pathAId = createdPaths[0].id // Healthy Habits
  const pathBId = createdPaths[1].id // Math Basics

  // Publish paths (set _status to 'published')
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
      description: 'How much water should an average adult drink per day?',
      options: [
        { text: '1 glass', isCorrect: false },
        { text: '6-8 glasses', isCorrect: true },
        { text: '15 glasses', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathAId}|hydration|1` }],
    },
    {
      description: 'Which organ is primarily responsible for regulating body water?',
      options: [
        { text: 'Liver', isCorrect: false },
        { text: 'Heart', isCorrect: false },
        { text: 'Kidneys', isCorrect: true },
      ],
      lessonKeys: [{ ref: `${pathAId}|hydration|1` }],
    },
    {
      description: 'What happens when you are dehydrated?',
      options: [
        { text: 'Improved concentration', isCorrect: false },
        { text: 'Fatigue and dizziness', isCorrect: true },
        { text: 'Increased energy', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathAId}|hydration|2` }],
    },
    {
      description: 'Which macronutrient provides the most energy per gram?',
      options: [
        { text: 'Protein (4 kcal/g)', isCorrect: false },
        { text: 'Carbohydrates (4 kcal/g)', isCorrect: false },
        { text: 'Fat (9 kcal/g)', isCorrect: true },
      ],
      lessonKeys: [{ ref: `${pathAId}|nutrition|1` }],
    },
    {
      description: 'What does the % Daily Value on a food label indicate?',
      options: [
        { text: 'The percentage of calories from fat', isCorrect: false },
        { text: 'How much one serving contributes to a daily diet', isCorrect: true },
        { text: 'The shelf life of the product', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathAId}|nutrition|2` }],
    },
    {
      description: 'Which of these is a complete protein source?',
      options: [
        { text: 'Rice', isCorrect: false },
        { text: 'Beans', isCorrect: false },
        { text: 'Eggs', isCorrect: true },
      ],
      lessonKeys: [{ ref: `${pathAId}|nutrition|3` }],
    },
    {
      description: 'What is 15 × 12?',
      options: [
        { text: '150', isCorrect: false },
        { text: '170', isCorrect: false },
        { text: '180', isCorrect: true },
        { text: '195', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathBId}|arithmetic|1` }],
    },
    {
      description: 'What is the result of 144 ÷ 12?',
      options: [
        { text: '10', isCorrect: false },
        { text: '12', isCorrect: true },
        { text: '14', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathBId}|arithmetic|1` }],
    },
    {
      description: 'What is 1/2 + 1/4?',
      options: [
        { text: '1/6', isCorrect: false },
        { text: '2/6', isCorrect: false },
        { text: '3/4', isCorrect: true },
        { text: '4/8', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathBId}|fractions|1` }],
    },
    {
      description: 'Which fraction is equivalent to 2/3?',
      options: [
        { text: '4/9', isCorrect: false },
        { text: '6/9', isCorrect: true },
        { text: '3/6', isCorrect: false },
      ],
      lessonKeys: [{ ref: `${pathBId}|fractions|2` }],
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

  // Publish questions (set _status to 'published')
  for (const question of createdQuestions) {
    await payload.update({
      collection: 'questions',
      where: { id: { equals: question.id } },
      data: { _status: 'published' },
      user: loginRes.user,
    })
  }

  await (payload.db as { destroy?: () => void } | null)?.destroy?.()

  // ── 6. Answers ──────────────────────────────────────────────────────
  console.log('🌱 Seeding answers...')
  const now = new Date()
  const pollIdBase = `poll-${Date.now()}`

  const answers = [
    {
      poll_id: `${pollIdBase}-001`,
      question: questionIds[0],
      user: studentIds[0],
      class: classAId,
      selected_option: 1,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-002`,
      question: questionIds[1],
      user: studentIds[0],
      class: classAId,
      selected_option: 2,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-003`,
      question: questionIds[2],
      user: studentIds[1],
      class: classAId,
      selected_option: 0,
      is_correct: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-004`,
      question: questionIds[3],
      user: studentIds[1],
      class: null,
      selected_option: 2,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-005`,
      question: questionIds[5],
      user: studentIds[2],
      class: classBId,
      selected_option: 2,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-006`,
      question: questionIds[7],
      user: studentIds[2],
      class: classBId,
      selected_option: 1,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-007`,
      question: questionIds[8],
      user: studentIds[3],
      class: null,
      selected_option: 2,
      is_correct: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      poll_id: `${pollIdBase}-008`,
      question: questionIds[9],
      user: studentIds[3],
      class: null,
      selected_option: 0,
      is_correct: false,
      createdAt: now,
      updatedAt: now,
    },
  ]

  await db.collection('answers').insertMany(answers)

  // ── Update classes with students and paths ──────────────────────────
  console.log('🌱 Linking students to classes and paths...')
  await db.collection('classes').updateOne(
    { _id: classAId },
    {
      $set: {
        students: [studentIds[0], studentIds[1], studentIds[4]],
        paths: [pathAId],
      },
    },
  )
  await db.collection('classes').updateOne(
    { _id: classBId },
    {
      $set: {
        students: [studentIds[2], studentIds[3]],
        paths: [pathBId],
      },
    },
  )

  // ── Update students with classes ──────────────────────────────────────
  await db
    .collection('students')
    .updateOne({ _id: studentIds[0] }, { $set: { classes: [classAId], updatedAt: new Date() } })
  await db
    .collection('students')
    .updateOne({ _id: studentIds[1] }, { $set: { classes: [classAId], updatedAt: new Date() } })
  await db
    .collection('students')
    .updateOne({ _id: studentIds[2] }, { $set: { classes: [classBId], updatedAt: new Date() } })
  await db
    .collection('students')
    .updateOne({ _id: studentIds[3] }, { $set: { classes: [classBId], updatedAt: new Date() } })
  await db
    .collection('students')
    .updateOne({ _id: studentIds[4] }, { $set: { classes: [classAId], updatedAt: new Date() } })

  // ── 6.1 XP Transactions (totalXP is cached on students) ──────────────
  console.log('🌱 Seeding XP transactions...')
  const xpTransactions = [
    { user: studentIds[0], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathAId}|hydration|1` } },
    { user: studentIds[0], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathAId}|hydration|2` } },
    { user: studentIds[0], amount: 10, reason: 'section_bonus', context: { lessonKey: `${pathAId}|hydration` } },
    { user: studentIds[1], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathAId}|hydration|1` } },
    { user: studentIds[2], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathBId}|arithmetic|1` } },
    { user: studentIds[2], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathBId}|arithmetic|2` } },
    { user: studentIds[3], amount: 30, reason: 'lesson_complete', context: { lessonKey: `${pathBId}|fractions|1` } },
  ]
  await db.collection('xp-transactions').insertMany(
    xpTransactions.map((tx) => ({ ...tx, createdAt: new Date(), updatedAt: new Date() })),
  )

  const xpByStudent = new Map<string, number>()
  for (const tx of xpTransactions) {
    const key = String(tx.user)
    xpByStudent.set(key, (xpByStudent.get(key) ?? 0) + tx.amount)
  }
  for (const studentId of studentIds) {
    await db
      .collection('students')
      .updateOne(
        { _id: studentId },
        { $set: { totalXP: xpByStudent.get(String(studentId)) ?? 0, updatedAt: new Date() } },
      )
  }

  // ── 7. Reminder Settings & Institution ───────────────────────────────
  console.log('🌱 Seeding reminder settings and institution...')
  await db.collection('reminder-settings').insertOne({
    enabled: true,
    daysOfWeek: ['monday', 'wednesday', 'friday'],
    times: ['09:00', '14:00'],
    message: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  // ── 8. Contests ──────────────────────────────────────────────────────
  console.log('🌱 Seeding contests...')
  const contestNow = new Date()
  const activeStart = new Date(contestNow.getTime() - 24 * 60 * 60 * 1000) // 1 day ago
  const activeEnd = new Date(contestNow.getTime() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
  const inactiveStart = new Date(contestNow.getTime() + 30 * 24 * 60 * 60 * 1000) // starts in 30 days
  const inactiveEnd = new Date(contestNow.getTime() + 37 * 24 * 60 * 60 * 1000)

  const contestsRes = await db.collection('contests').insertMany([
    {
      name: 'Semana de Saúde',
      description: 'Competição de conhecimentos sobre hábitos saudáveis.',
      paths: [pathAId],
      classes: [],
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
      name: 'Olimpíada de Matemática',
      description: 'Competição futura de matemática básica.',
      paths: [pathBId],
      classes: [],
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

  // ── 9. Contest Entries ───────────────────────────────────────────────
  console.log('🌱 Seeding contest entries...')
  await db.collection('contest-entries').insertMany([
    {
      contest: activeContestId,
      student: studentIds[0],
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
      student: studentIds[1],
      joinedAt: new Date(),
      score: 9,
      questionsAttempted: 8,
      questionsCorrect: 6,
      leaderboardPosition: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])

  // Upsert the Institution global (Payload stores globals as a single document)
  await db.collection('institution').updateOne(
    {},
    {
      $set: {
        fantasyName: 'Quiztudio',
        legalName: 'Quiztudio Educação Ltda',
        taxId: '00.000.000/0001-00',
        email: 'contato@quiztudio.com',
        phone: '+55 11 99999-0000',
        timezone: 'America/Sao_Paulo',
        address: {
          street: 'Rua das Flores, 123',
          city: 'São Paulo',
          state: 'SP',
          postalCode: '01000-000',
          country: 'Brazil',
        },
        isActive: true,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true },
  )

  // ── 11. Announcements ─────────────────────────────────────────────
  console.log('🌱 Seeding announcements...')
  const futureDate = new Date()
  futureDate.setDate(futureDate.getDate() + 7)

  await db.collection('announcements').insertMany([
    {
      title: 'Prova de Matemática',
      message: 'Olá! A prova de matemática será na próxima sexta-feira. Estudem bastante!',
      scheduledAt: futureDate,
      status: 'pending',
      targetClasses: [classAId],
      author: teacherId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      title: 'Recesso Escolar',
      message: 'Informamos que o recesso escolar será de 15 a 30 de julho. Boas férias!',
      scheduledAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: 'pending',
      author: coordinatorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])

  // ── Done ────────────────────────────────────────────────────────────
  console.log('✅ Seed complete!')
  console.log(
    `   Users: 3 | Students: 5 | Classes: 2 | Paths: 2 | Questions: 10 | Answers: 8 | XP Transactions: 7 | Contests: 2 | Contest Entries: 2 | Announcements: 2`,
  )

  await client.close()
}

main().catch((err) => {
  console.error('❌ Seed failed:', err)
  process.exit(1)
})
