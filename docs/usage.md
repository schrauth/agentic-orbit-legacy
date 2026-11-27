# User guide

Agentic Orbit shows Copilot activity as a live map in a browser app on your machine. This guide covers the map, its setup and where its events come from; to install and run it, see [Installation and operation](./app.md).

## The stations

| Station | When it lights up |
| --- | --- |
| **Operator** | your messages, and the questions and files sent to you |
| **Model** | each model request the proxy measures, and tools without a station of their own |
| **Memory** | MCP servers and shell commands or paths you name in the setup; otherwise dark |
| **Files** | file tools, and shell commands that only read, search, move, delete or edit files (`cat`, `grep`, `mv`, `rm`, `sed`, `tee`, `find … -delete`) |
| **Shell** | every other shell command |
| **Network** | web fetch/search, MCP servers, and network shell commands: `curl`, `gh`, `ssh`, `rsync`, `git push`, `npm install`, `docker pull` and the like — also inside `$(…)` |
| **Browser** | browser tools — none of Copilot's yet, so it waits |
| **Agents** | subagents; their calls start here |
| **Skills** | a skill the model runs, named in the row |
| **Hooks** | a producer reports a deliberate refusal (`status: "blocked"`); the row names the tool |

Three stations need project setup: **Memory**, **Skills** and **Hooks**. [Memory, Skills and Hooks](./memory-skills-hooks.md) explains what each needs.

### Memory is yours to name

**Memory** lights up only for what you name in the setup: an MCP server in `memoryServers` (default: `memory`), a shell command in `memoryCommands`, or a path fragment in `memoryPaths`. Without one, the station stays dark — nothing is lost, it simply has nothing to watch.

### What waits

A few things are drawn and ready, but nothing reports them yet:

- **Browser** waits: no Copilot tool maps to it, so fetched pages light **Network** instead.
- **A call in the background** would keep its light and clock hands after its turn ends, until the task reports it ended. No event says which call that is, so every call ends with its turn.

Both stay outside the smoke test because there is nothing to fire at them.

### How shell commands are read

The stations go by the command's *name*, not what it does:

- **Windows:** PowerShell tools are read like Bash — `Get-Content` and `Select-String` light **Files**, `Invoke-WebRequest` lights **Network**. A program run by full path is read by its name, also from a quoted path with a space; `CURL.EXE` is `curl`.
- **Side effects don't count:** a script that opens a connection itself, such as `python -c "…"`, shows as **Shell**.
- **Wrappers are transparent:** a command behind `sudo`, `env`, `timeout`, `nohup`, `xargs` and the like is read as the command it runs, and `find … -exec` as the command it is told to run.
- **`npx`** counts as **Network** only with `-y`; without it, it mostly runs what is installed already.

## Reading the map

The map has two layers. The **live layer** shows who is working: a pulse leaves an origin and flies to a station. The **wear layer** shows where work has gone: each station's spoke thickens with use. A straight line runs only between an origin — the centre, or a subagent's planet — and a station, never between two stations. Lines between stations are the route, and they bend.

### The still map

Ten stations sit on a ring around the centre, each joined to it by one spoke. A spoke grows thicker and brighter the more its station is used, and every call counts, whether the main loop or a subagent made it. At the end of a session the spokes keep where the work went.

A thin line joins the last seven stations the main loop went through, in order, and its newest leg draws itself. A leg stays for 40 seconds and then fades over 20, so a minute after the work stops only the spokes are left. Model steps are left out, or every leg would pass through **Model**.

### What moves

A call sends a pulse from its origin to its station, and a smaller one returns when it ends. Refusals and errors turn it red. Your own message comes the other way: a hollow pulse on a dashed line, from **Operator** to the centre.

Two clock hands grow around a station while a call runs: the inner one goes round in a minute, the outer one in ten.

Calls that start together fly side by side, and a station with more than one call running carries their number at its top right, such as `×3`.

### What stays

A red dot at a station's top left counts errors and refusals there and stays until your next message.

A station that has counted calls shows their total in small type under its name.

