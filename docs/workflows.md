---
title: Writing generators
description: The generator layout, workflow.yaml, inputs, expressions and undo.
icon: DeveloperCode
keywords: workflow.yaml inputs steps detects requires conflicts if expressions handlebars undo idempotent
---

A generator is a folder with a `workflow.yaml`. It usually lives in a GitHub repo, next to the templates and files it uses.

```
my-generator/
├── workflow.yaml
├── templates/        # rendered with Handlebars (xo/template)
├── files/            # copied as-is (xo/copy)
└── actions/          # optional custom actions
```

You run it with:

```bash
xo @github/me/my-generator          # repo root
xo @github/me/generators/stripe     # a subfolder: one repo can hold many generators
xo ./my-generator                   # local folder
```

There is one command. A generator that scaffolds a new project and one that adds a feature to an existing one are the same kind of thing. Use `--dir` to run in another directory, for example a new project folder.

Start a new generator with `xo init my-generator`.

## workflow.yaml

```yaml
name: stripe                 # used by history, requires/conflicts (default: folder name)
description: Add Stripe checkout

detects:                     # all must pass, or xo refuses to run
  - file: package.json
  - pkg: next
    matches: "^\\^?1[45]"

requires: [prisma]           # workflows that must already have run here
conflicts: [paddle]          # workflows that must not have run here

inputs:
  route:
    prompt: Checkout route?
    default: /checkout
  mode:
    type: select
    choices: [subscription, one-time]
    default: subscription

steps:
  - id: pm
    uses: xo/detect-pm

  - uses: xo/install-pkg
    with:
      pkg: stripe @stripe/stripe-js

  - uses: xo/template
    with:
      from: templates/checkout.ts
      to: "app{{ inputs.route }}/route.ts"

  - if: inputs.mode === 'subscription'
    uses: xo/template
    with:
      from: templates/webhook.ts
      to: app/api/stripe/webhook/route.ts

  - uses: xo/env
    with:
      variables:
        STRIPE_SECRET_KEY: ""
```

### `detects`

Each rule checks one thing in the target project:

| Rule | Passes when |
|---|---|
| `file: path` | the file or dir exists |
| `pkg: name` | the package is in package.json (deps, devDeps or peerDeps) |
| `exists: false` | added to either rule above: passes when the file or package is **absent** |
| `equals: "^15.0.0"` | the value equals this. For `pkg` the value is the version range, for `file` it's the path |
| `matches: "regex"` | the value matches the regex |
| `message: "..."` | shown instead of the rule when it fails |

### `inputs`

| Field | Meaning |
|---|---|
| `type` | `text` (default), `select`, `multiselect`, `confirm` |
| `prompt` | question shown (falls back to `description`, then the key) |
| `default` | used without prompting. A multiselect default can be a list or `"a,b"` |
| `choices` | for select/multiselect: `[a, b]` or `[{ value: a, label: A }]` |
| `required`, `pattern`, `min`, `max` | text validation |

Each input is resolved in this order: `-i key=value` on the command line, then `default`, then an interactive prompt. Values from `-i` and `default` are validated too. If an input has no value and there's no TTY to prompt on, the run fails and names the missing input.

### `steps`

Steps run top to bottom. Each step has exactly one of `uses` or `run`.

| Field | Meaning |
|---|---|
| `uses` | `xo/<builtin>`, `./path/to/action` (relative to the generator), or `@github/owner/repo/path` |
| `with` | arguments for the action. Every string is rendered with Handlebars first |
| `run` | a shell command, run in the project directory (rendered first) |
| `id` | stores the step's outputs as `steps.<id>.outputs.*` |
| `if` | a JavaScript expression. The step runs only when it's truthy |
| `name` | label shown in the output |
| `parallel` | consecutive `parallel: true` steps run concurrently |

## Expressions

There are two kinds, and they don't mix.

**`{{ }}` in strings** (`with:` values, `run:`, template files, file names) is Handlebars:

```yaml
to: "src/components/{{ kebabCase inputs.name }}.tsx"
run: "echo {{ steps.pm.outputs.value }}"
```

**`if:`** is plain JavaScript. Don't put `{{ }}` in it:

```yaml
if: inputs.db === 'postgres'
if: inputs.features.includes('auth') && !steps.next.outputs.installed
```

A broken `if:`, like a typo or a syntax error, fails the run. It doesn't silently skip the step.

Both kinds see the same values:

| Name | What |
|---|---|
| `inputs` | answers to the workflow's inputs (inside a composite action: that action's inputs) |
| `steps.<id>.outputs` | outputs of earlier steps that had an `id` |
| `config` | the project's `xo.config.yaml` / `.json`, if there is one (read-only) |
| `env` | environment variables |

Handlebars helpers: `eq`, `ne`, `and`, `or`, `not`, `includes`, `capitalize`, `camelCase`, `pascalCase`, `kebabCase`, `snakeCase`, `year` (e.g. `2026`), `date` (`YYYY-MM-DD`). A missing value renders as an empty string.

## Undo and re-running

- Every file a step writes is snapshotted first. `xo undo` deletes the files the last run created and restores the ones it changed. This covers files written by built-ins, composite actions, and node actions that call `track()`.
- `run:` commands and `xo/script` aren't tracked: xo can't know what they touched. `xo/install-pkg` does snapshot `package.json` and the lockfile before installing.
- If a run fails partway, what it changed so far is still recorded, so `xo undo` cleans it up.
- File edits are idempotent: `xo/append` and `xo/inject` skip content that's already there, and writes that wouldn't change a file are skipped. Running a generator twice is safe.
- Writes outside the project directory are refused.
