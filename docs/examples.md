---
title: Examples
description: Tested generators for a pnpm + Turborepo monorepo with Next.js, NestJS and Prisma.
icon: FilesArchive
keywords: monorepo turborepo pnpm next.js nestjs prisma postgres docker examples starter
---

The xo repo has a set of real generators in [`examples/`](https://github.com/betaversionio/xocode/tree/main/examples). They're tested end to end on every change: scaffold, add every generator, then `pnpm install`, `build`, `type-check`, `lint` and `format:check` all pass, and re-running a generator changes nothing.

| Generator | Creates |
| --- | --- |
| `monorepo` | pnpm workspaces + turbo, shared TypeScript / ESLint (flat) / Prettier configs, `.editorconfig`, `.nvmrc`, `.ncurc.json`, `CLAUDE.md`, and optionally `.github`, `.vscode`, `.claude` skills, Docker and an MIT license |
| `package` | `packages/<name>`: an ESM TypeScript library |
| `next-app` | `apps/<name>`: Next.js 15, React 19, Tailwind 4, plus a Dockerfile and compose service when the repo uses Docker |
| `nest-app` | `apps/<name>`: NestJS 11 with SWC and a health endpoint; depends on the database package when it exists |
| `database` | `packages/database`: Prisma 7 + Postgres, a compose service, `DATABASE_URL` and root `db:*` scripts |

## Use them {#use}

```bash
xo @github/betaversionio/xocode/examples/monorepo --dir my-app -i name=my-app -i scope=acme
cd my-app
xo @github/betaversionio/xocode/examples/database
xo @github/betaversionio/xocode/examples/next-app     # apps/web
xo @github/betaversionio/xocode/examples/nest-app     # apps/api
pnpm install && pnpm dev
```

Use short names if you run them often:

```bash
xo link @github/betaversionio/xocode/examples/next-app --as next-app
xo next-app -i name=admin -i port=3002
```

## Patterns worth copying {#patterns}

- **`files/` vs `templates/`.** Files that never change are copied as-is with `xo/copy`. Files with `{{ }}` are rendered with `xo/template`. Each folder is brought in as a whole tree in one step.
- **Optional parts get their own folder** (`files/github`, `files/docker`, `templates/license`), and the step is gated with `if: inputs.extras.includes('github')`.
- **Shared values in `xo.config.yaml`.** The monorepo writes `scope`, and every other generator uses `{{ config.scope }}`, so you never type it twice. It also writes a `generators:` list (source, description, example command), so agents working in the project know what to run.
- **`detects` with a `message`** refuses to run in the wrong place: outside a monorepo, or when `packages/database` already exists.
- **Detection drives templates.** `nest-app` checks for the database package first, and its `package.json` template adds the dependency with `{{#if steps.db.outputs.exists}}`.
- **Shared composite actions** in `examples/actions/`, used as `uses: ../actions/root-script`.
- **Each app owns its `compose.yaml`.** The root `docker-compose.yml` only lists them under `include:`, so adding a service is a one-line `xo/inject`.
- **Output passes Prettier for any name**, which is why the README template uses lists rather than tables whose column widths depend on the name.

> [!TIP]
> Fork the examples and change versions in `templates/**/package.json` and conventions in `files/` to make them yours. Test with `xo ./monorepo --dir /tmp/t -i name=t -i scope=t -i install=false --dry-run`.