The ring around the centre fills as the session goes, with the percentage above the model name or brain icon. It turns amber at 70% and red at 90%. It needs the loopback proxy; see [How it sees Copilot work](#how-it-sees-copilot-work).

### How long things last

| Element | Lifetime |
| --- | --- |
| Pulse, return, ripple | about a second |
| Route leg | 40 s, then a 20 s fade |
| Subagent planet | 60 s after its loop ends, then a 20 s fade |
| Error and refusal dot | until your next message |
| Spoke wear | the whole session; a new session starts over |

### Special stations

A memory call flies in a colour of its own, a teal by default, and the number under **Memory** counts its calls. The station lights only for what the setup names; see [Memory is yours to name](#memory-is-yours-to-name).

The **Agents** station marks subagents and glides outward from the ring while any is present, returning when the last planet is gone. Each active subagent circles it as a small planet on its own orbit; its calls start there. The first four take the four inner rings, one each; later subagents share one wide outer ring. A planet keeps its ring, place and colour while it is on the map, and its seat opens only after it has fully faded. Every planet has its own hue; above six agents, the hues repeat. A legend at the map's bottom left names each colour with the subagent's short description.

**Skills** names the skill the model runs in its row; a producer's deliberate refusal lands red on **Hooks** with the tool's name. Both need project setup; see [Memory, Skills and Hooks](./memory-skills-hooks.md).

### A change of model

The centre and the **Model** station ring for a few seconds, and the feed gets a row such as `gpt 5.2 → gpt 5.2 high`.

### The answer

One wide ring leaves the centre when the answer is ready.

### The feed below the map

Under the map are the current activity line and the last rows:

| Marker | Meaning |
| --- | --- |
| `●` | running |
| `·` | done |
| `✕` | failed or blocked |
| `◆` | a change of model |

Finished calls that follow one another at one station fold into one row, marked `+2` for the two it also stands for. The line names an open call first; when no call is open but a subagent is still working between its calls, it names that subagent as `Agents: <name>`, with the other active subagents counted. While the model thinks — the person's message open, no call running, no subagent at work, the centre breathing — the line says so; an open call or the finished turn takes the words back, and a new message or the turn's end closes any subagent seat still open. The map has no zoom or fold controls: it scales with the window, and the looks menu at the top bar tunes the rest.

## How it sees Copilot work

Two decoupled sources are available. The observer hook — the map's main feed — is Copilot's and reports Copilot's events only; a project's own guard can be a second producer and write only when it denies a call. No other agent host reaches the map yet: another IDE or host needs its own adapter writing the same compact lines. [Hooks for your project](./hooks.md) shows the format; [Other IDEs and agent hosts](./other-hosts.md) covers the port.

### Workspace hooks

The app's `init <path>` command (or `--install-hooks <path>`) writes `.github/hooks/hooks.json` and `.github/hooks/agentic-orbit-hook.js` into the project. The app ships no guard. The observer appends one compact JSON line per call to a file in the OS temp folder; a project's own guard appends one only when it denies. Each line holds metadata only: the event, tool name, ids, timings, status, a short description, a command's name, a skill's name, a file's last two path parts, and an address's host — never a directory above the file, a query string or a login. The app watches that file and turns the lines into map events: a session's start and model, your messages, every tool call's start and end, failures, and the end of a turn.

The observer is fail-safe by design: it always exits `0` within milliseconds and answers `preToolUse` with a valid allow JSON, even when the app is not running, so it never blocks the agent. Hooks are loaded when a Copilot session starts, so install them before starting a new session.

### A deliberate refusal

The app ships no guard and enforces no policy: that belongs to the project. A project's own `preToolUse` hook can deny a call and append one names-only line with `status: "blocked"` to the same events file. The map then lights the **Hooks** station red and names the tool, never the command line or the path. A denial without that line only marks the tool's own station, because Copilot reports the failed call there. [Hooks for your project](./hooks.md#guards) shows the line and the hook shape.

If you write such a guard, keep it safe: deny only on an explicit rule match, answer allow in doubt, catch your own faults and always exit `0` within milliseconds — Copilot counts a crashed command hook as a denial. A timeout falls through to the normal permission flow, so a hung guard cannot block a call.

### The loopback proxy

The proxy is optional and supplies the context-window ring. See [Start the map and loopback proxy together](./app.md#start-the-map-and-loopback-proxy-together) for the command and the base URL to set in your model client. The proxy forwards requests to your configured model endpoint and appends a `modelStep` line to the shared events file for each measured chat request. The map shows those steps and uses the prompt-token counts for the ring.

### Other agent hosts

The map is host-neutral, and a ready-made adapter ships for GitHub Copilot in VS Code today. The feed is open: another IDE or agent host needs its own adapter writing the same compact lines, and, where its tool names differ, a classifier entry. The app host, page and optional proxy do not change. [Where host knowledge lives](./other-hosts.md) describes the producer mapping, the classifier seam and the rules a port must keep.

## Setup

The app reads its setup from a JSON file passed with `--config` (see [Installation and operation](./app.md)); the page's side menu overrides palette, layout, motion, pace and language while it runs. An agent brings its own defaults, and a config key always wins. The keys:

| Key | Default | Meaning |
| --- | --- | --- |
| `coreName` | Brain icon | Optional label of up to ten characters in place of the brain icon. A known model name takes precedence over both. |
| `contextWindowLimit` | `128000` | Tokens the ring is full at |
| `layout` | `you-top` | `you-top` / `you-bottom` |
| `language` | `en` | `en`, `ru`, `es`, `fr`, `de`, `it` or `pt` |
| `theme` | `dark` (CLI) | `auto` / `dark` / `light` / `fraunhofer` (Fraunhofer light theme) |
| `background` | `solid` | `solid` or `transparent` |
| `colors` | — | Colours that replace the map's own, each written as `name=#rrggbb`, comma-separated. Names: `background`, `node`, `line`, `spoke`, `text`, `label`, `faint`, `accent`, `active`, `error`, `memory`, `memoryActive`, `route` |
| `motion` | `full` | `full` / `reduced` |
| `pace` | `normal` | `normal` / `slow`, which draws every data exchange at half speed |
| `memoryServers` | the agent's list (`["memory"]` for GitHub Copilot) | MCP servers whose tools read as Memory |
| `memoryCommands` | `[]` | Shell command names that read as Memory |
| `memorySubcommands` | `[]` | Shell subcommands that read as Memory |
| `memoryPaths` | `[]` | Path fragments: a file path holding one reads as Memory |
| `memoryLabels` | `[]` | MCP tool relabelings as `tool=name`, e.g. `search=wiki` |

The proxy has no config key: it is started with `--proxy <baseUrl>`. Use `--proxy-port` only to override the default port `8317`. The events file's place is a CLI flag (`--events-file`) or derived from the `--workspace` path.

## Privacy

The map uses names and activity metadata, not prompt or tool content. See the [privacy policy](../PRIVACY.md) for what the hook and optional proxy observe and keep.
