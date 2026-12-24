# Plan: Contests Feature for Quiztudio

## Context

Quiztudio is a Telegram-integrated quiz/learning platform with:
- **Manager** (Payload CMS v3): Collections for Users, Students, Classes, Paths, Questions, Answers, XPTransactions
- **Bot** (grammy): Telegram interface with commands (`/start`, `/contest`, `/leaderboard`, `/my-class`) and poll-based question delivery. `/start` links the Telegram account with the student's invite code. `/join` was removed in ADR 0004.
- XP system with lesson completion tracking, section bonuses, and leaderboard

A **contest** is a time-bounded competition where students compete by answering questions and earn contest-specific rankings. This plan covers the data model, bot integration, XP/scoring, API, and testing.

---

## 1. New Collection: `Contests`

### Schema (`src/collections/Contests.ts`)

```ts
slug: 'contests'
labels: { singular: 'Contest', plural: 'Contests' }
admin: { useAsTitle: 'name', defaultColumns: ['name', 'status', 'startsAt', 'endsAt'] }
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `name` | text | yes | — | Contest display name (e.g., "Semana de Matemática") |
| `description` | textarea | no | — | Brief description shown to students |
| `paths` | relationship[] → paths | yes | — | Paths whose questions count in this contest |
| `classes` | relationship[] → classes | no | — | Classes eligible to participate (null = all classes) |
| `startsAt` | date | yes | — | Contest start datetime |
| `endsAt` | date | yes | — | Contest end datetime |
| `xpMultiplier` | number | no | 1.0 | Multiplier applied to XP earned during contest (e.g., 1.5 = 50% bonus) |
| `minQuestions` | number | no | 1 | Minimum questions a student must answer to appear on the leaderboard |
| `isActive` | checkbox | no | false | Whether the contest is currently accepting participants |
| `leaderboardVisible` | checkbox | no | true | Whether students can see the contest leaderboard |

### Access Control

| Operation | Rule |
|-----------|------|
| read | isAuthenticated |
| create | isAdminOrCoordinator |
| update | isAdminOrCoordinator |
| delete | isAdmin |

### Indexes

- `{ startsAt: 1, endsAt: 1 }` — for querying active contests
- `{ isActive: 1 }` — for filtering active contests

---

## 2. New Collection: `ContestEntries` (join records)

### Schema (`src/collections/ContestEntries.ts`)

Tracks which students have joined which contests and their contest-specific scores.

```ts
slug: 'contest-entries'
labels: { singular: 'Contest Entry', plural: 'Contest Entries' }
admin: { hidden: true, useAsTitle: 'contest' }
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `contest` | relationship → contests | yes | The contest |
| `student` | relationship → students | yes | The student |
| `joinedAt` | date | auto | When the student joined |
| `score` | number | no, default 0 | Contest score (correct answers × xpMultiplier) |
| `questionsAttempted` | number | no, default 0 | Questions answered in this contest |
| `questionsCorrect` | number | no, default 0 | Correct answers in this contest |
| `leaderboardPosition` | number | no | Cached rank position |

### Access Control

| Operation | Rule |
|-----------|------|
| read | isAuthenticated |
| create | isBot (bot creates entries via API) |
| update | isBot (bot updates scores via API) |
| delete | isAdmin |

---

## 3. Bot Integration

### New Handler File

Create `src/handlers/contest.handler.ts` with a `setupContestHandlers()` function, following the project pattern (`commands.handler.ts`, `courses.handler.ts`). Wire it in `src/index.ts`.

### New Commands

#### `/contest` — List active contests
- Fetch all contests where `isActive: true` and `startsAt <= now <= endsAt`
- Show each contest: name, description, time remaining, XP multiplier
- If no active contests: "No active contests right now."

#### `/contest join <contestId>` — Join a contest
- Verify the contest exists and is active
- Verify the student is enrolled in at least one eligible class (if `classes` is set on the contest)
- Create a `ContestEntry` record linking student → contest
- Reply: "You joined [contest name]! Good luck! 🎯"

