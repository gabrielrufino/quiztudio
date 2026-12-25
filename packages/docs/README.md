# Quiztudio — Documentação

Documentação de negócio e técnica do Quiztudio, plataforma de trilhas de estudo com questões de múltipla escolha entregues pelo Telegram.

Esta documentação é para a equipe. Ela descreve o comportamento atual do sistema. Itens marcados com ⚠️ são pontos que parecem errados, incompletos ou ainda não validados.

## Negócio

- [Visão](business/vision.md)
- [Glossário](business/glossary.md)
- [Personas](business/personas.md)
- [Jornadas](business/journeys.md)
- Regras de negócio
  - [XP](business/rules/xp.md)
  - [Progresso nas lições](business/rules/progress.md)
  - [Sequência](business/rules/engagement.md)
  - [Ranking](business/rules/ranking.md)
  - [Concursos](business/rules/contests.md)
  - [Comunicados](business/rules/announcements.md)
- [Roadmap](business/roadmap.md)

## Técnico

- [Arquitetura](technical/architecture.md)
- [Modelo de dados](technical/data-model.md)
- [Fluxos](technical/flows.md)
- [API](technical/api.md)
- [Permissões](technical/permissions.md)
- [Ambientes](technical/environments.md)
- [Decisões de arquitetura (ADR)](technical/adr/)

## Evolução

- [Changelog](changelog/README.md): registro de mudanças em regras de negócio e contratos de API.

## Manutenção

- Mudança de regra de negócio, de contrato de API ou de schema atualiza a documentação correspondente no mesmo PR.
- Mudança de schema também exige atualizar o diagrama ER do [`apps/manager/README.md`](../apps/manager/README.md), conforme o `AGENTS.md`.
- Decisão de arquitetura relevante vira um ADR em `technical/adr/`.
