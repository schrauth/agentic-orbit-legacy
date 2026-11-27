# The wear returns to the one origin

**Status:** Implemented (2026-11-27)
**Decision:** [ADR-018](../ADR.md#adr-018-wear-belongs-to-the-destination-the-map-has-one-origin) ·
[D-028](../DECISION_LOG.md)
**Scope:** `types/index.d.ts`, `app/board.ts`, `hooks/draw/scene.ts`, `app/test/quality.test.cjs`,
`docs/usage.md`, and the status of the superseded aggregation plan.
No event-schema or settings change; no new drawing primitive.

## Executive summary

D-027 split the wear by origin: the core's spokes wear from
`counts - agentCounts`, and the Agents panel draws one straight line per station
from `agentCounts` ([scene.ts](../../hooks/draw/scene.ts)). The Agents station sits
on the ring, not in the centre, so that line is a chord: the only straight
station-to-station segment in the drawing, permanent for the session, and gone
only at the next `sessionStart`. It contradicts the station's own label, which
counts every call, and it outlives the subagent that caused it.

The map already answers two different questions with two different layers: the
flight from a planet says *who* did the work, and the radial spoke says *where*
the work went. D-027 moved the second answer onto a container station. ADR-018
puts it back: one hub, one spoke per station, thickness from the station's total.

## Design decisions

- **Wear belongs to the destination.** A spoke's thickness is the station's total
  `counts`, main loop and crew together. The station's label, glow, beat, clock
  hands and faults already use the same total; the spoke becomes consistent with
  them again.
- **One origin.** There is exactly one hub, the core. The Agents station keeps its
  planets, their orbits, their names and its own count (the launches), but no
  static edge to another station.
- **The actor stays in the live layer.** A subagent's call still flies from its
  planet to the station and back ([scene.ts](../../hooks/draw/scene.ts)); nothing
  about flights, beams, returns, seats or planets changes.
- **The route is untouched.** Station-to-station lines remain the route only:
  bent by `leg()`, fading after `TRAIL_HOLD_MS + TRAIL_FADE_MS`.
- **The counter goes.** `agentCounts` has no remaining consumer once the drawing
  and the docs stop reading it. Keeping a dead per-origin counter would invite the
  same mistake again.

## Phase 1: The board forgets the origin

- [x] **Problem:** `Board.agentCounts` exists only to feed the chord, and `begin`
      maintains it beside `counts`.
  **Affected files:** [types/index.d.ts](../../types/index.d.ts),
  [app/board.ts](../../app/board.ts),
  [app/test/quality.test.cjs](../../app/test/quality.test.cjs)
  **Target state:**
  - `Board` has no `agentCounts` field; `emptyBoard()` returns
    `{ entries: [], counts: {} }`.
  - `begin` increments `counts` for every counted call, whoever its origin, and
    touches nothing else.
  - The board-transitions test asserts that a crew entry raises `counts` to 2 and
    that no per-origin counter exists, and that `reset` and `emptyBoard()` leave
    `counts` empty.
  **Verification:**
  - `cd app && npm run typecheck && node --test test/quality.test.cjs`
  - `rg -n "agentCounts" types app hooks docs` returns nothing.

## Phase 2: The drawing returns to one spoke set

- [x] **Problem:** The core's Files spoke hides the crew's share, and a second
      loop draws permanent chords from the Agents station to every station a
      subagent called.
  **Affected files:** [hooks/draw/scene.ts](../../hooks/draw/scene.ts),
  [app/test/quality.test.cjs](../../app/test/quality.test.cjs)
  **Target state:**
  - The core spokes' `worn` is `min(1, log2(1 + (counts[s.id] ?? 0)) / 7)`, with
    no subtraction.
  - The whole crew-spoke loop is deleted: no `<line>` starts at the Agents
    station. The eight core spokes stay the first eight `<line>` elements, so the
    drawing order below them is unchanged.
  - Beams, flights, returns, planets, orbits, the route and the station reactions
    are untouched.
  **Verification:**
  - Extend the scene test: with `counts: { files: 2 }` (one main-loop call, one
    crew call) the core Files spoke carries `stroke-width="1.6"`
    (`1 + 2.6 · log2(3)/7 = 1.59`), and no line begins 31 px from the Agents
    centre. The existing core-spoke, beam, flight and route assertions stay.
  - `cd app && npm run build && node --test test/quality.test.cjs test/paths.test.cjs`

## Phase 3: Documentation and the superseded plan

- [x] **Problem:** "Worn spokes" still describes the origin split, and the
      aggregation plan still claims "Ready for implementation".
  **Affected files:** [docs/usage.md](../../docs/usage.md),
  [agents-spoke-aggregation-plan.md](agents-spoke-aggregation-plan.md)
  **Target state:**
  - "Worn spokes" states that a spoke grows thicker and brighter the more its
    station is used, counting every call at that station; the origin split and the
    Agents panel's spokes are gone. Do not touch the concurrently edited
    "Subagents" section.
  - The aggregation plan's status line reads `**Status:** Reversed by ADR-018`
    with a link to this plan.
  **Verification:**
  - `rg -n "Agents panel|origin|worn|spoke" docs/usage.md` shows no origin split.
  - The aggregation plan's first lines name the reversal.

## Deviations

- The plan first named `stroke-width="1.4"` for `counts: { files: 2 }`; the formula
  yields `1.59`, so the test asserts `1.6`. The formula stayed, the number was wrong.
- A worn spoke emits a base line plus a coloured overlay, so the scene test cannot
  index the ten core spokes as `lines[0..9]`. It filters the base spoke lines
  (`stroke-linecap="round"`, no `opacity`) in document order instead; the spokes
  still come first in the drawing.

## Guard-rails

- Leave the concurrent working-tree changes untouched: `app/main.css`,
  `docs/app.md`, `.spec/MISTAKES.md`, `hooks/draw/geometry.ts`, the "Subagents"
  hunk in `docs/usage.md`, and the truncated
  `.spec/plans/agents-station-motion-plan.md`.
- No `any`, no `@ts-ignore`, no new event fields, no new drawing primitive.
- The station's own reactions keep using `counts` and all entries; do not touch
  them.
- No Git commands; the Version Control Agent commits when asked.
- Run `cd app && npm test` after both code phases.
