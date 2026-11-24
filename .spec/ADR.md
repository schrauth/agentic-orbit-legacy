# Architecture Decision Records

A concise register of current, durable decisions. Merge, revise or remove
entries when that improves accuracy — Git keeps the edit history. Skip
routine implementation choices.

## Entry format

```markdown
### ADR-NNN: Title

**Status:** Accepted | Superseded by ADR-NNN | Reversed

**Decision:** One or two sentences — what we do, not how.

**Rationale:** Why, briefly. Include an alternative or consequence only
when it clarifies a real trade-off.
```

---

### ADR-001: The workspace hook is fail-safe

**Status:** Accepted

**Decision:** The installed hook always exits `0` within milliseconds and
answers `preToolUse` with a valid allow JSON, even when the extension is
not running.

**Rationale:** Observation must never block the agent. The hook is
decoupled from the extension: it only appends compact metadata lines to a
file in the OS temp folder, so any hook failure degrades to a still map,
never a blocked call.

### ADR-002: Labels carry names, never content

**Status:** Accepted

**Decision:** Every label on the map and in the feed holds a name only:
files keep the last two path parts, addresses keep the host alone, shell
commands keep the model's description or the command's name, searches and
memory calls keep the tool's name. Control characters are stripped. No
command lines, patterns, queries or written text are ever shown.

**Rationale:** The extension is handed full call inputs; showing any part
of that content would make the map a privacy hazard. Names are enough to
answer "where did the work go".

### ADR-003: hooks/ is a pure library with strict module boundaries

**Status:** Accepted

**Decision:** `hooks/` never imports from `app/` or any engine — it
imports `types/` and its own modules, and nothing else. `app/` may import
`hooks/`. The state module, [`app/board.ts`](../app/board.ts), imports
only `types/` and `hooks/`, never a host module (`server`, `http`, `cli`,
`proxy`, `hookWatcher`, `eventWriter`) and never the DOM. The page,
[`app/main.ts`](../app/main.ts), imports `hooks/` and `./render` and no
host module: it is handed a projection and draws it.

**Rationale:** The classification, drawing and wording logic must stay
testable and reusable outside the engine; the page must stay a renderer
that any host can share, with no way to reach the host's state.
Contracts live in [`types/index.d.ts`](../types/index.d.ts)
and the hook event schema, so cross-module changes go through the
Architect. The bundling half of this boundary is checked mechanically —
[`app/test/quality.test.cjs`](../app/test/quality.test.cjs) fails if the
page's bundle carries a `require`/`import` (M-001); the import direction
itself is a review rule with no automated check.

### ADR-004: The loopback proxy is the one network exception

**Status:** Accepted

**Decision:** The extension makes no network requests except the optional
loopback proxy, which listens on `127.0.0.1` only (default port `8317`,
disabled by default), forwards to `targetBaseUrl` unchanged and reads only
token usage from the stream.

**Rationale:** The context-window ring needs token counts the hooks cannot
provide. A strict loopback-only proxy keeps the no-network guarantee for
everything else.

### ADR-005: The webview ships as one bundled, module-free script

**Status:** Superseded by ADR-008 — its rule lives on in the app's served page bundle

