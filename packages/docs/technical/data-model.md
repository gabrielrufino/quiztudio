# Modelo de dados

O diagrama completo, com todas as coleções, fica em [`quiztudio-manager/README.md`](../../quiztudio-manager/README.md). Este documento organiza o modelo por domínio. Quando o schema mudar, atualize os dois.

## Domínio de aprendizes

Aprendizes e configurações do bot.

```mermaid
erDiagram
    MEDIA ||--o{ LEARNERS : "avatar"

    LEARNERS {
        string displayName
        number telegramId "único, alterável só por admin"
        number streak "padrão 0, atualizado ao concluir lição"
        date lastActiveDate "data da última lição concluída"
        number totalXP "atualizado automaticamente via hook"
        number leaderboardPosition "recalculado em tempo real no ranking"
    }

    USERS {
        string name
        string role "admin | author | bot"
    }
```

## Domínio de conteúdo

Trilhas contêm seções, seções contêm lições. Questões referenciam lições por chave, não por relacionamento.

```mermaid
erDiagram
    PATHS ||--o{ SECTION : "contém (embutido)"
    SECTION ||--o{ LESSON : "contém (embutido)"
    QUESTIONS ||--o{ LESSON_KEY : "pertence a (embutido)"
    LESSON_KEY }o..o{ LESSON : "referencia por texto pathId|slug|order"

    SECTION {
        string title
        string slug
        number order
        number xpReward "bônus da seção"
    }

    LESSON {
        string title
        number order
        number xpReward
    }

    QUESTIONS {
        string description
        array options "2 a 5, exatamente 1 correta"
        relationship author "referência a USERS (definido em `questions.author`)"
    }

    LESSON_KEY {
        string ref
    }
```

A chave `pathId|slug|order` não é uma chave estrangeira. Se a ordem de uma lição mudar, a ligação com as questões e com o progresso se perde. Ver [Progresso nas lições](../business/rules/progress.md).

## Domínio de progresso e gamificação

Progresso fica embutido na trilha. XP fica em transações separadas.

```mermaid
erDiagram
    LEARNERS ||--o{ XP_TRANSACTIONS : "recebe"
    LEARNERS ||--o{ USER_PROGRESS : "tem, por trilha"
    PATHS ||--o{ USER_PROGRESS : "embutido em paths.usersProgress"
    USER_PROGRESS ||--o{ LESSON_STAT : "embutido"

    XP_TRANSACTIONS {
        number amount "negativo = desconto"
        string reason "lesson_complete | section_bonus | path_bonus | daily_streak | penalty"
        json context
    }

    USER_PROGRESS {
        number questionsAnswered
        number currentPathSectionOrder
    }

    LESSON_STAT {
        string lessonKey
        number questionsAttempted
        number questionsCorrect
        date attemptStartedAt "início da tentativa atual, respostas anteriores são ignoradas"
        date completedAt "preenchido ao concluir a lição"
    }
```

## Domínio de respostas

```mermaid
erDiagram
    QUESTIONS ||--o{ ANSWERS : "respondida em"
    LEARNERS ||--o{ ANSWERS : "respondida por"

    ANSWERS {
        string poll_id "único, id da enquete do Telegram"
        number selected_option
        boolean is_correct
    }
```

## Domínio de configurações

Configurações globais do bot.

```mermaid
erDiagram
    BOT_CONFIG {
        string botName
        string description
        string timezone "fuso horário (padrão: UTC)"
        string welcomeMessage
        string language "padrão: pt-BR"
    }

    REMINDER_SETTINGS {
        boolean enabled
        array daysOfWeek "dias da semana para envio"
        array times "horários no formato HH:mm"
        string message "mensagem customizada ou null para default"
    }
```

A coleção `reminder-settings` armazena um único documento com as configurações dos lembretes de estudo. Administradores podem editar esta coleção pelo painel administrativo.

O fuso horário é configurado no bot-config (global) e usado para determinar quando os lembretes devem ser enviados. Se não configurado, o padrão é `UTC`.

## Domínio de comunicados

Comunicados agendados enviados pelo bot para aprendizes segmentados.

```mermaid
erDiagram
    USERS ||--o{ ANNOUNCEMENTS : "cria (author)"
    PATHS }o--o{ ANNOUNCEMENTS : "trilhas destinatárias"
    LEARNERS }o--o{ ANNOUNCEMENTS : "aprendizes destinatários"

    ANNOUNCEMENTS {
        string title
        string message
        datetime scheduledAt "data e horário de envio"
        string status "pending | sent | failed"
        array targetPaths "IDs das trilhas (vazio = todos, se não houver learners)"
        array targetLearners "IDs dos aprendizes individuais (vazio = todos, se não houver paths)"
        relationship author "referência a USERS"
        datetime createdAt
        datetime updatedAt
        datetime sentAt "preenchido quando enviado"
    }
```

Ver [Comunicados](../business/rules/announcements.md).

## Fora deste documento

- `Media`: uploads de imagens (avatares, logos), com tamanhos pré-configurados.
- `BotConfig`: configuração global do bot (global, não coleção).

## Domínio de competições

Concursos com tempo definido, inscrições de aprendizes e ranking próprio.

```mermaid
erDiagram
    PATHS }o--o{ CONTESTS : "trilhas do concurso"
    CONTESTS ||--o{ CONTEST_ENTRIES : "inscrições"
    LEARNERS ||--o{ CONTEST_ENTRIES : "participa"

    CONTESTS {
        string name
        string description
        datetime startsAt
        datetime endsAt
        number xpMultiplier "padrão 1.0"
        number minQuestions "mínimo para aparecer no ranking"
        boolean isActive
        boolean leaderboardVisible "padrão true"
    }

    CONTEST_ENTRIES {
        datetime joinedAt
        number score "respostas corretas × xpMultiplier"
        number questionsAttempted
        number questionsCorrect
        number leaderboardPosition "cache"
    }
```

Ver [Concursos](../business/rules/contests.md).
