# Feature de concursos (contests): pendências

Repositórios: quiztudio-bot, quiztudio-manager, quiztudio-docs.

## Pendências abertas

1. **Bônus de XP (`contest_bonus`) não implementado**
   - A regra de negócio (`business/rules/contests.md`) descreve XP bônus separado: `lessonXP × xpMultiplier` por questão correta.
   - O enum `contest_bonus` existe em `XPTransactions`, mas nada concede esse XP.
   - Decisão pendente: "lessonXP" é o XP de conclusão da lição ou o XP por questão correta?
   - A documentação e o roadmap tratam o concurso como concluído. Ajustar ou implementar.

2. **Filtro de questões por trilha na entrega (ADR 0002, D2)**
   - A ADR diz que as questões do concurso são filtradas pelas trilhas no fluxo de entrega.
   - Só o cálculo de pontuação filtra por trilha (`poll-answer.handler.ts`). A entrega não foi alterada.

3. **Possível comparação de ID como string no Mongo (não confirmado)**
   - `quiztudio-manager/src/handlers/students/balance.ts` usa `$match: { user: studentId }` com string.
   - `quiztudio-manager/src/handlers/students/leaderboard.ts` usa `_id: { in: studentIds }` com strings.
   - O leaderboard de concursos tinha o mesmo problema e foi corrigido com `new ObjectId(...)`.
   - Verificar com teste de integração e corrigir se confirmado.

4. **Falta de testes permanentes para as regras novas**
   - Não há testes automatizados para: 403/400 do endpoint de pontuação, filtro de `minQuestions` no ranking, índice único de inscrição.
   - Na sessão, esses cenários foram verificados com um teste temporário, já removido.
   - Não há testes para: pontuação só na primeira resposta e só dentro da janela do concurso (`poll-answer.handler.ts`).

5. **Mensagem genérica em inscrição duplicada**
   - Com o índice único, uma segunda inscrição concorrente gera erro no `create`.
   - O bot cai no catch geral e responde "Error processing contest command." Poderia responder "You have already joined this contest."

## Decisões tomadas na revisão

- Só a primeira resposta de cada questão pontua (`selected_option` era nulo antes da atualização).
- Respostas só pontuam dentro de `startsAt`–`endsAt`.
- Endpoint `PATCH /api/contest-entries/:id/score` aceita só o bot (403) e valida o payload (400).
- Incremento de pontuação é atômico (`$inc`).
- `minQuestions` filtra o ranking.
- Mensagens do bot em texto puro, sem `parse_mode`.
