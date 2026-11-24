# Adapter seam closeout

## Executive summary

The host adapter seam from ADR-015 is in place. A port is one folder under
[`app/adapters/`](../../app/adapters/README.md): the contract
([`contract.ts`](../../app/adapters/contract.ts)), the shared runtime
([`shared/runHook.ts`](../../app/adapters/shared/runHook.ts)), the Copilot
folder ([`copilot-vscode/adapter.ts`](../../app/adapters/copilot-vscode/adapter.ts)),
the registry ([`index.ts`](../../app/adapters/index.ts)) and the conformance
suite ([`conformance.ts`](../../app/adapters/conformance.ts)). The suite is
green (63 tests) and the smoke script writes its 47 lines through the built
bundle.

The seam is complete for payload fields, lifecycle names, the installer, the
hook bundle, markers and setup defaults: none of those is read outside
`app/adapters/copilot-vscode/`. One host mechanic is still outside the folder:
[`runHook.ts`](../../app/adapters/shared/runHook.ts) hardcodes Copilot's
`preToolUse` answer, `{"permissionDecision":"allow"}`, for every adapter. The
`Adapter` contract has no way to supply a different answer, so a host whose
`preToolUse` protocol differs would have to edit the shared runtime — the one
thing the seam was meant to prevent. The port guide and
[`docs/other-hosts.md`](../../docs/other-hosts.md) describe “answers allow” as
universal, so a porter would not know.

This plan closes that gap and clears the leftovers the audit found:

1. **The host's answer becomes adapter data.** `Adapter` gains a required
   `response(event, line)`; the shared runtime writes it before the line,
   keeps the order, the caps and `exit 0`, and no longer knows any host's JSON.
2. **Both smoke scripts use the built bundle**, not the retired VS Code
   commands and not the gitignored `.github/hooks/` install.
3. **The stale docs and the misleading installer sentence are corrected**, and
   `init` becomes the primary door wherever only `--install-hooks` was named.
4. **The classifier exception is pinned**: it stays the one station authority
   (ADR-015), and a table test covers the Copilot names the adapter and the
   smoke script actually feed. No tool-name field enters the adapter or the
   wire.

No wire change, no new event or field, no new user-visible word.

**Definition of done**

- A second adapter can answer `preToolUse` differently, or return no answer
  (`undefined`), without editing `app/adapters/shared/runHook.ts`; the
  conformance check rejects an adapter with no `response`.
- `rg -n "permissionDecision" app --glob '!out/**'` finds it only in the
  Copilot adapter and its tests; the Copilot guide is the only doc that keeps
  it.
- Both smoke scripts run from a fresh checkout after `cd app && npm run build`;
  neither names a VS Code command nor needs `.github/hooks/`.
- `docs/hooks.md:34` is true, `init` is the primary install door in the docs,
  and the stale link text and README sentence are gone.
- `cd app && npm test` passes; the smoke test writes 47 lines; the storm writes
  45; relative links in changed docs resolve.
- The classifier exception is documented as deliberate and covered by a test;
  no adapter or wire field carries tool names.

## Ground this plan builds on

- **ADR-015** ([`../ADR.md`](../ADR.md)): one folder per host, a static
  registry, the shared runtime, the classifier as the one station authority,
  the wire frozen at `v: 1`.
- **D-022** ([`../DECISION_LOG.md`](../DECISION_LOG.md)): the user surface is
  two commands and one visible word, the agent's name.
- **ADR-001** fail-safe: answer before the only fallible work, always exit `0`.
  **ADR-002** names only. **ADR-003** module boundaries. **ADR-008** the frozen
  wire.
- **The current seam:** [`contract.ts`](../../app/adapters/contract.ts),
  [`shared/reduce.ts`](../../app/adapters/shared/reduce.ts),
  [`shared/runHook.ts`](../../app/adapters/shared/runHook.ts),
  [`copilot-vscode/adapter.ts`](../../app/adapters/copilot-vscode/adapter.ts),
  [`copilot-vscode/hook.ts`](../../app/adapters/copilot-vscode/hook.ts),
  [`index.ts`](../../app/adapters/index.ts),
  [`conformance.ts`](../../app/adapters/conformance.ts).
