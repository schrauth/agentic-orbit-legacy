# Host adapter seam

> **Follow-up:** the host's `preToolUse` answer is now `Adapter.response`, written by the
> shared runtime, not a shared-runtime constant. See
> [adapter-seam-closeout-plan.md](adapter-seam-closeout-plan.md).

## Executive summary

The port to another agent host is documented but not shaped. The wire
contract is frozen at `v: 1` ([types/index.d.ts](../../types/index.d.ts),
[docs/hooks.md](../../docs/hooks.md)) and the app's core is host-blind
([app/server.ts](../../app/server.ts), [app/board.ts](../../app/board.ts),
[app/main.ts](../../app/main.ts)), but the only producer is the hand-written
Copilot observer [app/res/agentic-orbit-hook.js](../../app/res/agentic-orbit-hook.js),
installed from [app/cli.ts](../../app/cli.ts) with the manifest in
[app/hookManifest.ts](../../app/hookManifest.ts).

Host knowledge is therefore spread over five places:

| Fact | Lives today in |
| --- | --- |
| Where hooks are installed | `installHooksInto` in [app/cli.ts](../../app/cli.ts) |
| The host's hook manifest | [app/hookManifest.ts](../../app/hookManifest.ts) |
| Payload field names and reduction | [app/res/agentic-orbit-hook.js](../../app/res/agentic-orbit-hook.js) |
| Tool spellings | [app/classifyCopilot.ts](../../app/classifyCopilot.ts) |
| Defaults for the map | `coreName: 'COPILOT'` in [hooks/setup.ts](../../hooks/setup.ts), `memoryServers: ['memory']` in [app/cli.ts](../../app/cli.ts) |

[docs/other-hosts.md](../../docs/other-hosts.md) describes the port in prose,
so every port re-derives the same mechanics and can silently weaken
ADR-001 (fail-safe) or ADR-002 (names only).

This plan gives the documented contract a code shape: **one folder per host
under `app/adapters/`**, a shared runtime that owns everything a port must not
re-implement (reduction, line writing, allow-first, exit 0, events-file
resolution), a static registry, and a conformance suite every adapter passes.
Copilot becomes the first folder with no behavior change. The app's core stays
host-blind, the classifier stays the one station authority, and the wire format
stays `v: 1`.

The user surface stays small: two commands, one line of output, and one visible
word — the agent's name. No user meets "adapter", "producer" or "wire format".

**Definition of done**

- Copilot is one folder; removing that folder breaks nothing but Copilot.
- A second, test-only adapter with a different payload shape passes the same
  suite without a change to `server`, `http`, `board`, `render` or `main`.
- `--install-hooks` keeps working; `init` is an alias; the startup line names
  the agent; the map's core label follows the agent without a config file.
- `cd app && npm test` and the smoke script pass; docs and records match.

## Ground this plan builds on

- **Wire frozen.** `HookEvent` in [types/index.d.ts](../../types/index.d.ts)
  and the tables in [docs/hooks.md](../../docs/hooks.md); ADR-008.
- **Fail-safe observer.** ADR-001: allow JSON before any work, always exit `0`,
  250 ms stdin wait and a 1 MB cap in the current script.
- **Names only.** ADR-002 and [PRIVACY.md](../../PRIVACY.md): `tail`,
  `hostOf`, `firstWord`, control characters stripped, mode `0600`.
- **Module boundaries.** ADR-003: `hooks/` is a pure library; the page and the
  board never reach a host module. This plan adds the mirror rule for adapters.
- **Existing pins.** Three spawn tests in
  [app/test/paths.test.cjs](../../app/test/paths.test.cjs) (skill name, file
  tail and URL host, non-host), the manifest test in
  [app/test/quality.test.cjs](../../app/test/quality.test.cjs) and the
  installer test in [app/test/server.test.cjs](../../app/test/server.test.cjs).
  The plan extends these, it does not replace them.
- **Build.** [app/package.json](../../app/package.json) bundles `cli.ts` and
  `main.ts` with esbuild and copies the observer into `out/res/`. The bundle
  keeps `require` for Node builtins only; the page bundle must stay free of
  `require` (M-001).

## Design decisions

1. **Adapters live in `app/adapters/`, one folder per host, not a package.**
   The app package is the only package with a build and a typecheck; a
   top-level `adapters/` would need a second `package.json`/`tsconfig.json`,
   which contradicts "a folder, not a package". The boundary is enforced by
   imports, not by location.
