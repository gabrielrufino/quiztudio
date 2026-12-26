# Changelog

Registro de mudanças em regras de negócio, contratos de API e schema.

## Formato

```
## AAAA-MM-DD — título curto

- **Tipo:** regra | API | schema | correção
- **Repositório:** manager | bot | ambos
- **Impacto:** o que muda para o aluno, o professor ou a integração
- **Docs:** arquivos atualizados
```

## Histórico

## 2026-12-25 — Pivot para open-source

- **Tipo:** regra | API | schema
- **Repositório:** ambos
- **Impacto:** Quiztudio deixa de ser um produto B2B para escolas e se torna uma plataforma open-source para criar bots de quiz temáticos. Principais mudanças:
  - **Removido:** Collections `Classes` e `Institution`; roles `coordinator` e `teacher`; sistema de convites por e-mail; endpoints `/students/onboarding`, `/students/:id/reissue-invite`, `/students/:id/unlink-telegram`; clients `StudentsClient`, `ClassesClient`, `InstitutionClient`, `ClassJoinClient`; libs `inviteCode.ts`, `invitations.ts`, `email.ts`; componente `StudentInvitePanel`; filtro por turma em contests, announcements, leaderboard; comando `/my-class` do bot.
  - **Adicionado:** Collection `Learners` (substitui `Students`); Global `BotConfig` (substitui `Institution`); role `author`; endpoint `POST /learners/register` (auto-registro via Telegram ID); clients `LearnersClient` e `BotConfigClient`; acesso simplificado (`isAdmin`, `isAuthorOrAdmin`).
  - **Renomeado:** `student` → `learner` em todos os contextos (types, handlers, docs); `Institution` → `BotConfig`; `targetStudents` → `targetLearners` em Announcements.
  - **Onboarding:** Aprendizes se registram diretamente via `/start` no bot, sem necessidade de convite ou cadastro prévio.
  - **Docs:** Toda a documentação foi reescrita para refletir a nova visão open-source (visão, glossário, personas, jornadas, regras, modelo de dados, API, fluxos, permissões).
- **Docs:** Toda a pasta `packages/docs/`, `apps/manager/README.md`, `apps/bot/README.md`, `apps/manager/AGENTS.md`, `apps/bot/AGENTS.md`, `README.md`.

## 2026-11-07 — Leitura de alunos exige login e painel de vínculo no admin

- **Tipo:** API | correção
- **Repositório:** manager
- **Impacto:** `GET /api/students` deixa de ser público. Antes, qualquer pessoa lia e-mail, `telegramId` e turmas. O bot e o painel admin continuam funcionando, porque ambos usam autenticação. Coordenadores e admins passam a ver, na ficha do aluno, o status do Telegram e os botões de reemitir convite e desvincular. A desvinculação passou a funcionar: o handler usava uma propriedade inexistente do adaptador e falhava em runtime. Convites antigos (bcrypt) são reemitidos com `pnpm migrate:invites --apply`.
- **Docs:** `technical/permissions.md`, `technical/environments.md`, `quiztudio-manager/AGENTS.md`, `quiztudio-manager/README.md`

## 2026-11-05 — Onboarding com código único (ADR-0004)

- **Tipo:** regra | API | schema
- **Repositório:** ambos
- **Impacto:** o aluno vincula o Telegram com um único código de 8 caracteres enviado por e-mail, em vez de código da turma + código de convite. O vínculo é feito com `/start` e exige confirmação de nome e turmas. O código vale 30 dias e é de uso único. O coordenador reemite convites e desvincula contas pelo manager. O comando `/join` foi removido do bot. Convites antigos (bcrypt de 6 dígitos) deixam de funcionar e precisam ser reemitidos. Alunos já vinculados não são afetados. Também saem o endpoint `POST /api/classes/join` e o campo `joinCode` das turmas.
- **Docs:** `technical/adr/0004-onboarding-codigo-unico.md`, `technical/api.md`, `technical/flows.md`, `technical/data-model.md`, `technical/permissions.md`, `technical/environments.md`, `technical/architecture.md`, `business/glossary.md`, `business/journeys.md`, `business/vision.md`, `changelog/README.md`. No manager: `README.md` (diagrama ER e endpoints) e `AGENTS.md`.

