# Privacy

Agentic Orbit maps tool calls, model activity and subagents. This page describes what it observes, retains and sends.

## What it observes

The workspace hook receives each tool call's full input, including command lines and file text. When enabled, the loopback proxy sees model request and response streams unchanged. This is the full data available to the app.

## What it takes from that

The app reduces this input to names and figures. This is done by `reduce` in `app/adapters/shared/reduce.ts`, `clean`, `hostOf` and `classifyShell` in `hooks/classify.ts`, and `classifyTool` in `app/classifyTool.ts`:

- a file: the last two parts of its path;
- a web address: its host, without login, password, path or query;
- a shell command: its short description or name, never the command line;
- a search, memory call or subagent: its name or launch description, never its query or text;
- a skill or refused tool: its name, never its input.

Control characters are taken out of every label before it is drawn.

## What it keeps, and where

- The hook writes one compact JSON line per call with keys `v` (format version), `event`, `tool`, `model`, `session`, `callId`, `agentId`, `ts`, `status`, `error`, `aborted`, `description`, `commandName`, `skill`, `fileTail` (last two path parts), `urlHost` (host) and `promptTokens`. No key holds content. A project's guard may add a line with the tool name, `status: "blocked"` and a rule marker in `description`, never the command line, path or refused input. Lines are stored at `$TMPDIR/agentic-orbit-<hash of the workspace path>.jsonl`; the app reads but never deletes them, and the OS manages cleanup. The host listens only on `127.0.0.1` and writes nothing.
- The page stores only the log size in browser local storage. It reads the model name from session events (the proxy adds it when enabled) and stores it nowhere else.
- Other than the optional proxy forwarding to the base URL you configure, the app makes no network requests and sends nothing elsewhere.

## The proxy

The proxy is off by default. When enabled, it listens on `127.0.0.1`, forwards requests to your configured base URL and reads token usage. It appends the model name and prompt-token count to the same temporary file and keeps nothing between requests. It searches a `usage` block, buffering at most the answer's last 64 KB; if none is found, it estimates from the request size. Answer text is discarded when the request ends. Request bodies are forwarded whole to avoid corruption; only the operator's size limit applies.

## Faults

A fault in the app or the observer never reaches a tool call or a model turn: the observer always exits `0` and answers `preToolUse` with a valid allow JSON, whatever happens to it. A project's own guard is outside the app and may deny a call deliberately; write it so an accident never becomes a denial.
