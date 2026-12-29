import type { CollectionConfig, Payload } from 'payload'
import { isAuthenticated } from '../access/isAuthenticated'
import { isAdmin } from '../access/isAdmin'
import { isAuthorOrAdmin } from '../access/isAuthorOrAdmin'
import { canDeleteQuestion } from '../access/canDeleteQuestion'

type Option = {
  text: string
  isCorrect: boolean
}

/**
 * Extracts the Telegram ID from the request query or URL search params.
 * Checks `req.query.telegram_id` first, then falls back to parsing the URL.
 */
function extractTelegramId(req: any): string {
  if (req.query?.telegram_id) {
    return String(req.query.telegram_id)
  }
  try {
    const url = new URL(req.url as string, 'http://localhost')
    return url.searchParams.get('telegram_id') || ''
  } catch (_ignore) {
    return ''
  }
}

/**
 * Extracts lesson reference and path ID from the request query.
 * Supports `lesson_ref`, legacy `lesson_id`, and `path_id` parameters.
 */
function extractLessonRef(req: any): { lessonKey: string | null; pathId: string | null } {
  let lessonKey: string | null = null
  let pathId: string | null = null
  if (req.query?.lesson_ref) lessonKey = String(req.query.lesson_ref)
  if (req.query?.lesson_id) lessonKey = String(req.query.lesson_id) // legacy compat
  if (req.query?.path_id) pathId = String(req.query.path_id)
  return { lessonKey, pathId }
}

/**
 * Finds a learner by Telegram ID and returns their user ID along with
 * the IDs of all questions they have already answered.
 * Returns null if no learner matches the given Telegram ID.
 */
async function findLearnerByTelegram(payload: Payload, tgId: number | string) {
  const learnerRes = await payload.find({
    collection: 'learners',
    where: { telegramId: { equals: String(tgId) } },
    depth: 0,
  })

  if (learnerRes.docs.length === 0) return null

  const user = learnerRes.docs[0]
  const answersRes = await payload.find({
    collection: 'answers',
    where: { user: { equals: user.id } },
    limit: 10000,
    depth: 0,
  })

  const answeredIds = answersRes.docs.map((a: any) =>
    typeof a.question === 'object' ? a.question.id : a.question,
  ) as string[]

  return { id: user.id, answeredIds }
}

/**
 * Selects a random question from a Payload query result by computing a
 * random page offset based on `totalDocs` and re-querying for that page.
 */
async function selectRandomQuestion(payload: any, query: any, questionsRes: any) {
  const randomSkip = Math.floor(Math.random() * questionsRes.totalDocs)
  const finalRes = await payload.find({
    collection: 'questions',
    where: query,
    limit: 1,
    page: randomSkip + 1,
  })
  return finalRes.docs[0]
}

/**
 * Returns when the student's current attempt at a lesson started, or null
 * if the student has never started an attempt at it.
 */
async function getAttemptStartedAt(payload: any, userId: string, lessonKey: string) {
  const pathId = lessonKey.split('|')[0]
  const pathRes = await payload.find({
    collection: 'paths',
    where: { id: { equals: pathId } },
    limit: 1,
    depth: 0,
  })

  const progress = (pathRes.docs[0]?.usersProgress || []).find((up: any) => {
    const upUserId = typeof up.user === 'object' ? up.user.id : up.user
    return upUserId === userId
  })

  const stat = (progress?.lessonStats || []).find((ls: any) => ls.lessonKey === lessonKey)
  return stat?.attemptStartedAt ?? null
}

/**
 * Finds a random question from the given lesson that the student has not
 * answered during their current attempt. Answers from previous attempts are
 * ignored, so a restarted lesson serves its questions again.
 * Returns null when the lesson has no questions left for this attempt.
 */
