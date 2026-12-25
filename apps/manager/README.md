# Quiztudio Manager

Quiztudio Manager is the backend and admin panel for Quiztudio, built with **Payload CMS v3** and **Next.js App Router** on top of MongoDB.

## 🚀 Quick Start

### Prerequisites

- Node.js (`^18.20.2 || >=20.9.0`)
- pnpm (`^9 || ^10`)
- Docker (optional, for local MongoDB)

### E2E Tests — Separate Database

E2E tests use a **separate database** (`quiztudio-e2e`) defined in `.env.e2e` to avoid polluting your local dev data.

1. Start MongoDB:
   ```bash
   pnpm test:e2e:db:up
   ```
2. Run E2E tests:
   ```bash
   pnpm test:e2e
   ```

The e2e server runs on port `3100` with its own build directory (`.next-e2e`). It never reuses a `pnpm dev` server on port `3000`. Integration tests (`pnpm test:int`) use the same `quiztudio-e2e` database.

### Installation & Development

1. Clone the repository and navigate to `apps/manager`.
2. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
   _(Ensure `DATABASE_URL` and `PAYLOAD_SECRET` are correctly configured in your `.env` file)_
3. Start local MongoDB using Docker (optional):
   ```bash
   docker-compose up -d mongo
   ```
4. Install dependencies and start the development server:
   ```bash
   pnpm install
   pnpm dev
   ```
5. Open `http://localhost:3000/admin` in your browser to access the Payload Admin panel and create your first user.

---

## 🛠 Available Scripts

- **`pnpm dev`**: Starts the local Next.js development server.
- **`pnpm devsafe`**: Cleans the `.next` cache and starts the dev server.
- **`pnpm build`**: Builds the application for production.
- **`pnpm start`**: Starts the production server (after `build`).
- **`pnpm generate:types`**: Generates TypeScript types for Payload collections (`src/payload-types.ts`).
- **`pnpm generate:importmap`**: Generates import maps for custom admin UI components.
- **`pnpm payload`**: Runs Payload CLI commands.
- **`pnpm lint`**: Runs ESLint across the codebase.
- **`pnpm lint:check`**: Runs ESLint with zero warnings tolerance.
- **`pnpm format`**: Formats code with Prettier.
- **`pnpm format:check`**: Checks code formatting with Prettier.
- **`pnpm test`**: Runs the full test suite (Integration + E2E).
- **`pnpm test:int`**: Runs integration tests using Vitest.
- **`pnpm test:e2e`**: Runs end-to-end tests using Playwright (uses `.env.e2e` with a separate `quiztudio-e2e` database).
- **`pnpm test:e2e:db:up`**: Starts the local MongoDB (Docker) required for E2E tests.
- **`pnpm test:e2e:db:down`**: Stops the local MongoDB used for E2E tests.
- **`pnpm seed`**: Seeds the database with sample data.
- **`pnpm prepare`**: Sets up Git hooks via Husky.

---

## 🗄️ Database Schema

```mermaid
erDiagram
    USERS ||--o{ PATHS : "author"
    USERS ||--o{ QUESTIONS : "author"
    USERS ||--o{ ANNOUNCEMENTS : "author"
    MEDIA ||--o{ LEARNERS : "avatar"
    MEDIA ||--o{ BOT_CONFIG : "logo"
    LEARNERS ||--o{ XP_TRANSACTIONS : "earned"
    LEARNERS ||--o{ CONTEST_ENTRIES : "joined"
    ANSWERS }o--o{ QUESTIONS : "responds"
    ANSWERS }o--o{ LEARNERS : "by"
    PATHS ||--o{ LEARNERS : "progress"
    PATHS }o--o{ CONTESTS : "usedIn"
    CONTESTS ||--o{ CONTEST_ENTRIES : "has"
    PATHS }o--o{ ANNOUNCEMENTS : "targets"
    LEARNERS }o--o{ ANNOUNCEMENTS : "targets"
    REMINDER_SETTINGS
    BOT_CONFIG

    USERS {
        ObjectId id
        string name
        string role "admin | author | bot"
    }

    LEARNERS {
        ObjectId id
        string displayName
        ObjectId avatar
        number telegramId
        number streak
        date lastActiveDate
        number totalXP
        number leaderboardPosition
    }

    BOT_CONFIG {
        ObjectId id
        string botName
        string description
        string timezone
        string welcomeMessage
        string language
        ObjectId logo
    }

    MEDIA {
        ObjectId id
        string alt
        string url
        string mimeType
    }

    XP_TRANSACTIONS {
        ObjectId id
        ObjectId user
        number amount
        string reason "lesson_complete | section_bonus | path_bonus | daily_streak | contest_bonus | penalty"
        json context
        datetime createdAt
        datetime updatedAt
    }

    PATHS {
        ObjectId id
        ObjectId author
        string title
        string description
        boolean isActive
        Section[] sections
        UserProgress[] usersProgress
    }

    Section {
        string title
        string slug
        string themeIcon
        string description
        number order
        number xpReward
        Lesson[] lessons
    }

    Lesson {
        string title
        number order
        number xpReward
    }

    UserProgress {
        ObjectId user
        LessonStat[] lessonStats
        number questionsAnswered
        number currentPathSectionOrder
    }

    LessonStat {
        string lessonKey
        number questionsAttempted
        number questionsCorrect
        date attemptStartedAt
        date completedAt
    }

    QUESTIONS {
        ObjectId id
        ObjectId author
        string description
        Option[] options
        LessonKey[] lessonKeys
    }

    Option {
        string text
        boolean isCorrect
    }

    LessonKey {
        string ref
    }

    ANSWERS {
        ObjectId id
        string poll_id
        ObjectId question
        ObjectId user
        number selected_option
        boolean is_correct
    }

    REMINDER_SETTINGS {
        ObjectId id
        boolean enabled
        string[] daysOfWeek
        string[] times
        string message
    }

    CONTESTS {
        ObjectId id
        string name
        string description
        ObjectId[] paths
        datetime startsAt
        datetime endsAt
        number xpMultiplier
        number minQuestions
        boolean isActive
        boolean leaderboardVisible
    }

    CONTEST_ENTRIES {
        ObjectId id
        ObjectId contest
        ObjectId learner
        datetime joinedAt
        number score
        number questionsAttempted
        number questionsCorrect
        number leaderboardPosition
    }

    ANNOUNCEMENTS {
        ObjectId id
        ObjectId author
        string title
        string message
        datetime scheduledAt
        string status "pending | sent | failed"
        ObjectId[] targetPaths
        ObjectId[] targetLearners
        datetime sentAt
        datetime createdAt
        datetime updatedAt
    }
```