- **Existing pins:** the allow/exit/whitelist spawn tests in
  [`app/test/observer.test.cjs`](../../app/test/observer.test.cjs), the
  conformance and inline-xide tests in
  [`app/test/adapters.test.cjs`](../../app/test/adapters.test.cjs), the import
  boundary in [`app/test/boundaries.test.cjs`](../../app/test/boundaries.test.cjs),
  and the classifier tests in
  [`app/test/paths.test.cjs`](../../app/test/paths.test.cjs).
- **Build:** [`app/package.json`](../../app/package.json) bundles
  `adapters/copilot-vscode/hook.ts` to `out/res/copilot-vscode-hook.js`;
  `npm test` is typecheck, build and `node --test test/*.test.cjs`.
- **The audit** that produced these findings: the review of the branch
  `host-adapter-seam` (no file; this plan is its follow-up).

## Design decisions

1. **The host's answer is adapter data.** The shared runtime owns the *order*
   (answer before the line), the caps and `exit 0`; the adapter owns the
   *bytes*. `Adapter.response(event, line)` is required and returns the string
   to write, or `undefined` for no answer. This amends ADR-015's “the shared
   runtime owns allow-first” in wording only: the fail-safe order stays shared,
   the host's protocol moves into its folder.
2. **Required, not optional.** A port must decide what its host expects;
   `undefined` is a deliberate “write nothing”. Conformance rejects an adapter
   without `response`, so a forgotten answer is a test failure, not a silent
   behavior change. Copilot answers `preToolUse` with allow and nothing for the
   other events.
3. **Answer even without a line.** `runHook` calls `response(line?.event ??
   argvEvent(), line)` before it writes the line. A fail-closed host still gets
   its answer on a broken payload, which preserves ADR-001 and the promise in
   [`SECURITY.md`](../../SECURITY.md) that the hook answers “whatever it is
   handed”.
4. **The classifier stays the one station authority.** No tool-name field in
   `Adapter` and no new wire field; `v: 1` is frozen. Moving names into
   adapters would either make the core import an adapter (ADR-003) or add a
   `v: 2` field. The exception is pinned by a table test over the names the
   Copilot adapter and the smoke script feed, and documented as deliberate.
5. **The scripts use the built bundle.** `app/out/res/copilot-vscode-hook.js`
   is the source of truth; `.github/hooks/agentic-orbit-hook.js` is a
   gitignored install that may be absent or stale. A missing bundle fails with
   the exact build command, not with an extension command.
6. **`init` is the primary door in docs.** `--install-hooks` stays as the flag
   alias; no behavior change. The user surface keeps two commands and the
   agent's name.
7. **No user-visible vocabulary.** “Adapter”, “response” and “conformance” stay
   contributor words; the help, errors and startup line keep `init`,
   `--agent` and the agent's name.

## Contract sketch

The Builder implements this shape; the plan pins the responsibilities, not the
exact formatting.

```ts
export type Adapter = {
  // ... id, label, markers, hookPath, events, read, install, setupDefaults
  /**
   * The host's own answer for this event, written before the line. `undefined`
   * or `''` means no answer. Must not throw; the runtime catches anyway.
   */
  response(event: string, line: HookEvent | undefined): string | undefined
}

/** The answer the runtime writes, or undefined. Exported for the test door. */
export function answerFor(
  adapter: Adapter,
  event: string,
  line: HookEvent | undefined,
): string | undefined
```

`runHook` computes `const event = line?.event ?? argvEvent()`, calls
`answerFor(adapter, event, line)` and writes a non-empty answer before
`appendFileSync`. The Copilot adapter implements:

```ts
response(event) {
  return event === 'preToolUse' ? JSON.stringify({ permissionDecision: 'allow' }) : undefined
}
```

`checkAdapter` adds: `if (typeof adapter.response !== 'function') problems.push('no response, so the host gets no answer')`.

## Phases

### Phase 1 — Close the response seam and clear the leftovers

