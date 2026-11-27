# Host replay and a subagent-aware now-line

**Status:** Ready for implementation
**Decision:** [ADR-016](../ADR.md#adr-016-the-host-replays-the-current-session-before-tailing) ·
[D-026](../DECISION_LOG.md)
**Scope:** `app/hookWatcher.ts`, `app/server.ts`, `hooks/feed.ts`, `app/board.ts`, tests, docs.
No event schema, settings or privacy surface changes.

## Executive summary

A host restart starts [watchEvents](../../app/hookWatcher.ts) at the end of the events
file, so every open call, subagent seat, count, fault and the context ring is lost. When
the restart lands between a subagent's calls, the now-line falls back to "Nothing is
running" even though the subagent is working. Two changes fix that:

1. **Replay the current session at host start.** The host reads the events file from the
   last `sessionStart` line, applies those events at their own `ts`, and then tails the
   file from where the replay stopped. The board a restarted host publishes is the board a
   continuously running host would have had.
2. **Name an active subagent in the now-line.** When no call is open, an active subagent
   seat speaks before the thinking/idle fallback. A prompt or the turn's end closes any
   seat still open, so an interrupted subagent cannot claim work forever.

## Design decisions

- **Replay cursor.** The byte offset of the line start of the **last `sessionStart`** in
  the file; `0` when there is none. `sessionStart` resets the board, so replaying from the
  last one is exactly the state a live host would hold. The raw field sequence
  `"event":"sessionStart"` cannot appear inside an escaped JSON string, so a plain
  `lastIndexOf` is safe.
- **Replay time.** Replayed events use `e.ts` when present, `Date.now()` otherwise. Live
  events keep `Date.now()` (the host's receive time, as today). This keeps entry ages,
  trail hold and fade honest across the restart, and follows
  [ADR-012](../ADR.md#adr-012-file-orbit-is-a-second-projection-replay-is-deterministic).
- **One apply path.** `watchEvents` hands `onEvent(event, at)`; `serveCore` applies both
  replayed and live events with `at`. No second reducer, no replay flag on the board.
- **Synchronous first read.** The replay runs inside `watchEvents` before it returns, so
  the first published snapshot already holds the replayed board. Bytes appended during the
  replay are read by the next tail read; an unfinished last line stays in `carry` exactly
  as it does live.
- **Now-line precedence:** an open call > an active subagent > thinking > idle.
  An active subagent is a seat in `board.agents` with `goneAt === undefined`; the newest
  one is named (`name`, else `t.subagent`), with `t.andMore(active - 1)` for the rest.
  `nowParts` and `describeNow` share one helper so the two lines cannot drift.
- **Seats cannot outlive their turn.** `transitionBoard` closes every still-active seat
  (`goneAt = now`) on `prompt` and on `turnFinished`, the same way it already settles open
  `from: 'core'` calls. A finished seat then holds and fades like any other; an interrupted
  subagent stops claiming work at the next prompt at the latest.
- **No new surface.** The replay reads the same names-only file. No settings, no event
  fields, no paths or content.

## Phase 1: Replay the current session at host start

- [x] **Problem:** `watchEvents` sets `offset = size` and never reads what is already in
      the file. A restarted host publishes an empty board and the now-line says nothing is
      running while a task and its subagent are still open.
  **Affected files:** [app/hookWatcher.ts](../../app/hookWatcher.ts),
  [app/server.ts](../../app/server.ts),
  [app/test/server.test.cjs](../../app/test/server.test.cjs)
  **Target state:**
  - `watchEvents(file, onEvent)` takes `onEvent(e: HookEvent, at: number)`.
  - It computes the cursor (last `sessionStart` line start, else `0`), reads the bytes from
    the cursor to the current size, parses the whole lines, and calls `onEvent(e, e.ts ??
    Date.now())` for each. The unfinished tail goes into `carry`; `offset` becomes the
    current size.
  - The tail loop is unchanged in behavior: live events call `onEvent(e, Date.now())`.
  - A missing or unreadable file leaves the cursor at `0` and the tail starts empty; a
    truncated file still resets `offset` and `carry` as today.
  - `serveCore` applies `onEvent(event, at)` with `applyHookEvent(..., at)`; the initial
    `core.board()` call therefore returns the replayed board.
  - Keep the `MAX_CARRY` guard.
  **Verification:**
  - New test in `app/test/server.test.cjs`: write two sessions to a temp file, the last one
    with `sessionStart` → `userPromptSubmitted` → a main `task` `preToolUse` → a subagent
    `preToolUse`/`postToolUse`; `serveCore` on that file returns the last model, the open
    task at its event time (`startedAt === ts`), the subagent seat named from the parked
    description, and none of the first session's files. Append a live `postToolUse` and see
    the task settle.
  - Update the existing tail test's comment: the core replays the file, then tails.
  - `cd app && npm run build && node --test test/server.test.cjs`

## Phase 2: Name an active subagent in the now-line

- [x] **Problem:** `nowParts`/`describeNow` only look at running entries and `isThinking`;
      a subagent between calls has no running entry, so the line says "Nothing is running".
  **Affected files:** [hooks/feed.ts](../../hooks/feed.ts),
  [app/board.ts](../../app/board.ts),
  [app/test/paths.test.cjs](../../app/test/paths.test.cjs)
  **Target state:**
  - `app/board.ts`: a `closeSeats(board, now)` helper sets `goneAt = now` on every seat
    without one; the `prompt` and `turnFinished` transitions return its result. `agentDone`
    stays as it is.
  - `hooks/feed.ts`: one helper returns the newest active seat and the count of the others;
    both `nowParts` and `describeNow` use it after the running entry and before
    `isThinking`.
  - Labels: `Agents: <name>` / `Agents: subagent`, plus `t.andMore(n)` when more are active.
    The context/model figures in `nowParts` stay as they are.
  **Verification:**
  - Extend the now-line test in `app/test/paths.test.cjs`:
    - a subagent call and its end leave a seat; `nowParts` says `Agents: subagent` and
      `describeNow` carries the model;
    - a second active seat yields `and 1 more`;
    - `agentStop` for one leaves the other named;
    - a new `userPromptSubmitted` closes the last seat and the line returns to thinking.
  - Add a named-seat case (park a `task` description, claim it with a child call, close the
    launch) and a seat-closing case on `turnFinished`.
  - `cd app && npm run build && node --test test/paths.test.cjs`

## Phase 3: Docs and memory

- [x] **Problem:** The docs and the multi-session plan still say a host restart starts at
      the file's end and wipes state; the now-line docs only mention calls and thinking.
  **Affected files:** [docs/app.md](../../docs/app.md),
  [docs/usage.md](../../docs/usage.md),
  [.spec/ADR.md](../ADR.md), [.spec/DECISION_LOG.md](../DECISION_LOG.md),
  [.spec/plans/multi-session-boards-plan.md](multi-session-boards-plan.md)
  **Target state:**
  - `docs/app.md`: the restart sentence says the host replays the current session from its
    last start and then tails the file.
  - `docs/usage.md`: the now-line section names an active subagent before thinking/idle.
  - ADR-016 records the replay cursor, replay time and seat-closing rule.
  - D-026 records the decision and points at this plan and ADR-016.
  - The multi-session plan's "Host restart already wipes state" premise and its retention
    clause get a dated note: replay preserves the current session; the plan's session demux
    still applies.
  **Verification:** `rg -n "file's end|wipes state|Nothing is running" docs .spec/plans`

## Guard-rails

- Leave the uncommitted agents-motion work untouched (`app/agentsMotion.ts`, the motion
  plan and the 17 modified files).
- No `any` casts and no `@ts-ignore`.
- No Git commands; the Version Control Agent commits when asked.
- Run `cd app && npm run typecheck && npm test` after both phases.
