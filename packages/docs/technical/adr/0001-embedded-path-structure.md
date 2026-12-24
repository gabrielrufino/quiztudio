# ADR 0001 — Estrutura de trilha com seções e lições embutidas

- **Status:** aceito
- **Data:** registrada retroativamente

## Contexto

O modelo inicial tinha coleções separadas para `sections`, `lessons` e `question-progress`. Para navegar de uma trilha até uma questão, o bot precisava de várias consultas encadeadas. O progresso do aluno também ficava em outra coleção, o que exigia juntar dados a cada resposta.

## Decisão

Consolidar tudo em `paths`:

- `paths.sections[]`: seções embutidas, com título, slug, ordem, ícone, descrição e bônus de XP.
- `paths.sections[].lessons[]`: lições embutidas dentro da seção.
- `paths.usersProgress[]`: progresso por aluno, com estatísticas por lição.

## Consequências

Positivas:

- Uma consulta à trilha traz estrutura e progresso.
- Menos consultas no fluxo de resposta.

Negativas:

- Lições não são reutilizadas entre trilhas. Cada trilha tem as suas.
- A chave da lição (`trilha|seção|ordem`) depende da ordem. Mudar a ordem quebra o vínculo com questões e progresso. Ver [Progresso nas lições](../../business/rules/progress.md).
- Documentos de trilha crescem com o progresso de todos os alunos. Pode ficar pesado com muitas turmas.
- O bot grava `usersProgress` com `PATCH` no documento inteiro, sem controle de concorrência. Duas respostas simultâneas do mesmo aluno podem sobrescrever uma à outra.
