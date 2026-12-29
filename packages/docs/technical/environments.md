# Ambientes

## Manager (`quiztudio-manager`)

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `DATABASE_URL` | sim | Ex.: `mongodb://127.0.0.1/quiztudio` |
| `PAYLOAD_SECRET` | sim | Chave de assinatura de sessão. |
| `SMTP_*` | não | Configuração SMTP para emails do sistema (password reset, etc.) |

- Arquivo: `.env` (copiado de `.env.example`).
- Porta: `3000`. Painel em `http://localhost:3000/admin`.
- Requisitos: Node `^18.20.2 || >=20.9.0`, pnpm `^9 || ^10`.

### Banco local

```bash
docker-compose up -d mongo
```

Ou use o serviço `payload` do `docker-compose.yml`, que sobe a aplicação e o Mongo juntos.

### Comandos úteis

| Comando | Para quê |
|---------|----------|
| `pnpm dev` | Servidor de desenvolvimento. |
| `pnpm devsafe` | Limpa o cache `.next` e sobe o servidor. |
| `pnpm generate:types` | Regenera `src/payload-types.ts` após mudar schema. |
| `pnpm generate:importmap` | Regenera o importMap ao adicionar componentes do admin. |
| `pnpm seed` | Popula o banco com dados de exemplo (direto no Mongo). |
| `pnpm test:int` | Testes de integração (Vitest). |
| `pnpm test:e2e` | Testes ponta a ponta (Playwright). |
| `pnpm test:e2e:db:up` / `down` | Sobe ou derruba o Mongo dos testes E2E. |

### Testes E2E e de integração

- Ambos usam o banco separado `quiztudio-e2e`, definido em `.env.e2e`. O carregamento recusa o banco de `.env`. `pnpm test:int` também usa esse banco.
- O servidor de teste roda na porta `3100` (`E2E_PORT`), com diretório de build `.next-e2e`. Nunca reutiliza um `pnpm dev` aberto na porta `3000`.
- O teste cria um usuário admin e um usuário `bot` temporários. O bot autentica com API key, como em produção.

## Bot (`quiztudio-bot`)

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `BOT_TOKEN` | sim | Token do bot no BotFather. |
| `MANAGER_BASE_URL` | sim | URL do manager, sem `/api`. |
| `MANAGER_TOKEN` | sim | API key de um usuário com papel `bot`. |

- Arquivo: `.env`, copiado de `.env.example`.
- Nota: O `.env.example` do bot pode indicar `http://localhost:30000` como padrão (erro de digitação). O manager roda na porta `3000`. Confirme antes de usar o valor padrão.

### Comandos úteis

| Comando | Para quê |
|---------|----------|
| `pnpm run start:dev` | Sobe o bot com `.env` e logs formatados. |
| `pnpm run build` | Compila para `dist/` (CommonJS). |
| `pnpm run test` | Testes unitários (Vitest). |
| `pnpm run test:cov` | Cobertura. |
| `pnpm run test:mutation` | Mutation testing (Stryker). |
| `pnpm run lint:fix` | Corrige estilo (ESLint, `@antfu/eslint-config`). |

## Convenções

- Gerenciador de pacotes: **pnpm**.
- Commits: Conventional Commits, validados pelo Husky e pelo Commitlint, nos dois repositórios.
- Textos visíveis no painel (labels, descrições): em inglês, conforme o `AGENTS.md` do manager.
