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
| `app/page` | Browser page, its entry point and served bundle | M-001, M-002 |
| `hooks/draw` | SVG drawing modules and their SMIL animations | M-003 |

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

### M-002: A long log label widened the whole page

- **Area:** `app/page`
- **Symptom:** One long label in the call log made the log panel grow past its
  designed width and pushed the map aside; the page gained a horizontal
  scrollbar.
- **Cause:** `#feedwrap` is a flex item with a fixed flex-basis
  (`flex: 0 0 <width>px`) but no `min-width: 0`, so its automatic minimum size
  was the min-content width of the nowrap label. A nowrap label reports its
  full text as min-content, and `min-width: 0` on the label alone cannot
  shrink that chain.
- **Rule:** Every flex item that carries host-derived text sets `min-width: 0`,
  and a log label wraps (`white-space: normal`, `overflow-wrap: anywhere`)
  instead of reaching for width. A panel's width is a design constant
  (currently 480 px), never a function of its content; check with a long-token
  probe in a headless browser.

### M-003: A redrawn SMIL element painted at full strength mid-fade

- **Area:** `hooks/draw`
- **Symptom:** A route leg — the curved trail line — sometimes flashed bright again
  while fading out. It only appeared while the map was being replaced often, such
  as during a planet's glide or a board event.
- **Cause:** `trail()` wrote the leg's full design opacity as the static `opacity`
  attribute and began the fade animation in the past. The page replaces the whole
  SVG (`map.innerHTML`) on every redraw, so the new path painted at that static
  value for the frame before SMIL applied the mid-fade value. `effects.ts` had
  already solved this with `fadeAt()`; `trail()` had not adopted it.
- **Rule:** An element that carries an SMIL fade writes the value the fade has
  reached into both its static attribute and the animation's first value
  (`fadeAt`), never the design strength — a redraw continues an animation instead
  of restarting it. This holds for every redrawn, animated attribute, including
  the endpoint dot and the dash-draw offset.
