---
name: xo
description: Use when working with xo, the CLI that runs generator workflows (workflow.yaml) against a project. Use it to create or edit an xo generator or repo of generators, turn existing code or a boilerplate into a generator, write custom xo actions (action.yaml or JS), or run, preview and undo `xo @github/...` / `xo ./path` in a project. Triggers on workflow.yaml with `steps:` using `uses: xo/...`, action.yaml, `.xo/state.json`, or the commands `xo`, `xo link`, `xo undo`.
---

# xo

xo runs **generators** against a project. A generator is a folder with a `workflow.yaml` (inputs plus steps) and the files it copies or renders. `xo <source>` loads it, resolves inputs, and runs the steps in the project directory. Every file it writes is snapshotted first, so `xo undo` reverts the run.

```bash
xo @github/owner/repo[/sub/path][@tag|#branch]   # from GitHub
xo ./path/to/generator                           # local folder
xo name                                          # a name made with `xo link`
  -i key=value     # answer an input (repeatable; multiselect: -i features=a,b)
  -d, --dir <dir>  # run in another dir (created if missing), e.g. a new project
  --dry-run        # show what would change; writes and runs nothing
  --fresh          # re-download GitHub sources
xo undo [--all] | xo history | xo link [src] --as <name> | xo links | xo init <dir> --name n --description d
```

**You have no TTY.** Any input without a default must be passed with `-i`, otherwise the run fails with `Missing input(s): ...`. Don't use `xo/ask` in a generator you're going to test yourself, unless every question it asks has a default.

## Running a generator in a project (consumer)

First look for `xo.config.yaml` in the project root. If it has a `generators:` map, those are the generators this project uses. Each entry has a `source`, a `description` and an `example` command. Prefer them over writing boilerplate by hand.

1. `xo <source> --dry-run -i ...`: read the planned `+ created` / `~ modified` / `$ command` lines. A dry run still evaluates `if:` and runs the read-only detection steps (`xo/detect-*`, `xo/pkg-installed`, ...), so the plan reflects the real project. Node actions are skipped.
2. `xo <source> -i ...`: run it for real.
3. Check the result (build, type-check). If it's wrong, `xo undo` restores the project exactly, except for the effects of shell commands.

## Creating a generator

Layout (one generator per folder; a repo can hold many in subfolders, each run as `@github/owner/repo/<folder>`):

```
my-gen/
├── workflow.yaml
├── templates/   # rendered with Handlebars → xo/template
├── files/       # copied byte-for-byte → xo/copy
└── actions/     # optional custom actions
```

Start with `xo init my-gen --name my-gen --description "..."`, or write the files directly.

```yaml
name: next-auth                    # used by history and by other generators' requires/conflicts
description: Add Auth.js to a Next.js app

detects:                           # all must pass, or xo refuses to run
  - pkg: next
  - file: app                      # App Router project

inputs:
  provider:
    type: select
    choices: [github, google]
    default: github
  sessionPage:
    type: confirm
    default: true

steps:
  - uses: xo/install-pkg
    with: { pkg: next-auth@beta }

  - uses: xo/template
    with:
      from: templates/auth.ts
      to: auth.ts

  - uses: xo/copy
    with:
      from: files/api/**           # glob: keeps the tree under files/api/
      to: app/api/

  - if: inputs.sessionPage         # plain JS, never {{ }}
    uses: xo/template
    with:
      from: templates/session-page.tsx
      to: "app/session/page.tsx"

  - uses: xo/env
    with:
      variables:
        AUTH_SECRET: ""
        "AUTH_{{ inputs.provider }}_ID": ""
```

### Rules you will get wrong otherwise