2. **The shared runtime owns the invariants.** `runHook(adapter)` reads stdin,
   answers allow before anything else, always exits `0`, resolves the events
   file, reduces and appends one line (`0600`). An adapter supplies `read` and
   its host facts; it never writes the file itself.
3. **Reduction lives in one place.** `shared/reduce.ts` is the one
   implementation of `id`, `name`, `firstWord`, `tail` and `hostOf`. It
   deliberately ports the observer's original semantics — control characters
   stripped, the last two path parts, a host without login, port, path or query
   — rather than calling `hostOf`/`clean` from
   [hooks/classify.ts](../../hooks/classify.ts), whose variants differ on the
   deprecated full `filePath`/`url` fields and on the ellipsis. A port never
   writes its own reduction; changing the shared one is a privacy decision.
4. **The adapter carries the host facts to the surface:** `label` (the visible
   name), `markers` (detection), `events` (host lifecycle → wire event),
   `install` (the host's own files) and `setupDefaults` (core label, memory
   servers). No other host fact may reach `hooks/`, `app/server.ts` or the page.
5. **Static registry, one selector.** `--agent <id>` is the only way to pick a
   host. Detection uses `markers`: exactly one match wins; no match falls back
   to Copilot while it is the only shipped adapter, and the output says so;
   several matches are refused with the labels listed, never guessed.
6. **The classifier stays the one place for station logic.** Adapters do not
   classify and never return a station. Host tool names go into the classifier
   with a test. The module is renamed to `classifyTool.ts` (no logic change) so
   the shared path does not carry one host's name.
7. **No speculative fields.** No `sidecar` in the adapter contract until a real
   sidecar host is ported; an out-of-tree producer can use `--events-file`
   today. No new `HookEvent` field in this plan.
8. **The user surface stays two commands.** `--install-hooks <dir>` keeps its
   meaning; `init <dir>` is an alias. The watch command is unchanged. No flag
   per host, no format vocabulary in help, errors or the startup line.

## Contract sketch

The Builder implements this shape in `app/adapters/contract.ts`; the plan pins
the responsibilities, not the exact formatting.

```ts
export type WireEvent =
  | 'sessionStart' | 'userPromptSubmitted' | 'preToolUse' | 'postToolUse'
  | 'errorOccurred' | 'agentStop' | 'modelStep'

export type Reduce = {
  id(value: unknown, max?: number): string        // short id, control characters stripped
  name(value: unknown, max?: number): string      // a label, never content
  firstWord(command: unknown): string             // the command's name only
  tail(path: unknown): string                     // last two path parts only
  hostOf(url: unknown): string                    // the host only
}

export type InstalledFile =
  | { path: string; text: string }                // relative to the project root
  | { path: string; hook: true }                  // this adapter's built hook bundle

export type Adapter = {
  id: string
  label: string                                   // "GitHub Copilot", never an internal id
  markers: readonly string[]                      // project files that say the host is used here
  events: Readonly<Record<string, WireEvent>>     // host lifecycle → wire event
  read(payload: unknown, event: string, reduce: Reduce): HookEvent | undefined
  install?(hookPath: string): InstalledFile[]     // where the host loads hooks
  setupDefaults?: { coreName?: string; memoryServers?: readonly string[] }
}
```

`read` is pure: no I/O, no clock beyond `ts`, no throwing. An empty or unknown
field is omitted, never filled with a guess.

## Phases

### Phase 0 — Safety net and contract (no behavior change)

- [x] **Task 0.1: Pin the observer's current contract**

  **Problem:** The existing spawn tests pin skill, tail and URL reduction, but
  not allow-first on a broken payload, exit `0` on garbage, the line's key set
  or the `0600` mode. A refactor could weaken them without a test turning red.

  **Affected files:** `app/test/observer.test.cjs` (new; picked up by the
  existing `node --test test/*.test.cjs` glob).

  **Target state:** Spawn `app/res/agentic-orbit-hook.js` with: empty stdin;
  non-JSON; a JSON array; a payload above 1 MB; a `preToolUse` carrying a full
  path, a URL with query and a command with arguments. Assert: allow JSON on
  `preToolUse`, exit `0` in every case, no line for garbage, exactly one line
  otherwise, keys a subset of the line's whitelist, mode `0600`, and no content
  in the raw line.

  **Verification:** `cd app && npm test` passes on the unmodified script;
  removing `allowJson()` from the script fails the new test.

