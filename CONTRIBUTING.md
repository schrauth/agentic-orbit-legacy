# Contributing

Thank you for taking the time to help.

## The project in brief

A browser app that draws a live map of an agent's work. A ready-made adapter ships for GitHub Copilot in VS Code; the app is editor-independent and reads a frozen, host-neutral event format. It never sends anything anywhere and shows names, never content. Only the producer side is host-specific: one folder per host under [`app/adapters/`](app/adapters/README.md), plus the classifier's host tool names. Another IDE or agent host is a documented port, not a rewrite: see [Other IDEs and agent hosts](docs/other-hosts.md).

## The agent team

The repository carries its own Copilot agents in [`.github/agents/`](.github/agents) — Architect, Builder, Memory & ADR, Reviewer and Version Control — each with its reach and limits written in its definition. They are part of the project: change them only with the user's explicit prior approval, as [`.github/copilot-instructions.md`](.github/copilot-instructions.md) requires.

## Before you send a change

- `cd app && npm ci && npm test` passes; this type-checks the app, builds it and runs its focused regression tests. CI runs it on every pull request and every push to `main`.
- Nothing new reaches the network, reads files outside its own workspace hook file, or starts processes other than the hook it installs.
- A label never holds content: a file keeps the last two parts of its path, a web address its host, a shell command its description or name.
- The observer hook stays fail-safe: it always exits `0` within milliseconds, whatever it is handed, and answers `preToolUse` with a valid allow JSON, even when the app is not running.
- The app ships no guard: policy hooks belong to the project and are not part of this repository. A project's own guard reports a refusal with `status: "blocked"`, names only, like the observer.
- A port for another host keeps the app core host-neutral: one folder under `app/adapters/` owns the host's payload, installer and defaults, the registry and build gain one line each, and only the classifier gains host-specific names. See [the adapter guide](app/adapters/README.md).

There is no linter or formatter configured: the type checks and the tests are the gate. Match the style of the file you are editing.

## Words

Labels and rows live in `hooks/text.ts`. A new language is one more table there and one more value of the `language` config key.

## Sending

Open a pull request against `main`. Say what changed and why, and what you did not check.
