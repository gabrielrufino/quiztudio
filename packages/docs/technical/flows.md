# Fluxos técnicos

Sequências das operações mais importantes. Os nomes de endpoints estão em [API](api.md).

## Vínculo do aluno (`/start`)

O aluno vincula o Telegram com o código de convite recebido por e-mail. A confirmação com nome e turmas acontece antes da gravação.

```mermaid
sequenceDiagram
    actor A as Aluno
    participant T as Telegram
    participant B as Bot
    participant M as Manager

    A->>T: /start
    T->>B: comando start
    B->>M: GET /api/students?where[telegramId][equals]=...
    alt já vinculado
        B-->>A: "Bem-vindo de volta!"
    else não vinculado
        B->>B: guarda estado awaiting_code (em memória)
        B-->>A: envie o código de convite
        A->>B: código (ex.: K7QM-2XRT)
        B->>M: POST /api/students/onboarding (code, telegramId)
        M->>M: normaliza e calcula HMAC do código
        M->>M: busca aluno por inviteCodeHash
        alt código inexistente, expirado ou já usado
            M-->>B: 401
            B-->>A: código inválido, peça um novo ao coordenador
        else válido
            M-->>B: requiresConfirmation + nome e turmas
            B->>B: estado awaiting_confirmation
            B-->>A: "Você é Ana Costa, turmas A e B? sim ou não"
            alt aluno responde "não"
                B-->>A: vinculação cancelada
            else aluno responde "sim"
                B->>M: POST /api/students/onboarding (confirm: true)
                alt Telegram livre
                    M->>M: grava telegramId, zera hash, marca inviteCodeUsedAt
                    M-->>B: success
                    B-->>A: conta vinculada
                else Telegram já usado por outro aluno
                    M-->>B: 409
                    B-->>A: fale com o coordenador
                end
            end
        end
    end
```

Se o aluno digitar um código errado várias vezes, o manager responde `429` depois de 5 tentativas em 15 minutos para a mesma conta do Telegram.

## Questão enviada ao aluno

Pode ser disparada pelo botão **❓ Próxima questão**.

```mermaid
sequenceDiagram
    actor A as Aluno
    participant B as Bot
    participant M as Manager
    participant T as Telegram

    A->>B: botão "Próxima questão" (lesson:...)
    B->>M: GET /api/questions/random?telegram_id=...
    M->>M: resolve lição alvo (progresso do aluno)
    M->>M: busca questão da lição não respondida na tentativa atual
    M-->>B: questão (ou 404)
    B->>T: sendPoll (quiz, resposta correta indicada)
    T-->>A: enquete
    B->>M: POST /api/answers (poll_id, question, user)
```

Quando o aluno tem uma lição alvo (chave resolvida pelo progresso, ou `lesson_id` válido na trilha), a busca é restrita a essa lição: só retorna questões dela que o aluno não respondeu na tentativa atual. Se a lição não tiver mais questões nessa tentativa, a busca segue para as estratégias abaixo.

As estratégias são tentadas em ordem. A primeira que encontrar questão vence:

1. Questão não respondida da chave `lesson_id` enviada pelo cliente, se houver.
2. Qualquer questão não respondida.
3. Qualquer questão, mesmo já respondida.

Se nenhuma estratégia achar questão, retorna 404. Por causa do fallback, o aluno pode receber uma questão de outra lição quando a lição alvo se esgota.

O bot envia `lesson_id` quando há contexto de lição disponível. A lição alvo pode vir do progresso do aluno ou do contexto enviado pelo cliente.

## Processamento da resposta (`poll_answer`)

Esta é a sequência mais importante do sistema.

```mermaid
sequenceDiagram
    actor A as Aluno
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
            B->>M: PATCH /api/students/:id (streak, lastActiveDate)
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
    B->>M: GET /api/globals/institution
    B->>B: determina timezone (instituição ou America/Sao_Paulo)
    B->>B: verifica dia da semana e horário (no timezone configurado)
    alt dia ou horário não confere
        B->>B: retorna
    end
    B->>M: GET /api/students?limit=10000
    loop cada aluno com telegramId
        B->>B: verifica lastActiveDate
        alt não completou lição hoje
            B->>T: sendMessage (lembrete)
        end
    end
```

