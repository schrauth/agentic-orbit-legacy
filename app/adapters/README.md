# Adapters: one folder per agent host

Agentic Orbit draws one map; an agent host feeds it. Everything that is true of one host and not of
the app lives in this folder. The app's core — host, board, page, proxy — never imports it; only
[`app/cli.ts`](../cli.ts) and [`app/test-entry.ts`](../test-entry.ts) compose it.

## The folder

```
app/adapters/
  contract.ts            the seam: Adapter, InstalledFile, Reduce, LINE_KEYS, WIRE_EVENTS
  index.ts               the registry: one line per shipped host
  conformance.ts         the checks every adapter passes
  shared/
    reduce.ts            the one way a host value becomes a name
    runHook.ts           stdin, adapter response, exit 0, append 0600
  copilot-vscode/
    adapter.ts           host facts: label, markers, events, read, response, install, setupDefaults
    hook.ts              the three-line entry the build bundles
    fixtures/            payloads from the host, and the line each must produce
```

Copy `copilot-vscode/` to `<host-id>/` and change what the host does differently. A host is a
folder, not a package: no `package.json`, no build of its own, no dependency of its own.

## A quick proof without a folder

A host that already writes JSON lines needs no folder at all: start the app on its file.

```bash
cd app
npm run build
node out/server.js --events-file /tmp/host-events.jsonl
```

One JSON object per line is enough; [Hooks for your project](../../docs/hooks.md) has the fields and
a minimal producer. A folder is what turns that proof into an installable, detected, tested host.

## What the host must tell you

1. **Lifecycle and ids.** Which moment starts a session, starts and ends a call, ends a turn or a
   subagent; which field carries the call's id and the subagent's id.
2. **Payload field paths.** Where the tool name, the arguments, the file, the address, the command,
   the skill and the token count sit.
3. **Install location.** Where the host loads a hook script — or, if it has none, where its own event
   stream can be read by a sidecar.

Everything else follows.

## What to change (five places)

1. **`app/adapters/<host-id>/adapter.ts`** — the `Adapter`:
   - `id` (lowercase words, unique), `label` (the name a person knows), `markers` (project files
     whose presence says this host is used here);
   - `events`: the host's lifecycle names on the left, wire events on the right. The left side is the
     host's; the right side is frozen;
   - `read(payload, event, reduce)`: one payload in, one line out or `undefined`. Pure — no I/O, no
     throwing;
   - `response(event, line)`: the host's own answer, written before the line; `undefined` or `''`
     for none. Must not throw;
   - `install(hookPath)`: the files the host reads, as data. `{ path, text }` for a manifest,
     `{ path, hook: true }` for the built bundle;
   - `setupDefaults`: what the map should call this agent, and which memory servers it brings,
     without a config file.
2. **`app/adapters/<host-id>/hook.ts`** — `runHook(yourAdapter)`. The shared runtime reads stdin,
   writes the adapter's answer before it writes the line, always exits `0`, and appends one line.
3. **`app/adapters/<host-id>/fixtures/*.json`** — one payload per lifecycle moment, plus the edge
   cases: garbage, a missing event, an oversize payload, a full path, a query string. `expect` holds
   the fields the line must carry; `expect: null` means no line.
4. **`app/adapters/index.ts`** — one import, one entry in `ADAPTERS`. No discovery, no plugin
   loading.
5. **`app/package.json`** — one esbuild line: `adapters/<host-id>/hook.ts` to
   `out/res/<host-id>-hook.js`. The installer looks for `<id>-hook.js`.

Then load the fixtures and call `checkAdapter` in `app/test/adapters.test.cjs` (or a focused file
beside it). `checkRegistry(ADAPTERS, fixtures)` covers the whole registry: unique ids, a label, the
markers, a response, events that exist on the wire, a line per fixture, keys from the whitelist, no
control characters.

## Rules

- **The wire format is frozen at `v: 1`.** A new event or field is a contract change in
  [`types/index.d.ts`](../../types/index.d.ts) and [`contract.ts`](./contract.ts), not an adapter
  detail.
- **Names, never content.** Use `reduce`; never write a path, an address, a command line or a prompt.
  `runHook` projects every line onto `LINE_KEYS`, so an extra field is dropped — but a leaked value
  inside an allowed field is still a leak.
- **The app never imports an adapter.** [`app/test/boundaries.test.cjs`](../test/boundaries.test.cjs)
  fails the build if it does. An adapter imports `contract.ts`, `shared/`, `types` and `hooks/` —
  never `app/server.ts`, the board or the page.
- **Station logic stays in [`app/classifyTool.ts`](../classifyTool.ts).** An adapter says what the
  host called the tool; the classifier says where the work happened.
- **No host name outside the folder.** Not in `hooks/`, not in `app/server.ts`, not in the page.
  `label`, `markers`, `events`, `install`, `response` and `setupDefaults` are the only host facts the
  app composes.
- **A host without hooks is still a host.** A sidecar that appends the same lines is a producer: point
  the app at its file with `--events-file`, and keep the sidecar out of the agent's critical path.

## Definition of done

- `cd app && npm test` passes, and the conformance check reports nothing for the new adapter.
- `node out/server.js init <project> --agent <host-id>` writes only the host's own files and prints
  its label.
- The hook exits `0` on garbage and on an oversize payload; the adapter's answer is written before
  anything else.
- The fixtures hold no real content, and no line carries a key outside `LINE_KEYS`.
- [`docs/other-hosts.md`](../../docs/other-hosts.md), the README's host line and
  [`CHANGELOG.md`](../../CHANGELOG.md) name the host.
