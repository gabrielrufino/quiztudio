interface RateLimitEntry {
  count: number
  resetAt: number
}

const store = new Map<string, RateLimitEntry>()

// Periodically evict expired entries to prevent unbounded memory growth.
// Without this, every unique IP creates a permanent entry in the Map.
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000 // 5 minutes
let cleanupTimer: ReturnType<typeof setInterval> | null = null

function startCleanup(): void {
  if (cleanupTimer) return
  cleanupTimer = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of store) {
      if (entry.resetAt <= now) {
        store.delete(key)
      }
    }
  }, CLEANUP_INTERVAL_MS)
  // Allow the process to exit even if the timer is still running
  cleanupTimer.unref?.()
}

// Start cleanup on first import
startCleanup()

const DEFAULT_MAX = 5

/**
 * Simple in-memory rate limiter keyed by IP address.
 *
 * Returns `null` when the request is allowed (and records it),
 * or a `Retry-After` value in seconds when the limit has been exceeded.
 *
 * @param key  Unique identifier for the caller (typically the IP address).
 * @param max  Maximum number of attempts allowed within the window.
 * @param windowSeconds  Length of the sliding window in seconds.
 */
export function rateLimit(
  key: string,
  max = DEFAULT_MAX,
  windowSeconds = 60,
): { retryAfter: number } | null {
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowSeconds * 1000 })
    return null
  }

  if (entry.count >= max) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000)
    return { retryAfter }
  }

  entry.count++
  return null
}

/**
 * Extracts the client IP address from a PayloadRequest, falling back to
 * 'unknown' when no IP can be determined.
 *
 * Prefers `req.ip` (set by the server/runtime) over the `x-forwarded-for`
 * header, which can be spoofed by clients when no trusted reverse proxy
 * overwrites it.
 */
export function getClientIP(req: any): string {
  if (req.ip && typeof req.ip === 'string') {
    return req.ip
  }

  const forwarded = req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim()
  }

  const remoteAddr = req.connection?.remoteAddress
  if (typeof remoteAddr === 'string' && remoteAddr.length > 0) {
    return remoteAddr
  }

  return 'unknown'
}

/**
 * Resets the rate limit store. Intended for use in tests.
 */
export function resetRateLimitStore(): void {
  store.clear()
}
