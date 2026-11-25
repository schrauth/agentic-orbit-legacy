# Agentic Orbit

You ever wondered what your multiagent setup is doing in the background?

Agentic Orbit shows you, at a glance. A live map of tool calls, model steps and subagents — pulses from the centre to their stations, a console-style call log beside the map, and a context ring that fills as the session goes. It runs as a local browser app beside any editor.

![Agentic Orbit showing a map and call log in the Fraunhofer light theme](docs/agenticorbit_main.png)

*Agentic Orbit showing a map and call log in the Fraunhofer light theme.*

Inspired from [lot-map](https://github.com/alexeyw/lot-map) by Aleksei Volodin.

## What you get

- **See everything.** Watch tool calls, model activity and subagents move across the map. Errors and refusals stay visible.
- **Read every call.** A live log shows the time, place and duration of each call. Repeated calls fold into one row.
- **Follow the work.** Subagents orbit the Agents station, memory calls get their own colour, and the context ring fills as the model works.
- **Make it yours.** Change colours, layout, speed, language, log size and theme while it runs. No restart.
- **Stay private.** The map runs locally and sends nothing anywhere. Labels are names only — a file, a host, a command. No prompts, code or command lines.
- **Use your setup.** A ready-made setup is included for GitHub Copilot in VS Code. Another IDE or agent host can feed the same map without changing the app — [what a host needs](app/adapters/README.md).

## Get started

**New here?** Start with the [quick setup for VS Code + GitHub Copilot](docs/app.md). It walks through the one-time hook installation and starting the local map. Watching a project only reads its events file; the one-time setup writes hook files into that project. Back up an existing `.github/hooks/hooks.json` before installing, because the installer replaces it.

- **[User guide](docs/usage.md)** — stations, map, hooks and settings.
- Using another IDE or agent host? See [setup instructions](docs/other-hosts.md) and [what a host needs](app/adapters/README.md).


## How it works

Agentic Orbit works in four steps:

1. **Observe:** a small observer captures what the agent does — through the agent's hooks or a sidecar.
2. **Append:** it writes one compact line per event to a local file. A line describes a tool call, a model request or a subagent, with names, timings and figures only — never prompts, code or command lines.
3. **Read:** a small local process watches that file, keeps the current state of the session and serves the page on `127.0.0.1`.
4. **Visualize:** the browser page connects to that process and draws every update as the map, the call log and the context ring.

The adapter is the host-specific part. The event format is stable, so another IDE or agent harness can write the same lines with its own observer and keep the same visualizer. The app adds no dependency to the watched project and never writes into it.

## More documentation

- [Memory, Skills and Hooks](docs/memory-skills-hooks.md)
- [Hooks and the event format](docs/hooks.md)
- [Development and visual previews](docs/development.md)
- [Privacy](PRIVACY.md)
- [Security](SECURITY.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE)
