# Regras de sequência

A sequência (streak) conta dias consecutivos em que o aprendiz concluiu ao menos uma lição. Ela é atualizada apenas quando uma lição é concluída. Responder questões, acertando ou errando, não altera a sequência. O cálculo está em `quiztudio-bot/src/utils/engagement.ts`.

| Situação (na conclusão de uma lição)         | Resultado          |
| -------------------------------------------- | ------------------ |
| Primeira lição concluída do aprendiz         | Sequência = 1      |
| Conclusão no mesmo dia da última conclusão   | Sequência não muda |
| Conclusão no dia seguinte à última conclusão | Sequência + 1      |
| Mais de um dia desde a última conclusão      | Sequência = 1      |

## Comportamento a validar ⚠️

- A sequência só é zerada na próxima lição concluída. Um aprendiz que passa dias sem concluir lição continua com o valor antigo gravado, e o ranking mostra esse valor. Confirme se o ranking deve mostrar 0 nesses casos.
- O cálculo da sequência usa o fuso horário configurado no bot (padrão `UTC`) para determinar o "dia de hoje". O job de lembretes também usa esse fuso horário para decidir quando enviar as mensagens e para comparar a `lastActiveDate` do aprendiz.

## Campos envolvidos

- `streak`: dias consecutivos com lição concluída.
- `lastActiveDate`: data da última lição concluída.

Ver [Modelo de dados](../../technical/data-model.md).
