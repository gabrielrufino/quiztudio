# Concursos (Contests)

Concursos são competições com tempo definido em que alunos competem respondendo questões e ganham classificações específicas do concurso.

## Regras

### Criação e configuração

- Um concurso tem nome, descrição opcional, data de início, data de término, multiplicador de XP e trilhas associadas.
- Um concurso pode restringir participação a turmas específicas. Se o campo `classes` estiver vazio, todas as turmas podem participar.
- O campo `isActive` controla se o concurso está aceitando inscrições.
- O campo `leaderboardVisible` controla se alunos podem ver o ranking do concurso.
- O campo `minQuestions` define o mínimo de questões que um aluno precisa responder para aparecer no ranking.
- O campo `xpMultiplier` define o multiplicador de XP aplicado ao XP ganho durante o concurso (padrão: 1.0).

### Inscrição

- A inscrição é explícita: o aluno deve usar `/contest join <contestId>`.
- Um aluno só pode se inscrever uma vez por concurso.
- Um aluno pode se inscrever em múltiplos concursos simultaneamente.
- Se o concurso restringe turmas, o aluno deve estar em pelo menos uma das turmas elegíveis.
- A inscrição só é permitida se o concurso está ativo e dentro do período (início ≤ agora ≤ término).

### Pontuação

- A pontuação do concurso é baseada apenas em respostas corretas.
- Cada resposta correta vale `xpMultiplier` pontos no ranking do concurso.
- A pontuação é independente do sistema de XP global.
- Respostas incorretas incrementam `questionsAttempted` mas não alteram a pontuação.
- Só a primeira resposta de cada questão conta para o concurso. Trocar o voto na enquete não pontua novamente.
- Só respostas dadas dentro do período do concurso (início ≤ resposta ≤ término) contam.

### XP bônus

- Além da pontuação do concurso, o aluno recebe XP bônus separado.
- O XP bônus é calculado como `lessonXP × xpMultiplier` para cada questão correta durante o concurso, onde `lessonXP` é o `xpReward` da primeira lição vinculada à questão.
- O XP bônus é registrado como uma transação com motivo `contest_bonus`.
- O XP bônus é concedido independentemente da conclusão da lição.
- Cada combinação de concurso, questão e aluno gera no máximo uma transação `contest_bonus`.

### Ranking

- O ranking do concurso ordena os inscritos por pontuação (score) em ordem decrescente.
- Alunos que não atingiram `minQuestions` não aparecem no ranking.
- O ranking mostra no máximo 50 participantes (padrão: 10).
- Se `leaderboardVisible` é falso, apenas administradores podem ver o ranking.

### Comandos do bot

- `/contest`: lista concursos ativos.
- `/contest join <contestId>`: inscreve o aluno em um concurso.
- `/contest leaderboard <contestId>`: mostra o ranking do concurso.
- `/contest my`: mostra os concursos ativos em que o aluno está inscrito.

## Permissões

| Operação                   | Regra                |
| -------------------------- | -------------------- |
| Ler concursos              | Autenticado          |
| Criar/atualizar concursos  | Admin ou coordenador |
| Apagar concursos           | Admin                |
| Ler inscrições             | Autenticado          |
| Criar/atualizar inscrições | Bot                  |
| Apagar inscrições          | Admin                |
