# OpenCode Agent Instructions

Quick-start reference for OpenCode agents to avoid repository-specific mistakes and build upon this project correctly.

> **Nota:** Este projeto faz parte do monorepo `quiztudio` e está localizado em `apps/bot/`.

## 🛠 Developer Commands

Always use **pnpm** as the package manager. Run commands from the monorepo root or filter to this app:

- **From root:** `pnpm dev:bot`, `pnpm test:bot`, `pnpm --filter @quiztudio/bot test`
- **From this directory:** `pnpm run start:dev`, `pnpm run test`, etc.

- **Start (Dev):** `pnpm run start:dev` (Loads environment variables from `.env` using native Node `--env-file` and pipes logs to `pino-pretty`).
- **Build TypeScript:** `pnpm run build` (Outputs CommonJS JavaScript to `dist/`).
- **Tests:** `pnpm run test` (Vitest run), `pnpm run test:watch` (Watch mode), `pnpm run test:cov` (Coverage), or `pnpm run test:mutation` (Stryker mutation testing).
- **Linter & Formatting:** `pnpm run lint` (Checks rules) or `pnpm run lint:fix` (Automatically fixes layout).

## 🔑 Environment Variables (`.env`)

Create a local `.env` copying `.env.example`.
- `BOT_TOKEN`: Telegram bot token (required to start the grammy bot).
- `MANAGER_BASE_URL`: URL of the Payload CMS instance (defaults to `http://localhost:3000`).
- `MANAGER_TOKEN`: Authorization API key for the CMS.

## 📐 Architecture & Infrastructure Quirks

- **Payload CMS Integration:**
  - Base clients (`src/clients/client.ts`) append `/api` to the `MANAGER_BASE_URL`.
  - Auth header format required for API requests is: `Authorization: users API-Key <token>`.
  - Available clients: `StudentsClient`, `ClassesClient`, `QuestionsClient`, `AnswersClient`, `PathsClient`, `ContestsClient`, `ContestEntriesClient`, `InstitutionClient`, `ReminderSettingsClient`, `AnnouncementsClient`.
- **Bot & Scheduling:**
  - Entry point is `src/index.ts` which boots the Telegram `bot` and starts `LessonReminderJob` and `AnnouncementJob`.
  - `LessonReminderJob` runs every minute (`* * * * *`), checks the institution timezone and reminder settings, and sends reminders to students who haven't completed a lesson that day.
  - `AnnouncementJob` runs every minute (`* * * * *`), fetches pending announcements from the manager, resolves target recipients, and sends formatted messages via Telegram.
- **CommonJS Module Emit:**
  - Target environment compiles code as **CommonJS** (`"module": "commonjs"`).
  - Tests (`**/*.test.ts`) are **excluded** from `tsconfig.json` build. Use Vitest directly to run them.
- **Monorepo:**
  - This app is part of the `quiztudio` monorepo.
  - Shared types and utilities will be in `packages/shared` (`@quiztudio/shared`).
  - The manager app is in `apps/manager` (`@quiztudio/manager`).
  - Documentation is in `packages/docs` (`@quiztudio/docs`).

## 🚨 Guidelines & Styling

- **Formatting:** ESLint style is governed by `@antfu/eslint-config`. It enforces no semicolons, single quotes, 2-spaces indentation, and precise trailing commas. **Always run `pnpm run lint:fix` after modifying files** instead of manually style-correcting.
- **Git Commits:** Husky and Commitlint are configured at the monorepo root. All commit messages must strictly adhere to the [Conventional Commits specification](https://www.conventionalcommits.org/) (e.g., `feat(bot): add new endpoint`).
- **Tests:** Mock API calls using Vitest's `vi.spyOn` or `vi.mock` instead of manually overriding.