#### `/contest leaderboard <contestId>` — Show contest leaderboard
- Fetch contest entries for the contest, sorted by score descending
- Show top 10 (or all if fewer) with position, student name, score, questions correct
- If `leaderboardVisible` is false and user is not admin: "Leaderboard not available."

#### `/contest my` — Show student's contest status
- Find the student's active contest entries
- Show: contest name, score, questions attempted/correct, time remaining
- If no active entries: "You haven't joined any active contests."

### Bot Flow Changes

The existing `/leaderboard` command shows the **global** leaderboard. The new `/contest leaderboard` shows a **contest-specific** one. No changes to the existing leaderboard command.

The `poll_answer` handler needs a small extension: after awarding XP for a correct answer, check if the student has active contest entries. If so, update the `ContestEntry` score (increment `questionsAttempted`, and if correct, increment `questionsCorrect` and add `xpMultiplier` points to `score`).

---

## 4. API Endpoints (Manager)

Custom endpoints are defined inside collection configs with separate handler files, following the project pattern (see `Students.ts`, `Questions.ts`).

### `GET /api/contests/active` (defined in Contests.ts)
Handler: `src/handlers/contests/active.ts`

Returns all currently active contests (startsAt <= now <= endsAt, isActive: true).

### `GET /api/contests/:id/leaderboard` (defined in Contests.ts)
Handler: `src/handlers/contests/leaderboard.ts`

Returns the contest leaderboard sorted by score. Supports optional `limit` query param (default 10, max 50).

### `POST /api/contest-entries` (Payload auto-generated)
Bot creates a join record using the standard Payload create endpoint. Body: `{ contest, student }`.

### `PATCH /api/contest-entries/:id/score` (defined in ContestEntries.ts)
Handler: `src/handlers/contest-entries/updateScore.ts`

Bot updates a student's contest score after each answer. Body: `{ points, questionsAttempted, questionsCorrect }`.

---

## 5. XP Integration

### Contest XP Bonus

When a student answers a question correctly during an active contest:
1. Normal XP is awarded as usual (lesson XP + section bonus + path bonus)
2. Additional contest XP = `lessonXP × xpMultiplier` (the multiplier from the contest)
3. A new XPTransaction is created with reason `'contest_bonus'` and context containing `{ contestId, contestName, multiplier }`

### Contest Entry Score

The `ContestEntry.score` field tracks contest-specific score separately from total XP:
- `score = questionsCorrect × xpMultiplier` (simplified: each correct answer = multiplier points)
- This is independent of the XP system and purely for contest ranking

### XPTransaction Reason Addition

Add `'contest_bonus'` to the `reason` options in the existing `XPTransactions` collection.

---

## 6. Seed Script Updates

Add sample contest data to `scripts/seed.ts`:
- 1 active contest with paths linked to seeded paths
- 1 inactive contest (for testing filtering)
- Contest entries for some students

---

## 7. Test Plan

### Integration Tests (`tests/int/`)

| File | What to test |
|------|-------------|
| `api-int.contests.int.spec.ts` | Contest CRUD, access control, active contest filtering |
| `api-int.contest-entries.int.spec.ts` | Join contest, score updates, duplicate join prevention |
| `api-int.contests.leaderboard.int.spec.ts` | Leaderboard sorting, limit, empty contest |

### Bot Tests (`quiztudio-bot/src/`)

| File | What to test |
|------|-------------|
| `contest.handler.test.ts` | `/contest`, `/contest join`, `/contest leaderboard`, `/contest my` |

### E2E Test Updates

Update `tests/e2e/all.e2e.spec.ts` to cover contest flow end-to-end.

---

## 8. Files to Create/Modify

### New Files (quiztudio-manager)
1. `src/collections/Contests.ts` — Contest collection schema
2. `src/collections/ContestEntries.ts` — Contest entry collection schema
3. `src/handlers/contests/active.ts` — Handler for GET /api/contests/active
4. `src/handlers/contests/leaderboard.ts` — Handler for GET /api/contests/:id/leaderboard
5. `src/handlers/contest-entries/updateScore.ts` — Handler for PATCH /api/contest-entries/:id/score

