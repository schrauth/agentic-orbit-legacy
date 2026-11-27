# Decision Log

A concise record of decisions future work must preserve. Prune superseded
history and implementation detail; Git retains the full record.

## What belongs here

Record user decisions and cross-chat commitments that must not be silently
reversed. Durable architecture belongs in [ADR.md](ADR.md); routine fixes,
refactors and release notes do not belong here.

## Entry format

```markdown
- **D-NNN (YYYY-MM-DD):** Decision.
```

IDs are never reused; newest entries go last.

---

- **D-001 (2026-11-14):** Shell commands are classified by name, not side effects; wrappers such as
  `sudo`, `env` and `timeout` are transparent.
- **D-002 (2026-11-14):** Stations light only from matching event lines. Production hooks do
  not invent events; smoke scripts may use synthetic lines, isolated with
  `AGENTIC_ORBIT_EVENTS_FILE`.
- **D-003 (2026-11-14):** Model steps do not add route legs, which would otherwise pass through
  the Model station.
- **D-004 (2026-11-15):** Agent definitions were initially tracked in the repository; superseded by D-024.
- **D-010 (2026-11-16):** Plan-worthy work gets a plan in `.spec/plans/` before implementation.
  Mark tasks complete only after verification, record deviations, and put durable
  decisions in the ADR register.
- **D-013 (2026-11-17):** Multi-session support must isolate session state, derive merged and
  focused views, avoid claims that sessions ended, retain by recency and show
  unattributable context as shared. Implementation pending; see
  [ADR-009](ADR.md#adr-009-sessions-have-separate-state-and-derived-views) and the
  [multi-session plan](plans/multi-session-boards-plan.md).
- **D-014 (2026-11-17):** Session identity stays anonymous: hue, start time, model and last
  activity only. Add no typed names or new privacy surface without updating
  [PRIVACY.md](../PRIVACY.md) first.
- **D-019 (2026-11-22):** File Orbit was requested as a projection with LRU file orbits, fading
  action arcs, a global beacon ring, subagent moons and deterministic event-file
  replay. File identity stays a reduced tail; metadata uses a bounded array with
  estimated LOC, never full paths or content. Implementation pending; see
  [ADR-012](ADR.md#adr-012-file-orbit-is-a-second-projection-replay-is-deterministic) and
  [ADR-013](ADR.md#adr-013-file-identity-is-reduced-loc-is-a-producer-side-figure).
- **D-024 (2026-11-25):** Agent definitions under `.github/agents/` are local-only and ignored
  by Git; repository guidance must not depend on them. This reverses D-004;
  protecting local definitions remains a developer choice.
- **D-025 (2026-11-25):** The restarted repository uses version `0.4.0`, continuing the product's version sequence.
- **D-026 (2026-11-27):** A host restart must replay the current session from its last
  `sessionStart` before tailing, with replayed events applied at their own `ts`; and the
  now-line must name an active subagent when no call is open, with seats closed at the
  prompt and at the turn's end. See
  [ADR-016](ADR.md#adr-016-the-host-replays-the-current-session-before-tailing) and the
  [replay and now-line plan](plans/host-replay-nowline-plan.md).
- **D-027 (2026-11-27):** Subagent calls wear one collective set of spokes from the
  Agents panel to the stations, aggregated in `agentCounts`; the core's spokes keep the
  main loop's calls, and `counts` stays the station total. No per-agent spokes; the route
  stays the main loop's. See
  [ADR-017](ADR.md#adr-017-subagent-work-wears-the-agents-panels-spokes-aggregated) and the
  [aggregation plan](plans/agents-spoke-aggregation-plan.md).
- **D-028 (2026-11-27):** Wear belongs to the destination: one radial spoke per station
  from the core, as thick as the station's total `counts`; no per-origin wear counter and
  no static edge from the Agents station to a station. This reverses D-027. See
  [ADR-018](ADR.md#adr-018-wear-belongs-to-the-destination-the-map-has-one-origin) and the
  [revert plan](plans/agents-spoke-revert-plan.md).
