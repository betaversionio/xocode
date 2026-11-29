# {{ inputs.name }}

{{#if inputs.description}}{{ inputs.description }}

{{/if}}pnpm + Turborepo monorepo.

## Setup

```bash
nvm use            # Node {{ inputs.nodeVersion }}
pnpm install
cp .env.example .env
pnpm dev
```

## Layout

- `apps/*` — deployable apps
- `packages/*` — shared libraries
- `packages/config/typescript` — `@{{ inputs.scope }}/typescript-config` (`base.json`, `next.json`, `nest.json`)
- `packages/config/eslint` — `@{{ inputs.scope }}/eslint-config` (flat configs: `base`, `next`, `nest`)
- `packages/config/prettier` — `@{{ inputs.scope }}/prettier-config`

## Scripts

- `pnpm dev` — run every app in dev mode
- `pnpm build` — build everything (cached by turbo)
- `pnpm lint` / `pnpm type-check` — checks across all packages
- `pnpm format` — prettier
- `pnpm deps` — interactive dependency upgrades (npm-check-updates); `pnpm deps:safe` — minor/patch only
