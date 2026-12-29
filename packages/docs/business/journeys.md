# Jornadas

## Auto-registro no bot

O aprendiz se registra diretamente pelo Telegram, sem necessidade de cadastro prévio ou convite.

```mermaid
flowchart LR
    A[Aprendiz abre o bot<br/>e envia /start] --> B{Já registrado?}
    B -- Sim --> C[Boas-vindas de retorno]
    B -- Não --> D[Sistema cria aprendiz<br/>com Telegram ID e nome]
    D --> E[Boas-vindas e acesso ao menu]
    C --> F[Acesso à 📚 Cursos]
    E --> F
```

## Regras:

- Um Telegram ID só pode estar vinculado a um aprendiz.
- O nome é obtido do perfil do Telegram (`first_name` ou `username`).
- Depois de registrado, o aprendiz não precisa mais do `/start`.

## Estudar uma trilha

```mermaid
flowchart TD
    A[📚 Cursos] --> B[Escolhe a trilha]
    B --> C[Vê as seções]
    C --> D[Escolhe a seção]
    D --> E[Vê as lições]
    E --> F[❓ Próxima questão]
    F --> G[Recebe enquete de quiz]
    G --> H[Responde]
    H --> I[Recebe resultado<br/>e atualização de progresso]
    I --> F
```

Se o aprendiz já estiver no meio de uma lição, o sistema escolhe a próxima lição não concluída, na ordem das seções. Ver [Progresso nas lições](rules/progress.md).

Se o aprendiz chegar a 5 erros em uma lição, ela é reiniciada e ele recebe um aviso. As questões da lição voltam a ser entregues. Ver [Progresso nas lições](rules/progress.md).

## Lembretes de estudo

Administradores podem configurar lembretes automáticos para aprendizes que ainda não completaram nenhuma lição no dia. Os lembretes são enviados em dias e horários específicos, definidos no painel administrativo.

A mensagem pode ser personalizada ou usar um texto padrão. Aprendizes que já estudaram no dia não recebem o lembrete.

## Ver progresso e ranking

- `/leaderboard`: mostra o ranking global de aprendizes. Ver [Ranking](rules/ranking.md).

## Acompanhar o progresso (autor/admin)

O autor ou admin acessa o ranking no painel. Ver [Ranking](rules/ranking.md).

## Participar de um concurso

Ver [Concursos](rules/contests.md).

```mermaid
flowchart TD
    A[Aprendiz envia /contest] --> B{Há concursos ativos?}
    B -- Não --> C["Nenhum concurso ativo no momento."]
    B -- Sim --> D[Lista concursos com nome,<br/>descrição, tempo restante,<br/>multiplicador de XP]
    D --> E[Aprendiz envia<br/>/contest join &lt;contestId&gt;]
    E --> F{Concurso ativo?}
    F -- Não --> G[Mensagem de erro]
    F -- Sim --> H[Inscrição criada]
    H --> I[Aprendiz responde questões]
    I --> J[Pontuação atualizada<br/>após cada resposta]
    J --> K[Aprendiz envia<br/>/contest leaderboard &lt;contestId&gt;]
    K --> L[Vê ranking do concurso]
    J --> M[Aprendiz envia /contest my]
    M --> N[Vê seus concursos ativos<br/>e pontuação]
```

### Regras:

- A inscrição é explícita: o aprendiz deve usar `/contest join`.
- Um aprendiz pode participar de múltiplos concursos simultaneamente.
- Cada resposta correta incrementa a pontuação pelo valor do multiplicador do concurso.
- Se o ranking estiver oculto (`leaderboardVisible: false`), o aprendiz não pode vê-lo.

## Criar um comunicado

Autores e administradores podem criar comunicados agendados para trilhas ou aprendizes específicos.

```mermaid
flowchart TD
    A[Autor/Admin abre<br/>Comunicados no painel] --> B[Clica em Criar novo]
    B --> C[Preenche título e mensagem]
    C --> D[Define data e horário]
    D --> E{Segmentar destinatários?}
    E -- Sim --> F[Seleciona trilhas<br/>ou aprendizes]
    E -- Não --> G[Deixa em branco<br/>envia para todos]
    F --> H[Salva comunicado]
    G --> H
    H --> I[Status: pending]
    I --> J[Bot envia no horário agendado]
    J --> K[Status: sent ou failed]
```

### Regras:

- `scheduledAt` deve ser no futuro.
- Comunicados com status `sent` ou `failed` não podem ser editados ou apagados.
- Autores veem apenas os comunicados que criaram; admins veem todos.
- Não há confirmação de leitura.
