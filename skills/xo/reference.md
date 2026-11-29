# xo reference

## workflow.yaml

| Key | Type | Meaning |
|---|---|---|
| `name` | string | Workflow name (default: folder name). Recorded in `.xo/state.json`, matched by `requires` / `conflicts`. |
| `description` | string | Shown in docs / registries. |
| `detects` | rule[] | All must pass or the run is refused. |
| `requires` | string[] | Workflow names that must have run successfully in this project. |
| `conflicts` | string[] | Workflow names that must not have run here. |
| `inputs` | map | Values the workflow needs (see below). |
| `steps` | step[] | **Required.** Run in order. |

Removed keys produce an error: `on`, `jobs`, `needs` (and `runs` in action.yaml).

### detects rules

| Rule | Passes when |
|---|---|
| `{ file: path }` | path exists (file or dir) in the project |
| `{ pkg: name }` | name is in package.json dependencies, devDependencies or peerDependencies |
| `+ exists: false` | the file or package is **absent** |
| `+ equals: "x"` | value equals x (for `pkg`: the version range string; for `file`: the path) |
| `+ matches: "re"` | value matches the regex |
| `+ message: "..."` | text shown when the rule fails (default: the rule as JSON) |

### inputs

```yaml
inputs:
  name:     { prompt: "Component name?", required: true, pattern: "^[a-z][a-z0-9-]*$" }
  style:    { type: select, choices: [css, tailwind], default: tailwind }
  extras:   { type: multiselect, choices: [{ value: story, label: Storybook }, test], default: [test] }
  force:    { type: confirm, default: false }
```

- `type`: `text` (default) | `select` | `multiselect` | `confirm`
- Resolved from `-i key=value`, then `default`, then an interactive prompt. The prompt fails without a TTY.
- `-i` and default values are validated: select/multiselect against `choices`, text against `required` / `pattern` / `min` / `max` (lengths). An unknown `-i` key is an error.
- A confirm from `-i` accepts `true`/`yes`/`y`. A multiselect from `-i` is comma-separated. A multiselect value is an array (`inputs.extras.includes('test')`).

### steps

| Key | Meaning |
|---|---|
| `uses` | `xo/<builtin>` \| `./action` or `../shared/action`, relative to the folder of the file containing the step (dir with action.yaml, a .yaml file, or a .js file) \| `"@github/owner/repo/path[@tag]"` \| a linked name |
| `with` | Arguments. All strings (and map keys) are Handlebars-rendered first; non-strings pass through as-is. |
| `run` | Shell command, rendered, run in the project dir. Nonzero exit fails the run. Not undoable. |
| `id` | Saves outputs as `steps.<id>.outputs`. |
| `if` | JS expression; the step is skipped when it's falsy. Scope: `inputs`, `steps`, `config`, `env`. |
| `name` | Label in the output. |
| `parallel` | Consecutive `parallel: true` steps run concurrently. Don't give them conflicting writes. |

### Handlebars

Helpers: `eq ne and or not includes capitalize camelCase pascalCase kebabCase snakeCase`, plus `{{year}}` and `{{date}}` (YYYY-MM-DD) for things like LICENSE files.

| Input | camelCase | pascalCase | kebabCase | snakeCase | capitalize |
|---|---|---|---|---|---|
| `user profile` / `user-profile` / `user_profile` / `UserProfile` | userProfile | UserProfile | user-profile | user_profile | first letter only |
| `HTMLParser` | htmlParser | HtmlParser | html-parser | html_parser | HTMLParser |

Words split on spaces, `-`, `_`, lower→upper transitions and acronym runs.
`{{#if (eq inputs.style "tailwind")}}…{{else}}…{{/if}}`, `{{#each inputs.extras}}{{this}}{{/each}}`, `{{pascalCase inputs.name}}`.
There's no HTML escaping. A missing value renders as `""`. Escape a literal brace pair as `\{{`.

## Built-in actions

`from` is relative to the generator or action folder. Everything else is relative to the project.

### Files

