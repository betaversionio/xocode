# CLAUDE.md

{{ inputs.name }} — pnpm workspaces + Turborepo monorepo{{#if inputs.description}}: {{ inputs.description }}{{/if}}.

## Layout

- `apps/*` — deployable apps. `packages/*` — shared libraries (`@{{ inputs.scope }}/<name>`, `workspace:*`).
- Shared configs: `@{{ inputs.scope }}/typescript-config` (extend `base.json` / `next.json` / `nest.json`), `@{{ inputs.scope }}/eslint-config` (flat: `/base`, `/next`, `/nest`), `@{{ inputs.scope }}/prettier-config`.
- Node {{ inputs.nodeVersion }} (`.nvmrc`), pnpm via `packageManager`.

## Commands

```bash
pnpm install
pnpm dev                          # all apps
pnpm --filter @{{ inputs.scope }}/<name> dev   # one package
pnpm build | pnpm lint | pnpm type-check
```

Verify changes with `pnpm type-check && pnpm lint && pnpm build`.

## Conventions

- Every package has `build`, `type-check`, `lint`, `clean` scripts so turbo can run them.
- New apps/packages: run a generator listed under `generators` in `xo.config.yaml` (e.g. its `example` command) instead of writing boilerplate. They follow these conventions. `--dry-run` first; `xo undo` reverts.
- Commits use gitmoji: `<emoji> lowercase subject`.