### New Files (quiztudio-bot)
6. `src/clients/contests.client.ts` — Bot client for contest API calls
7. `src/clients/contest-entries.client.ts` — Bot client for contest entry API calls
8. `src/clients/contests.client.test.ts` — Tests for contests client
9. `src/clients/contest-entries.client.test.ts` — Tests for contest entries client
10. `src/handlers/contest.handler.ts` — Contest commands handler (`/contest`, `/contest join`, etc.)
11. `src/handlers/contest.handler.test.ts` — Tests for contest handler

### New Files (quiztudio-docs)
12. `business/rules/contests.md` — Business rules for contests
13. `technical/adr/0001-contest-feature.md` — ADR for contest feature decisions

### Modified Files (quiztudio-manager)
14. `src/collections/XPTransactions.ts` — Add `'contest_bonus'` to reason options
15. `src/payload.config.ts` — Register Contests and ContestEntries collections
16. `src/payload-types.ts` — Regenerate after schema changes (`pnpm generate:types`)
17. `scripts/seed.ts` — Add contest seed data
18. `README.md` — Update Mermaid ER diagram
19. `AGENTS.md` — Update project structure tree
20. `tests/int/api-int.contests.int.spec.ts` — Integration tests
21. `tests/int/api-int.contest-entries.int.spec.ts` — Integration tests

### Modified Files (quiztudio-bot)
22. `src/index.ts` — Wire contest handler
23. `src/handlers/poll-answer.handler.ts` — Extend to update contest entries after answers
24. `src/types/index.ts` — Add Contest, ContestEntry, ContestLeaderboardEntry types
25. `AGENTS.md` — Update project structure tree (if needed)

### Modified Files (quiztudio-docs)
26. `business/glossary.md` — Add contest-related terms
27. `business/journeys.md` — Add contest participation journey
28. `business/roadmap.md` — Mark contests as implemented (if present)
29. `technical/data-model.md` — Add "Domínio de competições" section with ER diagram
30. `technical/api.md` — Document new contest endpoints
31. `technical/permissions.md` — Document contest collection access rules
32. `technical/flows.md` — Add contest participation flow
33. `README.md` — Add link to new contests rules doc
34. `changelog/README.md` — Add changelog entry for contests feature

---

## 9. Implementation Order

### Phase 1 — Data Model
1. Create `Contests.ts` collection schema with custom endpoints (`/active`, `/:id/leaderboard`) and handler files
2. Create `ContestEntries.ts` collection schema with custom endpoint (`/:id/score`) and handler file
3. Add `'contest_bonus'` to XPTransactions reason options
4. Register `Contests` and `ContestEntries` in `payload.config.ts` collections array
5. Run `pnpm generate:types` in manager
6. Update seed script with contest data
7. Update README Mermaid diagram
8. Update `AGENTS.md` project structure tree

### Phase 2 — API Endpoints (already defined in Phase 1)
Endpoints are defined within collection configs (Phase 1, steps 1-2). No additional work needed beyond integration testing in Phase 4.

### Phase 3 — Bot Integration
9. Create `contests.client.ts`, `contest-entries.client.ts` and their test files
10. Add Contest/ContestEntry types to bot `types/index.ts`
11. Create `contest.handler.ts` with `setupContestHandlers()` implementing `/contest`, `/contest join`, `/contest leaderboard`, `/contest my` commands
12. Wire `setupContestHandlers()` in `src/index.ts`
13. Extend `poll-answer.handler.ts` to update contest entries after correct answers

### Phase 4 — Tests
14. Integration tests for contests and contest-entries (`api-int.contests.int.spec.ts`, `api-int.contest-entries.int.spec.ts`)
15. Bot client tests (`contests.client.test.ts`, `contest-entries.client.test.ts`)
16. Bot handler tests (`contest.handler.test.ts`)
17. E2E test updates

