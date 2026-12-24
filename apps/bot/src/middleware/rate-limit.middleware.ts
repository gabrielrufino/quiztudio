import type { MiddlewareFn } from 'grammy'
import { limit } from '@grammyjs/ratelimiter'

const sensitiveEndpoints = new Set(['start', 'leaderboard'])

export const baseLimiter = limit({
  timeFrame: 10_000,
  limit: 5,
  onLimitExceeded: async (ctx) => {
    await (ctx as any).reply('You are sending messages too quickly. Please wait a moment and try again.')
  },
})

export function rateLimit(): MiddlewareFn {
  return async (ctx, next) => {
    const isSensitiveCommand = (ctx as any).commandName != null && sensitiveEndpoints.has((ctx as any).commandName)
    const isPollAnswer = ctx.update.poll_answer != null

    if (!isSensitiveCommand && !isPollAnswer) {
      return await next()
    }

    return baseLimiter(ctx, next)
  }
}
