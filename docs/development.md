# Development

For contributor expectations and the full CI check list, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Build and test the app

```bash
cd app
npm ci
npm test
```

`npm test` builds the app first, then runs its test suite, including the adapter conformance check.

The smoke scripts send synthetic events through the built Copilot hook bundle (`app/out/res/copilot-vscode-hook.js`). They need `npm test` or `npm run build` first and do not need installed workspace hooks. They append to the configured events file but do not execute command strings or read real project files. Set `AGENTIC_ORBIT_EVENTS_FILE` to an isolated path to keep them out of the current map.

```bash
AGENTIC_ORBIT_EVENTS_FILE=/tmp/agentic-orbit-smoke.jsonl scripts/smoke-test.sh
AGENTIC_ORBIT_EVENTS_FILE=/tmp/agentic-orbit-storm.jsonl scripts/subagent-storm.sh
```

The smoke test writes 47 events in about 75 seconds, with a beat between steps. Its four subagents arrive one after another and each makes a call, so their planets reach Files, Shell, Network and Memory; two model steps light Model and fill the context ring. The longer storm writes 45 events across seven subagents in about a minute, with varied simulated durations.

## Live browser map

To see real session activity, use the [installation and operation guide](./app.md). It reads the events file written by the workspace hook.

Words and translations live in `hooks/text.ts`; adding a language means adding another table there.

## Porting to another host

The app host, board and page do not depend on which agent host produced the events. A port is one folder under [`app/adapters/`](../app/adapters/README.md) — the host's lifecycle, its payload reader, its installer, its defaults and its fixtures — plus one registry line, one esbuild line and, where tool names differ, classifier cases. [Other IDEs and agent hosts](./other-hosts.md) lays out the seams, the rules a port must keep and how to test one.
