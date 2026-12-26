# Regras de progresso nas lições

## Estrutura

Uma trilha contém seções, e cada seção contém lições. Tudo fica dentro do documento da trilha. Ver [Modelo de dados](../../technical/data-model.md).

Cada lição tem:

- **`xpReward`**: XP de conclusão.

O total de questões de uma lição não é configurado. É o número de questões vinculadas a ela (campo `lessonKeys` da questão).

## Tentativa e erros

Uma **tentativa** começa na primeira resposta da lição e termina quando a lição é concluída ou reiniciada.

```
erros da tentativa = tentativas − acertos
```

O limite é de **5 erros por tentativa**. Esse valor é o mesmo para todas as lições.

## Critério de conclusão

A lição é concluída quando:

```
tentativas = total de questões da lição
E erros da tentativa < 5
```

## Reinício

Ao chegar a 5 erros na tentativa, a lição é reiniciada:

- os contadores de tentativas e acertos voltam a zero, e uma nova tentativa começa;
- o bot avisa o aprendiz;
- nenhum XP é concedido.

Nas próximas questões, o sistema ignora as respostas da tentativa anterior. Por isso, perguntas que o aprendiz já respondeu podem voltar.

## Escolha da lição atual

O aprendiz avança para a primeira lição ainda não concluída, na ordem das seções e das lições.

- Seções são percorridas pela ordem (`order`).
- Dentro de uma seção, as lições são percorridas pela ordem (`order`).
- Se todas as lições estiverem concluídas, o sistema volta para uma lição não concluída, se existir.

## Identificador da lição

Cada lição tem uma chave: `trilha|seção|ordem` (ex.: `65f1…|variables|1`).

Consequências:

- Mudar a `order` de uma lição muda a chave dela. O progresso salvo com a chave antiga deixa de valer.
- A chave é o que liga a questão à lição (campo `lessonKeys` da questão).
- Uma questão pode estar em mais de uma lição. Cada resposta conta em todas elas.

## Estados de uma lição

```mermaid
stateDiagram-v2
    [*] --> NaoIniciada
    NaoIniciada --> EmAndamento: primeira resposta
    EmAndamento --> EmAndamento: resposta com menos de 5 erros e questões restantes
    EmAndamento --> EmAndamento: 5 erros, reinicia a tentativa
    EmAndamento --> Concluida: todas as questões respondidas com menos de 5 erros
    Concluida --> [*]
```

A conclusão fica gravada no campo `completedAt` da lição, no progresso do aprendiz.

## Comportamento a validar ⚠️

- Adicionar ou remover questões de uma lição muda o total necessário para concluí-la. Lições já concluídas não são afetadas.