- [x] **Task 1.1: Add the adapter's response to the contract and the runtime**

  **Problem:** `runHook.ts:80` writes Copilot's allow JSON for every adapter,
  and `Adapter` has no response hook. A host with a different `preToolUse`
  protocol must edit shared code, which contradicts “a port is one folder”.

  **Affected files:** [`app/adapters/contract.ts`](../../app/adapters/contract.ts),
  [`app/adapters/shared/runHook.ts`](../../app/adapters/shared/runHook.ts),
  [`app/adapters/copilot-vscode/adapter.ts`](../../app/adapters/copilot-vscode/adapter.ts),
  [`app/adapters/conformance.ts`](../../app/adapters/conformance.ts),
  [`app/test-entry.ts`](../../app/test-entry.ts),
  [`app/test/adapters.test.cjs`](../../app/test/adapters.test.cjs).
  [`app/test/observer.test.cjs`](../../app/test/observer.test.cjs) stays
  unchanged; it is the regression proof for the Copilot path.

  **Target state:**
  - `Adapter.response` is required, with the comment from the sketch.
  - `runHook` removes the `out.event === 'preToolUse'` branch and the hardcoded
    `permissionDecision`; it computes the event, calls `answerFor`, writes a
    non-empty answer before the file write, and keeps the 250 ms wait, the
    1 MB cap, the whitelist projection, mode `0600` and `exit 0` in every path.
  - `answerFor` is exported from `runHook.ts` and re-exported by
    `test-entry.ts`.
  - `copilot.response` returns the allow JSON for `preToolUse` and `undefined`
    otherwise.
  - `checkAdapter` rejects a missing or non-function `response`.
  - The inline xide adapter, the detection host helper and the broken test
    adapter get `response: () => undefined`; `silent` keeps Copilot's.
  - New tests: `answerFor` returns a fake adapter's answer (proving the runtime
    does not hardcode); `copilot.response('preToolUse')` deep-equals the allow
    JSON; `copilot.response('postToolUse')` is `undefined`; conformance names a
    missing response.

  **Verification:** `cd app && npm test` passes; the observer test still sees
  allow on `preToolUse` and an empty stdout on garbage without an event;
  `rg -n "permissionDecision" app --glob '!out/**'` finds only
  `app/adapters/copilot-vscode/adapter.ts`, `app/test/observer.test.cjs` and
  `app/test/paths.test.cjs`; `checkRegistry` stays empty.

- [x] **Task 1.2: Amend the records and the port guide**

  **Problem:** ADR-015 and the guides say the shared runtime answers allow; a
  porter reading them would not know to implement `response`, and the records
  would describe the old boundary.

  **Affected files:** [`../ADR.md`](../ADR.md) (ADR-015 amendment),
  [`../DECISION_LOG.md`](../DECISION_LOG.md) (D-023),
  [`app/adapters/README.md`](../../app/adapters/README.md),
  [`docs/other-hosts.md`](../../docs/other-hosts.md),
  [`CHANGELOG.md`](../../CHANGELOG.md).

  **Target state:**
  - ADR-015 gains an amendment: “The shared runtime owns the order and the
    fail-safe; the host's `preToolUse` answer is `Adapter.response`, written
    before the line. No shared policy knows a host's JSON.”
  - D-023 records the same decision and the reason (a port must not edit
    shared code).
  - `app/adapters/README.md`: the folder tree line for `runHook.ts` reads
    “stdin, adapter response, exit 0, append 0600”; the five places list adds
    `response(event, line)` to `adapter.ts`; the “shared runtime reads stdin,
    answers allow” sentence becomes “writes the adapter's response before it
    writes the line”; the definition of done says the adapter's answer is
    written before anything else; the “only host facts” sentence adds
    `response`.
  - `docs/other-hosts.md`: the “shared runtime does the rest” sentence, the
    fail-safe rule and “one line in `index.ts`” (both occurrences) are
    corrected; the table's registry row says “one import and one registry
    entry”.
  - `CHANGELOG.md` under Unreleased: one entry for the adapter-owned answer and
    the script/doc fixes.

  **Verification:** `rg -n "answers allow|answers \`preToolUse\` with allow"
  app/adapters/README.md docs/other-hosts.md` returns nothing (the Copilot
  example in `docs/hooks.md` stays); ADR-015 and D-023 are present; relative
  links resolve; `cd app && npm test` stays green.

