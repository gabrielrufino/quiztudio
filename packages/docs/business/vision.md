# Visão

## Problema

Criadores de conteúdo precisam de uma forma simples e acessível de engajar pessoas no aprendizado de assuntos específicos — seja programação, idiomas, matemática ou qualquer outro tema. Ferramentas existentes são ou genéricas demais (flashcards sem gamificação) ou caras demais (plataformas LMS corporativas).

## Proposta

O Quiztudio é uma plataforma **open-source** para criar bots de quiz no Telegram com trilhas de aprendizado. Cada instalação do Quiztudio pode ser um bot temático diferente: um bot de JavaScript, um de inglês, um de matemática, etc.

O conteúdo é organizado em **trilhas** (paths), divididas em **seções** e **lições**. O aprendiz estuda pelo Telegram, respondendo questões de múltipla escolha por meio de enquetes de quiz. Cada acerto contribui para o progresso, para o XP e para o ranking global.

O criador acompanha o progresso dos aprendizes e gerencia o conteúdo pelo painel administrativo (Payload CMS).

## Escopo atual

- Auto-registro de aprendizes via Telegram (comando `/start`).
- Cadastro de trilhas com seções e lições.
- Cadastro de questões com 2 a 5 opções, sendo exatamente uma correta.
- Estudo por trilha: seções e lições em ordem, com critérios de conclusão.
- Lembretes de estudo configuráveis.
- Sistema de XP e sequência de dias (streak).
- Ranking global ou por trilha.
- Concursos (competições temporizadas) com multiplicador de XP.
- Comunicados agendados para aprendizes.

## Fora do escopo atual

- Conteúdo criado pelo próprio aprendiz.
- Pagamento ou cobrança.
- Aplicativo próprio. O canal do aprendiz é o Telegram.
- Multi-tenant (uma instalação = um bot).
