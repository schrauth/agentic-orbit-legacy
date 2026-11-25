# Security

- The app makes no network requests except through the optional proxy (off by default), which listens on `127.0.0.1` and forwards to your configured base URL. The host serves the page on `127.0.0.1` and reads the selected events file plus any config file you explicitly provide.
- On tool calls, the observer reads one JSON payload from standard input, reduces it to names, ids, figures and a path tail or host, and appends one line to the OS temp folder. It runs no commands and reads no other files.
- The observer is fail-safe: within milliseconds it always exits `0` and answers `preToolUse` with valid allow JSON, even on bad input, a missing temp folder or when the app is stopped.
- The app installs no policy guard. A project's own `preToolUse` guard may deny only on an explicit rule match; it should allow in doubt, catch faults and always exit `0` because some hosts treat a crashed hook as a denial. See [Hooks for your project](docs/hooks.md#guards).
- The map and its rows show names only, never content; see [Privacy](PRIVACY.md) for exactly what is kept and where.

To report a vulnerability, please open an issue at https://github.com/schrauth/agentic-orbit/issues.
