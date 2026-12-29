# Concursos

Concursos são competições com tempo definido em que aprendizes competem respondendo questões e ganham classificações específicas do concurso.

## Regras

- Um concurso abrange um ou mais trilhas. As questões dessas trilhas pontuam no concurso.
- O campo `leaderboardVisible` controla se aprendizes podem ver o ranking do concurso.
- O campo `minQuestions` define o mínimo de questões que um aprendiz precisa responder para aparecer no ranking.
- O campo `xpMultiplier` aplica um multiplicador ao XP ganho durante o concurso.

## Inscrição

- A inscrição é explícita: o aprendiz deve usar `/contest join <contestId>`.
- Um aprendiz só pode se inscrever uma vez por concurso.
- Um aprendiz pode se inscrever em múltiplos concursos simultaneamente.

## Pontuação

- Só a primeira resposta de cada questão pontua.
- Respostas só pontuam dentro da janela do concurso (`startsAt`–`endsAt`).
- A pontuação é incrementada atomicamente (`$inc`).

## XP bônus

- Além da pontuação do concurso, o aprendiz recebe XP bônus separado.
- O XP bônus é calculado como `lessonXP × xpMultiplier`.
- Cada combinação de concurso, questão e aprendiz gera no máximo uma transação `contest_bonus`.

## Comandos do bot

- `/contest`: lista concursos ativos.
- `/contest join <contestId>`: inscreve o aprendiz em um concurso.
- `/contest leaderboard <contestId>`: mostra o ranking do concurso.
- `/contest my`: mostra os concursos ativos em que o aprendiz está inscrito.

## Permissões

| Ação                         | Papel              |
|------------------------------|--------------------|
| Ver concursos                | Autenticado        |
| Criar/atualizar concursos    | Admin              |
| Deletar concursos            | Admin              |
