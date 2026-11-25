# Mistakes Registry

Observed, reusable technical mistakes only — no invented, generic-process
or speculative rules. Before coding, consult only the entries for your
change area via the index below; do not read the full file by default.

## Entry format

```markdown
### M-NNN: One-line title

- **Area:** one or more from the index below
- **Symptom:** what went wrong, as observed
- **Cause:** the actual root cause
- **Rule:** the concrete preventive rule; reference the ADR or contract
  it supports, if any
```

IDs are stable; append new entries.

## Change-area index

| Area | Covers | Entries |
| --- | --- | --- |
| `app/page` | Browser page, its entry point and served bundle | M-001 |

### M-001: A browser module escaped the page bundle

- **Area:** `app/page`
- **Symptom:** The page renders blank because the browser throws before its
  event listeners are registered, while Node tests still pass.
- **Cause:** A CommonJS import was emitted into a classic browser script,
  which has no `require` or module loader.
- **Rule:** Ship the page as one self-contained bundle and test the built
  artifact for `require`/`import` ([ADR-005](ADR.md#adr-005-the-page-ships-as-one-bundled-script),
  [quality.test.cjs](../app/test/quality.test.cjs)). Node checks alone do not
  validate the page.
