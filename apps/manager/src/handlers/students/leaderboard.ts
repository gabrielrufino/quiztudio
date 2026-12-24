import { getDb } from '@/lib/db'
import { PayloadRequest } from 'payload'

interface AggregationResult {
  _id: string
  totalXP: number
}

function resolveTimezone(value: string | null | undefined): string {
  if (!value) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: value })
    return value
  } catch {
    return 'UTC'
  }
}

/**
 * Handler for GET /students/leaderboard — returns ranked students by XP,
 * filtered by class and/or path access. Teachers only see their own classes.
 */
export async function leaderboardHandler(request: PayloadRequest): Promise<Response> {
  try {
    if (!request.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const query = request.query as Record<string, string>
    const user = request.user

    // Fetch institution timezone for streak calculation
    const institution = (await request.payload.findGlobal({ slug: 'institution' })) as {
      timezone?: string
    }
    const timezone = resolveTimezone(institution?.timezone)

    // --- Access control: teachers only see their own classes ---
    let allowedClassIds: string[] | null = null
    if (user && user.collection === 'users' && user.role === 'teacher') {
      const teacherClasses = await request.payload.find({
        collection: 'classes',
        where: { teacher: { equals: user.id } },
        depth: 0,
      })
      allowedClassIds = teacherClasses.docs.map((c: any) => c.id as string)
    }

    // Build match filters
    const matchFilters: Record<string, { in: string[] }> = {}
    let studentIds: string[] = []

    if (query.class_id) {
      // Verify teacher has access to this class
      if (allowedClassIds && !allowedClassIds.includes(query.class_id)) {
        return Response.json({ error: 'Access denied.' }, { status: 403 })
      }

      const classDoc = await request.payload.find({
        collection: 'classes',
        where: { id: { equals: query.class_id } },
        depth: 0,
      })

      if (classDoc.docs.length > 0) {
        const ids = (classDoc.docs[0] as { students?: string[] | { id: string }[] }).students || []
        studentIds = ids.map((s) => (typeof s === 'object' ? s.id : s))
      }
    } else if (allowedClassIds && allowedClassIds.length > 0) {
      // Teacher with no class filter: show all their students
      const classesRes = await request.payload.find({
        collection: 'classes',
        where: { id: { in: allowedClassIds } },
        depth: 0,
      })

      const allStudentIds = new Set<string>()
      for (const cls of classesRes.docs) {
        const ids = (cls as { students?: string[] | { id: string }[] }).students || []
        ids.forEach((s) => allStudentIds.add(typeof s === 'object' ? s.id : s))
      }
      studentIds = Array.from(allStudentIds)
    }

    if (query.path_id) {
      const pathDoc = await request.payload.find({
        collection: 'paths',
        where: { id: { equals: query.path_id } },
        depth: 0,
      })

      if (pathDoc.docs.length > 0) {
        const userProgress =
          (pathDoc.docs[0] as { usersProgress?: { user: string | { id: string } }[] })
            .usersProgress || []

        const pathStudentIds = userProgress.map((up) => {
          const userId = typeof up.user === 'object' ? up.user.id : up.user
          return userId
        })

        if (studentIds.length > 0) {
          studentIds = studentIds.filter((id) => pathStudentIds.includes(id))
        } else {
          studentIds = pathStudentIds
        }
      }
    }

    if (studentIds.length > 0) {
      matchFilters._id = { in: studentIds }
    } else {
      return Response.json([])
    }

    const xpDb = await getDb()
    const xpCollection = xpDb.collection('xp-transactions')

    const pipeline = [
      { $match: matchFilters },
      {
        $group: {
          _id: '$user',
          totalXP: { $sum: '$amount' },
        },
      },
      { $sort: { totalXP: -1 } },
    ]

    const results = await xpCollection.aggregate(pipeline).toArray()

    // Batch-fetch all students to avoid N+1 queries
    const studentIdsFromResults = (results as AggregationResult[]).map((r) => r._id)
    let studentMap = new Map<
      string,
      { displayName: string; streak: number; lastActiveDate: string | null; classIds: string[] }
    >()

    if (studentIdsFromResults.length > 0) {
      const studentsRes = await request.payload.find({
        collection: 'students',
        where: { id: { in: studentIdsFromResults } },
        depth: 0,
      })

      for (const s of studentsRes.docs) {
        const student = s as {
          id: string
          displayName?: string
          streak?: number
          lastActiveDate?: string
          classes?: string[]
        }
        studentMap.set(student.id, {
          displayName: student.displayName || 'Unknown',
          streak: student.streak ?? 0,
          lastActiveDate: student.lastActiveDate || null,
          classIds: student.classes || [],
        })
      }
    }

    // Batch-fetch class names for all referenced classes
    const allClassIds = new Set<string>()
    for (const student of studentMap.values()) {
      student.classIds.forEach((cid) => allClassIds.add(cid))
    }

    let classMap = new Map<string, string>()
    if (allClassIds.size > 0) {
      const classesRes = await request.payload.find({
        collection: 'classes',
        where: { id: { in: Array.from(allClassIds) } },
        depth: 0,
      })

      for (const c of classesRes.docs) {
        const cls = c as { id: string; name?: string }
        classMap.set(cls.id, cls.name || 'Unnamed class')
      }
    }

    // Enrich results — recalculate streak from lastActiveDate to avoid stale cache
    const enriched = (results as AggregationResult[]).map((doc, i) => {
      const student = studentMap.get(doc._id) || {
        displayName: 'Unknown',
        streak: 0,
        lastActiveDate: null,
        classIds: [],
      }

      const classNames = student.classIds
        .map((cid) => classMap.get(cid))
        .filter(Boolean) as string[]

      // Recalculate real streak from lastActiveDate using institution timezone
      let realStreak = student.streak
      if (student.lastActiveDate) {
        const dateInTz = new Date().toLocaleDateString('en-CA', { timeZone: timezone })
        const today = new Date(`${dateInTz}T00:00:00.000Z`)

        // lastActiveDate is stored as the local day at UTC midnight; do not convert it again
        const lastActiveDay = new Date(student.lastActiveDate)
        lastActiveDay.setUTCHours(0, 0, 0, 0)

        const diffDays = Math.floor(
          (today.getTime() - lastActiveDay.getTime()) / (1000 * 60 * 60 * 24),
        )
        if (diffDays > 1) {
          realStreak = 0 // streak broken
        }
      } else {
        realStreak = 0
      }

      return {
        id: doc._id,
        displayName: student.displayName,
        totalXP: doc.totalXP,
        position: i + 1,
        streak: realStreak,
        classNames,
      }
    })

    return Response.json(enriched)
  } catch (error) {
    console.error('Error fetching leaderboard:', error)
    return Response.json({ error: 'Internal error.' }, { status: 500 })
  }
}
