# Arquitetura

## Visão geral

O Quiztudio tem dois serviços principais, um banco de dados e serviços externos.

```mermaid
flowchart LR
    subgraph Usuarios
        AL[Aluno]
        PR[Professor / Coordenador / Admin]
    end

    TG[API do Telegram]

    subgraph quiztudio-bot
        BOT[Bot grammY<br/>comandos, enquetes, callbacks]
        JOB[Job de lembretes<br/>a cada minuto]
    end

    subgraph quiztudio-manager
        ADM[Painel Payload<br/>/admin]
        API[API REST e GraphQL<br/>/api]
        END[Endpoints customizados<br/>onboarding, reemissão, ranking, questão aleatória]
    end

    DB[(MongoDB)]
    MAIL[Serviço de e-mail<br/>convites]

    AL <-->|mensagens e enquetes| TG
    TG <-->|long polling| BOT
    JOB --> BOT
    BOT -->|HTTP + API key| API
    PR -->|navegador| ADM
    ADM --> DB
    API --> DB
    END --> DB
    API -.->|ao criar aluno| MAIL
```

## Componentes

### quiztudio-manager

- **Stack:** Payload CMS v3 sobre Next.js (App Router), com MongoDB.
- **Responsabilidades:**
  - painel administrativo em `/admin`;
  - coleções e regras de acesso;
  - endpoints customizados do domínio;
  - envio de convite por e-mail.
- **Repositório:** `quiztudio-manager/`.

### quiztudio-bot

- **Stack:** grammY (Telegram), cron e Vitest.
- **Responsabilidades:**
  - comandos (`/start`, `/my-class`, `/leaderboard`) e vínculo por código de convite no `/start`;
  - navegação de cursos por botões;
  - entrega de questões como enquetes de quiz;
  - processamento das respostas (`poll_answer`), com atualização de sequência, progresso e XP;
  - lembretes de estudo para alunos que não completaram lições.
- **Não tem banco próprio.** Todo estado fica no manager.
- **Repositório:** `quiztudio-bot/`.

### MongoDB

- Armazena todas as coleções do Payload. Os nomes das coleções no banco seguem o `slug`, por exemplo `xp-transactions`.

## Pontos importantes

- **Autenticação do bot:** o bot chama o manager com um usuário do papel `bot` e um API key no cabeçalho `Authorization: users API-Key <token>`. Ver [API](api.md).
- **Estado sem banco no bot:** o bot guarda apenas o estado do vínculo (aguardando código ou aguardando confirmação) em memória. Se o processo reiniciar, o aluno envia `/start` de novo.
- **Contadores de tentativas em memória:** os limites de tentativas de vínculo (por conta do Telegram e global) ficam na memória do manager. Não sobrevivem a reinício e não são compartilhados entre instâncias.
- **Horário:** o job de lembretes usa o fuso horário configurado na instituição (padrão: `America/Sao_Paulo`). O restante do sistema não define fuso explícito.
- **Dois repositórios, um contrato:** mudanças nos endpoints do manager afetam o bot. Ver [Changelog](../changelog/README.md).