Erros por aluno são registrados e o job continua com o próximo. O job mantém estado em memória para evitar enviar múltiplos lembretes no mesmo slot de horário.

## Ranking (`/leaderboard`)

```mermaid
sequenceDiagram
    actor A as Aluno
    participant B as Bot
    participant M as Manager

    A->>B: /leaderboard
    B->>M: GET /api/students/leaderboard?class_id=...
    M-->>B: lista ou "Leaderboard not available yet."
    B-->>A: ranking ou mensagem de indisponibilidade
```

### Navegação de lições

```mermaid
sequenceDiagram
    actor A as Aluno
    participant B as Bot
    participant M as Manager

    A->>B: 📚 Cursos
    B->>M: GET /api/classes?where[id][equals]=... (depth=1)
    B->>M: GET /api/paths?where[id][in][]=...
    B-->>A: lista de trilhas
    A->>B: trilha
    B->>M: GET /api/paths/:id
    B-->>A: lista de seções
    A->>B: seção
    B->>B: filtra lições da seção (embutidas em paths.sections.lessons)
    B-->>A: lista de lições
```

## Convite do aluno

```mermaid
sequenceDiagram
    actor C as Coordenador
    participant M as Manager
    participant E as E-mail
    participant DB as MongoDB

    C->>M: cria aluno (e-mail, turmas)
    M->>DB: grava aluno
    M->>M: gera código de 8 caracteres
    M->>M: calcula HMAC-SHA256 do código
    M->>E: envia convite com código e link do bot
    M->>DB: grava hash, expiração (30 dias) e inviteCodeUsedAt vazio
```

Se o aluno for criado sem turma, o convite não é enviado. O sistema envia o convite automaticamente quando o aluno é adicionado a uma turma e ainda não tem código pendente. Depois disso, o reenvio é feito pelo coordenador.

## Reemissão do convite

```mermaid
sequenceDiagram
    actor C as Coordenador
    participant M as Manager
    participant E as E-mail
    participant DB as MongoDB

    C->>M: POST /api/students/:id/reissue-invite
    M->>M: verifica papel admin ou coordinator
    M->>DB: busca aluno
    alt aluno já vinculado
        M-->>C: 409
    else
        M->>M: gera novo código e calcula HMAC
        M->>E: envia novo convite
        M->>DB: substitui hash e expiração (código anterior deixa de valer)
        M-->>C: 200 com expiresAt
    end
```

## Desvinculação

```mermaid
sequenceDiagram
    actor C as Coordenador
    participant M as Manager
    participant DB as MongoDB

    C->>M: POST /api/students/:id/unlink-telegram
    M->>M: verifica papel admin ou coordinator
    M->>DB: remove telegramId, hash, expiração e inviteCodeUsedAt
    M-->>C: 200
    Note over C,M: Para o aluno vincular de novo, o coordenador reemite o convite.
```

## Participação em concurso (`/contest`)

```mermaid
sequenceDiagram
    actor A as Aluno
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
    B->>B: verifica se o aluno é elegível
    B->>M: GET /api/contest-entries (já inscrito?)
    opt não inscrito
        B->>M: POST /api/contest-entries (contest, student)
        M-->>B: inscrição criada
        B-->>A: "You joined [contest]! Good luck! 🎯"
    else já inscrito
        B-->>A: "You have already joined this contest."
    end
```

### Atualização de pontuação (após `poll_answer`)

```mermaid
sequenceDiagram
    actor A as Aluno
    participant T as Telegram
    participant B as Bot
    participant M as Manager

    A->>T: escolhe alternativa
    T->>B: poll_answer
    B->>B: processa resposta (fluxo normal)
    B->>M: GET /api/contest-entries (inscrições ativas do aluno)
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
    actor P as Professor/Coordenador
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
        B->>B: resolve destinatários (classes/paths/students)
        loop cada aluno com telegramId
            B->>T: sendMessage (comunicado formatado, parse_mode=HTML)
        end
        alt sucesso (pelo menos um envio)
            B->>M: PATCH /api/announcements/:id (status=sent, sentAt=now)
        else todos os envios falharam
            B->>M: PATCH /api/announcements/:id (status=failed)
        end
    end
```

Erros por aluno são registrados e o job continua com o próximo. O job mantém em memória os comunicados já processados no processo atual, para não reenviá-los enquanto estiverem pendentes na API.
