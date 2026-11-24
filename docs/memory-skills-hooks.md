# Memory, Skills and Hooks

Installing the observer feeds the map, but three stations need project setup. They stay dark until the project is ready for them, and each has its own reason:

- **Memory** needs names: the map cannot guess which MCP server, shell command or path is memory.
- **Skills** need the agent to run them through its `skill` tool.
- **Hooks** need a project guard that reports a deliberate refusal.

The rest of this page explains each setup and what stays dark.

## Memory

**What it shows.** A memory call flies as a solid pulse in its own colour; the number under the station counts them.

**Why it is opt-in.** The map only knows a call is memory if you name it. A call you do not name is classified like any other: its tool, command or path decides between Files, Shell, Network and Model, and it does not land on Memory. Without a name, the station stays dark — nothing is lost, it simply has nothing to watch.

**What to configure.** The app reads these keys from the JSON passed with `--config` (see [the setup table](./usage.md#setup)):

| Key | What it names |
| --- | --- |
| `memoryServers` | MCP server names. Default: `["memory"]`; both `mcp__server__tool` and `mcp_server_tool` are read. |
| `memoryCommands` | Shell command names that are memory. |
| `memorySubcommands` | Shell subcommands that are memory. |
| `memoryPaths` | Path fragments: a file path holding one reads as Memory. |
| `memoryLabels` | Relabels an MCP memory tool by the name the map sees after its server prefix, as `tool=name` (e.g. `search=wiki`). |

An MCP server you do not name is not Memory: its calls land on **Network**. An empty `memoryServers` list disables the default.

**Example.** Save this as `map.json` and pass it to the host:

```json
{
  "memoryServers": ["memory", "wiki"],
  "memoryCommands": ["recall"],
  "memoryPaths": ["notes/"],
  "memoryLabels": ["search=wiki"]
}
```

```bash
cd app
npm start -- --workspace /absolute/path/to/the/project --config /absolute/path/to/map.json
```

The page's side menu does not edit these keys; they come from the config file.

## Skills

**What it shows.** A skill the model runs, named in the row.

**Why it is opt-in.** The map does not define skills. The project's agent host does, and the station lights only when the agent runs one through its `skill` tool. The observer takes the skill's name from that call — never its text or instructions.

**What to configure.** There is no app-side key for Skills. The project's agent host must provide skills the agent can run, and the agent must call its `skill` tool. How they are defined is the host's business; the map only sees the call and its name. If the project has no skills, the station stays dark.

For another agent host, its producer must send a `skill` call with the name:

```json
{"v":1,"event":"preToolUse","callId":"sk1","tool":"skill","skill":"commit"}
```

The row shows `commit`; without a name, it falls back to the generic word. See [Hooks for your project](./hooks.md) and [Other IDEs and agent hosts](./other-hosts.md).

## Hooks

**What it shows.** A deliberate refusal from a project's own guard, red at the **Hooks** station, with the tool's name.

**Why it is opt-in.** The app ships no guard and defines no policy. The observer's workspace hooks feed the map; the **Hooks** station is about refusals, not about installing those hooks. Copilot reports a denied call as a failure at the tool's own station; the Hooks station lights only when the guard also appends a `status: "blocked"` line to the same events file. A deny without that line turns the tool's own station red, not Hooks.

**What to configure.** For Copilot, put the guard in its own `.github/hooks/guard.json` (Copilot loads every `*.json` there) or add it to the observer's `preToolUse` array. If you edit `hooks.json`, keep the observer's entries: the installer overwrites that file. The guard returns deny and appends one names-only line:

```json
{"v":1,"event":"errorOccurred","callId":"t1","tool":"edit_file","status":"blocked"}
```

[Hooks for your project](./hooks.md#guards) shows the hook shape, the reason string and the safety rules: deny only on an explicit rule match, allow in doubt and exit `0` — Copilot counts a crashed command hook as a denial. Another host's guard can append the same line; the station only reads the event.

## Check it

1. Call a memory source named in the config; **Memory** pulses.
2. Run a skill; its name appears under **Skills**.
3. Trigger one of the guard's rules; the row lands on **Hooks**, red, with the tool's name.

If a station stays dark, its setup above is the first place to look.

## What stays dark

- **Memory** with no memory server, command or path named.
- **Skills** when the agent has no skills or runs them without the `skill` tool.
- **Hooks** when the project has no guard, or the guard denies without the blocked line.

That is expected: the map shows what the project actually reports, and nothing else.