- **Two expression kinds that don't mix.** Strings (in `with:`, `run:`, template file contents and template file *names*) use Handlebars: `"{{ kebabCase inputs.name }}.tsx"`. `if:` is a JavaScript expression: `if: inputs.db === 'postgres' && !steps.pkg.outputs.installed`. `{{ }}` inside `if:` is an error.
- Values in scope: `inputs.*`, `steps.<id>.outputs.*` (only for steps with an `id`), `config.*` (the project's xo.config.yaml, if it has one), `env.*`. There's no top-level shorthand: write `inputs.name`, not `name`.
- In Handlebars, a missing value renders as an **empty string**, silently. Double-check names in paths.
- `from:` is rendered too, so it can't name a template file whose *name* contains `{{ }}`. Point it at the folder or a glob instead (`from: templates/component`), and xo renders each destination file name.
- `from:` is relative to the generator (or action) folder. `to:` / `file:` are relative to the project. Writes outside the project are refused.
- In YAML, quote anything starting with `@`: `uses: "@github/me/actions/x@v1"`.
- Each step has exactly one of `uses` or `run`. Prefer built-ins over `run:`, because `run:` isn't undoable and isn't previewed beyond printing the command.
- `xo/inject` inserts directly after (or before) the marker, so repeated injections end up in **reverse** order under an `after:` marker. Use `before:` an end marker (`// xo:routes-end`) to keep insertion order. Indentation isn't matched, so put the leading spaces in `content`.
- Uses resolve relative to the folder of the workflow or action that contains them: `./actions/x`, or `../actions/x` for shared actions in a multi-generator repo. A custom action gets **only** what you pass in `with:` (plus its own defaults); workflow inputs aren't inherited.
- Give `detects` rules a `message:` so users see why the generator refused to run.
- Make edits idempotent so a re-run is safe. `xo/append` and `xo/inject` already skip content that's present; don't hand-roll edits with `run: sed ...`.
- Template files are Handlebars: literal `{{` in output (JSX style objects, Vue, Go templates) must be escaped as `\{{`, or copy the file with `xo/copy`.
- Use `xo/template` only where something varies. Use `xo/copy` for everything else, and always for binaries.

### Test loop (do this before you say a generator works)

```bash
S=$(mktemp -d) && mkdir -p $S/proj && cd $S/proj    # or copy a realistic sample project here
# set up whatever `detects` needs (package.json, etc.)
cp -r . ../orig
xo /abs/path/to/my-gen --dry-run -i ...             # 1. plan looks right, nothing written
diff -r . ../orig                                   #    → no output
xo /abs/path/to/my-gen -i ...                       # 2. real run; inspect files, build/type-check
xo /abs/path/to/my-gen -i ...                       # 3. re-run → "unchanged" / "already present", 0 files changed
xo undo --all && rm -rf .xo && diff -r . ../orig    # 4. fully restored → no output
```

Every non-dry run is recorded as an operation, including a re-run that changed nothing, and `xo undo` reverts one per call. Use `xo undo --all` (or check `xo history`) so nothing is left behind. **Never delete `.xo/` while `xo history` still lists runs.** The snapshots in it are the only way to restore modified files. After `undo --all` an empty `.xo/` is left behind; deleting it then is fine.

Also exercise each `if:` branch (different `-i` values) and each `select` choice that changes the output. To show an optional step in the plan without performing it (e.g. a network install), gate it on an input that defaults to false and pass `-i thatInput=true` only in the dry run.

## Turning existing code into a generator

1. Find the files that make up the feature (or the whole boilerplate) and what varies: names, paths, options. Each varying thing becomes an input.
2. Put files that never vary in `files/` and copy them with a directory or glob `xo/copy`. Put files with variables in `templates/` and replace the variable parts with `{{ inputs.x }}` (plus case helpers).
3. Edits to files the user already has (routes list, exports barrel, package.json scripts, .env) become `xo/inject`, `xo/append`, `xo/json`, `xo/env` or `xo/ast-import`, never a template that overwrites their file.
4. Add `detects` for the preconditions the code relies on.
5. Run the test loop.

## More

- [reference.md](reference.md): full schema, every built-in action with its arguments and outputs, custom actions (composite and node), undo semantics.
- [examples.md](examples.md): project scaffold, multi-generator repo, composite action, node action, detection-driven branching.
