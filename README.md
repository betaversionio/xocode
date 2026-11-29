<div align="center">
  <img src="https://raw.githubusercontent.com/betaversionio/xocode/main/apps/web/public/android-chrome-512x512.png" width="96" alt="xo logo" />
  <h1>xo</h1>
  <p>Run generator workflows from GitHub or local folders against your project. Every change can be undone.</p>
</div>

---

```bash
npm install -g @betaversion/xo

xo @github/me/generators/stripe              # run a generator from GitHub
xo @github/me/next-app --dir my-app          # scaffold into a new folder
xo ./my-generator -i name=Button --dry-run   # local folder, preview only
xo undo                                      # revert the last run
```

A generator is a folder with a `workflow.yaml`:

```yaml
name: component
detects:
  - pkg: react
inputs:
  name: { prompt: Component name?, required: true }
steps:
  - uses: xo/template
    with:
      from: templates/component.tsx
      to: "src/components/{{ kebabCase inputs.name }}.tsx"
  - uses: xo/append
    with:
      file: src/components/index.ts
      content: "export * from './{{ kebabCase inputs.name }}';"
```

- **One command:** `xo <source>`, where the source is `@github/owner/repo[/path][@tag|#branch]`, a local path, or a name from `xo link`.
- **Safe on real projects:** every write is snapshotted, edits are idempotent, writes outside the project are refused, and `xo undo` also cleans up a run that failed partway.
- **No framework knowledge in the engine:** generators declare what they need (`detects`, `requires`, `conflicts`) and what to do (`steps`).

## Docs

📖 **https://betaversionio.github.io/xocode/**


- [Writing generators](docs/workflows.md): layout, `workflow.yaml`, inputs, expressions, undo
- [Actions](docs/actions.md): `xo/*` built-ins, composite and node actions
- [CLI](docs/cli.md): sources, options, links, config, files
- [Architecture](docs/architecture.md): how the engine is put together
- [Examples](examples): tested generators for a pnpm + Turborepo monorepo (Next.js, NestJS, Prisma)

## Repo

pnpm + Turborepo monorepo.

| Path | |
|---|---|
| `packages/core` | `@xo/core`, the engine |
| `packages/cli` | `@betaversion/xo`, the `xo` binary |
| `apps/web` | website, docs and generator browser |
| `apps/api` | registry API (NestJS + Postgres) |
| `apps/vscode` | VS Code extension |
| `examples/` | example generators |
| `skills/xo/` | agent skill (`xo skill install`) |

```bash
pnpm install
pnpm build
pnpm type-check
node packages/cli/dist/index.js --help
```

## License

MIT
