# The Agents panel wears the subagents' spokes

**Status:** Reversed by ADR-018 · [revert plan](agents-spoke-revert-plan.md)
**Decision:** [ADR-017](../ADR.md#adr-017-subagent-work-wears-the-agents-panels-spokes-aggregated) ·
[D-027](../DECISION_LOG.md)
**Scope:** `types/index.d.ts`, `app/board.ts`, `hooks/draw/scene.ts`, tests, `docs/usage.md`.
No event-schema, settings or privacy change; no per-agent spokes.

## Executive summary

The core's spokes wear from `board.counts`, which today counts every call at a
station, including a subagent's calls ([begin](../../app/board.ts)). A subagent's
call therefore thickens the core→station spoke, while its flight starts at its
planet ([scene.ts](../../hooks/draw/scene.ts)). The Agents panel is the crew's
collective origin, so it should carry the crew's share of the wear: one spoke set
from the Agents panel to the stations, aggregated over all subagents, and the
core's spokes keep the main loop's share. No spoke per agent, no per-agent
history.

## Design decisions

- **`agentCounts` is per station, not per agent.** `Board.agentCounts` holds the
  number of subagent calls per target station, summed over all agents. It carries
  no `agentId`, so it adds no identity beyond the anonymous ids already in the
  events file. `counts` stays the station's total (`counts >= agentCounts`).
- **Two origins, one destination.** The core→station spoke wears from
  `max(0, counts - agentCounts)`; the Agents→station spoke wears from
  `agentCounts`. Both use the same formula and colours as today
  (`log2(1 + n) / 7`, `c.spoke` base, station colour overlay).
- **The station stays total.** Its count label, glow, beat, alarm and clock hands
  keep using all entries and `counts`; only the static spokes split by origin.
- **One collective line, not one per planet.** The Agents→station spoke starts at
  the Agents station's edge and ends at the target station's edge. It is drawn
  after the eight core spokes, so the existing line order stays stable. The
  `agents` station's own subagent count would be a self-loop and is skipped.
- **The dynamic layer and the route do not change.** A subagent's beam/pulse still
  starts at its planet and returns there; `routeOf` still skips `from === 'agents'`,
  so the route remains the main loop's process.

## Phase 1: Contract and reducer

- [x] **Problem:** `Board` has no origin split, and `begin` increments only the
      total, so the drawing cannot tell a subagent's share from the main loop's.
  **Affected files:** [types/index.d.ts](../../types/index.d.ts),
  [app/board.ts](../../app/board.ts),
  [app/test/quality.test.cjs](../../app/test/quality.test.cjs)
  **Target state:**
  - `Board` gains `agentCounts?: Partial<Record<StationId, number>>`, documented as
    the subagents' calls per station, aggregated, while `counts` stays the total.
  - `emptyBoard()` returns `agentCounts: {}`.
  - `begin` increments `agentCounts[station]` when `entry.from === 'agents'` and the
    entry is counted; `counts` keeps its current increment. A reset clears both.
  - No change to `finish`, `finishAt`, `agentDone`, `sweepOpen`, `closeSeats` or the
    transitions beyond the spread that already preserves board fields.
  **Verification:**
  - Extend the board-transitions test: a main-loop `entryStarted` increments
    `counts` only; a `from: 'agents'` entry increments both; a `reset` clears
    `agentCounts`; a session reset does the same.
  - `cd app && npm run build && node --test test/quality.test.cjs`

## Phase 2: The collective spokes

- [x] **Problem:** The core spoke counts subagent calls, and there is no static
      line from the Agents panel to the stations.
  **Affected files:** [hooks/draw/scene.ts](../../hooks/draw/scene.ts),
  [app/test/quality.test.cjs](../../app/test/quality.test.cjs),
  [app/test/paths.test.cjs](../../app/test/paths.test.cjs)
  **Target state:**
  - In `drawMap`, the core spokes' `worn` uses
    `max(0, (board.counts[s.id] ?? 0) - (board.agentCounts?.[s.id] ?? 0))`.
  - After the eight core spokes, draw one line per station with
    `agentCounts[s.id] > 0`, except `agents`: from `edge(agentsAt, p, NODE + 4)`
    to `edge(p, agentsAt, NODE)`, with the same two-layer stroke and the same
    `worn` formula from `agentCounts[s.id]`. No line for a zero count.
  - The line sits under the nodes, route, beams and planets (it is appended to
    `body` before `drawn.under`), so it never covers a planet.
  - The dynamic beams/pulses/returns, the route and the station reactions are
    untouched.
  **Verification:**
  - Extend the "Agents uses one center" scene test: give the board
    `counts: { files: 1 }` and `agentCounts: { files: 1 }`; assert a line starts
    31 px from the Agents center on the way to Files and ends 27 px from the Files
    center, with `stroke-width="1.4"`; keep the existing core-spoke, beam, flight
    and route assertions (the eight core spokes stay the first eight `<line>`s).
  - Extend the `routeOf` test with a `from: 'agents'` row and assert it adds no
    stop.
  - `cd app && npm run build && node --test test/quality.test.cjs test/paths.test.cjs`

## Phase 3: Documentation

- [x] **Problem:** "Worn spokes" says only that a station's use thickens its spoke;
      it does not say which origin wears which line.
  **Affected files:** [docs/usage.md](../../docs/usage.md)
  **Target state:** In the "Worn spokes" section, state that the core's spokes
  count the main loop's calls, the Agents panel's spokes count every subagent's
  calls together, and a station's total is the sum. Do not touch the concurrently
  edited "Subagents" section.
  **Verification:** `rg -n "Agents panel|worn|spoke" docs/usage.md`

## Guard-rails

- Leave the concurrent working-tree changes untouched: `app/main.css`,
  `docs/app.md`, `.spec/MISTAKES.md`, `hooks/draw/geometry.ts`, the "Subagents"
  hunk in `docs/usage.md`, and the truncated
  `.spec/plans/agents-station-motion-plan.md`.
- No `any`, no `@ts-ignore`, no per-agent counts, no new event fields.
- No Git commands; the Version Control Agent commits when asked.
- Run `cd app && npm test` after both phases.
