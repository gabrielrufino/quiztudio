# Glossário

Este glossário reúne os termos usados no Quiztudio, no painel, no bot e nesta documentação. Os termos em inglês entre parênteses são os nomes usados no código.

| Termo | Definição |
|-------|-----------|
| **Administrador** (admin) | Papel com acesso total ao painel. Configura o bot e gerencia tudo. |
| **Aprendiz** (learner) | Pessoa que usa o bot para estudar. Registra-se via `/start` no Telegram. |
| **Autor** (author) | Papel de usuário que cria e edita trilhas e questões. |
| **Bot** | Papel técnico usado pelo bot do Telegram para registrar respostas. |
| **Bot Config** | Configuração global do bot: nome, descrição, timezone, idioma. Existe uma única configuração por instalação. |
| **Chave de lição** (lesson key) | Identificador `trilha\|seção\|ordem` que liga uma questão a uma lição. |
| **Classificação** (leaderboard position) | Posição de um aprendiz em um ranking, seja global ou de um concurso específico. |
| **Comunicado** (announcement) | Mensagem agendada enviada pelo bot a aprendizes. Pode ser direcionada a trilhas ou aprendizes específicos. |
| **Concurso** (contest) | Competição com tempo definido em que aprendizes competem respondendo questões. |
| **Criador** | Pessoa que deploya e configura uma instalação do Quiztudio. É o administrador do bot. |
| **Enquete de quiz** (quiz poll) | Enquete do Telegram com uma alternativa correta. É o formato em que a questão é apresentada ao aprendiz. |
| **Inscrição no concurso** (contest entry) | Registro de que um aprendiz se inscreveu em um concurso. Contém a pontuação e o número de questões respondidas. |
| **Lição** (lesson) | Unidade de estudo dentro de uma seção. É concluída ao responder todas as suas questões com menos de 5 erros, e concede **XP de conclusão**. |
| **Multiplicador de XP** (xp multiplier) | Fator aplicado ao XP ganho durante um concurso. Por exemplo, 1.5 significa 50% de XP bônus. |
| **Questão** (question) | Pergunta de múltipla escolha com 2 a 5 opções, exatamente uma correta. Pode pertencer a várias lições. |
| **Ranking** (leaderboard) | Lista de aprendizes ordenada por XP total. |
| **Resposta** (answer) | Registro de uma questão enviada a um aprendiz e da alternativa escolhida. Criado a partir de uma enquete. |
| **Seção** (section) | Agrupamento de lições dentro de uma trilha. Tem ordem e pode ter um **bônus de XP**. |
| **Sequência** (streak) | Número de dias consecutivos em que o aprendiz concluiu ao menos uma lição. |
| **Tentativa** (attempt) | Sequência de respostas do aprendiz a uma lição desde o início ou desde o último reinício. Termina ao concluir a lição ou ao chegar a 5 erros. |
| **Transação de XP** (XP transaction) | Registro individual de XP ganho ou perdido, com motivo e contexto. O total do aprendiz é a soma dessas transações. |
| **Trilha** (path) | Curso completo, composto por seções. Um bot pode ter várias trilhas (ex: JavaScript Básico, JavaScript Avançado). |
| **Vínculo** (link) | Associação entre um aprendiz e um Telegram ID. É feita automaticamente no `/start`. |
| **XP** | Pontos de experiência. Concedidos por lições concluídas, bônus de seção, bônus de trilha e sequência diária. |
