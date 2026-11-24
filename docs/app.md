# Set up: VS Code + GitHub Copilot

**Installation and operation for the ready-made Copilot setup.**

Agentic Orbit is a browser app: a small Node host watches the workspace hook's events file and serves the live map on a page bound to your machine's loopback only. Nothing it shows is content — names, timings and figures. The observer lives in the Copilot adapter; the classifier is shared; the app itself is editor-independent — another agent host is one folder under [`app/adapters/`](../app/adapters/README.md) writing the same lines, with classifier cases only where tool names differ. [Other IDEs and agent hosts](./other-hosts.md) describes that port.

## 1. Install the workspace hooks (once per project)

Starting the host normally does **not** install hooks. From the repository root, install them first — this writes `.github/hooks/` into the project and exits:

```bash
cd app
npm install
npm run build
npm start -- init /absolute/path/to/the/project
```

`--install-hooks <dir>` is the same door under its flag name; `--agent <id>` picks the host when more than one is known.

If the project already has `.github/hooks/hooks.json`, back it up first: the installer overwrites that file. Start a new Copilot session afterwards so it loads the hooks. The app ships no guard: policy hooks belong to the project, and a `preToolUse` guard can report a refusal that lights the Hooks station (see [Hooks for your project](./hooks.md#guards)).

## 2. Watch the project

From `app/`:

```bash
npm start -- --workspace /absolute/path/to/the/project
```

Open <http://127.0.0.1:8318>. Pass the project path absolutely so the host and the hook agree on the events file. Without installed hooks the map stays empty; the host never writes into the project. To watch an events file directly instead, use `--events-file <path>`; provide exactly one of `--workspace` and `--events-file`.

The watched project needs a producer for the events file: the workspace hooks above, or its own hook writing the same lines (see [Hooks for your project](./hooks.md)).

## Three stations need project setup

Installing the observer feeds the map, but **Memory**, **Skills** and **Hooks** stay dark until the project is set up for them:

- **Memory** lights only for MCP servers, shell commands or paths named in the app's setup. By default, only the MCP server `memory` is named.
- **Skills** lights when the agent runs a skill through its `skill` tool; the project must provide the skills.
- **Hooks** lights only when a project's own `preToolUse` guard refuses a call and reports it. The app ships no guard.

[Memory, Skills and Hooks](./memory-skills-hooks.md) explains each setup, with examples and what stays dark.

## Another IDE or agent host

The app host and page do not know which editor produced the events. A port is one folder under [`app/adapters/`](../app/adapters/README.md): the host's lifecycle, its payload reader, its installer and its defaults, plus fixtures. A host without hooks can feed the same lines from a sidecar. `init` resolves the host whose markers exist, falls back to Copilot and says so, or takes `--agent <id>`. See [Other IDEs and agent hosts](./other-hosts.md) and the [wire format](./hooks.md).

## Options

| Option | Meaning |
| --- | --- |
| `--workspace <path>` | Workspace whose events file to watch; its file name is derived from the workspace path |
| `--events-file <path>` | Use this events file directly instead of deriving it from a workspace |
| `--port <n>` | Page port; default `8318`, bound to loopback only |
| `--config <file>` | Read initial map setup values from a JSON file |
| `init <dir>` | Write the agent's hook files into that project and exit |
| `--install-hooks <dir>` | The same as `init`, under its flag name |
| `--agent <id>` | Which agent to install for or name at startup; default: the one found in the project |
| `--proxy <baseUrl>` | Also start the loopback proxy for context-window telemetry |
| `--proxy-port <n>` | Proxy port; default `8317` |

The config file uses the setup keys: `language`, `coreName`, `layout`, `motion`, `pace`, `theme`, `background`, `colors`, `memoryServers`, `memoryCommands`, `memorySubcommands`, `memoryPaths`, `memoryLabels`, and `contextWindowLimit`. Their meaning is in the [user guide's setup table](./usage.md#setup). Without a config file, the palette defaults to dark and the memory servers to what the agent brings (`["memory"]` for GitHub Copilot); a config key always wins.

## Using the page

The page reconnects if the host restarts and keeps the last board while waiting. The map scales to the window; on a wide window a console-style log sits beside it, on a narrow one below. The log shows each call with timestamp, station, label and duration, follows new events while scrolled to the bottom, and holds 50–500 lines (100 by default).

The top bar's side menu changes palette, layout, motion, pace, language and log size; page changes take precedence over the host's setup.

The running host reads the events file and binds `127.0.0.1`; it writes nothing. The `init` / `--install-hooks` command is separate and intentionally writes hook files into the selected workspace. See the [privacy policy](../PRIVACY.md) for the details of what those hooks record.
