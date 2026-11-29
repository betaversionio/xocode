---
title: Architecture
description: How the engine runs a workflow, and how undo works.
icon: EssentialsDashboard
keywords: engine core workspace state snapshots internals packages
---

xo has no framework knowledge. A generator describes what it needs (`detects`, `inputs`) and what to do (`steps`), and the engine just executes it. Supporting a new stack means writing a generator, not changing xo.

## Engine (`packages/core/src`)

```
runWorkflow(source, cwd)                       run.ts
  ├─ resolveSource → local dir                 loader.ts, github.ts (tarball cache), links.ts
  ├─ loadWorkflow  → validated Workflow        loader.ts
  ├─ detects / requires / conflicts            detect.ts, state.ts
  ├─ collectInputs                             inputs.ts
  ├─ runSteps                                  steps.ts
  │    ├─ if:            → evaluate()          expression.ts
  │    ├─ with:/run:     → render()            template.ts (Handlebars)
  │    ├─ xo/*           → builtins[name]      builtins.ts (+ glob.ts, detect.ts)
  │    └─ ./x, @github/… → composite | node    steps.ts (runCustomAction)
  └─ recordOperation (ok or failed)            state.ts
```

**Workspace** (`workspace.ts`): every file write goes through `ws.write()`. It:

- refuses paths outside the project
- skips writes that wouldn't change anything
- copies the original file to `.xo/snapshots/<opId>/` before the first write, and records each file as `created` or `modified`
- in dry-run, logs instead of writing

Commands go through `ws.exec()`, which works the same way for dry-run. Because built-ins never touch `fs` directly, dry-run and undo work for every action without extra code.

**State** (`state.ts`): `.xo/state.json` is a list of operations `{ id, name, source, status, files }`. `undo` pops the last one: it deletes created files (and any parent dirs left empty) and copies modified files back from their snapshots.

## Packages

- `@xo/core`: the engine above
- `@betaversion/xo`: commander CLI, bundled into one file with core (`ts-morph` stays external and is loaded only by `xo/ast-import`)
- `apps/api` + `apps/web` + `apps/vscode`: a registry and browse UI for generators. They point at GitHub sources; the CLI doesn't depend on them.
