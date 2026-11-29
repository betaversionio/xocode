---
name: typecheck
description: Run TypeScript typechecks across the monorepo
disable-model-invocation: true
argument-hint: "[optional: package name, e.g. web | api | database — default all]"
allowed-tools:
  - Bash
  - Read
---

Run TypeScript typechecks. Default is all packages.

- No argument → `pnpm type-check` (turbo runs `type-check` in every package)
- A name → find the package under `apps/<name>` or `packages/<name>` and run `pnpm --filter ./apps/<name> type-check` (or `./packages/<name>`)

After running:

- If clean, say so
- If errors, group them by file and summarize. For each error, briefly explain what's wrong and how to fix it.
