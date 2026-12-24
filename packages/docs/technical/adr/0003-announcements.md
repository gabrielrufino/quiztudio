# ADR-0003: Comunicados Agendados

## Status

Accepted

## Data

2026-11-04

## Contexto

Coordenadores e professores precisam enviar avisos pontuais para alunos (provas, eventos, mudanças de horário). Os lembretes de estudo existentes são recorrentes e globais, sem segmentação por turma ou trilha.

## Decisão

Criar a coleção `announcements` com agendamento pontual e segmentação de destinatários por turmas, trilhas ou alunos individuais. O envio é feito por um job cron no bot, semelhante ao `LessonReminderJob`.

### Modelo de dados

- `title`, `message`, `scheduledAt`, `status`, `author`.
- `targetClasses`, `targetPaths`, `targetStudents` como arrays de relacionamento (opcionais).
- Prioridade de resolução: `targetStudents` > `targetPaths` > `targetClasses` > todos.

### Por que não recorrência?

A recorrência adiciona complexidade (regras de exceção, edições em série) sem demanda imediata. Pode ser adicionada no futuro como evolução.

### Por que sem confirmação de leitura?

O Telegram não oferece confirmação de leitura nativa para bots. Implementar manualmente exigiria interação do aluno, o que foge do escopo de um comunicado simples.

## Consequências

- **Positivas:** comunicados segmentados reduzem ruído para alunos que não são público-alvo. Professores têm autonomia para criar seus próprios comunicados.
- **Negativas:** job adicional no bot; necessidade de rate limiting para não sobrecarregar a API do Telegram quando há muitos destinatários.
- **Neutras:** o schema é compatível com futuras evoluções (recorrência, confirmação de leitura).
