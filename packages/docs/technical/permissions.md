# Permissões

## Papéis

| Papel | Quem é | Acesso |
|-------|--------|--------|
| `admin` | Administrador | Tudo. |
| `author` | Autor | Gerencia suas próprias questões e trilhas. |
| `bot` | Bot do Telegram | Registra respostas e progresso. |
| Aprendiz | Registro em `learners` | Não tem login no painel. Interage pelo bot. |

Helpers de acesso em `quiztudio-manager/src/access/`:

- `isAuthenticated`: qualquer usuário logado.
- `isAdmin`: papel `admin`.
- `isAuthorOrAdmin`: autor do documento ou `admin`.
- `canDeleteQuestion`: autor do documento ou `admin`, desde que a questão não tenha respostas vinculadas.
- `isBot`: papel `bot`.

## Matriz por coleção

| Coleção | Ler | Criar | Editar | Apagar |
|---------|-----|-------|--------|--------|
| `users` | logado | admin | admin | admin |
| `learners` | logado | logado | logado; `telegramId` só admin | logado |
| `paths` | logado | logado | autor, admin | autor, admin |
| `questions` | logado | logado | autor, admin | autor, admin (se não houver respostas) |
| `answers` | logado | bot | bot | bot |
| `xp-transactions` | logado | bot | admin | admin |
| `contests` | logado | admin | admin | admin |
| `contest-entries` | logado | bot | bot | admin |
| `announcements` | admin, author (apenas os que criou) | admin, author | admin, author (se status=pending); bot (apenas `status` e `sentAt`, se status=pending) | admin (se status=pending) |

Não cobertos aqui: `media` e a configuração global `bot-config`. Consulte o código em `src/collections/`.

## Pontos de atenção ⚠️

- **`learners` exige login para leitura.** `read: isAuthenticated`. Antes, qualquer pessoa lia `telegramId` dos aprendizes. Consumidores verificados: o bot (usa API key de usuário `bot`) e o painel admin. Nenhum acessa aprendizes sem autenticação.
- **O endpoint de register não exige autenticação.** Isso é intencional para permitir o fluxo do aprendiz via Telegram. Ele aplica rate limiting por conta do Telegram (10 tentativas por 15 minutos) e global (200 tentativas por minuto). Não há limite por IP, porque todas as chamadas partem do bot.
