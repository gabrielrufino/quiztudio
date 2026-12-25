# API

Base: `MANAGER_BASE_URL` + `/api`. Exemplo: `http://localhost:3000/api`.

## Autenticação

- **Usuário logado no painel:** sessão do Payload (cookie).
- **Bot e integrações:** API key de um usuário com papel `bot`, no cabeçalho:

  ```
  Authorization: users API-Key <token>
  ```

- Sem sessão ou API key válida, as coleções protegidas retornam `401`.

Os endpoints `leaderboard`, `balance` e `register` exigem autenticação. O endpoint `register` não exige autenticação (intencional para o fluxo do aprendiz via Telegram), mas aplica rate limiting por conta do Telegram e global para mitigar força bruta. Não há limite por IP, porque o bot chama o manager a partir de um único endereço. Ver [Permissões](permissions.md).

## Endpoints customizados

| Método  | Caminho                                    | Uso                                                                                                           | Autenticação exigida              |
| ------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `POST`  | `/api/learners/register`                   | Registra um novo aprendiz com Telegram ID ou retorna o existente.                                             | Nenhuma, mas com rate limiting ⚠️ |
| `GET`   | `/api/learners/leaderboard`                | Ranking global ou por trilha.                                                                                 | Sim                               |
| `GET`   | `/api/learners/:learnerId/balance`         | Total de XP do aprendiz (soma das transações).                                                                | Sim                               |
| `GET`   | `/api/questions/random`                    | Questão não respondida para o aprendiz.                                                                       | Usuário logado                    |
| `GET`   | `/api/contests/active`                     | Concursos atualmente ativos (isActive=true, dentro do período).                                               | Sim                               |
| `GET`   | `/api/contests/:id/leaderboard`            | Ranking do concurso, ordenado por score. Query `limit` (padrão 10, máx 50).                                   | Sim                               |
| `PATCH` | `/api/contest-entries/:id/score`           | Atualiza pontuação de uma inscrição após resposta. Corpo: `{ points, questionsAttempted, questionsCorrect }`. | Bot                               |
| `GET`   | `/api/announcements/pending`               | Comunicados pendentes para envio pelo bot. Query `limit` (padrão 50).                                         | Bot                               |

### `POST /api/learners/register`

Registra um novo aprendiz vinculado ao Telegram ID ou retorna o aprendiz existente se já estiver registrado.

Corpo:

```json
{
  "telegramId": "9001234567",
  "displayName": "Alice"
}
```

Respostas:

| Status            | Quando                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 200 (novo)        | Registrado. `{ "success": true, "learner": { ... }, "message": "Registration successful!" }`                                |
| 200 (existente)   | Já registrado. `{ "success": true, "learner": { ... }, "message": "Already registered." }`                                 |
| 400               | Dados inválidos, ou `telegramId` que não é um número positivo.                                                             |
| 429               | Rate limit excedido: 10 tentativas por 15 minutos por conta do Telegram, ou 200 tentativas por minuto no total.            |

### `GET /api/learners/leaderboard`

Query (opcional): `path_id`.

Resposta: lista de aprendizes com `id`, `displayName`, `totalXP`, `position`, `streak`.

- Sem autenticação: `401`.
- Sem filtros, retorna o ranking global de todos os aprendizes.
- Com `path_id`, retorna apenas aprendizes com progresso nessa trilha.

### `GET /api/learners/:learnerId/balance`

Resposta: `{ "total": 120 }`. Retorna `0` se não houver transações.

- Sem autenticação: `401`.

### `GET /api/questions/random`

Query: `telegram_id` (opcional), `lesson_id` (opcional; `lesson_ref` é aceito como alias moderno), `path_id` (opcional).

- Sem sessão: `401`.
- Telegram ID inválido: `400`.
- Nenhuma questão encontrada: `404`. Com lição alvo, a busca só retorna `404` depois do fallback, quando nenhuma questão não respondida existe.
- Sucesso: a questão, com `id`, `description`, `options` e `lessonKeys`.

### `GET /api/contests/active`

Retorna lista de concursos com `isActive: true` e `startsAt <= now <= endsAt`, ordenados por `startsAt` descendente.

