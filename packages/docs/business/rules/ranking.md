# Regras de ranking

O ranking é calculado na hora da consulta, somando as transações de XP de cada aluno. Não há campo de posição salvo.

## Quem aparece

O ranking pode ser filtrado por:

- **Turma**: alunos matriculados na turma.
- **Trilha**: alunos que têm progresso registrado na trilha.
- **Professor**: se o usuário for professor, o ranking mostra apenas alunos das suas turmas. Pedir uma turma que não é dele retorna acesso negado.

Os filtros se combinam (turma e trilha juntas mostram a interseção).

## Ordem e dados exibidos

- Ordenado por XP total, do maior para o menor.
- Mostra posição, nome, XP total, sequência e nomes das turmas.
- Alunos sem nenhuma transação de XP não aparecem.

## Onde aparece

- **Bot**: comando `/leaderboard`. Se o aluno tem uma turma só, mostra o ranking dessa turma. Se tem várias turmas, o bot oferece um teclado para escolher entre o ranking global ou o de cada turma.
- **Painel**: tela de ranking, com filtros.

## Comportamento a validar ⚠️

- O campo `leaderboardPosition` do aluno existe, mas não é preenchido. Não use esse campo como fonte de posição.
