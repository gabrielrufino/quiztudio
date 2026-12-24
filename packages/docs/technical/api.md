# API

Base: `MANAGER_BASE_URL` + `/api`. Exemplo: `http://localhost:3000/api`.

## Autenticação

- **Usuário logado no painel:** sessão do Payload (cookie).
- **Bot e integrações:** API key de um usuário com papel `bot`, no cabeçalho:

  ```
  Authorization: users API-Key <token>
  ```

- Sem sessão ou API key válida, as coleções protegidas retornam `401`.

Os endpoints `leaderboard`, `balance`, `reissue-invite` e `unlink-telegram` exigem autenticação, mesmo sendo customizados. O endpoint `onboarding` não exige autenticação (intencional para o fluxo do aluno via Telegram), mas aplica rate limiting por conta do Telegram e global para mitigar força bruta. Não há limite por IP, porque o bot chama o manager a partir de um único endereço. Ver [Permissões](permissions.md).

## Endpoints customizados

| Método  | Caminho                                    | Uso                                                                                                           | Autenticação exigida              |
| ------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `POST`  | `/api/students/onboarding`                 | Valida o código de convite e, com confirmação, vincula o Telegram ao aluno.                                   | Nenhuma, mas com rate limiting ⚠️ |
| `POST`  | `/api/students/:studentId/reissue-invite`  | Gera novo código de convite, invalida o anterior e envia por e-mail.                                          | Admin ou coordenador              |
| `POST`  | `/api/students/:studentId/unlink-telegram` | Desvincula o Telegram do aluno e limpa o convite pendente.                                                    | Admin ou coordenador              |
| `GET`   | `/api/students/leaderboard`                | Ranking por turma e/ou trilha. Professor vê só as suas turmas.                                                | Sim                               |
| `GET`   | `/api/students/:studentId/balance`         | Total de XP do aluno (soma das transações).                                                                   | Sim                               |
| `GET`   | `/api/questions/random`                    | Questão não respondida para o aluno.                                                                          | Usuário logado                    |
| `GET`   | `/api/contests/active`                     | Concursos atualmente ativos (isActive=true, dentro do período).                                               | Sim                               |
| `GET`   | `/api/contests/:id/leaderboard`            | Ranking do concurso, ordenado por score. Query `limit` (padrão 10, máx 50).                                   | Sim                               |
| `PATCH` | `/api/contest-entries/:id/score`           | Atualiza pontuação de uma inscrição após resposta. Corpo: `{ points, questionsAttempted, questionsCorrect }`. | Bot                               |
| `GET`   | `/api/announcements/pending`               | Comunicados pendentes para envio pelo bot. Query `limit` (padrão 50).                                         | Bot                               |

### `POST /api/students/onboarding`

O vínculo acontece em duas chamadas. A primeira valida o código e devolve o aluno para confirmação. A segunda, com `confirm: true`, grava o `telegramId` e invalida o código.

Corpo (validação):

```json
{
  "code": "K7QM2XRT",
  "telegramId": "9001234567"
}
```

Corpo (confirmação):

```json
{
  "code": "K7QM2XRT",
  "telegramId": "9001234567",
  "confirm": true
}
```

Respostas:

| Status            | Quando                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 200 (validação)   | Código válido. `{ "success": true, "requiresConfirmation": true, "student": { "displayName", "fullName", "classNames" } }` |
| 200 (confirmação) | Vinculado. `{ "success": true, "message": "Telegram linked successfully!" }`                                               |
| 400               | Dados inválidos, ou `telegramId` que não é um número positivo.                                                             |
| 401               | Código inexistente, expirado ou já utilizado. A resposta é a mesma nos três casos.                                         |
| 409               | O Telegram já está vinculado a outro aluno. Só é retornado com código válido.                                              |
| 429               | Rate limit excedido: 5 tentativas por 15 minutos por conta do Telegram, ou 100 tentativas por minuto no total.             |

O código é normalizado antes da busca: maiúsculas, hífens e espaços são ignorados, e `O` vira `0`, `I` e `L` viram `1`. Ver [ADR-0004](adr/0004-onboarding-codigo-unico.md).

