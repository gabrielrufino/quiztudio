# Bot Dockerfile
# Build context: monorepo root (quiztudio/)
# Usage: docker build -f apps/bot/Dockerfile -t quiztudio-bot .

FROM node:22.17.0-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files from monorepo root and bot app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/bot/package.json ./apps/bot/
COPY packages/ ./packages/

# Install dependencies
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm i --frozen-lockfile

# Build the source code
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/bot/node_modules ./apps/bot/node_modules
COPY apps/bot/ ./apps/bot/
COPY packages/ ./packages/

# Build bot app (TypeScript compilation)
WORKDIR /app/apps/bot
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nodeuser

# Copy built files and dependencies
COPY --from=builder --chown=nodeuser:nodejs /app/apps/bot/dist ./dist
COPY --from=builder --chown=nodeuser:nodejs /app/apps/bot/node_modules ./node_modules
COPY --from=builder --chown=nodeuser:nodejs /app/apps/bot/package.json ./package.json

USER nodeuser

EXPOSE 3000

CMD ["node", "dist/index.js"]
