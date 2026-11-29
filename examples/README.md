# xo examples

Real generators for a pnpm + Turborepo monorepo (Next.js, NestJS, Prisma). They're tested end to end: scaffold, add every generator, then `pnpm install && pnpm build && pnpm type-check && pnpm lint && pnpm format:check` all pass. The apps start, and re-running a generator changes nothing.

| Generator | Creates |
|---|---|
| [`monorepo`](monorepo) | The base repo: pnpm workspaces, turbo, shared `typescript` / `eslint` (flat, v10) / `prettier` configs in `packages/config`, `.editorconfig`, `.nvmrc`, `CLAUDE.md`, and optionally `.github`, `.vscode`, `.claude` skills, Docker and an MIT `LICENSE`. Writes `xo.config.yaml` (`name`, `scope`, `node`), which the other generators read. |
| [`package`](package) | `packages/<name>`: an ESM TypeScript library (`@scope/<name>`) |
| [`next-app`](next-app) | `apps/<name>`: Next.js 15, React 19, Tailwind 4, standalone output. Adds a root `dev:<name>` script, plus a Dockerfile and compose service if the repo uses Docker |
| [`nest-app`](nest-app) | `apps/<name>`: NestJS 11 with the SWC builder and a `/api/health` endpoint. Adds the `@scope/database` dependency if `packages/database` exists |
| [`database`](database) | `packages/database`: Prisma 7 + `pg` adapter, a lazy client, a Postgres compose service, `DATABASE_URL` in `.env` / `.env.example`, and root `db:*` scripts |
| [`actions/`](actions) | Composite actions the generators share: `root-script` (adds a script to the root package.json) and `compose-include` (registers an app's `compose.yaml` in the root `docker-compose.yml`) |

## Use

From GitHub:

```bash
xo @github/betaversionio/xocode/examples/monorepo --dir my-app -i name=my-app -i scope=acme
cd my-app
xo @github/betaversionio/xocode/examples/database
xo @github/betaversionio/xocode/examples/next-app              # apps/web
xo @github/betaversionio/xocode/examples/nest-app              # apps/api
xo @github/betaversionio/xocode/examples/package -i name=utils
pnpm install && pnpm dev
```

From a clone, or with short names:

```bash
xo link examples/monorepo --as monorepo   # once per generator
xo monorepo --dir my-app -i name=my-app -i scope=acme
cd my-app && xo next-app -i name=admin -i port=3002
```

Leave out `-i` flags to be prompted. `--dry-run` shows the plan first, and `xo undo` reverts the last run. `pnpm install` output (`node_modules`, the lockfile) isn't tracked by undo.

## How they're put together

These examples are meant to be copied, so here's what to look at:

- **`files/` vs `templates/`:** files that never vary are copied byte-for-byte (`xo/copy`). Files with `{{ }}` are rendered (`xo/template`). Each folder is copied as a whole tree in one step.
- **Optional parts get their own folder** (`files/github`, `files/docker`, `templates/license`), and the step is gated with `if: inputs.extras.includes('github')`.
- **Shared values come from `xo.config.yaml`.** The monorepo writes `scope`, and every other generator uses `{{ config.scope }}`, so you never retype it.
- **`detects` with a `message`** refuses to run in the wrong place: outside a monorepo, or when `packages/database` already exists.
- **Detection steps drive templates.** `nest-app` runs `xo/file-exists` on the database package first, and its `package.json` template includes the dependency with `{{#if steps.db.outputs.exists}}`.
- **Shared actions** live in `actions/` and are used with `uses: ../actions/root-script`.
- **Each app owns its `compose.yaml`.** The root `docker-compose.yml` only `include:`s them, so adding a service is a one-line `xo/inject`, and indentation doesn't matter.
- **Output passes Prettier** for any project or app name. That's why the README template uses lists instead of tables whose column widths would depend on the name.

## Adapting them

Fork, then change versions in the `templates/**/package.json` files, edit `files/` to match your conventions, and run your generators against a scratch dir:

```bash
xo ./monorepo --dir /tmp/t -i name=t -i scope=t -i install=false --dry-run
```
