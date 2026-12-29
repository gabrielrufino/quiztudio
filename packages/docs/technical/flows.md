# Fluxos técnicos

Sequências das operações mais importantes. Os nomes de endpoints estão em [API](api.md).

## Auto-registro do aprendiz (`/start`)

O aprendiz se registra diretamente pelo Telegram, sem necessidade de convite ou cadastro prévio.

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant T as Telegram
    participant B as Bot
    participant M as Manager

    A->>T: /start
    T->>B: comando start
    B->>M: GET /api/learners?where[telegramId][equals]=...
    alt já registrado
        B-->>A: "Welcome back!"
    else não registrado
        B->>M: POST /api/learners/register (telegramId, displayName)
        M->>M: verifica se já existe aprendiz com esse Telegram
        alt já existe
            M-->>B: 200 com learner e "Already registered."
        else não existe
            M->>M: cria novo aprendiz
            M-->>B: 200 com learner e "Registration successful!"
        end
        B-->>A: "Welcome to the quiz bot, [name]!"
    end
```

Se o aprendiz tentar se registrar várias vezes, o manager responde `429` depois de 10 tentativas em 15 minutos para a mesma conta do Telegram.

## Questão enviada ao aprendiz

Pode ser disparada pelo botão **📚 Courses** ao escolher uma lição.

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant B as Bot
    participant M as Manager
    participant T as Telegram

    A->>B: botão "📚 Courses" → trilha → seção → lição
    B->>M: GET /api/questions/random?telegram_id=...
    M->>M: resolve lição alvo (progresso do aprendiz)
    M->>M: busca questão da lição não respondida na tentativa atual
    M-->>B: questão (ou 404)
    B->>T: sendPoll (quiz, resposta correta indicada)
    T-->>A: enquete
    B->>M: POST /api/answers (poll_id, question, user)
```

Quando o aprendiz tem uma lição alvo (chave resolvida pelo progresso, ou `lesson_id` válido na trilha), a busca é restrita a essa lição: só retorna questões dela que o aprendiz não respondeu na tentativa atual. Se a lição não tiver mais questões nessa tentativa, a busca segue para as estratégias abaixo.

As estratégias são tentadas em ordem. A primeira que encontrar questão vence:

1. Questão não respondida da chave `lesson_id` enviada pelo cliente, se houver.
2. Qualquer questão não respondida.
3. Qualquer questão, mesmo já respondida.

Se nenhuma estratégia achar questão, retorna 404. Por causa do fallback, o aprendiz pode receber uma questão de outra lição quando a lição alvo se esgota.

O bot envia `lesson_id` quando há contexto de lição disponível. A lição alvo pode vir do progresso do aprendiz ou do contexto enviado pelo cliente.

## Processamento da resposta (`poll_answer`)

Esta é a sequência mais importante do sistema.

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant T as Telegram
    participant B as Bot
    participant M as Manager

    A->>T: escolhe alternativa
    T->>B: poll_answer
    B->>B: ignora se o voto foi removido
    B->>M: GET /api/answers?where[poll_id][equals]=...
    B->>B: verifica se o voto é do mesmo usuário
    B->>B: calcula acerto (opção isCorrect)
    B->>M: PATCH /api/answers/:id (selected_option, is_correct)
    loop cada lição associada à questão, uma por vez
        B->>M: GET /api/paths/:pathId (com updatedAt)
        B->>M: GET /api/questions?where[lessonKeys.ref][equals]=...&limit=1
        opt lição concluída nesta resposta
            B->>M: GET /api/xp-transactions (lesson_complete já existe?)
            B->>M: POST /api/xp-transactions (lesson_complete), se não existir
            B->>M: GET /api/xp-transactions (section_bonus já existe?)
            B->>M: POST /api/xp-transactions (section_bonus), se não existir
        end
        B->>M: PATCH /api/paths?where[id] e where[updatedAt] (usersProgress)
        opt nenhuma trilha atualizada, pois foi alterada depois da leitura
            B->>M: relê a trilha e tenta de novo, até 3 vezes
        end
        opt lição concluída nesta resposta
            B->>M: PATCH /api/learners/:id (streak, lastActiveDate)
        end
        opt 5 erros na tentativa
            B-->>A: aviso de lição reiniciada
        end
    end
