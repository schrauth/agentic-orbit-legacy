# Other IDEs and agent hosts

Agentic Orbit ships a **ready-made adapter** for GitHub Copilot in VS Code today. The map is not inside the editor: a small Node host watches one JSONL file and serves a local page. That split is the extension point. Another IDE or agent harness — a different editor's agent, a terminal agent or a custom harness — can feed the same map through its own producer, while the app's host, board, page and optional proxy stay as they are. The wire format is frozen at `v: 1`: a port adds an adapter, not a new format or a fork.

## What is Copilot-specific

| Part | Today | A port |
| --- | --- | --- |
| Installer | `--install-hooks` writes `.github/hooks/hooks.json` and the observer | Use the agent host's own hook installation; the app's installer stays Copilot's |
| Payload | `app/res/agentic-orbit-hook.js` reads the hook payload | A new adapter reads the agent host's payload and lifecycle |
| Tool names | `app/classifyCopilot.ts` sorts Copilot's names into stations | Map the agent host's names in the adapter, or add cases to the classifier |
| App host, board, page, proxy | Editor-independent | Unchanged |

`--events-file` points the app at any events file, so a port does not need to copy Copilot's temp-file naming or its workspace hash.

## The producer

The app watches one file. A producer only has to append one JSON object per line; unknown events and malformed lines are dropped, never an error. [Hooks for your project](./hooks.md) has the field table, the event table and a minimal adapter to start from.

A producer adapter usually does four things:

1. registers itself where the agent host loads hooks — or, if it has none, runs as a small sidecar that watches the host's own log or API;
2. maps the host's lifecycle to the wire events below;
3. keeps `callId` stable across a call's start and end, and uses `agentId` for subagent loops;
4. reduces every label to a name before writing: `fileTail`, `urlHost`, `commandName`, `description`, `skill`.

### What maps to what

| Host moment | Line |
| --- | --- |
| A session begins | `sessionStart` with `session` and, when known, `model` |
| The person sends a message | `userPromptSubmitted` without `agentId` |
| A call starts | `preToolUse` with `callId`, `tool` and the reduced inputs |
| A call ends | `postToolUse` with the same `callId`; `error: true` if it failed |
| A subagent's loop makes a call | `preToolUse` with `agentId` |
| A subagent ends | `agentStop` with `agentId` |
| The turn ends | `agentStop` without `agentId` |
| A model request is measured | `modelStep` with `model` and `promptTokens` |
| A guard refuses a call | `errorOccurred` with `status: "blocked"`, the tool's name and, if it closes a call, its `callId` |

`sessionStart` resets the board, so emit it at the start of every session. A `preToolUse` without a matching end is swept when the turn ends. `userPromptSubmitted` without `agentId` is the person's message; a subagent's own prompt must carry its `agentId`, or it adds a message row and clears faults as if the person had spoken. The child's name is the `description` of the call that launched it — never its prompt; without such a launch call, the child still appears under the map's generic subagent word.

An agent host without command hooks is not excluded: a sidecar that translates its event stream into these lines is a producer like any other. It must reduce to names before it writes, and must never sit in the agent's critical path.

### Keep the line small

The fields are the contract. [Privacy](../PRIVACY.md) lists every key a line may hold. In short:

- a file is its last two path parts;
- an address is its host alone;
- a command is its first word, or the model's short description;
- a search, a memory call, a skill, a subagent: a name, never its text;
- a refusal: the tool's name, never the input that was refused.

No prompt text, no code, no command line, no query string, no credentials. Control characters are stripped before a label is drawn; do the same before writing, as the observer does.

## Tool classification

The app sorts a call into a station in `app/classifyCopilot.ts`, using `tool` and the reduced inputs. A port has three ways to fit a host:

