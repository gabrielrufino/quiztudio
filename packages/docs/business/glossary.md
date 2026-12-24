# Glossário

Este glossário reúne os termos usados no Quiztudio, no painel, no bot e nesta documentação. Use-o como referência para nomes de conceitos, para que todos falem a mesma língua. Os termos em inglês entre parênteses são os nomes usados no código.

| Termo | Definição |
|-------|-----------|
| **Administrador** | Papel com acesso total ao painel. |
| **Aluno** (student) | Pessoa que estuda. Pode existir no sistema antes de vincular o Telegram. |
| **Bot** | Papel técnico usado pelo bot do Telegram para registrar respostas. |
| **Chave de lição** (lesson key) | Identificador `trilha\|seção\|ordem` que liga uma questão a uma lição. |
| **Classificação** (leaderboard position) | Posição de um aluno em um ranking, seja global ou de um concurso específico. |
| **Código de convite** | Código de 8 caracteres enviado por e-mail ao aluno, válido por 30 dias e de uso único. Usado no bot, junto com `/start`, para vincular o Telegram. Pode ser reemitido pelo coordenador. |
| **Comunicado** (announcement) | Mensagem agendada enviada pelo bot a alunos selecionados. Pode ser direcionada a turmas, trilhas ou alunos específicos. Ver [Comunicados](rules/announcements.md). |
| **Concurso** (contest) | Competição com tempo definido em que alunos competem respondendo questões. Ver [Concursos](rules/contests.md). |
| **Coordenador** | Papel de usuário administrativo que gerencia turmas e questões. |
| **Enquete de quiz** (quiz poll) | Enquete do Telegram com uma alternativa correta. É o formato em que a questão é apresentada ao aluno. |
| **Inscrição no concurso** (contest entry) | Registro de que um aluno se inscreveu em um concurso. Contém a pontuação e o número de questões respondidas no concurso. |
| **Instituição** | Dados gerais da escola ou organização (nome, CNPJ, contatos, logo). Existe uma única instituição por instalação. |
| **Lição** (lesson) | Unidade de estudo dentro de uma seção. É concluída ao responder todas as suas questões com menos de 5 erros, e concede **XP de conclusão**. Ver [Progresso nas lições](rules/progress.md). |
| **Multiplicador de XP** (xp multiplier) | Fator aplicado ao XP ganho durante um concurso. Por exemplo, 1.5 significa 50% de XP bônus. Ver [Concursos](rules/contests.md). |
| **Professor** | Papel de usuário que vê apenas as turmas sob sua responsabilidade. |
| **Questão** (question) | Pergunta de múltipla escolha com 2 a 5 opções, exatamente uma correta. Pode pertencer a várias lições. |
| **Ranking** (leaderboard) | Lista de alunos ordenada por XP total. Ver [Ranking](rules/ranking.md). |
| **Resposta** (answer) | Registro de uma questão enviada a um aluno e da alternativa escolhida. Criado a partir de uma enquete. |
| **Seção** (section) | Agrupamento de lições dentro de uma trilha. Tem ordem e pode ter um **bônus de XP**. |
| **Sequência** (streak) | Número de dias consecutivos em que o aluno concluiu ao menos uma lição. Responder ou errar questões sem concluir lição não altera a sequência. Ver [Sequência](rules/engagement.md). |
| **Tentativa** (attempt) | Sequência de respostas do aluno a uma lição desde o início ou desde o último reinício. Termina ao concluir a lição ou ao chegar a 5 erros. |
| **Transação de XP** (XP transaction) | Registro individual de XP ganho ou perdido, com motivo e contexto. O total do aluno é a soma dessas transações. |
| **Trilha** (path) | Curso completo, composto por seções. Uma turma pode oferecer várias trilhas. |
| **Turma** (class) | Grupo de alunos com um professor responsável. Os alunos são matriculados pelo coordenador, não pelo bot. |
| **Vínculo** (link) | Associação entre um aluno e um Telegram ID. É feita uma única vez por aluno. |
| **XP** | Pontos de experiência. Concedidos por lições concluídas e bônus de seção. Ver [XP](rules/xp.md). |
