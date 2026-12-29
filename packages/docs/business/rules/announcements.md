# Comunicados

Mensagens agendadas enviadas pelo bot a aprendizes selecionados. Autores e administradores criam comunicados com título, mensagem, data/hora e público-alvo. O bot envia automaticamente no horário determinado.

## Modelo

- **Autor:** o usuário que criou o comunicado (author ou admin).
- **Destinatários:** definidos por uma combinação de trilhas e/ou aprendizes individuais. Se nenhum destinatário for especificado, o comunicado é enviado para todos os aprendizes.
- **Agendamento:** data e hora únicas (sem recorrência).
- **Status:** `pending`, `sent` ou `failed`.

## Prioridade de destinatários

O público é resolvido nesta ordem:

1. Se `targetLearners` tem valores: envia apenas para esses aprendizes.
2. Senão, se `targetPaths` tem valores: envia para aprendizes que têm progresso nessas trilhas.
3. Senão (todos vazios): envia para todos os aprendizes.

## Regras

- **R1.** Apenas aprendizes com `telegramId` vinculado recebem o comunicado.
- **R2.** Comunicados com `scheduledAt` no passado não podem ser criados.
- **R3.** Comunicados com status `sent` ou `failed` não podem ser editados ou apagados.
- **R4.** O job de envio processa no máximo 50 comunicados pendentes por execução.
- **R5.** `scheduledAt` é um instante absoluto e é comparado com o horário atual; o fuso do bot não é aplicado pelo bot nem pelo endpoint de pendentes.
- **R6.** Erros por aprendiz são registrados; o job continua com o próximo. Se todos os envios de um comunicado falharem, o status muda para `failed`. Se pelo menos um envio der certo, o status muda para `sent`.
- **R7.** Um comunicado não é reprocessado no mesmo processo do bot enquanto estiver pendente. Execuções sobrepostas do job são ignoradas.
- **R8.** Aprendizes sem `telegramId` são ignorados. Se nenhum destinatário restar, o comunicado é marcado como `sent`.

## Formato da mensagem

A mensagem é enviada usando `parse_mode=HTML`, com os caracteres especiais escapados. O título aparece em negrito:

```
📢 <b>{title}</b>

{message}

— {authorName}
```

## Permissões

| Operação | Quem pode                              |
| -------- | -------------------------------------- |
| Ler      | admin, author (apenas os que criou)    |
| Criar    | admin, author                          |
| Editar   | admin, author (qualquer status pendente) |
| Apagar   | admin (qualquer status pendente)       |

## Relação com outras funcionalidades

- Diferente dos **lembretes de estudo**, que são recorrentes e globais, comunicados são pontuais e segmentados.
- O envio usa o mesmo canal do bot; não há confirmação de leitura.
