# Manager Dockerfile
# Build context: monorepo root (quiztudio/)
# Usage: docker build -f apps/manager/Dockerfile -t quiztudio-manager .

FROM node:22.17.0-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files from monorepo root and manager app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/manager/package.json ./apps/manager/
COPY packages/*/package.json ./packages/

# Install dependencies
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm i --frozen-lockfile

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/manager/node_modules ./apps/manager/node_modules
COPY apps/manager/ ./apps/manager/
COPY packages/ ./packages/

# Build manager app
WORKDIR /app/apps/manager
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/apps/manager/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/manager/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# server.js is created by next build from the standalone output
CMD ["node", "server.js"]
