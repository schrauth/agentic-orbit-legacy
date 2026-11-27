# Set up: VS Code + GitHub Copilot

**Quick start for the ready-made Copilot setup.**

Agentic Orbit runs locally in your browser. The host reads the project's events file and serves the map on `127.0.0.1`; it does not write to the project. The one-time hook installation does write hook files there. You need Node.js and npm.

## First run

From the Agentic Orbit repository root, install and build the app once:

```bash
cd app
npm install
npm run build
```

Still in `app/`, install the hooks once for the project you want to watch. Replace the placeholder with that project's absolute path:

```bash
npm start -- init "/absolute/path/to/your/project"
```

**Important:** If the project already has `.github/hooks/hooks.json`, back it up first. The installer replaces that file.

Start the map server from `app/`, using the same absolute project path. **If you use the models included with GitHub Copilot, this is the only start command you need.** Those models do not use the loopback proxy.

```bash
npm start -- --workspace "/absolute/path/to/your/project"
```

Open <http://127.0.0.1:8318>, then start a new Copilot session so it loads the hooks. Keep the host running while you work. The workspace hooks provide the events; without a producer, the map stays empty.

## Optional setup

The observer is enough to show normal Copilot activity. **Memory**, **Skills** and **Hooks** stay dark unless the project has the corresponding setup:

- **Memory** lights only for MCP servers, shell commands or paths named in the app's setup. By default, only the MCP server `memory` is named.
- **Skills** lights when the agent runs a skill through its `skill` tool; the project must provide the skills.
- **Hooks** lights only when a project's own `preToolUse` guard refuses a call and reports it. The app does not install a guard.

[Memory, Skills and Hooks](./memory-skills-hooks.md) explains each setup, with examples and what stays dark.

### Start the map and loopback proxy together

Use the loopback proxy only if you bring your own OpenAI-compatible Chat Completions endpoint and want the map to show model requests and token usage in the context ring. The proxy is off by default and is not required for workspace hook activity.

To start both, run this from `app/` **instead of** the server-only command above:

```bash
npm start -- --workspace "/absolute/path/to/your/project" --proxy "https://llm.example.com/v1"
```

Replace `https://llm.example.com/v1` with your model server's base URL. Then set the custom model's base URL in your client to `http://127.0.0.1:8317/v1` so its requests go through the proxy. The map still opens at <http://127.0.0.1:8318>. If you set `--proxy-port`, use that port in the client's base URL instead.

## Other hosts and advanced options

For another IDE or agent host, see [Other IDEs and agent hosts](./other-hosts.md) and the [adapter guide](../app/adapters/README.md). The host can also read a specific events file with `--events-file <path>` instead of using `--workspace`; provide exactly one of these options. See the [hooks and event format](./hooks.md) for a producer's requirements.

The `init` command can also be called as `--install-hooks <dir>`. Use `--agent <id>` to select a host explicitly when more than one is known.

### Options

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

## Using the map

The page reconnects if the host restarts and keeps the last board while waiting; the new host replays the current session from the events file before tailing it, so an open call and its subagents come back with the map. The map scales to the window; on a wide window a console-style log sits beside it, on a narrow one below. The log shows each call with timestamp, station, label and duration, follows new events while scrolled to the bottom, and holds 50–500 lines (100 by default). The panel keeps its width whatever a line carries: a long label wraps inside its column instead of widening the page.

The top bar's side menu changes palette, layout, motion, pace, language and log size; page changes take precedence over the host's setup.

See the [privacy policy](../PRIVACY.md) for details of what the hooks record.
