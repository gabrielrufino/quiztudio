# Regras de XP

O XP é registrado como **transações** (`xp-transactions`). O total de um aprendiz é a soma dos valores dessas transações, mantido no campo `totalXP` do aprendiz (atualizado automaticamente via hook).

## Motivos de XP

| Motivo | Quando é concedido | Situação |
|--------|--------------------|----------|
| `lesson_complete` | Ao concluir uma lição. Valor: `xpReward` da lição. | Emitido |
| `section_bonus` | Na primeira lição concluída de uma seção. Valor: `xpReward` da seção. | Emitido |
| `path_bonus` | Bônus por concluir todas as lições de uma trilha. Valor: 50 XP. | Emitido |
| `daily_streak` | Bônus por manter a sequência de dias. Valor: 10 XP. | Emitido |
| `penalty` | Desconto de XP. | Definido, não emitido |

## Cálculo

```mermaid
flowchart TD
    A[Aprendiz responde a questão] --> B[Atualiza tentativa da lição<br/>tentativas e acertos]
    B --> C{5 erros na tentativa?}
    C -- Sim --> R[Reinicia a lição<br/>sem XP]
    C -- Não --> D{Todas as questões da lição<br/>foram respondidas?}
    D -- Não --> Z[Fim]
    D -- Sim --> E{xpReward da lição > 0 e<br/>lesson_complete ainda não existe?}
    E -- Sim --> G[Concede lesson_complete]
    E -- Não --> H
    G --> H{Seção tem xpReward e<br/>section_bonus ainda não existe?}
    H -- Sim --> I[Concede section_bonus]
    H -- Não --> J[Grava completedAt e atualiza sequência]
    I --> J
    J --> Z
```

## Regras

- Concluir uma lição vale XP uma vez. Antes de conceder, o bot verifica se já existe transação `lesson_complete` para a chave da lição. Se existir, não concede de novo.
- O bônus de seção vale uma vez por seção. A verificação usa a chave `sectionKey` (`trilha|seção`) no contexto da transação.
- Lição reiniciada não concede XP.
- Se a concessão falhar, a conclusão não é gravada. A próxima resposta da lição refaz a conclusão, e a verificação acima impede XP duplicado.

## Exemplo

Lição com `xpReward = 10` e 3 questões vinculadas:

| Resposta | Tentativas | Acertos | Erros | Resultado |
|----------|-----------|---------|-------|-----------|
| 1ª correta | 1 | 1 | 0 | em andamento |
| 2ª errada | 2 | 1 | 1 | em andamento |
| 3ª correta | 3 | 2 | 1 | concluída, `lesson_complete` de 10 XP |
| 4ª correta | — | — | — | lição já concluída, sem XP |