- [x] **Task 1.3: Make both smoke scripts use the built bundle**

  **Problem:** `scripts/smoke-test.sh` and `scripts/subagent-storm.sh` tell the
  user to run retired VS Code commands and depend on the gitignored
  `.github/hooks/agentic-orbit-hook.js`. A fresh checkout fails with an
  instruction that no longer works.

  **Affected files:** [`scripts/smoke-test.sh`](../../scripts/smoke-test.sh),
  [`scripts/subagent-storm.sh`](../../scripts/subagent-storm.sh),
  [`docs/development.md`](../../docs/development.md).

  **Target state:**
  - Both scripts set `HOOK=app/out/res/copilot-vscode-hook.js`; if it is
    missing, they print “✕ $HOOK is missing — run `cd app && npm run build`
    first.” and exit 1.
  - The header says: open the map first with
    `cd app && npm start -- --workspace <absolute repo path>` in a second
    terminal; the script appends to the same events file. Add one sentence
    that `AGENTIC_ORBIT_EVENTS_FILE` plus `--events-file` removes the path
    ambiguity.
  - The `fire()` comment says the hook's answer goes to the host, not the
    terminal; no “answers Copilot” wording remains.
  - `docs/development.md` says the scripts use the built Copilot hook bundle,
    need `npm test` or `npm run build` first, and do not need installed
    workspace hooks.

  **Verification:** `rm -rf app/out`; `scripts/smoke-test.sh` exits 1 with the
  build command (not an extension command); `cd app && npm run build`;
  `AGENTIC_ORBIT_EVENTS_FILE=/tmp/orbit-smoke.jsonl scripts/smoke-test.sh`
  writes 47 lines; `AGENTIC_ORBIT_EVENTS_FILE=/tmp/orbit-storm.jsonl
  scripts/subagent-storm.sh` writes 45. The storm takes about a minute; run it
  once.

- [x] **Task 1.4: Fix the stale docs and the misleading installer sentence**

  **Problem:** `docs/hooks.md:34` contradicts the two files it lists; `init` is
  missing where only `--install-hooks` is named; the link text, the README
  sentence, the test comment and the security note are stale.

  **Affected files:** [`docs/hooks.md`](../../docs/hooks.md),
  [`docs/usage.md`](../../docs/usage.md),
  [`docs/app.md`](../../docs/app.md),
  [`README.md`](../../README.md),
  [`app/test/paths.test.cjs`](../../app/test/paths.test.cjs),
  [`SECURITY.md`](../../SECURITY.md),
  [`docs/other-hosts.md`](../../docs/other-hosts.md).

  **Target state:**
  - `docs/hooks.md:17`: “`init` (or its flag name `--install-hooks`) is a
    separate command that writes the hook files and exits.”
  - `docs/hooks.md:34`: “The installer writes these two files and nothing
    else. The app ships no guard or policy; …”
  - `docs/usage.md:107`: “The app's `init <path>` command (or
    `--install-hooks <path>`) writes …”
  - `docs/app.md:70`: “The `init` / `--install-hooks` command is separate and
    intentionally writes hook files …”
  - `docs/usage.md:123`: the link text becomes “where host knowledge lives”.
  - `README.md:40`: “The adapter is the host-specific part.”
  - `app/test/paths.test.cjs:1`: “The paths the classifier and the hook
    resolve: …” (no “cleanup”).
  - `SECURITY.md:6`: “Some hosts, such as Copilot, count a crashed command
    hook as a denial.”
  - `docs/other-hosts.md:27` and `:134`: “one import and one registry entry in
    `app/adapters/index.ts`”.

  **Verification:** `rg -n "writes only the observer|Copilot-shaped|The
  observer is the host-specific part|answers Copilot|one line in
  \`app/adapters/index.ts\`"` returns nothing; relative links resolve;
  `cd app && npm test` passes.

### Phase 2 — Pin the classifier exception

- [x] **Task 2.1: Pin the Copilot tool spellings the adapter can emit**

  **Problem:** The classifier is the one deliberate vocabulary outside the
  adapter (ADR-015). The audit found it documented as an exception but not
  pinned: a renamed or removed case would not fail a test, and the comment
  calls `webfetch` unpinned although the smoke script feeds it.

  **Affected files:** [`app/test/paths.test.cjs`](../../app/test/paths.test.cjs),
  [`app/classifyTool.ts`](../../app/classifyTool.ts) (comment only),
  [`docs/other-hosts.md`](../../docs/other-hosts.md).

  **Target state:**
  - A table test beside the existing classifier tests covers the names the
    Copilot adapter and the smoke script feed: `view` with `fileTail` → files;
    `read_file` and `edit_file` → files; `bash` and `run_in_terminal` with
    `cat` → files, `date` → shell, `curl` → web; `webfetch` and `fetch_webpage`
    with `urlHost` → web; `web_search` → web; `skill` with `skill` → skills;
    `task` and `runSubagent` with `description` → agents;
    `ask_followup_question` → you; `mcp__memory__search_notes` → memory (with
    `memoryServers: ['memory']`); `chat_completions` → model; an unknown
    `glorp` → model.
  - The `classifyTool.ts` comment marks `webfetch` as pinned by the smoke
    script and states that the vocabulary is deliberate; the “F-61” open
    question stays out of this plan.
  - `docs/other-hosts.md` says the Copilot names are pinned by a table test
    and a port adds its own table; the classifier remains the station
    authority.

  **Verification:** `cd app && npm test`; temporarily map `webfetch` to another
  station → the new test fails (a rename alone does not fail, because the
  generic URL fallback answers the same); `rg -n "Pinned: webfetch" app/classifyTool.ts`
  finds the comment; `rg -n "pinned by a table test" docs/other-hosts.md`
  finds the sentence.

