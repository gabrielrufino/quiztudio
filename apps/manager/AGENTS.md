# Agent Instructions — apps/manager

This repository is a Payload CMS v3 (Next.js App Router) backend with MongoDB, custom REST endpoints, and automated tests (Vitest + Playwright).

> **Nota:** Este projeto faz parte do monorepo `quiztudio` e está localizado em `apps/manager/`.

## 🚀 Critical Developer Commands

Run commands from the monorepo root or filter to this app:

- **From root:** `pnpm dev:manager`, `pnpm test:manager`, `pnpm --filter @quiztudio/manager test`
- **From this directory:** `pnpm dev`, `pnpm test`, etc.

- **Local Dev**: `pnpm dev`
- **Clean Dev Start**: `pnpm devsafe` (removes `.next` cache and starts dev server)
- **Codegen**:
  - Run `pnpm generate:types` whenever you edit collection schemas or fields under `src/collections/*` to keep `src/payload-types.ts` updated.
  - Run `pnpm generate:importmap` when adding/removing custom admin UI components.
- **Lint & Format**: `pnpm lint` and `pnpm format`
- **Tests**:
  - Full suite: `pnpm test`
  - Integration: `pnpm test:int` (uses Vitest, jsdom)
  - E2E: `pnpm test:e2e` (uses Playwright, seeds test user, starts its own server on port `3100` with `.env.e2e`; never reuses a dev server)
  - Invite migration: `pnpm migrate:invites` lists students with legacy bcrypt invites; `pnpm migrate:invites --apply` reissues them by email

## ⚙️ Environment Quirks & Setup

- **Required Variables (`.env`)**:
  - `DATABASE_URL`: e.g. `mongodb://127.0.0.1/quiztudio`
  - `PAYLOAD_SECRET`: Secret key for session signing
  - `INVITE_CODE_SECRET`: HMAC key for invite codes. Changing it invalidates all pending invites.
  - `TELEGRAM_BOT_URL`: Bot link included in invitation emails (e.g. `https://t.me/quiztudio_bot`)
- **Local Database**: Use `docker-compose up -d mongo` to start MongoDB on port `27017` for local testing/development.
- **Node Options**: Always prefix script executions with `cross-env NODE_OPTIONS=--no-deprecation` (pre-configured in `package.json` scripts) to avoid console noise.

## 🌐 Language Convention

- **All admin-facing UI text must be in English.** This includes collection `labels`, field `label` properties, `admin.description` strings, `admin.placeholder` values, `admin.defaultColumns` references, and nested array/group `labels`.

## 🏛️ Architecture & Custom Logic

- **Access Control**: Most collections use access helpers (`src/access/`). Specific patterns:
  - `Users`: `isAuthenticated` for read, `isAdmin` for create/update/delete.
  - `Questions`: `isAuthenticated` for read/create, `isAuthorOrAdminOrCoordinator` for update, `canDeleteQuestion` for delete (blocks deletion when answers reference the question).
  - `Paths`: `isAuthenticated` for read/create, `isAuthorOrAdminOrCoordinator` for update and delete.
  - `Students`: `isAuthenticated` for read, create and update, authenticated delete. The `telegramId` field can only be updated by `admin` or `coordinator`.
  - `Answers`: `isAuthenticated` for read, `isBot` for create/update/delete.
  - `Classes`: `isAuthenticated` for read, `isAdminOrCoordinator` for create/update, `isAdmin` for delete.
  - `Media`: Public read access (`() => true`), admin-only mutations (`isAdmin`).
  - `XPTransactions`: `isAuthenticated` for read/create, `isAdminOrCoordinator` for update, `isAdmin` for delete.
  - `Contests`: `isAuthenticated` for read, `isAdminOrCoordinator` for create/update, `isAdmin` for delete.
  - `ContestEntries`: `isAuthenticated` for read, `isBot` for create/update, `isAdmin` for delete.
  - `Announcements`: Admin/coordinator/teacher for read (teacher sees only own), admin/coordinator/teacher for create, admin/coordinator for update (only when status=pending), bot for update limited to `status` and `sentAt` (only when status=pending), admin for delete (only when status=pending).
  - `Institution` (Global): Admin/coordinator/bot for read, admin/coordinator for update.
  - `ReminderSettings`: Admin/coordinator/bot for read, admin/coordinator for create/update/delete.