---

## 🏛️ Collections & Architecture

- **`Users`**: Admin users with authentication access to the Payload admin panel. Roles: admin, author, bot.
- **`Media`**: Uploaded media management (avatars, logos, etc.). Public read access, admin-only mutations.
- **`BotConfig`** (Global): Single bot configuration — name, description, timezone, welcome message, language, and logo. Accessible by admins and the bot (read only).
- **`ReminderSettings`**: Configurable study reminders — days of week, times (in bot timezone), and optional custom message. Readable by admins and the bot. Writable by admins only.
- **`Learners`**: Learner profiles with Telegram integration, engagement tracking (streak, XP, leaderboard position). Self-registered via `/start` command in the bot. Only admins can change the Telegram ID.
- **`Questions`**: Quiz questions with options (2 to 5 options, exactly one correct). Linked to lessons via composite keys.
- **`Answers`**: Records of learner responses to questions, tracked per poll session.
- **`Paths`**: Learning paths containing nested sections (with embedded lessons) and inline user progress tracking.
- **`XPTransactions`**: Audit log of XP earned or spent by learners (lesson complete, section bonus, path bonus, daily streak, contest bonus, penalties).
- **`Contests`**: Time-bounded competitions with configurable XP multipliers, paths, and leaderboard visibility.
- **`ContestEntries`**: Join records linking learners to contests, tracking per-contest scores and question stats.
- **`Announcements`**: Scheduled messages sent by the bot to learners. Segmented by paths or individual learners. Status: pending, sent, or failed.

### Schema Consolidation

Collections `sections`, `lessons`, and `question-progress` were merged into `paths`:

- **`paths.sections[]`** — nested array replacing the former `sections` collection. Each section contains title, slug, order, themeIcon, and description. Eliminates multi-query navigation chains.
- **`paths.usersProgress[]`** — inline progress tracking replacing the former `question-progress` collection. Tracks per-user completed lessons and questions answered within a path.
- **`paths.sections[].lessons[]`** — nested array replacing the former `lessons` collection. Each lesson contains title, order, and sits inside its parent section.

### Custom Endpoints

- `GET /api/questions/random?telegram_id=<id>`: Retrieves a random question for the learner's current lesson that has not been answered in the current attempt. Returns `404` when the lesson has no questions left for the attempt.
- `POST /api/learners/register`: Self-registers a new learner via Telegram ID. Returns existing learner if already registered.
- `GET /api/learners/leaderboard`: Returns the global learner ranking by XP, optionally filtered by path.
- `GET /api/learners/:learnerId/balance`: Returns the XP balance for a specific learner.
- `GET /api/contests/active`: Returns all currently active contests (isActive=true, within date range).
- `GET /api/contests/:id/leaderboard`: Returns the contest leaderboard sorted by score. Supports `limit` query param (default 10, max 50).
- `PATCH /api/contest-entries/:id/score`: Updates a contest entry score after a learner answers a question.
- `GET /api/announcements/pending`: Returns announcements pending delivery (status=pending, scheduledAt<=now). Used by the bot's announcement job.

---

## 📜 License

MIT