- [x] **Task 0.2: Add the adapter contract and the shared runtime**

  **Problem:** There is no code-level contract to implement, and the invariants
  live only in one script.

  **Affected files:** `app/adapters/contract.ts`,
  `app/adapters/shared/reduce.ts`, `app/adapters/shared/runHook.ts` (all new);
  `app/tsconfig.json` (its `include` lists only top-level `*.ts`, so
  `"adapters"` must be added); `app/test-entry.ts` (exports for the CJS tests);
  `app/test/adapters.test.cjs` (new).

  **Target state:** The types from the contract sketch; `runHook` preserves the
  current ordering and caps (allow first, 250 ms, 1 MB, append `0600`, exit
  `0`); `reduce` is pure and ports the observer's reduction (not
`hooks/classify.ts`, whose edge cases differ). Unit tests cover `tail`,
  `firstWord`, `hostOf`, control characters and empty input.

  **Verification:** `cd app && npm run typecheck`; a deliberate type error in an
  adapter file fails the typecheck (proving the include); the new unit tests
  pass; no production consumer imports the modules yet.

- [x] **Task 0.3: Enforce the import boundary**

  **Problem:** Nothing stops the core from importing an adapter, or an adapter
  from reaching into the host.

  **Affected files:** `app/test/boundaries.test.cjs` (new).

  **Target state:** A source scan asserts: `app/adapters/**` imports no module
  from `app/` except `types/` and `hooks/`; `server`, `http`, `board`, `render`,
  `main`, `eventApplier`, `proxy` and `hookWatcher` import nothing from
  `adapters/`; only `cli.ts` and `test-entry.ts` may.

  **Verification:** The test passes; a temporary import in `server.ts` fails
  it.

### Phase 1 — Copilot becomes the first folder

- [x] **Task 1.1: Move the manifest and the wire-event list**

  **Problem:** The wire event list and Copilot's manifest shape sit in one
  module outside any host folder.

  **Affected files:** `app/hookManifest.ts` (removed),
  `app/adapters/contract.ts` (`WIRE_EVENTS`),
  `app/adapters/copilot-vscode/adapter.ts` (`hookJson`), `app/test-entry.ts`,
  `app/test/quality.test.cjs`.

  **Target state:** `WIRE_EVENTS` is the frozen list; Copilot's manifest
  generation lives in its folder and produces the same seven command hooks with
  `postToolUseFailure → errorOccurred`.

  **Verification:** The existing manifest test passes with the new imports;
  `npm test` green.

- [x] **Task 1.2: Write the Copilot adapter's `read`**

  **Problem:** Payload parsing and reduction are one hand-written script; the
  host facts are not reusable or unit-testable.

  **Affected files:** `app/adapters/copilot-vscode/adapter.ts`,
  `app/adapters/copilot-vscode/fixtures/*.json` (new).

  **Target state:** `read` accepts every spelling the current script accepts
  (`tool_input`/`toolInput`/`toolArgs`/`input`/`arguments`/`call.args`,
  `toolCalls[0]`, `hook_event_name`/`hookEventName`, `session_id`/`sessionId`,
  `tool_use_id`/`callId`/`call_id`/`toolCallId`/`id`,
  `agent_id`/`agentId`/`subagent_id`, `model`/`model_name`,
  `error`/`isError`/`is_error`, `aborted`, `description`/`explanation`,
  `command`/`command_line`/`commandLine`, `file_path`/`filePath`/`path`,
  `skill`, `url`/`uri`, `status`/`result_status`/`resultStatus`,
  `prompt_tokens`/`promptTokens`, and the `session` tool → `sessionStart`
  inference). It reduces only through `reduce`.

  **Verification:** One fixture per lifecycle plus malformed input; a test
  asserts each fixture yields exactly one line with keys from the whitelist;
  the existing classifier tests are unchanged.

- [x] **Task 1.3: Generate the hook bundle from the adapter**

  **Problem:** Two sources of reduction would exist once the adapter lands.

  **Affected files:** `app/adapters/copilot-vscode/hook.ts` (new),
  `app/package.json` (build script), `app/res/agentic-orbit-hook.js` (removed),
  `app/test/paths.test.cjs` (hook path), references in
  `docs/hooks.md` and `docs/other-hosts.md`.

  **Target state:** esbuild bundles `hook.ts` to
  `out/res/agentic-orbit-hook.js`; the installer copies from `out/res` (the
  runtime `__dirname` is unchanged); no generated file sits in the source tree.
  The bundle requires only Node builtins (`fs`, `os`, `path`, `crypto`).

  **Verification:** `npm test`; the three existing spawn tests pass against the
  bundle; Task 0.1's tests pass; `scripts/smoke-test.sh` with an isolated
  `AGENTIC_ORBIT_EVENTS_FILE` writes its 47 events.