- **Custom Payload Endpoints**:
  - `/api/questions/random?telegram_id=<id>`: Retrieves a random unanswered question for the student's current lesson. Under `src/collections/Questions.ts`.
  - `/api/students/onboarding`: Links a Telegram account with a student's invite code (validate, then confirm). Handler: `src/handlers/students/onboarding.ts`.
  - `/api/students/:studentId/reissue-invite`: Reissues the invite code (admin/coordinator). Handler: `src/handlers/students/invite.ts`.
  - `/api/students/:studentId/unlink-telegram`: Unlinks the Telegram account (admin/coordinator). Handler: `src/handlers/students/invite.ts`.
  - `/api/students/leaderboard`: Global student ranking. Handler: `src/handlers/students/leaderboard.ts`.
  - `/api/students/:studentId/balance`: XP balance for a student. Handler: `src/handlers/students/balance.ts`.
  - `/api/contests/active`: Currently active contests. Handler: `src/handlers/contests/active.ts`.
  - `/api/contests/:id/leaderboard`: Contest leaderboard. Handler: `src/handlers/contests/leaderboard.ts`.
  - `/api/contest-entries/:id/score`: Update contest entry score. Handler: `src/handlers/contest-entries/updateScore.ts`.
  - `/api/announcements/pending`: Pending announcements for bot delivery. Handler: `src/handlers/announcements/pending.ts`.
- **Validation Rules**:
  - `questions` options must have between 2 and 5 items, and exactly one marked `isCorrect`.

## ⚠️ Database Schema Diagram

The database schema (collections, fields, and relationships) is visualized as a **Mermaid ER diagram** in [`README.md`](README.md). **Every time you modify a collection schema** (add/remove collections, change fields, alter relationships), you **must update the Mermaid diagram** to reflect the current state of the database. The diagram should accurately represent all collections, their fields, and foreign key relationships.

- **Monorepo:**
  - This app is part of the `quiztudio` monorepo.
  - The bot app is in `apps/bot` (`@quiztudio/bot`).
  - Documentation is in `packages/docs` (`@quiztudio/docs`).
  - Shared types and utilities will be in `packages/shared` (`@quiztudio/shared`).

## 🌱 Seed Script

- **File**: `scripts/seed.ts` — populates the database with realistic sample data (users, students, classes, paths, questions, answers).
- **Approach**: Inserts data **directly into MongoDB** via the `mongodb` driver (bypasses Payload API for speed).
- **Run**: `pnpm seed`
- **Re-evaluation rule**: **Whenever the database structure changes** (add/remove/modify collections, fields, or relationships — whether via `src/collections/*` edits, new array fields, renamed fields, or changed validation rules), the seed script **must be re-evaluated and updated** to reflect the new schema. This includes changes to nested array structures (e.g., `sections`, `lessons`, `lessonKeys`, `usersProgress`).

## 🧪 Testing

- **Testing Fixtures**: E2E tests run on a live server, auto-seeding a temporary admin `dev@payloadcms.com` (`tests/helpers/seedUser.ts`) and performing login via Playwright (`tests/helpers/login.ts`). They also seed a temporary `bot` user (`seedBotUser`) and call bot endpoints with its API key.
- **Test environment**: `tests/helpers/testEnv.ts` loads `.env.e2e` and throws if its `DATABASE_URL` equals the one in `.env`. Integration tests load it through `vitest.setup.ts`.

## 📂 Project Structure