### Phase 3 — Final verification

- [x] **Task 3.1: Clean the local build and run the full check**

  **Problem:** `app/out/http.js` is a stale ignored artifact, and the closeout
  needs one green run of the suite, both scripts and the docs checks.

  **Affected files:** `app/out/` (ignored; no source file). No source file is
  added or removed by this task.

  **Target state:** `app/out` is rebuilt from scratch, `app/out/http.js` is
  absent, and `app/out/res/copilot-vscode-hook.js` is present.

  **Verification:**
  - `rm -rf app/out && cd app && npm test` — typecheck, build and the full
    suite pass.
  - `AGENTIC_ORBIT_EVENTS_FILE=/tmp/orbit-smoke.jsonl scripts/smoke-test.sh` —
    47 lines; the storm — 45.
  - `rg -n "permissionDecision" app --glob '!out/**'` — only the Copilot
    adapter and its tests.
  - The stale-phrase `rg` from Task 1.4 returns nothing; relative links in
    changed docs resolve.
  - The eventual pull request uses
    [`.github/pull_request_template.md`](../../.github/pull_request_template.md):
    tick `cd app && npm test`, no hook changes an input/result/prompt/permission
    decision (Copilot's answer is unchanged), no label holds content, no new
    network/file read/process, no new config key; no screenshot is needed
    because the map does not change.

## Guard-rails

- **No wire change.** No new `HookEvent` field, no `v: 2`, no change to
  `LINE_KEYS` or `WIRE_EVENTS`. The response is not a line and never enters
  the events file.
- **Keep the fail-safe order.** Answer before the file write, always `exit 0`,
  250 ms stdin wait, 1 MB cap, mode `0600`. The answer must not throw; the
  existing `try`/`catch` still ends in `exit 0`.
- **Keep the boundary.** Only `app/cli.ts` and `app/test-entry.ts` may import
  `adapters/`; the boundary test must stay green. The adapter imports only
  `contract.ts`, `shared/`, `types` and `hooks/`.
- **Every adapter answers.** The type requires `response`; every test adapter
  and detection host gets `response: () => undefined`. A missing response is a
  conformance problem.
- **No host JSON in shared code.** After Task 1.1, `permissionDecision` lives
  only in the Copilot adapter, its tests and the Copilot guide.
- **No new user-visible vocabulary.** “Adapter”, “response” and “conformance”
  stay contributor words; `init`, `--agent` and the agent's name stay the
  surface.
- **The classifier exception stays.** Do not add a tool-name field to the
  adapter or the wire; do not move station logic into the adapter. Pin the
  names with a test instead.
- **Scripts stay portable.** Keep the existing `shasum`/`$TMPDIR` handling;
  macOS and Linux are the supported shells, as today.
- **No Git commands from the Builder.** The Version Control Agent reviews the
  diff and commits; the Builder ticks a task only after its verification
  passed.

## Out of scope

- **Moving tool names into adapters or a canonical tool-name field.** It would
  need a wire change or make the core import an adapter; ADR-015 and ADR-003
  reject both. The exception is pinned instead.
- **Resolving F-61** (removing the classifier's unpinned spellings). That is a
  separate review; this plan only pins the names the adapter and smoke script
  feed.
- **A second shipped adapter.** The inline xide test remains the proof; no
  second host folder is added.
- **Committing.** The Version Control Agent handles the branch and the commit
  after the Builder ticks the tasks.
- **Changing the Copilot-specific allow example** in
  [`docs/hooks.md`](../../docs/hooks.md); it is correct for Copilot.