- [x] **Task 1.4: Rename the classifier to its host-neutral role**

  **Problem:** The shared classifier is named after one host, which suggests a
  porter must edit "Copilot's" file.

  **Affected files:** `app/classifyCopilot.ts` → `app/classifyTool.ts`,
  `app/eventApplier.ts`, `app/test-entry.ts`, `app/test/paths.test.cjs`,
  `docs/other-hosts.md`.

  **Target state:** `classifyTool()` with the same switch, cases and behavior;
  comments name the hosts whose spellings the cases answer.

  **Verification:** `npm test` green; no assertion changes except the import
  and call name.

- [x] **Task 1.5: Register the adapter and add the conformance suite**

  **Problem:** Without a registry and a shared check, each port invents its own
  tests.

  **Affected files:** `app/adapters/index.ts`,
  `app/adapters/conformance.ts` (new), `app/test/adapters.test.cjs`.

  **Target state:** `ADAPTERS`, `adapterById(id)`, `detectAdapters(dir)`,
  `resolveAdapter(dir, id)` and `refusalFor(choice, dir)` in the registry;
  `checkAdapter(adapter, fixtures)` and `checkRegistry(adapters, fixtures)`
  in the conformance suite. The checks assert unique id, non-empty label,
  events a subset of `WIRE_EVENTS`, a line per fixture, keys from the
  whitelist, and no control characters. A test-only second adapter (Task 4.1)
  is checked by the same functions.

  **Verification:** `npm test`; a deliberately broken adapter in the test fails
  the check.

### Phase 2 — Installer, detection and defaults (the user surface)

- [x] **Task 2.1: Adapter-driven install**

  **Problem:** `--install-hooks` is hard-wired to `.github/hooks/` and knows
  only Copilot.

  **Affected files:** `app/cli.ts`,
  `app/adapters/copilot-vscode/adapter.ts`, `app/test/server.test.cjs`.

  **Target state:** `--install-hooks <dir>` and `init <dir>` (alias) resolve
  the adapter: exactly one marker match wins; no match falls back to Copilot
  and says so; several matches print the labels and exit `2`; `--agent <id>`
  overrides. Output names the label and every written file. The Copilot files
  and their content are unchanged.

  **Verification:** The existing installer test passes unchanged; new spawn
  tests cover `init` and `--agent` with an unknown id (lists the ids, exit `2`).
  The ambiguous and no-match refusals are unit-tested through `refusalFor`,
  since one shipped adapter cannot make the CLI ambiguous.

- [x] **Task 2.2: Defaults follow the agent**

  **Problem:** `hooks/setup.ts` hard-codes `COPILOT`, `cli.ts` hard-codes the
  memory server; a second host would show the wrong name and classify the wrong
  calls.

  **Affected files:** `hooks/setup.ts` (neutral fallback `CORE`, matching
  [docs/usage.md](../../docs/usage.md)), `app/cli.ts` (merge
  `setupDefaults` under the config file), `docs/usage.md`.

  **Target state:** No host name in `hooks/`; Copilot's `COPILOT` and
  `['memory']` come from its adapter; `--config` always wins; an adapter
  without defaults gets `CORE` and no memory server.

  **Verification:** A unit test pins the precedence (config > adapter > neutral
  fallback); a spawn test asserts the served setup's core is `COPILOT` for the
  Copilot adapter without a config file.

- [x] **Task 2.3: One honest line at startup and in refusals**

  **Problem:** The startup line names the file but not the agent; refusals use
  flag names.

  **Affected files:** `app/cli.ts`, `app/test/server.test.cjs`.

  **Target state:** `http://127.0.0.1:8318/ — watching <file> — <label>`;
  refusal messages name the agent or the list of labels, never "adapter",
  "producer" or "wire"; no new per-host flag.

  **Verification:** Spawn assertions on stdout and stderr.

### Phase 3 — Documentation and records

