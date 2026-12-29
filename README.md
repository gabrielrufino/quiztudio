# Quiztudio

Plataforma open-source para criar bots de quiz no Telegram com trilhas de aprendizado.

Cada instalação do Quiztudio é um bot temático independente — um bot de JavaScript, um de inglês, um de matemática, ou qualquer outro assunto que você quiser ensinar através de quizzes.

## Estrutura

```
quiztudio/
├── apps/
│   ├── bot/          Telegram bot (grammY + TypeScript)
│   └── manager/      Backend (Payload CMS v3 + Next.js + MongoDB)
├── packages/
│   ├── docs/         Documentação (regras de negócio, técnica, ADRs)
│   └── shared/       Tipos e utilitários compartilhados
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

## Como funciona

1. **Deploy** uma instância do Quiztudio para o seu assunto
2. **Crie trilhas** com seções e lições no painel admin
3. **Adicione questões** de múltipla escolha ligadas às lições
4. **Aprendizes** entram pelo Telegram com `/start` e começam a estudar
5. Cada questão é entregue como uma **enquete de quiz** no Telegram
6. O sistema acompanha progresso, XP, streak e ranking automaticamente

## Pré-requisitos

- **Node.js** >= 20
- **pnpm** 10.x (`corepack enable`)
- **MongoDB** (para o manager — use `docker compose up -d mongo` dentro de `apps/manager`)

## Instalação

```bash
pnpm install
```

## Desenvolvimento

```bash
# Rodar bot e manager em paralelo
pnpm dev

# Ou individualmente
pnpm dev:bot
pnpm dev:manager
```

Cada app requer seu próprio `.env` — copie de `.env.example` dentro de cada pasta.

## Scripts

| Comando | Descrição |
|---|---|
| `pnpm build` | Build de todos os apps |
| `pnpm test` | Testes de todos os apps |
| `pnpm lint` | Lint de todos os apps |
| `pnpm lint:fix` | Lint com auto-fix |
| `pnpm test:bot` | Testes apenas do bot |
| `pnpm test:manager` | Testes apenas do manager |
| `pnpm test:manager:int` | Testes de integração do manager |
| `pnpm test:manager:e2e` | Testes E2E do manager |

## Commits

Este projeto usa [Conventional Commits](https://www.conventionalcommits.org/). Os hooks do Husky validam as mensagens automaticamente.

```
feat(bot): add contest leaderboard command
fix(manager): correct ObjectId comparison in leaderboard
docs(docs): update API contract for contests endpoint
```

## Documentação

- **Regras de negócio:** [`packages/docs/business/`](packages/docs/business)
- **Documentação técnica:** [`packages/docs/technical/`](packages/docs/technical)
- **Changelog:** [`packages/docs/changelog/`](packages/docs/changelog)

## Apps

### Bot (`apps/bot`)

Telegram bot construído com [grammY](https://grammy.dev/). Gerencia interação com aprendizes: comandos, quizzes via polls, lembretes de lição e anúncios.

- **Linguagem:** TypeScript (CommonJS)
- **Testes:** Vitest + Stryker
- **Lint:** ESLint (`@antfu/eslint-config`)

### Manager (`apps/manager`)

Backend com [Payload CMS v3](https://payloadcms.com/) sobre Next.js App Router + MongoDB.

- **Linguagem:** TypeScript (ESM, React/JSX)
- **Testes:** Vitest (integração) + Playwright (E2E)
- **Lint:** ESLint + Prettier

## Licença

[MIT](LICENSE)