### Phase 5 — Documentation (quiztudio-docs)

All documentation must be written in **Brazilian Portuguese**, per the `quiztudio-docs/AGENTS.md` convention.

18. Create `business/rules/contests.md` — Business rules for contests (eligibility, scoring, XP multiplier, leaderboard visibility, joining/leaving)
19. Update `business/glossary.md` — Add terms: `concurso`, `inscrição no concurso`, `classificação`, `multiplicador de XP`
20. Update `business/journeys.md` — Add student journey for discovering, joining, and competing in a contest
21. Update `business/roadmap.md` — Mark contests feature as implemented (if listed)
22. Update `technical/data-model.md` — Add "Domínio de competições" section with Mermaid ER diagram for `CONTESTS` and `CONTEST_ENTRIES`
23. Update `technical/api.md` — Document new custom endpoints (`/api/contests/active`, `/api/contests/:id/leaderboard`, `/api/contest-entries/:id/score`) and standard CRUD usage
24. Update `technical/permissions.md` — Document access rules for `Contests` and `ContestEntries` collections
25. Update `technical/flows.md` — Add contest participation flow (join → answer questions → score update → leaderboard)
26. Update `README.md` — Add link to `business/rules/contests.md` in the rules index
27. Create `technical/adr/0001-contest-feature.md` — ADR documenting the key decisions (explicit join, existing endpoint extension, correct-answer scoring, multiplier, concurrent contests)
28. Update `changelog/README.md` — Add entry in the required format:
    ```
    ## YYYY-MM-DD — Feature de concursos (contests)

    - **Tipo:** regra | API | schema
    - **Repositório:** ambos
    - **Impacto:** alunos podem participar de competições com ranking e multiplicador de XP. Novas coleções Contests e ContestEntries. Novos comandos no bot: /contest, /contest join, /contest leaderboard, /contest my.
    - **Docs:** business/rules/contests.md, business/glossary.md, business/journeys.md, technical/data-model.md, technical/api.md, technical/permissions.md, technical/flows.md, technical/adr/0001-contest-feature.md, README.md, changelog/README.md
    ```

---

## 10. Decision Points

### D1: Contest Join Model
Should joining a contest be automatic (student answers a contest question) or explicit (`/contest join`)?

**Recommendation: Explicit** — Students must actively join. This gives them agency and makes the feature feel intentional.

### D2: Contest Question Delivery
Should contests use the same random question endpoint, or a dedicated contest endpoint that filters by contest paths?

**Recommendation: Dedicated parameter in existing endpoint** — Extend `/questions/random` to accept `contest_id` parameter. When present:
1. Fetch the contest to get its `paths` array
2. Extract all lesson keys from questions belonging to those paths
3. Filter the query to only questions whose `lessonKeys.ref` matches one of the contest's path lessons
4. This avoids creating a new endpoint and keeps question delivery logic centralized

**Implementation notes:**
- Add `contest_id` query parameter handling in `Questions.ts` `/random` endpoint
- Create helper function `filterQuestionsByContest(payload, contestId, baseQuery)` that:
  - Fetches contest with populated paths
  - Builds a query filter: `lessonKeys.ref` must match lessons from contest paths
  - Applies this filter before the existing question selection logic
- The existing `findLessonQuestion()` and `findUnansweredQuestion()` functions can accept an additional `contestPaths` parameter to narrow results

### D3: Contest Scoring
Should scoring be based on correct answers only, or also factor in speed/attempts?

**Recommendation: Correct answers only** — Simple and fair. Speed-based scoring adds complexity and could discourage students who need more time.

### D4: Contest XP Multiplier vs. Flat Bonus
Should the contest bonus be a multiplier on XP or a flat bonus per correct answer?

**Recommendation: Multiplier** — Scales with lesson difficulty and is more meaningful for students doing harder paths.

### D5: Concurrent Contests
Should a student be able to join multiple contests simultaneously?

**Recommendation: Yes** — A student can join multiple contests. Each contest entry is independent. This is simpler to implement and more flexible.
