---
title: Actions
description: Every xo/* built-in, plus composite and node actions.
icon: EssentialsSettings
keywords: xo/copy xo/template xo/inject xo/append xo/json xo/env ast-import install-pkg detect ask composite node action
---

## Built-in actions

Paths in `from` are relative to the generator (or action) folder. Every other path is relative to the project.

### Files

| Action | `with` | Does |
|---|---|---|
| `xo/copy` | `from`, `to` | Copies as-is. `from` can be a file, a directory, or a glob (`files/**`). For a directory or glob, `to` is a directory and the tree under the glob's base is kept. For a file, a `to` ending in `/` means "into this dir". |
| `xo/template` | `from`, `to` | Like `xo/copy`, but renders each file's contents and file name with Handlebars. |
| `xo/append` | `file`, `content` | Appends content on its own line. Creates the file if needed. Skipped if the content is already in the file. |
| `xo/inject` | `file`, `content`, `after` *or* `before` | Inserts content on a new line after or before the first occurrence of a marker. Fails if the marker isn't found. Skipped if the content is already there. Repeated `after:` inserts stack in reverse order, so use `before:` an end marker to keep insertion order. Indentation isn't adjusted. |
| `xo/replace` | `file`, `find`, `replace`, `regex?` | Replaces every occurrence. `find` is literal unless `regex: true` (then `$1` works in `replace`). |
| `xo/json` | `file`, `path?`, `value` | Sets `path` (dot path, e.g. `scripts.dev`) to `value`. Objects are deep-merged. Without `path`, `value` is merged into the root. Refuses to touch files that aren't valid JSON (e.g. tsconfig with comments). |
| `xo/env` | `variables`, `file?` (default `.env`) | Sets `KEY=value` lines, replacing existing keys. |
| `xo/ast-import` | `file`, `import` (name or list), `from`, `default?` | Adds a TS/JS import, merging into an existing import from the same module. |

### Packages and scripts

| Action | `with` | Does |
|---|---|---|
| `xo/install-pkg` | `pkg` (space-separated or list), `dev?`, `pm?` | Installs with the detected package manager (pnpm, bun, yarn or npm), or `pm` if given. Snapshots package.json and the lockfile for undo. |
| `xo/script` | `file`, `args?` | Runs a script from the generator folder, in the project dir: `.js` with node, `.sh` with sh, anything else directly. Not tracked by undo. |

### Detection

These are read-only and also run in `--dry-run`. Use them with `id` and read their outputs.

| Action | `with` | Outputs |
|---|---|---|
| `xo/detect-pm` | | `value`: `pnpm`, `bun`, `yarn` or `npm` |
| `xo/detect-lang` | | `value`: `typescript`, `javascript`, `dart`, `go`, `rust`, `python` or `unknown` |
| `xo/file-exists` | `path` | `exists` |
| `xo/pkg-installed` | `pkg` | `installed`, `version` |
| `xo/read-json` | `file`, `path` | `value` |

### Interaction

| Action | `with` | Does |
|---|---|---|
| `xo/ask` | `inputs` (same schema as workflow inputs) | Asks mid-workflow, for example after detection. The answers become outputs. |
| `xo/message` | `message`, `level?` (`info`, `warn`, `success`) | Prints a message. |

```yaml
- id: confirm
  uses: xo/ask
  with:
    inputs:
      overwrite: { type: confirm, prompt: "Overwrite existing config?" }
- if: steps.confirm.outputs.overwrite
  uses: xo/copy
  with: { from: files/config.ts, to: config.ts }
```

## Custom actions

Point `uses` at a folder with an `action.yaml`, a `.yaml` file, or a `.js` file:

```yaml
- uses: ./actions/barrel                       # local, relative to the generator
- uses: "@github/me/xo-actions/barrel@v1"      # from GitHub — quote it (YAML reserves @); pin a tag
```

An action's `inputs` are filled from `with`, then from their defaults, then by prompting. They're validated the same way as workflow inputs.

### Composite action

A composite action is a reusable list of steps. Inside it, `inputs` and `steps` refer to the action's own values. `from:` paths resolve against the action's folder.

```yaml
# actions/barrel/action.yaml
name: barrel
inputs:
  dir: { required: true }
  export: { required: true }
outputs:
  file: "{{ inputs.dir }}/index.ts"
steps:
  - uses: xo/append
    with:
      file: "{{ inputs.dir }}/index.ts"
      content: "export * from './{{ inputs.export }}';"
```

### Node action

A node action is a JS file whose default export gets a context object and may return outputs. Use it when YAML isn't enough.

```yaml
# action.yaml
name: rename
inputs:
  from: { required: true }
main: index.js
```

```js
// index.js (CommonJS or ESM)
const fs = require("node:fs");
const path = require("node:path");

module.exports = async ({ inputs, cwd, actionDir, dryRun, env, track }) => {
  const file = "src/config.ts";
  await track(file); // snapshot before writing so `xo undo` can restore it
  fs.writeFileSync(path.join(cwd, file), `export const name = "${inputs.from}";\n`);
  return { file };
};
```

Node actions are skipped in `--dry-run`. If you write files without calling `track()` first, `xo undo` can't revert them.
