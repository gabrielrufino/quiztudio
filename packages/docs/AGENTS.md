# Agent Instructions — packages/docs

Pure documentation package (Markdown only). No code, build, tests, or CI. Documents the business rules, technical design, and API contracts for the Quiztudio platform.

> **Nota:** Este projeto faz parte do monorepo `quiztudio` e está localizado em `packages/docs/`.

## Language

All documentation is written in **Brazilian Portuguese**. Write and edit in Portuguese unless told otherwise.

## Package structure

```
business/        Vision, glossary, personas, journeys, business rules, roadmap
technical/       Architecture, data model, flows, API, permissions, environments, known issues
technical/adr/   Architecture Decision Records (numbered: NNNN-title.md)
changelog/       Changelog of rule, API, and schema changes
```

## Related packages

This docs package is one of several in the monorepo:

| Package | Location | Role |
|---|---|---|
| `@quiztudio/manager` | `apps/manager` | Payload CMS v3 backend (Next.js + MongoDB) |
| `@quiztudio/bot` | `apps/bot` | Telegram bot (grammY + Vitest) |
| `@quiztudio/docs` | `packages/docs` | This package — business and technical docs |
| `@quiztudio/shared` | `packages/shared` | Shared types and utilities |

Cross-package changes that affect API contracts, permissions, or data model **must update the corresponding docs here** in the same PR.

## Maintenance rules

- **Business rule, API contract, or schema change** → update the matching doc here (`business/rules/*`, `technical/api.md`, `technical/data-model.md`, etc.) in the same PR.
- **Schema change** → also update the Mermaid ER diagram in `apps/manager/README.md`.
- **Significant architecture decision** → create an ADR at `technical/adr/NNNN-short-title.md` with Status, Date, Context, Decision, Consequences.
- **Any change above** → add a changelog entry in `changelog/README.md` using the required format:

```
## YYYY-MM-DD — short title

- **Tipo:** regra | API | schema | correção | documentação
- **Repositorio:** manager | bot | ambos
- **Impacto:** what changes for the student, teacher, or integration
- **Docs:** list of files updated
```

## ⚠️ markers

Items marked with ⚠️ in docs are suspected to be wrong, incomplete, or unvalidated.
