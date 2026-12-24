# Permissões

## Papéis

| Papel | Quem é | Acesso |
|-------|--------|--------|
| `admin` | Administrador | Tudo. |
| `coordinator` | Coordenador | Gerencia turmas, questões e trilhas. |
| `teacher` | Professor | Gerencia suas próprias questões e trilhas. Vê o ranking das suas turmas. |
| `bot` | Bot do Telegram | Registra respostas e progresso. |
| Aluno | Registro em `students` | Não tem login no painel. Interage pelo bot. |

Helpers de acesso em `quiztudio-manager/src/access/`:

- `isAuthenticated`: qualquer usuário logado.
- `isAdmin`: papel `admin`.
- `isAdminOrCoordinator`: papel `admin` ou `coordinator`.
- `isAuthorOrAdminOrCoordinator`: autor do documento, `admin` ou `coordinator`.
- `canDeleteQuestion`: autor do documento, `admin` ou `coordinator`, desde que a questão não tenha respostas vinculadas.
- `isBot`: papel `bot`.

## Matriz por coleção

| Coleção | Ler | Criar | Editar | Apagar |
|---------|-----|-------|--------|--------|
| `users` | logado | admin | admin | admin |
| `students` | todos | logado | logado; `telegramId` só admin e coordinator | ⚠️ logado (inclui professor) |
| `classes` | logado | admin, coordinator | admin, coordinator | admin |
| `paths` | logado | logado | autor, admin, coordinator | autor, admin, coordinator |
| `questions` | logado | logado | autor, admin, coordinator | autor, admin, coordinator (se não houver respostas) |
| `answers` | logado | bot | bot | bot |
| `xp-transactions` | logado | bot | admin, coordinator | admin |
| `contests` | logado | admin, coordinator | admin, coordinator | admin |
| `contest-entries` | logado | bot | bot | admin |
| `announcements` | admin, coordinator, teacher (apenas os que criou) | admin, coordinator, teacher | admin, coordinator (se status=pending); bot (apenas `status` e `sentAt`, se status=pending) | admin (se status=pending) |

Não cobertos aqui: `media` e a configuração global `institution`. Consulte o código em `src/collections/`.

## Pontos de atenção ⚠️

- **`students` exige login para leitura.** `read: isAuthenticated`. Antes, qualquer pessoa lia e-mail, `telegramId` e turmas dos alunos. Consumidores verificados: o bot (usa API key de usuário `bot`) e o painel admin. Nenhum acessa alunos sem autenticação. Qualquer usuário logado, inclusive professor, ainda lê todos os alunos (ver revisão de permissões antes do lançamento).
- **O endpoint de onboarding não exige autenticação.** Isso é intencional para permitir o fluxo do aluno via Telegram. Ele aplica rate limiting por conta do Telegram (5 tentativas por 15 minutos) e global (100 tentativas por minuto). Não há limite por IP, porque todas as chamadas partem do bot.
- **Reemitir convite e desvincular Telegram são restritos a `admin` e `coordinator`.** Professores não executam essas ações. Ver [API](api.md).
