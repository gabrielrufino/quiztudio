# Arquitetura

## Visão geral

O Quiztudio tem dois serviços principais, um banco de dados e serviços externos.

```mermaid
flowchart LR
    subgraph Users
        L[Learner]
        A[Author / Admin]
    end

    TG[Telegram API]

    subgraph quiztudio-bot
        BOT[grammY bot<br/>commands, polls, callbacks]
        JOB[Reminder job<br/>every minute]
    end

    subgraph quiztudio-manager
        ADM[Payload admin panel<br/>/admin]
        API[REST & GraphQL API<br/>/api]
        END[Custom endpoints<br/>register, leaderboard, random question]
    end

    DB[(MongoDB)]

    L <-->|messages & polls| TG
    TG <-->|long polling| BOT
    JOB --> BOT
    BOT -->|HTTP + API key| API
    A -->|browser| ADM
    ADM --> DB
    API --> DB
    END --> DB
```

## Components

### quiztudio-manager

- **Stack:** Payload CMS v3 on Next.js (App Router), with MongoDB.
- **Responsibilities:**
  - Admin panel at `/admin`
  - Collections and access control
  - Custom domain endpoints
- **Repository:** `apps/manager/`

### quiztudio-bot

- **Stack:** grammY (Telegram), cron, and Vitest.
- **Responsibilities:**
  - Commands (`/start`, `/leaderboard`) with self-registration via `/start`
  - Course navigation via buttons
  - Quiz poll delivery
  - Poll answer processing (`poll_answer`) with streak, progress, and XP updates
  - Study reminders for learners who haven't completed lessons
- **No database of its own.** All state lives in the manager.
- **Repository:** `apps/bot/`

### MongoDB

- Stores all Payload collections. Collection names in the database follow the `slug`, for example `xp-transactions`.

## Important notes

- **Bot authentication:** the bot calls the manager with a user of role `bot` and an API key in the `Authorization: users API-Key <token>` header. See [API](api.md).
- **Stateless bot:** the bot stores no persistent state. Learners self-register via `/start`.
- **Rate limiting in memory:** registration attempt limits (per Telegram account and global) are stored in the manager's memory. They don't survive restarts and aren't shared between instances.
- **Timezone:** the reminder job uses the timezone configured in bot-config (default: `UTC`). The rest of the system doesn't define an explicit timezone.
- **Two repositories, one contract:** changes to manager endpoints affect the bot. See [Changelog](../changelog/README.md).
