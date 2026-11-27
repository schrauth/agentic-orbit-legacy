# Implementation Plans

Implementation plans live in this folder, apart from the durable records
(`ADR.md`, `MISTAKES.md`, `DECISION_LOG.md` one level up). A plan is a
working document with an end; the registers above stay for the project's
lifetime.

## Ownership

- The plan owner keeps the plan aligned with the current code; a stale
  plan is a contract error.
- Implementers work task by task and tick a task's `- [ ]` checkbox only
  after its verification passes. Record deviations in the plan rather
  than silently changing scope.
- Durable decisions belong in `../ADR.md` and `../DECISION_LOG.md`; plans
  remain working documents, not the long-term decision record.

## Naming

`<kebab-case-name>-plan.md`, e.g. `standalone-browser-map-plan.md`.

## Shape

1. An executive summary grounded in the current code: what the ground
   already covers, with file links.
2. The design decisions the plan builds on.
3. Phases of small tasks that each land and verify on their own. Every
   task carries **Problem**, **Affected files**, **Target state**,
   **Verification** — as a `- [ ]` checkbox.
4. Guard-rails for the implementer.

## Lifecycle

A plan is finished when its last task is verified and its decisions live in
`../ADR.md` and `../DECISION_LOG.md`. Delete it in the same change that closes
its last task: the registers keep the decision, and no register links to a
removed plan.
