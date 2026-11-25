# Project Core Guidelines & Architecture Rules

## Git
Keep Git operations within the user's requested scope. Preserve unrelated changes, and do not commit, amend, or push unless explicitly requested.

## Local agent definitions
Definitions under `.github/agents/` are local developer configuration and are ignored by Git. Repository guidance must not depend on any particular agent being present.

## Specs
Before work that depends on prior agreements, consult only the relevant `.spec/` entries: recent decisions in [DECISION_LOG.md](../.spec/DECISION_LOG.md), durable decisions in [ADR.md](../.spec/ADR.md), the change-area entries in [MISTAKES.md](../.spec/MISTAKES.md), and, for implementation work, the plan in [.spec/plans/](../.spec/plans/) that covers it — never read a full file by default. Record durable architectural decisions in the ADR register and important cross-chat decisions in the decision log; skip routine implementation choices and conversation transcripts.

## Execution
Run the configured type checks, linting, and tests for changed code.
