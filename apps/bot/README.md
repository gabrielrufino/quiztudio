# Quiztudio Bot

Quiztudio Bot is a Telegram bot built with [GrammY](https://grammy.dev/) that interacts with the Quiztudio Manager CMS to deliver daily quizzes, track user progress, and manage learning paths.

## Technologies

- [TypeScript](https://www.typescriptlang.org/)
- [GrammY](https://grammy.dev/) - Telegram Bot Framework
- [Pino](https://getpino.io/) - Fast logger
- [Vitest](https://vitest.dev/) - Testing Framework
- [Axios](https://axios-http.com/) - HTTP client
- [Cron](https://www.npmjs.com/package/cron) - Job scheduling

---

## Prerequisites

- [Node.js](https://nodejs.org/)
- [pnpm](https://pnpm.io/)

---

## Installation & Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Create and configure your `.env` file:
   ```bash
   cp .env.example .env
   ```

### Environment Variables (`.env`)

- `BOT_TOKEN`: Telegram bot token required to start the GrammY bot.
- `MANAGER_BASE_URL`: URL of the Quiztudio Manager Payload CMS instance (defaults to `http://localhost:3000`).
- `MANAGER_TOKEN`: Authorization API key for accessing the CMS securely.

---

## Running the App

### Development

To run the application in development mode with watch mode enabled:

```bash
pnpm run start:dev
```

### Production Build

To compile the TypeScript files to CommonJS (`dist/`):

```bash
pnpm run build
```

---

## Testing & Quality Assurance

- **Run unit/integration tests**:
  ```bash
  pnpm run test
  ```
- **Run tests with coverage**:
  ```bash
  pnpm run test:cov
  ```
- **Run mutation testing (Stryker)**:
  ```bash
  pnpm run test:mutation
  ```
- **Linting**:
  ```bash
  pnpm run lint
  ```
- **Fix linting errors automatically**:
  ```bash
  pnpm run lint:fix
  ```

---

## License

This project is proprietary and unlicensed.
