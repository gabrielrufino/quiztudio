# ADR-0004: Onboarding do aluno com código único

## Status

Superseded — O sistema de convites foi removido na transição para open-source. Aprendizes agora se auto-registram via `/start` no bot.

## Data

2026-11-05

## Contexto

Hoje o vínculo do Telegram exige dois códigos: o código da turma (`joinCode`, compartilhado com a turma) e um código de convite de 6 dígitos, por aluno, armazenado com bcrypt. O aluno precisa copiar os dois do e-mail para o bot. Problemas:

- O código da turma é um segredo compartilhado, sem ganho real de segurança, e exige que o coordenador o repasse.
- O código de convite tem 10^6 combinações e depende de rate limit para resistir a força bruta.
- Se o aluno perder o e-mail, não há caminho de recuperação definido.
- O fluxo tem dois pontos de falha (dois códigos para digitar) e um endpoint que mistura vínculo e entrada em turma (`/api/classes/join`).

## Decisão

1. **Código único por aluno**, de 8 caracteres em Crockford base32 (sem I, L, O, U), exibido em dois grupos (`K7QM-2XRT`). Entropia de 40 bits.
2. **Geração** com gerador criptográfico. **Armazenamento** como HMAC-SHA256 com chave do servidor (`INVITE_CODE_SECRET`), o que permite buscar o aluno pelo código. O bcrypt sai deste fluxo, porque seu salt aleatório impede a busca direta.
3. **Validade de 30 dias** e **uso único**. Reemitir o convite invalida o código anterior.
4. **Vínculo no bot** por `/start` seguido do código. O bot mostra nome e turmas para confirmação antes de gravar o `telegramId`.
5. **Tentativas:** 5 erros por conta do Telegram (chat_id) dentro de uma janela de tempo, armazenados em memória. Há também um limite global de tentativas inválidas por minuto, para conter a criação de contas em massa. Código errado não é contado por código, porque não corresponde a nenhuma linha no banco.
6. **Recuperação somente pelo coordenador:** reemitir convite e desvincular o Telegram. Ambas as ações são restritas a `admin` e `coordinator`. Não há autoatendimento no bot.
7. **Acompanhamento:** o cadastro do aluno mostra o estado do vínculo (Pendente, Vinculado em DD/MM ou Convite expirado). Não há aviso por e-mail ou Telegram no MVP.
8. **Remoção do fluxo antigo de uma vez:** saem o `classCode` do onboarding, o endpoint `POST /api/classes/join` e o campo `joinCode` das turmas. Alunos com convite antigo recebem novo código do coordenador.

### Alternativas descartadas

- **E-mail digitado no bot + OTP:** exige dois e-mails, normalização de digitação e respostas genéricas. Não aumenta a segurança, porque o OTP chega pelo mesmo canal (caixa de entrada) que recebeu o convite.
- **Token em link `t.me/<bot>?start=`:** não funciona quando o e-mail é lido em outro dispositivo, onde o Telegram não está instalado ou logado.
- **Matrícula ou e-mail como segundo fator:** são identificadores conhecidos, não segredos. Servem como confirmação visível, não como fator de segurança.
- **Vínculo manual pelo @ do Telegram:** o username não é único nem estável.

## Consequências

- **Positivas:** um código só, sem copiar dois campos, e o fluxo funciona em qualquer dispositivo. O coordenador consegue recuperar qualquer caso. O segredo compartilhado da turma deixa de existir.
- **Negativas:** é preciso comunicar a mudança às turmas e reemitir convites para os alunos ainda não vinculados. O código de convite continua sendo um segredo ao portador: quem acessa a caixa de entrada do aluno pode vincular primeiro.
- **Limitação conhecida:** as tentativas por chat_id ficam em memória, então não sobrevivem a reinício nem são compartilhadas entre instâncias do bot. O mesmo vale para os demais limites. Não há limite por IP, porque o bot chama o manager a partir de um único endereço e um limite por IP travaria todos os alunos juntos. Reavaliar se o bot passar a rodar em mais de uma instância.
- **Migração:** os hashes bcrypt existentes não servem para o HMAC. Os convites pendentes precisam ser reemitidos, em massa por script ou um a um pelo coordenador.
- **Neutras:** o modelo de permissões dos alunos continua o mesmo, sem login no painel.
