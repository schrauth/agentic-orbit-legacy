# Contributing

Thanks for helping improve Agentic Orbit, a local browser map of agent activity.

## Checks

From the repository root, run:

```bash
cd app && npm ci && npm test
```

This type-checks, builds and tests the app. CI runs the same checks for pull requests and pushes to `main`. Preserve the privacy and security guarantees in [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md); keep host-specific code in [app/adapters/](app/adapters/README.md).

## Pull requests

Target `main`. Summarize what changed and why, list the checks you ran, and mention anything you did not check.