- [x] **Task 3.1: Write the port guide for contributors**

  **Problem:** The port is described as a procedure, not as a folder.

  **Affected files:** `app/adapters/README.md` (new).

  **Target state:** The three questions a porter answers (where the host reports
  call start and end with stable ids; where the payload holds path, URL, command
  and skill; where the host loads hooks), the folder shape, the import rule,
  what not to touch, and how to run the suite. A 10-line out-of-tree recipe
  (`--events-file`) for a quick proof.

  **Verification:** Every command in the guide runs; every path exists.

- [x] **Task 3.2: Bring `docs/other-hosts.md` in step**

  **Problem:** "Where a port lives" describes a folder that does not exist; the
  classifier path changes.

  **Affected files:** `docs/other-hosts.md`, `docs/hooks.md`.

  **Target state:** The mapping tables and rules stay; "Where a port lives"
  becomes `app/adapters/<id>/` with the contract and the conformance suite; the
  reference hook points at `app/adapters/copilot-vscode/`; no sentence claims a
  capability the code does not have.

  **Verification:** Links resolve; the described commands match the CLI.

- [x] **Task 3.3: Bring the user-facing docs in step**

  **Problem:** The README leads with "adapter"; `docs/app.md` is titled for the
  implementation, not the user.

  **Affected files:** `README.md` ("Works with" list, no adapter vocabulary),
  `docs/app.md` ("Set up: VS Code + GitHub Copilot"; `init` and `--agent` in
  the options table), `docs/development.md` (porting points at the folder),
  `CONTRIBUTING.md` (a port is one folder), `CHANGELOG.md`.

  **Target state:** A person with xIDE reads two commands and the agent's name;
  a contributor reads one folder. "Adapter" remains a contributor word only.

  **Verification:** A read-through against the landed CLI; no command in the
  docs is unknown to `--help`.

### Phase 4 — Proof of a second host (gated, test-only)

- [x] **Task 4.1: Prove the suite accepts a different host**

  **Problem:** The claim "a port is one folder" is untested while only one
  adapter exists.

  **Affected files:** `app/test/adapters.test.cjs` (the adapter lives inline
  in the test: test-only, not registered, not shipped, and not typechecked as
  product code).

  **Target state:** A minimal adapter with a different payload shape, different
  lifecycle names and one new tool name passes `checkAdapter` and produces
  lines the applier accepts; the test also asserts that the unknown tool name
  lands on Model until a classifier case exists — the documented second step of
  a port.

  **Verification:** The test passes without any change to `server`, `http`,
  `board`, `render` or `main`.

## Out of scope

- Publishing the package or an `npx` story; the CLI keeps its current
  distribution.
- A real adapter for a named IDE; xIDE is a test-only stand-in.
- A `sidecar` field in the contract; an out-of-tree producer uses
  `--events-file` until a real sidecar host is ported.
- New wire fields (`files`/LOC from ADR-013 are not in the current
  `HookEvent`), a wire `v: 2`, or any change to `Board`.
- Moving station logic into adapters, per-host page variants, per-host flags,
  dynamic plugin discovery.

## Guard-rails for the implementer

1. **The wire stays `v: 1`.** No new `HookEvent` field, no new event name. If a
   host cannot express a fact with the current fields, stop and raise it with
   the Architect; that is a contract change, not an adapter detail.
2. **Names only.** Every value goes through `shared/reduce`; a fixture carrying
   a full path, a query, a command line or prompt text must leave none of it in
   the line. PRIVACY.md is not edited by this plan.
3. **Fail-safe is not negotiable.** Allow before any work, exit `0` in every
   path, keep the 250 ms wait and the 1 MB cap. The conformance tests spawn the
   real bundle; do not mock the process boundary.
4. **The app stays host-blind.** Only `cli.ts` and `test-entry.ts` may import
   `adapters/`. The boundary test is the check, not review memory.
5. **One folder, not a package.** No `package.json`, no dependency, no build
   config inside an adapter folder. A port that needs a dependency needs an
   Architect decision first.
6. **The classifier owns stations.** `read` returns names and ids, never a
   station. New tool names go into `app/classifyTool.ts` with a test.
7. **One selector.** `--agent <id>` is the only host selector. Never add
   `--copilot`, `--claude` or similar.
8. **Backward compatibility.** `--install-hooks` keeps working; the Copilot
   files and their content stay the same; existing tests change only where the
   hook path or the classifier name moved.
9. **No generated artifacts in the source tree.** Hook bundles are built into
   `out/`; `app/res/` is removed, not repopulated.
10. **Docs match code.** If a port guide and `app/adapters/README.md` disagree,
    the plan is stale — report it to the Architect instead of picking one.
