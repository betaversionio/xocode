# CLAUDE.md

xo runs generator workflows against a project: `xo <source>` loads a `workflow.yaml` from GitHub, a local folder, or a linked name, asks for inputs, and runs its steps. Every file write is snapshotted, so `xo undo` reverts it. The engine has no framework knowledge.

Single user (the author). There's no backwards compatibility to keep: when something is wrong or redundant, change or delete it. Don't add shims.

## Layout

pnpm workspaces + Turborepo, Node >= 20.

| Path | What |
|---|---|
| `packages/core` (`@xo/core`) | The engine. All workflow logic. |
| `packages/cli` (`@betaversion/xo`, bin `xo`) | Commander CLI. tsup bundles core and its deps into one CJS file; `ts-morph` stays external. |
| `packages/shared`, `packages/database` | Zod schemas / Prisma for the API |
| `apps/docs` (`@xo/docs`) | Docs site: React Router 7, prerendered from `docs/*.md` to static HTML, deployed to GitHub Pages (https://betaversionio.github.io/xocode/) by `.github/workflows/docs.yml`. Ported from termloop's docs app. |
| `apps/api` (NestJS), `apps/web` (Next.js), `apps/vscode` | Registry + website + editor sidebar. They point at GitHub sources; the CLI doesn't call the API. |
| `skills/xo/` | Agent skill (SKILL.md + reference.md + examples.md). Bundled into the CLI as text (`xo skill install|print`) and symlinked at `.claude/skills/xo`. |
| `examples/` | Real, end-to-end-tested generators (monorepo, next-app, nest-app, package, database, shared actions). If engine behaviour changes, re-run them: scaffold → add all → `pnpm install && pnpm build && pnpm type-check && pnpm lint && pnpm format:check`. |
| `docs/` | User docs, rendered by `apps/docs`. Each page needs frontmatter (`title`, `description`, `icon` — an `@betaversion/icons-react` name registered in `apps/docs/src/lib/nav.ts`, `keywords`) and an entry in `docs/_meta.json` (sidebar order). Link pages as `./other.md#anchor`; callouts are `> [!NOTE]` / `> [!TIP]` / `> [!WARNING]`. `apps/web/src/app/docs/` still has older hand-written copies. |

## Commands

```bash
pnpm install
pnpm --filter @xo/core type-check
pnpm build:cli          # core + CLI (CLI bundles core's dist)
pnpm link:cli           # build + `npm link` → global `xo` runs this repo's build
pnpm link:examples      # xo monorepo | package | next-app | nest-app | database
pnpm dev:xo             # watch core + CLI (+ skills/xo); a linked `xo` picks up changes
pnpm test:examples      # scripts/test-examples.sh: scaffold + all examples → install/build/type-check/lint/format/idempotency
pnpm pack:cli
pnpm --filter @xo/docs dev     # docs site on http://localhost:5181/xocode/
```

**Releasing the CLI** (`@betaversion/xo`): bump `packages/cli/package.json` `version`, commit, then `git tag cli-v<version> && git push origin cli-v<version>`. `.github/workflows/release.yml` builds, smoke-tests, publishes to npm with provenance (needs the `NPM_TOKEN` secret) and creates a GitHub release. Prereleases (`1.2.0-beta.1`) publish under the `beta` dist-tag.

The same commands are VS Code tasks (`.vscode/tasks.json`): **⭐ xo — Setup** (build + link CLI + examples) and **🧪 xo — Test Examples**. pnpm 12 everywhere (`packageManager: pnpm@12.24.0`, here and in `examples/monorepo`; Dockerfiles follow it via corepack). pnpm 12 ignores the `"pnpm"` field in package.json: settings like `allowBuilds` and `verifyDepsBeforeRun` live in `pnpm-workspace.yaml`.

There's no test suite. To verify, build, then run the CLI against a throwaway generator and project in the scratchpad: do a `--dry-run` (it must write nothing), then a real run, a re-run (should report no changes), and `xo undo` (`diff -r` against a copy of the original).

## Engine (`packages/core/src`)

Flat modules. `docs/architecture.md` has the call graph.

- `run.ts`: `runWorkflow(source, cwd, opts)`. Resolve → load → detects/requires/conflicts → inputs → steps → record the operation (also when a run fails after changing files). Throws `WorkflowError` (with `.operation`) on step failure.
- `loader.ts`: `resolveSource` (`@github/…`, `./path`, or a link name) and `loadWorkflow` / `loadAction`, with shape validation. Old keys (`jobs`, `on`, `runs`) throw a clear error.
- `github.ts`: tarball download to `~/.xo/cache/github/<owner>/<repo>/<ref>`. Pinned refs (`@tag`) are cached forever; branches are fetched once per process (`--fresh` forces).
- `steps.ts`: `runSteps` (parallel batching), `runStep` (`if` → render `with` → built-in or custom action), and composite/node actions.
- `builtins.ts`: a `Record<"xo/name", (args, ctx) => outputs>` map.
- `workspace.ts`: **every** project write goes through `ws.write()` / `ws.copyIn()` / `ws.track()`, and every command through `ws.exec()`. This one place handles dry-run, undo snapshots, refusing paths outside the project, and skipping unchanged writes.
- `state.ts`: `.xo/state.json` operations plus `.xo/snapshots/<opId>/`. Undo pops the last operation.
- `template.ts`: one Handlebars instance with helpers. `render` / `renderDeep`.
- `expression.ts`: `if:` is evaluated as JS with `inputs, config, steps, env`. It throws on errors and rejects `{{ }}`.
- `inputs.ts`: pre-filled value → default → prompt, with validation. Fails without a TTY if a value is missing.

### Rules when changing the engine

- Built-ins must not use `fs` to write project files. Go through `ctx.ws` so dry-run and undo keep working. Read generator files (`ctx.dir`) with `fs` directly.
- `with:` is rendered once in `runStep`. Built-ins get final strings and must not render args again; only file *contents* (`xo/template`) get rendered.
- File edits stay idempotent (re-running a generator must be safe).
- A new built-in or a behaviour change means: update the `builtins` map, then `docs/actions.md`, `apps/web/src/app/docs/actions/page.tsx`, **and `skills/xo/`** (agents rely on it being exact).
- Core takes `cwd` explicitly. The only `process.cwd()` is in `runWorkflow`, to resolve relative source paths.
- A new runtime dependency of core must be bundled: it's covered if listed in the CLI's tsup `noExternal`, or because it isn't a CLI dependency. Heavy deps should be lazy-`import()`ed where they're used, like `ts-morph`.

## Conventions

- TypeScript strict. Core uses `.js` import suffixes.
- In YAML, `uses: "@github/..."` must be quoted (`@` is reserved).
- Commits use gitmoji: `<emoji> lowercase subject` (see `.claude/skills/commit`).

## Known limits

- `run:` and `xo/script` aren't tracked by undo. `xo/install-pkg` snapshots package.json and lockfiles but not `node_modules`.
- Node actions are skipped in dry-run, and only files they `track()` are undoable.
- `xo undo` only reverts the most recent run.
