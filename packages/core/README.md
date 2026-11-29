# @xo/core

The xo engine: resolves a source, loads its `workflow.yaml`, checks `detects`/`requires`/`conflicts`, collects inputs, runs the steps, and records what changed so it can be undone. The `xo` CLI is a thin wrapper around it.

It's an internal workspace package, bundled into `@betaversion/xo` and not published on its own.

## API

```ts
import { runWorkflow, WorkflowError, undoLastOperation, listOperations } from "@xo/core";

const result = await runWorkflow("@github/me/generators/stripe", "/path/to/project", {
  inputs: { mode: "subscription" }, // pre-filled answers; anything missing is prompted
  dryRun: false,
  fresh: false,                     // re-download GitHub sources
});
result.workflow.name;   // "stripe"
result.operation?.files; // [{ path, change: "created" | "modified" }], undefined in dry run

try {
  await runWorkflow("./broken", cwd);
} catch (err) {
  // err.operation is set if files were changed before the failure, so undo can revert them
  if (err instanceof WorkflowError && err.operation) await undoLastOperation(cwd);
}

await listOperations(cwd);    // run history from .xo/state.json
await undoLastOperation(cwd); // revert the newest run; returns it, or null
```

| Export | |
|---|---|
| `runWorkflow(source, cwd, opts)` | run a workflow (source: `@github/...`, a path relative to `process.cwd()`, or a linked name) |
| `WorkflowError` | thrown when a step fails; `.operation` is set if files changed |
| `undoLastOperation(cwd)`, `listOperations(cwd)` | project history |
| `addLink`, `removeLink`, `resolveLink`, `listLinks` | short names (`~/.xo/links.json`) |
| `resolveSource`, `loadWorkflow`, `isPathSource`, `parseGitHubRef`, `isGitHubRef` | loading |
| `readProjectConfig(cwd)` | the project's `xo.config.yaml` / `.json` |
| `builtins` | the `xo/*` action table |
| Types | `Workflow`, `Step`, `InputDef`, `DetectRule`, `ActionDef`, `NodeActionContext`, `Scope`, `RunOptions`, `Operation`, `FileChange`, `Link`, `GitHubRef` |

See [docs/architecture.md](../../docs/architecture.md) for how the modules fit together.
