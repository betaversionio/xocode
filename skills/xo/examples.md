# xo examples

Complete, tested generators (monorepo scaffold, Next.js, NestJS, Prisma, shared actions) live in the xo repo under `examples/`, usable as `xo @github/betaversionio/xocode/examples/<name>`. Read them for full-size patterns. The snippets below are minimal versions.

## 1. Feature generator: add a React component

```
component/
├── workflow.yaml
└── templates/
    ├── component/{{kebabCase inputs.name}}.tsx
    └── test/{{kebabCase inputs.name}}.test.tsx
```

```yaml
name: component
description: Add a React component (+ test) and export it

detects:
  - pkg: react

inputs:
  name: { prompt: "Component name (PascalCase)?", required: true, pattern: "^[A-Z][A-Za-z0-9]*$" }
  dir: { default: src/components }
  test: { type: confirm, default: true }

steps:
  - uses: xo/template
    with:
      from: templates/component    # a folder, not the file name (see note)
      to: "{{ inputs.dir }}/"

  - if: inputs.test
    uses: xo/template
    with:
      from: templates/test
      to: "{{ inputs.dir }}/"

  - uses: xo/append
    with:
      file: "{{ inputs.dir }}/index.ts"
      content: "export * from './{{ kebabCase inputs.name }}';"
```

**Note:** `from:` is rendered like every `with:` value, so `from: "templates/{{kebabCase inputs.name}}.tsx"` would look for `templates/primary-button.tsx`, which doesn't exist. When template *file names* contain `{{ }}`, point `from:` at a folder or glob; xo renders each destination name. Optional files get their own folder and their own step with `if:`.

`templates/component/{{kebabCase inputs.name}}.tsx`:

```tsx
export function {{ pascalCase inputs.name }}() {
  return <div className="{{ kebabCase inputs.name }}" />;
}
```

Run: `xo @github/me/generators/component -i name=PrimaryButton`

## 2. Project scaffold

```yaml
name: vite-react
description: New Vite + React + TS app

inputs:
  appName: { required: true, pattern: "^[a-z0-9-]+$" }
  tailwind: { type: confirm, default: true }

steps:
  - uses: xo/copy                        # static boilerplate, whole tree
    with: { from: files/base, to: . }

  - uses: xo/template
    with: { from: templates/package.json, to: package.json }

  - uses: xo/template
    with: { from: templates/index.html, to: index.html }

  - if: inputs.tailwind
    uses: xo/copy
    with: { from: "files/tailwind/**", to: . }

  - if: inputs.tailwind
    uses: xo/inject
    with:
      file: src/main.tsx
      before: "import App"
      content: "import './index.css';"

  - id: pm
    uses: xo/detect-pm

  - run: "{{ steps.pm.outputs.value }} install"
```

Run in a new folder: `xo @github/me/generators/vite-react --dir my-app -i appName=my-app`

`to: .` with a directory `from` copies the tree into the project root.

## 3. Repo with many generators

```
generators/                    # github.com/me/generators
├── README.md
├── component/workflow.yaml    → xo @github/me/generators/component
├── vite-react/workflow.yaml   → xo @github/me/generators/vite-react
├── prisma/workflow.yaml       → xo @github/me/generators/prisma
└── actions/
    └── barrel/action.yaml     → uses: "@github/me/generators/actions/barrel"
```

Generators can share actions by path (`uses: ../actions/barrel`) or through the GitHub form. They can depend on each other by `name`:

```yaml
# prisma-auth/workflow.yaml
name: prisma-auth
requires: [prisma]          # `xo .../prisma` must have run here first
conflicts: [drizzle]
```

## 4. Branch on what's already in the project

```yaml
steps:
  - id: ts
    uses: xo/detect-lang
  - id: zod
    uses: xo/pkg-installed
    with: { pkg: zod }

  - if: "!steps.zod.outputs.installed"
    uses: xo/install-pkg
    with: { pkg: zod }

  - uses: xo/template
    with:
      from: templates/schema.ts
      to: "src/schema.{{#if (eq steps.ts.outputs.value 'typescript')}}ts{{else}}js{{/if}}"

  - id: router
    uses: xo/read-json
    with: { file: package.json, path: dependencies.next }
  - if: steps.router.outputs.value
    uses: xo/message
    with: { message: "Next.js {{ steps.router.outputs.value }} detected", level: info }
```

Quote an `if:` that starts with `!` (YAML would read it as a tag).

## 5. Composite action used by several generators

```yaml
# actions/route/action.yaml
name: add-route
inputs:
  path: { required: true }
  component: { required: true }
outputs:
  file: "src/routes/{{ inputs.path }}.tsx"
steps:
  - uses: xo/template
    with:
      from: route.tsx                    # relative to actions/route/
      to: "src/routes/{{ inputs.path }}.tsx"
  - uses: xo/inject
    with:
      file: src/router.tsx
      before: "// xo:routes-end"         # end marker → routes stay in insertion order
      content: "  { path: '/{{ inputs.path }}', element: <{{ inputs.component }} /> },"
```

```yaml
# a workflow
  - id: route
    uses: ../actions/route
    with: { path: "{{ kebabCase inputs.name }}", component: "{{ pascalCase inputs.name }}" }
  - uses: xo/message
    with: { message: "Created {{ steps.route.outputs.file }}" }
```

Marker comments like `// xo:routes-end` make `xo/inject` reliable. Put them in the files your scaffold generator creates. Inject `before:` an end marker so entries appear in the order they were added.

## 6. Node action for logic YAML can't express

```yaml
# actions/sort-deps/action.yaml
name: sort-deps
main: index.mjs
```

```js
// actions/sort-deps/index.mjs
import fs from "node:fs";
import path from "node:path";

export default async function ({ cwd, track }) {
  const file = "package.json";
  const abs = path.join(cwd, file);
  const pkg = JSON.parse(fs.readFileSync(abs, "utf8"));
  for (const key of ["dependencies", "devDependencies"]) {
    if (pkg[key]) pkg[key] = Object.fromEntries(Object.entries(pkg[key]).sort(([a], [b]) => a.localeCompare(b)));
  }
  await track(file);
  fs.writeFileSync(abs, JSON.stringify(pkg, null, 2) + "\n");
  return { sorted: true };
}
```
