# Architecture Decision Records

A concise register of durable decisions. Superseded entries keep only a status
marker where older records refer to them; Git retains the full history.

## Entry format

```markdown
### ADR-NNN: Title

**Status:** Accepted (optional note) | Superseded by ADR-NNN | Reversed

**Decision:** What we do.

**Rationale:** Why, briefly.
```

---

### ADR-001: The workspace hook is fail-safe

**Status:** Accepted

**Decision:** The observer always exits `0` within milliseconds and answers
`preToolUse` with valid allow JSON, even if the host is not running.

**Rationale:** Observation must never block the agent; failures may leave the map
still, but must not deny a tool call.

### ADR-002: Labels carry names, never content

**Status:** Accepted

**Decision:** The map shows names and figures only: file tails, address hosts,
command descriptions or names, and tool or skill names. It never shows command
lines, queries, prompts or written content; control characters are stripped.

**Rationale:** Names show where work went without exposing call inputs.

### ADR-003: Shared modules have strict boundaries

**Status:** Accepted

**Decision:** `hooks/` imports only `types/` and its own modules; `app/` may
import `hooks/`. The board and page stay independent of host and DOM state,
respectively; shared contracts live in `types/` and the hook event schema.

**Rationale:** Classification, drawing and wording remain reusable and testable,
while the page only renders a projection.

### ADR-004: The loopback proxy is the network exception

**Status:** Accepted

**Decision:** The optional, disabled-by-default proxy listens on `127.0.0.1`,
forwards requests to the configured base URL and reads token usage. The app
makes no other network requests.

**Rationale:** The context ring needs token counts unavailable to the observer.

### ADR-005: The page ships as one bundled script

**Status:** Accepted

**Decision:** The served page uses one self-contained script with no runtime
`require` or `import`.

**Rationale:** The browser page has no module loader; the bundle is checked by
[`quality.test.cjs`](../app/test/quality.test.cjs) (M-001).

### ADR-006: The standalone host mirrors the extension host

**Status:** Superseded by ADR-008

### ADR-007: Proxy telemetry is an event like any other

**Status:** Accepted

**Decision:** The proxy appends model name and prompt-token count as a
`modelStep` line to the shared, machine-local events file; hosts apply it
through `applyHookEvent`, not a separate path.

**Rationale:** One event stream keeps every view consistent and carries only
names and figures (ADR-002).

### ADR-008: The browser app is the product

**Status:** Accepted; the demo clause is superseded by ADR-014

**Decision:** `app/` is the product; the VS Code extension and `.vsix` are
retired. The app keeps the v1 event format, and Copilot is its shipped adapter.

**Rationale:** The browser host works without editor-specific packaging; host
differences belong at the adapter boundary (ADR-015).

### ADR-009: Sessions have separate state and derived views

**Status:** Accepted; implementation pending

**Decision:** The host keeps one state per session and derives merged and focused
views from it. It makes no claim that a session ended; retention ranks sessions
by activity, and unattributable context is shown as shared.

**Rationale:** Separate state prevents cross-session resets; without a session-end
event, recency is more honest than a live/ended label.

Plan: [multi-session-boards-plan.md](plans/multi-session-boards-plan.md).

### ADR-010: Guards block deliberately, opt-in only

**Status:** Superseded by ADR-011

### ADR-011: Guards are project-owned

**Status:** Accepted

**Decision:** The app ships no guard; project policy belongs to the project.
The map visualizes a refusal reported as `errorOccurred` with
`status: 'blocked'`. This repository's guards remain local under
`.github/hooks/`.

**Rationale:** Local policy is not a product default; the reusable behavior is
the names-only refusal visualization.

### ADR-012: File Orbit is a second projection; replay is deterministic

**Status:** Accepted; implementation pending

**Decision:** File Orbit is a pure projection of the same board, never a second
apply path. Replay rebuilds state from the events file at a cursor and uses event
timestamps for deterministic drawing.

**Rationale:** Shared state keeps views consistent; event-time replay avoids
depending on wall-clock timing.

### ADR-013: File identity is reduced; LOC is a producer-side figure

**Status:** Accepted; implementation pending

**Decision:** File Orbit identifies files by their last two path parts. The hook
may attach up to eight files and bounded line-count estimates, but never writes
full paths or content; its cache is mode `0600` and keyed by `sha1(path)`.

**Rationale:** Reduced identity and producer-side counts provide a useful size
cue without exposing file locations or contents (ADR-002).

### ADR-014: The browser demo is retired

**Status:** Accepted; supersedes ADR-008's demo clause

**Decision:** The `demo/` workshop and its CI job and documentation are removed.
The app remains the only product host; its tests cover shared `hooks/` modules.

**Rationale:** The demo added no product capability, and its typecheck duplicated
the app's.

### ADR-015: Host adapters are producer-side; the app stays host-blind

**Status:** Accepted

**Decision:** Each host lives in `app/adapters/<id>/`. The shared runtime owns
reduction, file writing, path resolution and fail-safe behavior; the adapter
supplies host-specific payload mapping, installation, defaults and response.
The app core never imports adapters, the classifier alone selects stations,
and the wire stays at `v: 1`.

**Rationale:** A static folder-and-registry seam keeps host-specific code
reviewable without duplicating privacy or fail-safe logic. The visible host
identity is its adapter label.

Amendment (2026-11-24): The adapter supplies the `preToolUse` response, which
the runtime writes before the event line while preserving its limits, file mode
and exit behavior.

### ADR-016: The host replays the current session before tailing

**Status:** Accepted

**Decision:** On start, the host replays the events file from the last
`sessionStart` line and then tails it. Replayed events are applied at their own
`ts`; live events keep the host's receive time. The now-line names an active
subagent seat when no call is open, and a prompt or the turn's end closes every
seat still active, so no subagent outlives its turn.

**Rationale:** Tail-from-end made a host restart indistinguishable from an idle
workspace: an open `task` and its subagent disappeared, and the now-line said
"Nothing is running" between the subagent's calls. Replaying the last session is
the state a continuously running host would hold, without persisting anything new
and without reading anything beyond the names-only events file. Event timestamps
keep entry ages and the trail honest across the restart. Closing seats at the
turn boundary keeps the new now-line truthful when a subagent is interrupted.

See [the replay and now-line plan](plans/host-replay-nowline-plan.md) and D-026.

### ADR-017: Subagent work wears the Agents panel's spokes, aggregated

**Status:** Superseded by ADR-018

### ADR-018: Wear belongs to the destination; the map has one origin

**Status:** Accepted; supersedes ADR-017

**Decision:** A station's wear is one radial spoke from the core, as thick as the
station's total call count (`counts`), whatever the origin. The board keeps no
per-origin wear counter. The Agents station carries its planets, their orbits,
their names and its own count, but no static edge to another station. The only
static line between two stations stays the route, bent by `leg()` and fading
after its hold.

**Rationale:** Geometry encodes the kind of connection, not who caused it. The
Agents station sits on the ring, so a line from it to another station is a chord,
not a spoke: it was the only straight station-to-station segment in the drawing,
and it contradicted the station's own label, which counts every call. It also
outlived the subagent that caused it, so an idle Agents station kept a permanent
edge. Who did the work is the flight from the planet; where the work went is the
spoke.

See [the revert plan](plans/agents-spoke-revert-plan.md) and D-028.