1. **Use names the classifier already knows.** It already answers a few other hosts' spellings — `webfetch`, `search_files`, `run_agent` and others — and MCP tools work in both `mcp__server__tool` and `mcp_server_tool` forms. Naming a memory server in the setup keeps those calls on the Memory station.
2. **Add the host's names.** Put them in the switch with a test; keep the module pure — names and reduced inputs in, a station and a label out. It must not read the host's payload or touch the network.
3. **Let the fallback work.** An event carrying `fileTail` reads as Files — or Memory when the path matches the setup — one carrying `commandName` is read by the shell classifier, one carrying `urlHost` as Network; a tool with none of these lands on Model under its own name.

Station logic belongs in the classifier, not in the adapter: the adapter translates a host's payload, the classifier decides where the work happened. That keeps the tests and every host on the same map.

## The optional proxy

`--proxy <baseUrl>` starts an OpenAI-compatible proxy on `127.0.0.1`. Point a host's base URL at `http://127.0.0.1:8317/v1` and it forwards requests unchanged, appending one `modelStep` line per measured chat request — the model's name and its prompt tokens. The context ring needs those lines. Any host that lets you point an OpenAI-compatible chat endpoint at a base URL can use the proxy unchanged; a host that reports token usage itself can write the same `modelStep` lines instead.

## Rules a port must keep

- **Names, never content.** The privacy page is the contract. A port that cannot reduce a field leaves it out.
- **Fail-safe.** A producer fault degrades to a still map, never a blocked call. Copilot's `preToolUse` hooks are fail-closed on a crash, so the observer prints allow and exits `0` before it does anything else; another host's contract may differ, but the principle does not.
- **Loopback only.** The app host and the proxy bind `127.0.0.1` and make no outbound requests except the proxy's forward to the base URL you set. A port must not add a network path.
- **The app writes nothing into the project.** Installation is a separate command; an adapter's installer should write only its own files and say which host file it changes. The Copilot installer overwrites `.github/hooks/hooks.json`, so the [installation and operation guide](./app.md) tells people to back it up first.
- **The wire format is frozen.** A new field or event is a contract change, not an adapter detail. Raise it as a contract change before a producer depends on it.

## Limits today

- No adapter for another agent host ships. `--install-hooks` is Copilot's, and the classifier is the only place host tool names are mapped.
- A session start resets the board, calls pair by `callId`, and a subagent is known by `agentId`. An agent host that cannot supply those ids still draws calls as they start, but cannot pair their ends or show a crew.
- The Browser station waits for a producer; a port that knows a browser tool can be the first to light it.
- The Skills station needs the `skill` name; a host that reports a skill differently can send it in `skill`.
- The Hooks station needs a producer's own `status: "blocked"` line; a host's deny alone does not move the row there.
- The context ring needs the proxy or a producer's own `modelStep` lines.
- No IDE extension ships. The page is a browser page; a port can keep it in a window beside the IDE, which needs no code from this repository.

## Test a port

Build the app and start it on a scratch file:

```bash
cd app
npm run build
node out/server.js --events-file /tmp/host-events.jsonl
```

The app starts at the end of an existing file, so use a fresh file or append after it starts. Then append fixture lines from your adapter and watch <http://127.0.0.1:8318>. The map should show each call start and end; a call that stays dark usually has a different events file on each side, a missing `callId`, or a line that is not one JSON object.

Before sending a port:

- feed the adapter fixtures from the host, never a live session with real content;
- assert the line holds only the keys in [Privacy](../PRIVACY.md);
- break the payload and stop the app: the agent must still run;
- add classifier cases to `app/test/paths.test.cjs` (or a focused test beside it) when the host's names need them;
- update the README, this guide and the changelog with the new host.

## Where a port lives

The repository has no adapters directory today. A port can live in its own package or directory, with its own installer, fixtures and tests; it depends on the documented line format, not on the app's modules. If it needs classifier cases, those go in `app/classifyCopilot.ts` with a test. If it needs a new event or field, the contract changes first — the wire format is frozen at `v: 1` for exactly this reason.