```

Observações:

- Cada lição associada à questão é processada separadamente. Um erro em uma não impede as outras.
- O XP é verificado antes de cada concessão. Se a gravação da conclusão falhar depois do XP, a próxima resposta refaz a conclusão e não concede XP de novo.
- A sequência só é atualizada depois que a conclusão foi gravada. Se a atualização da sequência falhar, o bot registra o erro e não tenta de novo.
- A gravação do progresso só é aceita se a trilha não mudou desde a leitura. Isso evita que duas respostas simultâneas sobrescrevam o progresso uma da outra.
- Lição já concluída não é atualizada de novo. Ver [Progresso nas lições](../business/rules/progress.md) e [XP](../business/rules/xp.md).

## Lembretes de estudo

```mermaid
sequenceDiagram
    participant C as Cron (a cada minuto)
    participant B as Bot
    participant M as Manager
    participant T as Telegram

    C->>B: LessonReminderJob
    B->>M: GET /api/reminder-settings
    alt settings não existe ou está desabilitado
        B->>B: retorna
    end
    B->>M: GET /api/globals/bot-config
    B->>B: determina timezone (bot-config ou UTC)
    B->>B: verifica dia da semana e horário (no timezone configurado)
    alt dia ou horário não confere
        B->>B: retorna
    end
    B->>M: GET /api/learners?limit=10000
    loop cada aprendiz com telegramId
        B->>B: verifica lastActiveDate
        alt não completou lição hoje
            B->>T: sendMessage (lembrete)
        end
    end
```

Erros por aprendiz são registrados e o job continua com o próximo. O job mantém estado em memória para evitar enviar múltiplos lembretes no mesmo slot de horário.

## Ranking (`/leaderboard`)

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant B as Bot
    participant M as Manager

    A->>B: /leaderboard
    B->>M: GET /api/learners/leaderboard
    M-->>B: lista ou "No learners on the leaderboard yet."
    B-->>A: ranking ou mensagem de indisponibilidade
```

### Navegação de lições

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant B as Bot
    participant M as Manager

    A->>B: 📚 Courses
    B->>M: GET /api/paths
    B-->>A: lista de trilhas
    A->>B: trilha
    B->>M: GET /api/paths/:id
    B-->>A: lista de seções
    A->>B: seção
    B->>B: filtra lições da seção (embutidas em paths.sections.lessons)
    B-->>A: lista de lições
```

## Participação em concurso (`/contest`)

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant T as Telegram
    participant B as Bot
    participant M as Manager

    A->>T: /contest
    T->>B: comando contest
    B->>M: GET /api/contests/active
    M-->>B: lista de concursos ativos
    B-->>A: lista concursos com tempo restante<br/>e multiplicador de XP

    A->>T: /contest join <contestId>
    T->>B: comando contest join
    B->>M: GET /api/contests/:id
    M-->>B: dados do concurso
    B->>M: GET /api/contest-entries (já inscrito?)
    opt não inscrito
        B->>M: POST /api/contest-entries (contest, learner)
        M-->>B: inscrição criada
        B-->>A: "You joined [contest]! Good luck! 🎯"
    else já inscrito
        B-->>A: "You have already joined this contest."
    end
```

### Atualização de pontuação (após `poll_answer`)

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant T as Telegram
    participant B as Bot
    participant M as Manager

    A->>T: escolhe alternativa
    T->>B: poll_answer
    B->>B: processa resposta (fluxo normal)
    B->>M: GET /api/contest-entries (inscrições ativas do aprendiz)
    loop cada inscrição ativa
        B->>B: verifica se a questão pertence<br/>a uma trilha do concurso
        opt questão pertence ao concurso
            B->>M: PATCH /api/contest-entries/:id/score<br/>(points, questionsAttempted, questionsCorrect)
        end
    end
```

## Criação de comunicado

```mermaid
sequenceDiagram
    actor P as Autor/Admin
    participant M as Manager
    participant DB as MongoDB

    P->>M: POST /api/announcements<br/>(title, message, scheduledAt, targets)
    M->>M: valida dados e permissões
    M->>M: preenche author com usuário logado
    M->>DB: grava announcement com status=pending
    M-->>P: 201 Created
```

## Envio de comunicados agendados

```mermaid
sequenceDiagram
    participant C as Cron (a cada minuto)
    participant B as Bot
    participant M as Manager
    participant T as Telegram

    C->>B: AnnouncementJob (ignora a execução se a anterior ainda estiver rodando)
    B->>M: GET /api/announcements/pending?limit=50
    loop cada comunicado pendente (máx 50)
        B->>B: resolve destinatários (paths/learners)
        loop cada aprendiz com telegramId
            B->>T: sendMessage (comunicado formatado, parse_mode=HTML)
        end
        alt sucesso (pelo menos um envio)
            B->>M: PATCH /api/announcements/:id (status=sent, sentAt=now)
        else todos os envios falharam
            B->>M: PATCH /api/announcements/:id (status=failed)
        end
    end
```

Erros por aprendiz são registrados e o job continua com o próximo. O job mantém em memória os comunicados já processados no processo atual, para não reenviá-los enquanto estiverem pendentes na API.
