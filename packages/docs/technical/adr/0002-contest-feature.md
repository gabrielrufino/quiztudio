# ADR 0002 — Feature de concursos (contests)

- **Status:** aceito
- **Data:** 2026-11-04

## Contexto

Foi solicitada uma feature de competições temporárias em que alunos competem respondendo questões e ganham classificações específicas. As decisões abaixo documentam as escolhas de arquitetura.

## Decisões

### D1: Modelo de inscrição

**Decisão:** Inscrição explícita via `/contest join`.

**Motivo:** Dá agência ao aluno e torna a participação intencional. Inscrição automática (ao responder uma questão do concurso) seria confusa e poderia inscrever alunos sem consentimento.

### D2: Entrega de questões

**Decisão:** As questões do concurso são filtradas pelas trilhas associadas (`paths`). Não há endpoint separado; o filtro é feito no fluxo de entrega existente.

**Motivo:** Mantém a lógica de entrega centralizada e evita duplicação de código.

### D3: Pontuação

**Decisão:** Apenas respostas corretas contam para a pontuação do concurso.

**Motivo:** Simples e justo. Pontuação por velocidade adicionaria complexidade e poderia desmotivar alunos que precisam de mais tempo.

### D4: Multiplicador de XP vs. bônus fixo

**Decisão:** Multiplicador sobre o XP da lição.

**Motivo:** Escala com a dificuldade da lição e é mais significativo para alunos que fazem trilhas mais difíceis.

### D5: Concursos simultâneos

**Decisão:** Um aluno pode participar de múltiplos concursos ao mesmo tempo.

**Motivo:** Cada inscrição é independente. Implementação mais simples e mais flexível para os alunos.

## Consequências

Positivas:

- Alunos têm motivação extra para responder questões.
- Multiplicador de XP incentiva trilhas mais difíceis.
- Rankings por concurso criam competição saudável.

Negativas:

- Atualização de pontuação a cada resposta adiciona latência ao processamento de `poll_answer`.
- Múltiplos concursos simultâneos podem causar sobrecarga se o número de concursos crescer muito.