```
├── .env                      Environment variables (DATABASE_URL, PAYLOAD_SECRET, SMTP_*)
├── .env.e2e                  E2E test environment variables
├── .env.example              Template for environment variables
├── docker-compose.yml        Docker Compose for MongoDB
├── Dockerfile                Production Docker build
├── eslint.config.mjs         ESLint configuration
├── next.config.ts            Next.js configuration
├── package.json              Dependencies and scripts
├── playwright.config.ts      Playwright configuration
├── test.env                  Test environment variables (NODE_OPTIONS)
├── tsconfig.json             TypeScript configuration
├── vitest.config.mts         Vitest configuration
├── vitest.setup.ts           Vitest global setup
├── scripts/
│   ├── reissue-legacy-invites.ts  Reissues bcrypt-era invite codes (dry run by default)
│   └── seed.ts               Database seed script
├── src/
│   ├── access/               Access control helpers
│   │   ├── canDeleteQuestion.ts
│   │   ├── isAdmin.ts
│   │   ├── isAdminOrCoordinator.ts
│   │   ├── isAuthorOrAdminOrCoordinator.ts
│   │   ├── isAuthenticated.ts
│   │   └── isBot.ts
│   ├── app/                  Next.js App Router routes
│   │   ├── (frontend)/       Frontend layout & pages
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   └── styles.css
│   │   ├── (payload)/        Payload admin panel
│   │   │   ├── admin/        Admin entry + importMap
│   │   │   ├── api/          API routes ([...slug], graphql, graphql-playground)
│   │   │   ├── custom.scss
│   │   │   └── layout.tsx
│   │   ├── my-route/         Example custom route
│   │   └── robots.ts
│   ├── collections/          Payload CMS collection definitions
│   │   ├── Answers.ts
│   │   ├── Announcements.ts  ← Scheduled messages for students
│   │   ├── Classes.ts
│   │   ├── ContestEntries.ts ← Contest student entries
│   │   ├── Contests.ts       ← Time-bounded competitions
│   │   ├── Institution.ts    ← Global config (includes timezone)
│   │   ├── Media.ts
│   │   ├── Paths.ts
│   │   ├── Questions.ts
│   │   ├── ReminderSettings.ts ← Lesson reminder config
│   │   ├── Students.ts
│   │   ├── Users.ts
│   │   └── XPTransactions.ts
│   ├── components/           Custom admin UI components
│   │   ├── LessonKeySelector.tsx
│   │   ├── RankingNavLink/
│   │   ├── RankingScreen/    Admin ranking table component
│   │   └── StudentInvitePanel/ Coordinator panel: Telegram status, reissue invite, unlink
│   ├── handlers/             Custom request handlers
│   │   ├── announcements/
│   │   │   └── pending.ts    ← Pending announcements for bot
│   │   ├── contest-entries/
│   │   │   └── updateScore.ts
│   │   ├── contests/
│   │   │   ├── active.ts
│   │   │   └── leaderboard.ts
│   │   └── students/
│   │       ├── balance.ts
│   │       ├── invite.ts
│   │       ├── leaderboard.ts
│   │       └── onboarding.ts
│   ├── lib/                  Shared utilities
│   │   ├── db.ts             Database connection
│   │   ├── email.ts          Email service
│   │   ├── invitations.ts    Issues and emails student invite codes
│   │   ├── inviteCode.ts     Invite code generation, normalization and HMAC hashing
│   │   └── rateLimit.ts      In-memory rate limiter
│   ├── schemas/              Zod schemas for request validation
│   │   └── students/
│   │       └── onboarding.ts
│   ├── payload.config.ts     Payload configuration entry point
│   └── payload-types.ts      Auto-generated TypeScript types (run `pnpm generate:types`)
└── tests/
    ├── e2e/                  End-to-end tests (Playwright)
    ├── helpers/              Test helpers (login.ts, seedUser.ts, testEnv.ts)
    └── int/                  Integration tests (Vitest + jsdom)
```

> ⚠️ **Maintenance rule**: This tree reflects the current project structure. **Whenever files or directories are added, removed, or moved**, this tree **must be updated** to stay accurate.
