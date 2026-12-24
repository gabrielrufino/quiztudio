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
- **`pnpm migrate:invites`**: Lists students with legacy bcrypt invite codes. Add `--apply` to reissue them by email.
- **`pnpm prepare`**: Sets up Git hooks via Husky.

---

## 🗄️ Database Schema

```mermaid
erDiagram
    USERS ||--o{ CLASSES : "teacher"
    USERS ||--o{ PATHS : "author"
    USERS ||--o{ QUESTIONS : "author"
    MEDIA ||--o{ STUDENTS : "avatar"
    MEDIA ||--o{ INSTITUTION : "logo"
    STUDENTS ||--o{ XP_TRANSACTIONS : "earned"
    STUDENTS ||--o{ CLASSES : "enrolledIn"
    STUDENTS ||--o{ CONTEST_ENTRIES : "joined"
    CLASSES }o--o{ PATHS : "offers"
    ANSWERS }o--o{ QUESTIONS : "responds"
    ANSWERS }o--o{ STUDENTS : "by"
    ANSWERS }o--o{ CLASSES : "in"
    PATHS ||--o{ STUDENTS : "progress"
    PATHS }o--o{ CONTESTS : "usedIn"
    CLASSES }o--o{ CONTESTS : "eligible"
    CONTESTS ||--o{ CONTEST_ENTRIES : "has"
    USERS ||--o{ ANNOUNCEMENTS : "author"
    CLASSES }o--o{ ANNOUNCEMENTS : "targets"
    PATHS }o--o{ ANNOUNCEMENTS : "targets"
    STUDENTS }o--o{ ANNOUNCEMENTS : "targets"
    REMINDER_SETTINGS

    USERS {
        ObjectId id
        string name
        string role
    }

    STUDENTS {
        ObjectId id
        string displayName
        string fullName
        string matricula
        string email
        ObjectId avatar
        string inviteCodeHash
        date inviteCodeExpiresAt
        date inviteCodeUsedAt
        number telegramId
        number streak
        date lastActiveDate
        number totalXP
        number leaderboardPosition
        string[] classes
    }

    CLASSES {
        ObjectId id
        string name
        string description
        ObjectId teacher
        string[] students
        string[] paths
    }

    INSTITUTION {
        ObjectId id
        string fantasyName
        string legalName
        string taxId
        string email
        string phone
        string timezone
        Address address
        ObjectId logo
        boolean isActive
    }

    Address {
        string street
        string city
        string state
        string postalCode
        string country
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
        string reason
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
        ObjectId class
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
        ObjectId[] classes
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
        ObjectId student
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
        ObjectId[] targetClasses
        ObjectId[] targetPaths
        ObjectId[] targetStudents
        datetime sentAt
        datetime createdAt
        datetime updatedAt
    }
```

---

## 🏛️ Collections & Architecture

- **`Users`**: Admin users with authentication access to the Payload admin panel. Roles: admin, coordinator, teacher, bot.
- **`Media`**: Uploaded media management (avatars, logos, etc.). Public read access, admin-only mutations.
- **`Institution`** (Global): Single institution configuration — fantasy name, legal name, tax ID, email, phone, timezone, address, logo, and active status. Accessible by admins, coordinators, and the bot (read only).
- **`ReminderSettings`**: Configurable study reminders — days of week, times (in institution timezone), and optional custom message. Readable by admins, coordinators, and the bot. Writable by admins and coordinators only.
- **`Students`**: Learner profiles with Telegram integration, engagement tracking (streak, XP, leaderboard position), class enrollments, and a single-use invite code (HMAC-hashed, 30-day expiry) for secure onboarding. Only admins and coordinators can change the Telegram ID.
- **`Questions`**: Quiz questions with difficulty levels, explanations, and options (2 to 5 options, exactly one correct). Linked to lessons via composite keys.
- **`Answers`**: Records of student responses to questions, tracked per poll session.
- **`Classes`**: Course groupings, linking teachers to students and paths.
- **`Paths`**: Learning paths containing nested sections (with embedded lessons) and inline user progress tracking.
- **`XPTransactions`**: Audit log of XP earned or spent by students (lesson complete, section bonus, path bonus, daily streak, contest bonus, penalties).
- **`Contests`**: Time-bounded competitions with configurable XP multipliers, paths, eligible classes, and leaderboard visibility.
- **`ContestEntries`**: Join records linking students to contests, tracking per-contest scores and question stats.
- **`Announcements`**: Scheduled messages sent by the bot to students. Segmented by classes, paths, or individual students. Status: pending, sent, or failed.

### Schema Consolidation

Collections `sections`, `lessons`, and `question-progress` were merged into `paths`:

- **`paths.sections[]`** — nested array replacing the former `sections` collection. Each section contains title, slug, order, themeIcon, and description. Eliminates multi-query navigation chains.
- **`paths.usersProgress[]`** — inline progress tracking replacing the former `question-progress` collection. Tracks per-user completed lessons and questions answered within a path.
- **`paths.sections[].lessons[]`** — nested array replacing the former `lessons` collection. Each lesson contains title, order, and sits inside its parent section.

### Custom Endpoints

- `GET /api/questions/random?telegram_id=<id>`: Retrieves a random question for the student's current lesson that has not been answered in the current attempt. Returns `404` when the lesson has no questions left for the attempt.
- `POST /api/students/onboarding`: Links a Telegram account to a student with an invite code. Send `{ code, telegramId }` to validate and get the student's name and classes; add `confirm: true` to link.
- `POST /api/students/:studentId/reissue-invite`: Generates a new invite code, invalidates the previous one, and emails it. Admin or coordinator only. Only for students without a linked Telegram account.
- `POST /api/students/:studentId/unlink-telegram`: Frees the Telegram ID and clears the invite code. Admin or coordinator only.
- `GET /api/students/leaderboard`: Returns the global student ranking by XP.
- `GET /api/students/:studentId/balance`: Returns the XP balance for a specific student.
- `GET /api/contests/active`: Returns all currently active contests (isActive=true, within date range).
- `GET /api/contests/:id/leaderboard`: Returns the contest leaderboard sorted by score. Supports `limit` query param (default 10, max 50).
- `PATCH /api/contest-entries/:id/score`: Updates a contest entry score after a student answers a question.
- `GET /api/announcements/pending`: Returns announcements pending delivery (status=pending, scheduledAt<=now). Used by the bot's announcement job.

---

## 📜 License

MIT