async function findLessonQuestion(payload: any, userId: string, lessonKey: string) {
  const attemptStartedAt = await getAttemptStartedAt(payload, userId, lessonKey)
  const answeredIds = new Set<string>()

  if (attemptStartedAt) {
    const answersRes = await payload.find({
      collection: 'answers',
      where: {
        user: { equals: userId },
        selected_option: { exists: true },
        createdAt: { greater_than_equal: attemptStartedAt },
      },
      limit: 10000,
      depth: 0,
    })
    for (const answer of answersRes.docs) {
      answeredIds.add(typeof answer.question === 'object' ? answer.question.id : answer.question)
    }
  }

  const query: any = { 'lessonKeys.ref': { equals: lessonKey } }
  if (answeredIds.size > 0) {
    query.id = { not_in: [...answeredIds] }
  }

  const res = await payload.find({
    collection: 'questions',
    where: query,
    limit: 1,
    depth: 0,
  })
  if (res.totalDocs === 0) return null
  return selectRandomQuestion(payload, query, res)
}

/**
 * Finds a random unanswered question for a student, trying multiple
 * query strategies in order of specificity:
 * 1. Query filtered by the client-passed lesson key hint (lessonKey)
 * 2. Query excluding only already-answered questions
 * 3. Query with no filters (any question)
 * Returns the selected question, or null if none exist.
 */
async function findUnansweredQuestion(
  payload: any,
  answeredIds: string[],
  lessonKey: string | null,
) {
  // Strategy 1: Try with the client-passed lesson key hint
  if (lessonKey) {
    const lessonQuery: any = {
      id: { not_in: answeredIds },
      'lessonKeys.ref': { equals: lessonKey },
    }
    const res = await payload.find({
      collection: 'questions',
      where: lessonQuery,
      limit: 1,
      depth: 0,
    })
    if (res.totalDocs > 0) {
      return selectRandomQuestion(payload, lessonQuery, res)
    }
  }

  // Strategy 2: Any unanswered question (general query)
  const generalQuery: any = answeredIds.length > 0 ? { id: { not_in: answeredIds } } : {}
  let res = await payload.find({
    collection: 'questions',
    where: generalQuery,
    limit: 1,
    depth: 0,
  })
  if (res.totalDocs > 0) {
    return selectRandomQuestion(payload, generalQuery, res)
  }

  // Strategy 3: Any question at all
  res = await payload.find({
    collection: 'questions',
    where: {},
    limit: 1,
    depth: 0,
  })
  if (res.totalDocs > 0) {
    return selectRandomQuestion(payload, {}, res)
  }

  return null
}

/**
 * Resolves the target lesson key for a student by examining their
 * progress through the path's sections and lessons.
 * Returns the lesson key for the first unfinished lesson in section order,
 * or the first unfinished lesson if all sections are complete.
 * Returns null if no path context is available for the student.
 */
async function resolveTargetKey(
  payload: any,
  userId: string,
  pathId: string | null,
  lessonKey: string | null,
) {
  const progressPaths = await payload.find({
    collection: 'paths',
    where: { 'usersProgress.user': { equals: userId } },
    limit: 1,
    depth: 0,
  })

  let currentPathId: string | null = pathId
  let userProg: any = null
  let progressDoc: any = null

  if (progressPaths.docs.length > 0) {
    progressDoc = progressPaths.docs[0]
    userProg = progressDoc.usersProgress?.find((up: any) => {
      const upUserId = typeof up.user === 'object' ? up.user.id : up.user
      return upUserId === userId
    })
    currentPathId = progressDoc.id
  }

  if (!currentPathId) return null

  const completedLessonKeys: string[] = (userProg?.lessonStats || [])
    .filter((entry: any) => entry && typeof entry.lessonKey === 'string' && entry.completedAt)
    .map((entry: any) => entry.lessonKey as string)

  const sectionOrderMap = new Map<string, number>()
  const lessonMap = new Map<string, any>()

  const allSections = Array.isArray(progressDoc?.sections) ? progressDoc.sections : []
  for (const sec of allSections) {
    if (sec.slug) sectionOrderMap.set(sec.slug, sec.order ?? Infinity)
    const lessons = Array.isArray(sec.lessons) ? sec.lessons : []
    for (const ls of lessons) {
      const refKey = `${currentPathId}|${sec.slug}|${ls.order}`
      lessonMap.set(refKey, { ...ls, sectionSlug: sec.slug })
    }
  }

  // Use the client-passed lesson key if it exists in this path
  if (lessonKey && lessonMap.has(lessonKey)) {
    return lessonKey
  }

  // Find first unfinished lesson following section order
  const sortedSlugs = Array.from(sectionOrderMap.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([slug]) => slug)

  for (const slug of sortedSlugs) {
    const orderedLessons =
      allSections
        .find((s: any) => s.slug === slug)
        ?.lessons?.sort((a: any, b: any) => a.order - b.order) || []

    for (const ls of orderedLessons) {
      const refKey = `${currentPathId}|${slug}|${ls.order}`
      if (!completedLessonKeys.includes(refKey)) {
        return refKey
      }
    }
  }

  // All sections complete — cycle through any incomplete lesson
  if (completedLessonKeys.length > 0) {
    const allRefs = [...lessonMap.keys()].filter((k) => !completedLessonKeys.includes(k))
    if (allRefs.length > 0) {
      return allRefs[0]
    }
  }

  return null
}