### `POST /api/students/:studentId/reissue-invite`

Gera um novo código de convite e envia por e-mail. O código anterior deixa de funcionar imediatamente. Só vale para alunos sem Telegram vinculado.

Resposta:

| Status | Quando                                               |
| ------ | ---------------------------------------------------- |
| 200    | `{ "success": true, "expiresAt": "2026-12-05T..." }` |
| 401    | Sem sessão.                                          |
| 403    | Usuário sem papel `admin` ou `coordinator`.          |
| 404    | Aluno não encontrado.                                |
| 409    | Aluno já vinculado. É preciso desvincular antes.     |

### `POST /api/students/:studentId/unlink-telegram`

Libera o `telegramId` para um novo vínculo e remove o código de convite pendente. Depois, é preciso reemitir o convite.

Resposta:

| Status | Quando                                      |
| ------ | ------------------------------------------- |
| 200    | `{ "success": true }`                       |
| 401    | Sem sessão.                                 |
| 403    | Usuário sem papel `admin` ou `coordinator`. |
| 404    | Aluno não encontrado.                       |
| 409    | Aluno sem Telegram vinculado.               |

### `GET /api/students/leaderboard`

Query (opcionais): `class_id`, `path_id`.

Resposta: lista de alunos com `id`, `displayName`, `totalXP`, `position`, `streak`, `classNames`.

- Sem autenticação: `401`.
- Professor sem `class_id` de sua turma recebe `403`.
- Sem filtros e com usuário logado, retorna o ranking de todos os alunos visíveis para o usuário.

### `GET /api/students/:studentId/balance`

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
- Sucesso: lista de concursos com profundidade 1 (trilhas e turmas populadas).

### `GET /api/contests/:id/leaderboard`

Retorna o ranking do concurso, ordenado por score descendente. Query `limit` (padrão 10, máximo 50).

- Sem autenticação: `401`.
- Concurso não encontrado: `404`.
- Ranking oculto e usuário não é admin: `403`.
- Alunos com menos respostas que `minQuestions` do concurso são excluídos.
- Sucesso: lista com `position`, `studentId`, `displayName`, `score`, `questionsAttempted`, `questionsCorrect`.

### `PATCH /api/contest-entries/:id/score`

Corpo: `{ points, questionsAttempted, questionsCorrect }`. Incrementa os valores atuais de forma atômica. `points` é um número não negativo; `questionsAttempted` e `questionsCorrect` são inteiros não negativos.

- Sem autenticação: `401`.
- Usuário que não é bot: `403`.
- Corpo inválido: `400`.
- Inscrição não encontrada: `404`.
- Sucesso: a inscrição atualizada.

### `GET /api/announcements/pending`

Retorna comunicados com `status: pending` e `scheduledAt <= now` (no timezone da instituição), ordenados por `scheduledAt` ascendente. Query `limit` (padrão 50, máximo 100). Inclui `author`, `targetClasses`, `targetPaths` e `targetStudents` populados (depth 1).

- Sem autenticação: `401`.
- Usuário que não é bot: `403`.
- Sucesso: lista de comunicados pendentes.

## Endpoints automáticos do Payload

Cada coleção ganha `GET`, `POST`, `PATCH` e `DELETE` em `/api/{slug}`. Os slugs usados são `students`, `classes`, `paths`, `questions`, `answers`, `xp-transactions`, `users`, `media`, `contests`, `contest-entries` e `announcements`.

Usados pelo bot:

| Operação | Caminho                                                                                                             | Uso                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/students?where[telegramId][equals]=...`                                                                       | Buscar aluno pelo Telegram.                                                                                      |
| `GET`    | `/api/classes?where[id][in][]=...`                                                                                  | Buscar turmas do aluno (`/my-class`).                                                                            |
| `GET`    | `/api/students?limit=10000`                                                                                         | Listar alunos (job de lembretes).                                                                                |
| `PATCH`  | `/api/students/:id`                                                                                                 | Sequência e última atividade. Só ao concluir uma lição.                                                          |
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