## 2026-11-04 — Comunicados agendados (announcements)

- **Tipo:** regra | API | schema
- **Repositório:** ambos
- **Impacto:** coordenadores e professores podem criar comunicados agendados para alunos segmentados por turmas, trilhas ou indivíduos. Nova coleção `Announcements`. Novo job no bot envia comunicados pendentes. Novo endpoint customizado: `GET /api/announcements/pending`. Regras de acesso: professor vê apenas os que criou; coordenador e admin veem todos.
- **Docs:** `business/rules/announcements.md`, `business/glossary.md`, `business/journeys.md`, `technical/data-model.md`, `technical/api.md`, `technical/permissions.md`, `technical/flows.md`, `technical/adr/0003-announcements.md`, `changelog/README.md`.

## 2026-11-04 — Feature de concursos (contests)

- **Tipo:** regra | API | schema
- **Repositório:** ambos
- **Impacto:** alunos podem participar de competições com ranking e multiplicador de XP. Novas coleções `Contests` e `ContestEntries`. Novos comandos no bot: `/contest`, `/contest join`, `/contest leaderboard`, `/contest my`. Novo motivo de transação de XP: `contest_bonus`. Novos endpoints customizados: `GET /api/contests/active`, `GET /api/contests/:id/leaderboard`, `PATCH /api/contest-entries/:id/score`.
- **Docs:** `business/rules/contests.md`, `business/glossary.md`, `business/journeys.md`, `business/roadmap.md`, `technical/data-model.md`, `technical/api.md`, `technical/permissions.md`, `technical/flows.md`, `technical/adr/0002-contest-feature.md`, `README.md`, `changelog/README.md`.

## 2026-11-04 — Todas as regras de negócio e bugs de integração resolvidos

- **Tipo:** correção | documentação
- **Repositório:** ambos
- **Impacto:** todas as regras de negócio (R5-R13) e bugs de integração (I1-I6) foram resolvidos. O arquivo `technical/known-issues.md` foi removido, pois não há mais problemas conhecidos pendentes. Referências ao arquivo foram removidas de outros documentos.
- **Docs:** `technical/known-issues.md` (removido), `README.md`, `AGENTS.md`, `technical/permissions.md`, `business/roadmap.md`, `technical/flows.md`, `technical/data-model.md`, `business/rules/xp.md`, `technical/api.md`, `business/journeys.md`, `changelog/README.md`.

## 2026-11-04 — Validação de consulta em campo JSON (R12)

- **Tipo:** correção
- **Repositório:** bot
- **Impacto:** validado que o Payload CMS v3 suporta consultas em campos JSON usando notação de ponto. O método `hasXPTransaction` utiliza a sintaxe `where[context.lessonKey][equals]` para verificar se uma transação de XP já existe, prevenindo duplicação. Testes unitários confirmam o comportamento correto.
- **Docs:** `technical/known-issues.md`, `changelog/README.md`.

## 2026-11-04 — Correções de segurança em endpoints de alunos

- **Tipo:** correção
- **Repositório:** manager
- **Impacto:** quatro vulnerabilidades de segurança foram corrigidas: (1) `GET /api/students/leaderboard` agora exige autenticação, impedindo acesso público ao ranking completo de todas as turmas; (2) `GET /api/students/:id/balance` agora exige autenticação, impedindo consulta pública do XP de qualquer aluno; (3) `students.create` agora exige `isAuthenticated`, impedindo criação anônima de alunos e envio não autorizado de e-mails de convite; (4) endpoints `POST /api/students/onboarding` e `POST /api/classes/join` agora aplicam rate limiting (5 tentativas por minuto por IP, configurável via `RATE_LIMIT_MAX`), mitigando ataques de força bruta contra códigos de convite de 6 dígitos. O rate limiter também foi melhorado para evitar memory leak (cleanup periódico de entradas expiradas) e mitigar IP spoofing (prioriza `req.ip` sobre `x-forwarded-for`).
- **Docs:** `quiztudio-manager/src/handlers/students/leaderboard.ts`, `quiztudio-manager/src/handlers/students/balance.ts`, `quiztudio-manager/src/handlers/students/onboarding.ts`, `quiztudio-manager/src/collections/Students.ts`, `quiztudio-manager/src/collections/Classes.ts`, `quiztudio-manager/src/lib/rateLimit.ts`, `quiztudio-manager/AGENTS.md`, `quiztudio-manager/.env.e2e`, `quiztudio-manager/.env.example`, `technical/permissions.md`, `technical/api.md`, `technical/environments.md`, `technical/known-issues.md`, `changelog/README.md`.