export const Questions: CollectionConfig = {
  slug: 'questions',
  admin: {
    useAsTitle: 'description',
    defaultColumns: ['description'],
  },
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: isAuthorOrAdmin,
    delete: canDeleteQuestion,
  },
  versions: {
    drafts: true,
  },
  hooks: {
    beforeChange: [
      ({ req, operation, data }) => {
        if (operation === 'create' && req.user) {
          data.author = req.user.id
        }
        return data
      },
    ],
  },
  endpoints: [
    {
      path: '/random',
      method: 'get',
      handler: async (req) => {
        if (!req.user) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const telegramId = extractTelegramId(req)
        const { lessonKey, pathId } = extractLessonRef(req)

        let answeredIds: string[] = []
        let userId: string = ''

        if (telegramId) {
          const tgId = Number(telegramId)
          if (!Number.isFinite(tgId) || tgId <= 0) {
            return Response.json({ error: 'Invalid Telegram ID.' }, { status: 400 })
          }

          const learner = await findLearnerByTelegram(req.payload, tgId)
          if (learner) {
            userId = learner.id
            answeredIds = learner.answeredIds
          }
        }

        const targetKey = userId
          ? await resolveTargetKey(req.payload, userId, pathId, lessonKey)
          : null

        if (userId && targetKey) {
          const lessonQuestion = await findLessonQuestion(req.payload, userId, targetKey)
          if (lessonQuestion) return Response.json(lessonQuestion)
        }

        const question = await findUnansweredQuestion(req.payload, answeredIds, lessonKey)
        if (question) return Response.json(question)

        return Response.json({ error: 'No questions found' }, { status: 404 })
      },
    },
  ],
  fields: [
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        readOnly: true,
        description: 'User who created this question',
      },
    },
    {
      name: 'description',
      type: 'text',
      required: true,
      admin: {
        description: 'The question text',
      },
    },
    {
      name: 'options',
      type: 'array',
      required: true,
      minRows: 2,
      maxRows: 5,
      admin: {
        description: 'Answer options — mark exactly one as correct',
      },
      validate: (value) => {
        const options = (value || []) as Option[]
        if (options.length < 2 || options.length > 5) {
          return 'Between 2 and 5 options are required'
        }

        const correctCount = options.filter((option) => option?.isCorrect).length

        if (correctCount === 0) {
          return 'Exactly one option must be marked as correct'
        }

        if (correctCount > 1) {
          return `Only one option can be correct, but ${correctCount} were marked`
        }

        return true
      },
      fields: [
        {
          name: 'text',
          type: 'text',
          required: true,
          admin: {
            description: 'Option text',
          },
        },
        {
          name: 'isCorrect',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            description: 'Mark this as the correct answer',
          },
        },
      ],
    },
    // --- Replaced `lessons` relationship with inline lesson keys ---
    // Format per item: { pathId, sectionSlug, order } → "pathId|sectionSlug|order"
    {
      name: 'lessonKeys',
      type: 'array',
      labels: {
        singular: 'Lesson Key',
        plural: 'Lesson Keys',
      },
      admin: {
        description: 'Lessons this question belongs to (composite key: pathId|sectionSlug|order)',
        components: {
          Field: {
            path: '@/components/LessonKeySelector',
            exportName: 'default',
          },
        },
      },
      fields: [
        {
          name: 'ref',
          type: 'text',
          required: true,
          admin: {
            hidden: true,
          },
        },
      ],
    },
  ],
}
