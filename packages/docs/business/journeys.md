# Jornadas

## Cadastro e entrada na turma

O aluno precisa existir no sistema antes de usar o bot. Quem cadastra e matricula o aluno em turmas é o coordenador ou o administrador.

```mermaid
flowchart LR
    A[Coordenador cadastra o aluno<br/>com e-mail e turmas] --> B[Sistema envia e-mail<br/>com código de convite e link do bot]
    B --> C[Aluno abre o bot<br/>e envia /start]
    C --> D[Informa o código de convite]
    D --> E{Código válido?}
    E -- Não --> F[Mensagem de erro<br/>pode tentar de novo]
    E -- Sim --> G[Bot mostra nome e turmas<br/>pede confirmação]
    G -- Não --> H[Vínculo cancelado]
    G -- Sim --> I{Telegram livre?}
    I -- Não --> J[Fala com o coordenador]
    I -- Sim --> K[Conta vinculada]
    K --> L[Acesso à 📚 Cursos]
```

## Regras:

- O código de convite tem 8 caracteres, vale por 30 dias e só pode ser usado uma vez.
- Um Telegram ID só pode estar vinculado a um aluno.
- Um aluno só pode ser vinculado uma vez.
- Se o aluno perder o e-mail, o coordenador reemite o convite. O código anterior deixa de funcionar.
- Se o aluno trocar de conta no Telegram, o coordenador desvincula a conta antiga e reemite o convite.
- Só admin e coordenador podem reemitir convites e desvincular o Telegram.
- Depois de vinculado, o aluno não precisa mais do código.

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

Se o aluno já estiver no meio de uma lição, o sistema escolhe a próxima lição não concluída, na ordem das seções. Ver [Progresso nas lições](rules/progress.md).

Se o aluno chegar a 5 erros em uma lição, ela é reiniciada e ele recebe um aviso. As questões da lição voltam a ser entregues. Ver [Progresso nas lições](rules/progress.md).

## Lembretes de estudo

Coordenadores e administradores podem configurar lembretes automáticos para alunos que ainda não completaram nenhuma lição no dia. Os lembretes são enviados em dias e horários específicos, definidos no painel administrativo.

A mensagem pode ser personalizada ou usar um texto padrão. Alunos que já estudaram no dia não recebem o lembrete.

## Ver progresso e ranking

- `/my-class`: lista as turmas do aluno.
- `/leaderboard`: mostra o ranking da primeira turma do aluno. Ver [Ranking](rules/ranking.md).

## Acompanhar a turma (professor)

O professor acessa o ranking no painel, filtrado pelas suas turmas. Ver [Ranking](rules/ranking.md).

## Participar de um concurso

Ver [Concursos](rules/contests.md).

```mermaid
flowchart TD
    A[Aluno envia /contest] --> B{Há concursos ativos?}
    B -- Não --> C["Nenhum concurso ativo no momento."]
    B -- Sim --> D[Lista concursos com nome,<br/>descrição, tempo restante,<br/>multiplicador de XP]
    D --> E[Aluno envia<br/>/contest join &lt;contestId&gt;]
    E --> F{Concurso ativo<br/>e aluno elegível?}
    F -- Não --> G[Mensagem de erro]
    F -- Sim --> H[Inscrição criada]
    H --> I[Aluno responde questões]
    I --> J[Pontuação atualizada<br/>após cada resposta]
    J --> K[Aluno envia<br/>/contest leaderboard &lt;contestId&gt;]
    K --> L[Vê ranking do concurso]
    J --> M[Aluno envia /contest my]
    M --> N[Vê seus concursos ativos<br/>e pontuação]
```

### Regras:

- A inscrição é explícita: o aluno deve usar `/contest join`.
- Um aluno pode participar de múltiplos concursos simultaneamente.
- Cada resposta correta incrementa a pontuação pelo valor do multiplicador do concurso.
- Se o ranking estiver oculto (`leaderboardVisible: false`), o aluno não pode vê-lo.

## Criar um comunicado

Coordenadores e professores podem criar comunicados agendados para turmas, trilhas ou alunos específicos.

```mermaid
flowchart TD
    A[Professor/Coordenador abre<br/>Comunicados no painel] --> B[Clica em Criar novo]
    B --> C[Preenche título e mensagem]
    C --> D[Define data e horário]
    D --> E{Segmentar destinatários?}
    E -- Sim --> F[Seleciona turmas,<br/>trilhas ou alunos]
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
- Professores veem apenas os comunicados que criaram; coordenadores e admin veem todos.
- Não há confirmação de leitura.