## 2026-11-03 — Criação de XP restrita ao bot

- **Tipo:** correção
- **Repositório:** manager
- **Impacto:** `xp-transactions.create` agora exige papel `bot`. Professores e outros usuários logados não podem mais conceder XP pela API; apenas o bot do Telegram cria transações de XP. Leitura continua acessível a qualquer logado; edição e exclusão permanecem com admin/coordinator e admin, respectivamente.
- **Docs:** `technical/permissions.md`, `technical/known-issues.md`, `changelog/README.md`.

## 2026-11-03 — Professores passam a gerenciar suas próprias questões e trilhas

- **Tipo:** regra | schema
- **Repositório:** manager
- **Impacto:** professores agora podem criar, editar e apagar suas próprias questões e trilhas, com as seguintes restrições: (1) só podem editar e apagar documentos dos quais são autores; admins e coordenadores mantêm acesso irrestrito; (2) questões já respondidas por estudantes não podem ser apagadas por ninguém. Trilhas e questões agora registram o autor em um campo `author` (relationship → users), preenchido automaticamente via hook no momento da criação. Documentos existentes ficam sem autor e só podem ser gerenciados por admin ou coordinator.
- **Docs:** `technical/permissions.md`, `technical/data-model.md`, `technical/known-issues.md`, `business/personas.md`, `changelog/README.md`.

## 2026-11-03 — Sequência por lição concluída e proteções de XP e progresso

- **Tipo:** regra | correção
- **Repositório:** ambos
- **Impacto:** a sequência passa a contar dias com ao menos uma lição concluída, e não mais respostas. Responder ou errar questões sem concluir lição não altera a sequência. Se o aluno passar um dia sem concluir lição, a sequência volta a 1 na próxima conclusão. O XP de lição e de seção é verificado antes de cada concessão, então uma nova tentativa após falha não gera XP duplicado. A gravação do progresso só é aceita se a trilha não mudou desde a leitura. Se mudou, o bot relê e tenta de novo, até 3 vezes. Quando a lição alvo não tem mais questões na tentativa atual, o aluno recebe uma questão de outra lição em vez de erro 404.
- **Docs:** `business/glossary.md`, `business/rules/engagement.md`, `business/rules/xp.md`, `technical/api.md`, `technical/data-model.md`, `technical/flows.md`, `technical/known-issues.md`, `changelog/README.md`.

## 2026-11-03 — Vidas removidas e limite de erros por lição

- **Tipo:** regra | API | schema | correção
- **Repositório:** ambos
- **Impacto:** o aluno não tem mais vidas e pode responder quantas questões quiser. Errar não quebra a sequência. Cada lição tem um limite de 5 erros por tentativa: ao atingi-lo, a lição é reiniciada, sem XP. Uma lição é concluída ao responder todas as suas questões com menos de 5 erros. A conclusão passa a ser gravada, e o XP de `lesson_complete` e de `section_bonus` é concedido uma vez. `GET /api/students/leaderboard` deixa de retornar `hearts`. Campos `minQuestions` e `minCorrectRatio` das lições foram removidos. Dados antigos desses campos continuam no banco, mas não são mais lidos.
- **Docs:** `business/glossary.md`, `business/journeys.md`, `business/personas.md`, `business/vision.md`, `business/roadmap.md`, `business/rules/engagement.md`, `business/rules/progress.md`, `business/rules/ranking.md`, `business/rules/xp.md`, `technical/api.md`, `technical/architecture.md`, `technical/data-model.md`, `technical/flows.md`, `technical/known-issues.md`, `README.md`.

## 2026-11-02 — Documentação inicial

- **Tipo:** documentação
- **Repositório:** ambos
- **Impacto:** nenhum. Primeira versão da documentação, descrevendo o estado atual do código.
- **Docs:** toda a pasta `quiztudio-docs/`.
