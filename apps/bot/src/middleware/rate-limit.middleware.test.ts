import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rateLimit } from './rate-limit.middleware'

describe('rateLimit middleware', () => {
  const createCtx = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
    update: {},
    commandName: undefined,
    reply: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  })

  const mockNext = vi.fn().mockResolvedValue(undefined)
  let handler: ReturnType<typeof rateLimit>

  beforeEach(() => {
    vi.clearAllMocks()
    handler = rateLimit()
  })

  it('should call next for non-sensitive messages', async () => {
    const ctx = createCtx() as any
    await handler(ctx, mockNext)
    expect(mockNext).toHaveBeenCalledTimes(1)
  })

  it('should call next for /start command (ratelimiter invokes next internally)', async () => {
    const ctx = createCtx({ commandName: 'start' }) as any
    await handler(ctx, mockNext)
    expect(mockNext).toHaveBeenCalled()
  })

  it('should call next for /leaderboard command', async () => {
    const ctx = createCtx({ commandName: 'leaderboard' }) as any
    await handler(ctx, mockNext)
    expect(mockNext).toHaveBeenCalled()
  })

  it('should NOT apply rate limit on non-sensitive commands', async () => {
    // Non-sensitive commands skip baseLimiter entirely and go straight to next()
    const ctx = createCtx({ commandName: 'random-cmd' }) as any
    await handler(ctx, mockNext)
    expect(mockNext).toHaveBeenCalled()
  })

  it('should handle poll answers without rate limiting', async () => {
    const ctx = createCtx({
      update: { poll_answer: { poll_id: 'poll-123', user: 999, option_ids: [0] } },
    }) as any
    await handler(ctx, mockNext)
    expect(mockNext).toHaveBeenCalled()
  })
})