**Decision:** The panel loads exactly one classic script,
`out/vscode-extension/src/webview/main.js`, built by bundling
`src/webview/main.ts` at compile time (the demo's esbuild pattern); the
shipped file must contain no `require` or `import`. Webview sources may
import shared modules such as `./render`, resolved by the bundler.

**Rationale:** The webview is a sandboxed browser page with no module
loader: `tsc`'s CommonJS output throws on its first line, the message
listener never registers and the panel stays blank (observed 2026-11-15
after the render split, see M-001). Bundling keeps `renderView` a shared
module for the demo while the extension ships a self-contained script.

### ADR-006: The standalone host mirrors the extension host

**Status:** Retired by ADR-008 — the mirrored extension no longer exists; the reuse rule it granted is now the app's own

**Decision:** A new top-level package `standalone/` shows the map outside
the VS Code extension, in a separate browser window, fed by the real hook
events. It reuses `hooks/`, `types/`, and the VS Code-free modules under
`vscode-extension/src/` (`hookWatcher`, `proxy`, `eventApplier`, `board`,
`classifyCopilot`, `webview/render`); it must not import any module that
imports `vscode`. The standalone host owns the board state, exactly as
the extension host does: one `ApplierState`, every hook event applied
through the shared `applyHookEvent`, proxy telemetry applied through
`transitionBoard`. The host publishes whole `Board` snapshots; the page
renders only and holds no event state — the same host/pane split the
webview keeps (ADR-005's spirit, in a plain browser). Transport is
Server-Sent Events over plain `http` on `127.0.0.1` only — no WebSocket,
no new runtime dependency; a reconnect receives the current snapshot and
is idempotent. `standalone/` ships nothing: like `demo/`, it is a
workshop package, never packaged into the `.vsix`, invisible to the
extension's build. Nothing in the shipped extension changes; its
VS Code-free modules merely gain a second consumer, and any change to
them must keep the extension's tests green.

**Rationale:** `hookWatcher`, `eventApplier` and `proxy` are already
VS Code-free; the demo already renders the real map in a browser. The
only missing piece is the seam between real events and a live page —
a second host, not a second engine.

**Consequences:** A third package to typecheck in CI; a second reader of
the events file (harmless: read-only tail); the page needs the server's
Setup once at connect, so the stream opens with a `setup` frame before
the first `board` frame.

---

### ADR-007: Proxy telemetry is an event like any other

**Status:** Accepted

**Decision:** What the loopback proxy measures — the model's name and a
request's prompt-token count — is appended to the shared, machine-local
events file as a `modelStep` line, and every consumer applies it through
the shared `applyHookEvent`. No host applies proxy telemetry directly;
hosts only append the line. `sessionStart` also sets `board.model` from
its `model` field, so the model's name shows before the first proxy
request.

**Rationale:** The events file is the one stream the map is drawn from;
telemetry was the only feed that bypassed it, which left the standalone
map without model pulses and the model's name. The new line carries names
and figures only (ADR-002), into the same temporary file the hook already
writes (ADR-001). Consequences: model steps inherit the watcher's ~40ms
debounce — the same latency every hook event already has — and the proxy
now appends this one figures-only line, where PRIVACY.md said it writes
nothing (corrected there); `proxy.ts` itself stays unchanged.

---

### ADR-008: The browser app is the product; the extension retires

**Status:** Accepted; its demo clause is superseded by ADR-014

**Decision:** The standalone host becomes the product package `app/`
(name `agentic-orbit`); the VS Code extension is retired and deleted
with its settings surface and `.vsix`. Its VS-Code-free core modules
(`hookWatcher`, `eventApplier`, `eventWriter`, `proxy`, `board`,
`classifyCopilot`, `hookManifest`, `render`) and the hook script move
into the app, contents unchanged. The wire contract — the `v: 1` JSONL
event lines, the `Board` type, telemetry-as-event — is frozen. The demo
stayed a workshop package until ADR-014 retired it; the producer side
stays Copilot's hook manifest.

**Rationale:** The app already runs the full pipeline outside VS Code,
and the core was VS Code-free by design (ADR-006's list); dropping the
extension is subtraction plus a move, not a rebuild. Multi-host event
adapters remain a separate future effort; the JSONL contract stays so
one can be added without a v2.

### ADR-009: One board per session; views are projections; retention, not lifecycle

**Status:** Accepted

**Decision:** The host keeps one `ApplierState` per hook session id
(events without one share an implicit bucket); the merged workspace
view is derived from those states by a pure projection, and the focused
view shows one session's board — never a second apply path. The page
switches the host-wide view at runtime; no session end is ever claimed:
sessions are ranked by recency and evicted by a retention window, and
proxy-measured context that cannot be attributed to exactly one open
turn is drawn as shared, never guessed.

**Rationale:** Every concurrent-session defect of the one-board design
(cross-session resets, sweeps, parked-name collisions, one shared
context) comes from shared mutable state, not from the view; demuxing
fixes them by construction, and two projections over the same states
stay consistent by definition. Sessions have no end event, so the UI
must not claim one — recency ranking is the honest shape, bounded by
host restart as today. Plan: `.spec/plans/multi-session-boards-plan.md`.

### ADR-010: Guards block deliberately, opt-in only

**Status:** Superseded by ADR-011

**Decision:** Two opt-in workspace guards — the agent-definitions guard and the Git-monopoly guard — deny a tool call when an explicit project rule matches. They are installed only with `--install-hooks <dir> --guard`, answer allow in doubt, catch their own faults, always exit `0` within milliseconds, and report a denial as one names-only `errorOccurred` line with `status: 'blocked'`. The observer hook keeps ADR-001's unconditional fail-safe.

**Rationale:** The guards enforce rules the repository already documents (D-004's change protection and the Version Control Agent's Git monopoly). Copilot counts a crashed command hook as a denial — the inverse of the observer's fail-safe — so the guard fails open on anything but an explicit rule match. A timeout falls through to the normal permission flow; only a rule match denies. The Hooks station lights from a real event, so D-002 stays true.

### ADR-011: Guards are project-owned; the app only draws the refusal

**Status:** Accepted

**Decision:** The repository ships no guard engine and no guard rules. It keeps only the visualization contract: an `errorOccurred` line with `status: 'blocked'` closes the open call at the Hooks station (or lands there alone), fault-counted and alarm-drawn. Policy hooks belong to the project and are installed there; this repository's own guards stay local and untracked under `.github/hooks/`.

**Rationale:** The two guards encoded this repository's rules, not the product's. Shipping them invited foreign projects to install rules they do not need and put project-specific policy in the app's source. The visualization is the reusable part; a project can write its own `preToolUse` guard and report a denial through the same names-only line.

### ADR-012: File Orbit is a second projection; replay is host-side and deterministic

**Status:** Accepted

**Decision:** The File Orbit view is a pure projection of the same `Board` the
stations view draws — one apply path, two projections — and both tabs are fed by
the same SSE stream. Replay is host-side over the events file: a separate
`ApplierState` is rebuilt from events at or before a cursor, `clock` frames carry
mode, cursor, rate, speed and epoch, and the live state keeps applying but stays
unpublished until `exit`. Every orbit angle, arc span, alpha and radius is a pure
function of `(board, now, setup, paused)`; presentation caches only smooth
drawing and are cleared on an epoch change.

**Rationale:** A second apply path would let the tabs disagree and make replay
untestable. The product had no replay mode — only the demo's fake clock could
rewind (since retired, ADR-014) — while the File Orbit specification assumes
one, so replay is added once, host-side, where the events file already is.
Determinism comes from using event timestamps rather than wall-clock time and
from clearing presentation state on a seek. Plan:
`.spec/plans/file-orbit-view-plan.md`.

### ADR-013: A file's identity is its reduced tail; LOC is a producer-side figure

**Status:** Accepted

**Decision:** A file's map identity is the last two path parts the hook already
writes (`tail`). A call may carry up to eight such files in `HookEvent.files`,
each with an optional line count (`loc`) and an `locEstimated` flag. The hook is
the only component that sees the full path, and it never writes it: it reads only
files inside the workspace, bounded in size, counts newlines or estimates from
the file size, and caches the result in a mode-`0600` temp file keyed by
`sha1(path)` — no path and no content. The app and the page receive tails and
figures only.

**Rationale:** File Orbit needs a stable key and a size cue without weakening
ADR-002. A full path would be a privacy regression and a directory-dependent
identity; the tail is the name the map already uses. LOC is a figure, not
content, and the producer is the only place the full path exists. Consequences:
two files with the same tail merge into one planet; a path outside the workspace
keeps its tail but gets no LOC; search results and patch bodies are never read,
so a search hit cannot become a planet. Plan:
`.spec/plans/file-orbit-view-plan.md`.

### ADR-014: The browser demo is retired

**Status:** Accepted — supersedes ADR-008's demo clause

**Decision:** The browser workshop `demo/` is removed entirely: the package
(`demo/`, including its bundle and scenarios), its typecheck job in CI, the
demo documentation and the demo test reference go with it. The app stays the
only host. Nothing in the product behavior, the event wire contract or the
shared contracts changes; the app's own typecheck keeps covering the shared
`hooks/` modules.

**Rationale:** The demo was never part of the app package and had no
product role: its typecheck duplicated the app's typecheck, and its
scenarios were no tests. The shared drawing code stays covered through
`hooks/` and the app's tests; only ADR-008's "the demo stays a workshop
package" is withdrawn.

### ADR-015: Host adapters are a producer-side folder per host; the app stays host-blind

**Status:** Accepted

**Decision:** Every agent host is ported as one folder under
`app/adapters/<id>/`, holding its lifecycle map, its payload reduction
(`read`), its installer and its setup defaults; a static registry and the
one selector `--agent <id>` choose it. A shared runtime owns what a port
must not re-implement: the names-only reduction, the line writer,
allow-first, exit `0` and the events-file path. The app's core modules
(`server`, `http`, `board`, `render`, `main`, `eventApplier`, `proxy`,
`hookWatcher`) never import an adapter; only `cli.ts` composes. The
classifier remains the one place that decides a station. The wire stays
`v: 1`; no field is added for a port. The only user-visible host fact is
the agent's name (`label`), shown at startup and as the map's core label
without a config file.

**Rationale:** The port was already documented as a contract
([docs/other-hosts.md](../docs/other-hosts.md)), but its mechanics were
spread over the installer, the manifest, the observer script, the
classifier and two defaults, so each port re-derived them and could
silently weaken ADR-001 or ADR-002. A folder makes the boundary visible
and reviewable ("a port is a folder"); a shared runtime keeps privacy and
fail-safety in one audited place. A static registry avoids plugin
machinery, and one selector avoids a flag per host. Plan:
`.spec/plans/host-adapter-seam-plan.md`.

**Consequences:** The Copilot observer becomes a generated bundle of its
adapter, so the reduction exists once; a host without `callId`/`agentId`
still degrades to starts-only, as documented; a host fact outside the
adapter contract is a review finding, not a configuration option.

**Amendment (2026-11-24, plan `.spec/plans/adapter-seam-closeout-plan.md`):**
The host's `preToolUse` answer is adapter data, not a shared-runtime
constant. `Adapter.response(event, line)` returns the string the runtime
writes before the line; the shared runtime keeps the order, the caps,
mode `0600` and `exit 0`. This keeps ADR-001's fail-safe while letting a
port answer its own host without editing `app/adapters/shared/runHook.ts`.