| Action | `with` | Behaviour |
|---|---|---|
| `xo/copy` | `from`, `to` | File → `to` (a `to` ending in `/` means into that dir). Directory → every file under it, into `to`. Glob (`*`, `**`, `?`) → each match, keeping its path below the glob's static base (`files/api/**` + `to: app/api/` → `files/api/x/route.ts` lands at `app/api/x/route.ts`). A glob with no matches is an error. Byte-for-byte. |
| `xo/template` | `from`, `to` | Same resolution as copy, but contents **and** destination file names are rendered (`templates/{{kebabCase inputs.name}}.tsx`). Text files only. |
| `xo/append` | `file`, `content` | Adds content on its own line at the end. Creates the file if missing. Skipped if the file already contains it. |
| `xo/inject` | `file`, `content`, `after` \| `before` | Inserts on a new line after or before the first occurrence of the marker string. The file must exist and the marker must be present (error otherwise). Skipped if the content is already present. Successive `after:` injections stack in reverse order; use `before:` an end marker to append in order. Indentation is not adjusted. |
| `xo/replace` | `file`, `find`, `replace`, `regex?` | Replaces all occurrences. Literal unless `regex: true` (then `$1` works). |
| `xo/json` | `file`, `path?`, `value` | Sets dot-path `path` to `value` (objects deep-merge). No `path` → deep-merge `value` into the root. Creates the file if missing. Refuses invalid JSON (comments). |
| `xo/env` | `variables: {K: v}`, `file?` (default `.env`) | Sets `K=v` lines, replacing existing keys. |
| `xo/ast-import` | `file`, `import` (name or list), `from`, `default?` | Adds a TS/JS import (any of .ts/.tsx/.js/.jsx). `from` is written exactly as given (`"./pages"`, `"react"`). Merges names into an existing import from the same module; a new import is placed after the existing imports (at the top if there are none). Idempotent. |

Any write that wouldn't change a file is skipped and reported as `= path (unchanged)`.

### Packages and scripts

| Action | `with` | Behaviour |
|---|---|---|
| `xo/install-pkg` | `pkg` (space-separated or list), `dev?`, `pm?` | `<pm> add/install ...` with the detected package manager (lockfile: pnpm > bun > yarn > npm). Snapshots package.json and lockfiles so undo restores them. |
| `xo/script` | `file`, `args?` | Runs a script from the generator folder with the project as cwd: `.js/.mjs/.cjs` with node, `.sh` with sh, otherwise directly. Not undoable. |

### Detection (read-only; also runs in dry-run)

| Action | `with` | Outputs |
|---|---|---|
| `xo/detect-pm` | | `value` |
| `xo/detect-lang` | | `value`: typescript \| javascript \| dart \| go \| rust \| python \| unknown |
| `xo/file-exists` | `path` | `exists` |
| `xo/pkg-installed` | `pkg` | `installed` (boolean), `version` (range string, or `null`) |
| `xo/read-json` | `file`, `path` | `value` (null if missing) |

### Interaction

| Action | `with` | Behaviour |
|---|---|---|
| `xo/ask` | `inputs: { ... }` (input schema) | Asks mid-run. Answers become outputs (`steps.<id>.outputs.<key>`). Needs a TTY unless every input has a default. |
| `xo/message` | `message`, `level?` info \| warn \| success | Prints. |

## Custom actions

`uses: ./actions/foo` loads `actions/foo/action.yaml`. You can also point at a `.yaml` or `.js` file directly. Remote: `uses: "@github/owner/repo/path@v1"` (repo tarball, cached when pinned).

Action inputs are resolved from `with`, then defaults, then a prompt, and validated like workflow inputs. Nothing is inherited from the calling workflow's `inputs`, so pass what the action needs explicitly.

### Composite (action.yaml with `steps`)

```yaml
name: barrel-export
inputs:
  dir: { required: true }
  module: { required: true }
outputs:                             # Handlebars over the action's own scope
  index: "{{ inputs.dir }}/index.ts"
steps:
  - uses: xo/append
    with:
      file: "{{ inputs.dir }}/index.ts"
      content: "export * from './{{ inputs.module }}';"
```

Inside the action, `inputs` and `steps` are the action's own. `config`, `env`, the project and undo tracking are shared with the caller, and `from:` resolves against the action folder.

### Node (action.yaml with `main`, or a .js file)

```js
// default export (ESM) or module.exports (CJS)
module.exports = async ({ inputs, cwd, actionDir, dryRun, env, track }) => {
  await track("src/generated.ts");   // REQUIRED before writing, or undo can't restore it
  require("node:fs").writeFileSync(require("node:path").join(cwd, "src/generated.ts"), "...");
  return { file: "src/generated.ts" }; // becomes steps.<id>.outputs
};
```

Skipped in `--dry-run`. Undeclared `with:` keys are still passed in `inputs`.

## State and undo

- `.xo/state.json`: one operation per run `{ id, name, source, timestamp, status: ok|failed, files: [{ path, change: created|modified }] }`. Git-ignored by default: xo writes `.xo/.gitignore` containing `*`. To share history with a team, change it to `snapshots/`.
- `.xo/snapshots/<id>/`: original contents of modified files.
- Every non-dry run is an operation, even one that changed 0 files (needed for `requires`). `xo undo` reverts one per call; `xo undo --all` reverts all of them, newest first. With nothing left, it prints `Nothing to undo.`
- `xo undo` reverts the last operation: it deletes created files (and dirs left empty) and restores modified ones. A failed run that touched files is recorded too, so it can be undone.
- Not covered: `run:`, `xo/script`, node actions that skip `track()`, `node_modules`.
- `config.*` comes from the project's `xo.config.yaml|yml|json`, which the user writes. xo never writes it.
