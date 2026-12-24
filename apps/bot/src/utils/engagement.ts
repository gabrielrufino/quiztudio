export interface EngagementResult {
  streak: number
  lastActiveDate: string
}

/**
 * Current day at UTC midnight, using the local date in the given timezone.
 * Falls back to UTC if the timezone is invalid.
 */
function getTodayStart(timezone?: string): Date {
  if (timezone && timezone !== 'UTC') {
    try {
      const dateInTz = new Date().toLocaleDateString('en-CA', { timeZone: timezone })
      return new Date(`${dateInTz}T00:00:00.000Z`)
    }
    catch {
      // Invalid timezone — fall back to UTC
    }
  }
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export function calculateEngagement(params: {
  currentStreak: number
  lastActiveDate: string | null | undefined
  timezone?: string
}): EngagementResult {
  const { currentStreak, lastActiveDate, timezone } = params

  const today = getTodayStart(timezone)
  const todayStr = today.toISOString()

  let streak = currentStreak

  if (lastActiveDate) {
    // lastActiveDate is already stored as the local day at UTC midnight,
    // so it must not be converted to the timezone again
    const lastActiveDay = new Date(lastActiveDate)
    lastActiveDay.setUTCHours(0, 0, 0, 0)

    const diffDays = Math.floor(
      (today.getTime() - lastActiveDay.getTime()) / (1000 * 60 * 60 * 24),
    )

    if (diffDays === 1) {
      streak += 1
    }
    else if (diffDays !== 0) {
      streak = 1
    }
  }
  else {
    streak = 1
  }

  return {
    streak,
    lastActiveDate: todayStr,
  }
}