- Sem autenticação: `401`.
- Sucesso: lista de concursos com profundidade 1 (trilhas populadas).

### `GET /api/contests/:id/leaderboard`

Retorna o ranking do concurso, ordenado por score descendente. Query `limit` (padrão 10, máximo 50).

- Sem autenticação: `401`.
- Concurso não encontrado: `404`.
- Ranking oculto e usuário não é admin: `403`.
- Aprendizes com menos respostas que `minQuestions` do concurso são excluídos.
- Sucesso: lista com `position`, `learnerId`, `displayName`, `score`, `questionsAttempted`, `questionsCorrect`.

### `PATCH /api/contest-entries/:id/score`

Corpo: `{ points, questionsAttempted, questionsCorrect }`. Incrementa os valores atuais de forma atômica. `points` é um número não negativo; `questionsAttempted` e `questionsCorrect` são inteiros não negativos.

- Sem autenticação: `401`.
- Usuário que não é bot: `403`.
- Corpo inválido: `400`.
- Inscrição não encontrada: `404`.
- Sucesso: a inscrição atualizada.

### `GET /api/announcements/pending`

Retorna comunicados com `status: pending` e `scheduledAt <= now`, ordenados por `scheduledAt` ascendente. Query `limit` (padrão 50, máximo 100). Inclui `author`, `targetPaths` e `targetLearners` populados (depth 1).

- Sem autenticação: `401`.
- Usuário que não é bot: `403`.
- Sucesso: lista de comunicados pendentes.

## Endpoints automáticos do Payload

Cada coleção ganha `GET`, `POST`, `PATCH` e `DELETE` em `/api/{slug}`. Os slugs usados são `learners`, `paths`, `questions`, `answers`, `xp-transactions`, `users`, `media`, `contests`, `contest-entries` e `announcements`.

Usados pelo bot:

| Operação | Caminho                                                                                                             | Uso                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/learners?where[telegramId][equals]=...`                                                                       | Buscar aprendiz pelo Telegram.                                                                                   |
| `GET`    | `/api/learners?limit=10000`                                                                                         | Listar aprendizes (job de lembretes).                                                                            |
| `PATCH`  | `/api/learners/:id`                                                                                                 | Sequência e última atividade. Só ao concluir uma lição.                                                          |
| `GET`    | `/api/questions?where[lessonKeys.ref][equals]=...&limit=1`                                                          | Contar questões de uma lição (campo `totalDocs`).                                                                |
| `GET`    | `/api/xp-transactions?where[user][equals]=...&where[reason][equals]=...&where[context.<chave>][equals]=...&limit=1` | Verificar se o XP já foi concedido (campo `totalDocs`). Chave: `lessonKey` ou `sectionKey`.                      |
| `POST`   | `/api/xp-transactions`                                                                                              | Conceder XP.                                                                                                     |
| `GET`    | `/api/paths/:id`                                                                                                    | Ler trilha, seções, lições, progresso e `updatedAt`.                                                             |
| `PATCH`  | `/api/paths?where[id][equals]=...&where[updatedAt][equals]=...`                                                     | Gravar `usersProgress` somente se a trilha não mudou desde a leitura. Resposta com `docs` vazio indica conflito. |
| `GET`    | `/api/answers?where[poll_id][equals]=...`                                                                           | Buscar resposta pelo ID da enquete.                                                                              |
| `POST`   | `/api/answers`                                                                                                      | Registrar questão enviada.                                                                                       |
| `PATCH`  | `/api/answers/:id`                                                                                                  | Registrar alternativa escolhida.                                                                                 |
| `GET`    | `/api/announcements/pending`                                                                                        | Comunicados pendentes de envio (job).                                                                            |
| `PATCH`  | `/api/announcements/:id`                                                                                            | Atualizar status do comunicado (sent/failed).                                                                    |

GraphQL disponível em `/api/graphql`, com playground em `/api/graphql-playground`.

## Versionamento

Não há versionamento de API. Mudanças que quebram contrato precisam ser registradas em [Changelog](../changelog/README.md) e combinadas com o bot no mesmo período.
