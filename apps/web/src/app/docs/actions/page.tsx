import type { Metadata } from "next";
import { CodeBlock } from "@/components/code-block";
import { Callout } from "@/components/callout";
import { ActionCard, DocHeader, DocSection, DocTable, P } from "@/components/docs-ui";

export const metadata: Metadata = { title: "Actions Reference" };

const ex = {
  copy: `- uses: xo/copy
  with: { from: files/logo.png, to: public/ }        # into a dir (to ends with /)
- uses: xo/copy
  with: { from: "files/assets/**", to: public/assets }  # glob, tree kept`,
  template: `- uses: xo/template
  with:
    from: "templates/comp/*"       # file names may contain {{ }} too
    to: src/components/`,
  append: `- uses: xo/append
  with:
    file: .gitignore
    content: .env.local`,
  inject: `- uses: xo/inject
  with:
    file: src/routes.ts
    after: "// routes"
    content: "  '{{ kebabCase inputs.name }}',"`,
  replace: `- uses: xo/replace
  with: { file: src/app.ts, find: APP_NAME, replace: "{{ inputs.name }}" }
- uses: xo/replace
  with: { file: src/app.ts, find: "v(\\\\d+)", replace: "version $1", regex: true }`,
  json: `- uses: xo/json
  with:
    file: package.json
    path: scripts.db
    value: prisma studio`,
  env: `- uses: xo/env
  with:
    variables:
      DATABASE_URL: "postgres://localhost/{{ inputs.name }}"`,
  ast: `- uses: xo/ast-import
  with:
    file: src/main.ts
    import: [useState, useEffect]
    from: react`,
  install: `- uses: xo/install-pkg
  with:
    pkg: prisma @types/node
    dev: true`,
  script: `- uses: xo/script
  with: { file: scripts/setup.sh, args: "{{ inputs.name }}" }`,
  ask: `- id: confirm
  uses: xo/ask
  with:
    inputs:
      overwrite: { type: confirm, prompt: "Overwrite existing config?" }
- if: steps.confirm.outputs.overwrite
  uses: xo/copy
  with: { from: files/config.ts, to: config.ts }`,
  message: `- uses: xo/message
  with: { message: "Add STRIPE_SECRET_KEY to .env", level: warn }`,
};

const detection = `- id: hasNext
  uses: xo/pkg-installed
  with: { pkg: next }
- if: steps.hasNext.outputs.installed
  uses: xo/template
  with: { from: templates/next-route.ts, to: app/api/route.ts }`;

const uses = `- uses: ./actions/barrel                       # local, relative to the generator
- uses: "@github/me/xo-actions/barrel@v1"      # from GitHub — quote it (YAML reserves @); pin a tag`;

const composite = `# actions/barrel/action.yaml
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
      content: "export * from './{{ inputs.export }}';"`;

const nodeYaml = `# action.yaml
name: rename
inputs:
  from: { required: true }
main: index.js`;

const nodeJs = `// index.js (CommonJS or ESM)
const fs = require("node:fs");
const path = require("node:path");

module.exports = async ({ inputs, cwd, actionDir, dryRun, env, track }) => {
  const file = "src/config.ts";
  await track(file); // snapshot before writing so \`xo undo\` can restore it
  fs.writeFileSync(path.join(cwd, file), \`export const name = "\${inputs.from}";\\n\`);
  return { file };
};`;

export default function ActionsPage() {
  return (
    <article className="max-w-3xl space-y-10">
      <DocHeader section="Building Generators" title="Actions Reference">
        Paths in <code>from</code> are relative to the generator (or action) folder. Every other path is
        relative to the project.
      </DocHeader>

      <DocSection title="File actions">
        <ActionCard name="xo/copy" args="from, to" example={ex.copy}>
          Copies as-is. <code>from</code> can be a file, a directory, or a glob (<code>files/**</code>). For a
          directory or glob, <code>to</code> is a directory and the tree under the glob&apos;s base is kept. For a
          file, a <code>to</code> ending in <code>/</code> means &quot;into this dir&quot;.
        </ActionCard>
        <ActionCard name="xo/template" args="from, to" example={ex.template}>
          Like <code>xo/copy</code>, but renders each file&apos;s contents and file name with Handlebars.
        </ActionCard>
        <ActionCard name="xo/append" args="file, content" example={ex.append}>
          Appends content on its own line. Creates the file if needed. Skipped if the content is already in the file.
        </ActionCard>
        <ActionCard name="xo/inject" args="file, content, after | before" example={ex.inject}>
          Inserts content on a new line after or before the first occurrence of a marker. Fails if the marker
          isn&apos;t found. Skipped if the content is already there. Repeated <code>after:</code> inserts stack in
          reverse order, so use <code>before:</code> an end marker to keep insertion order.
        </ActionCard>
        <ActionCard name="xo/replace" args="file, find, replace, regex?" example={ex.replace}>
          Replaces every occurrence. <code>find</code> is literal unless <code>regex: true</code> (then{" "}
          <code>$1</code> works in <code>replace</code>).
        </ActionCard>
        <ActionCard name="xo/json" args="file, path?, value" example={ex.json}>
          Sets <code>path</code> (dot path, e.g. <code>scripts.dev</code>) to <code>value</code>. Objects are
          deep-merged. Without <code>path</code>, <code>value</code> is merged into the root. Refuses to touch
          files that aren&apos;t valid JSON (e.g. tsconfig with comments).
        </ActionCard>
        <ActionCard name="xo/env" args="variables, file? (default .env)" example={ex.env}>
          Sets <code>KEY=value</code> lines, replacing existing keys.
        </ActionCard>
        <ActionCard name="xo/ast-import" args="file, import, from, default?" example={ex.ast}>
          Adds a TS/JS import, merging into an existing import from the same module.
        </ActionCard>
      </DocSection>

      <DocSection title="Packages and scripts">
        <ActionCard name="xo/install-pkg" args="pkg, dev?, pm?" example={ex.install}>
          Installs with the detected package manager (pnpm, bun, yarn or npm), or <code>pm</code> if given.{" "}
          <code>pkg</code> is space-separated or a list. Snapshots package.json and the lockfile for undo.
        </ActionCard>
        <ActionCard name="xo/script" args="file, args?" example={ex.script}>
          Runs a script from the generator folder, in the project dir: <code>.js</code> with node,{" "}
          <code>.sh</code> with sh, anything else directly. Not tracked by undo.
        </ActionCard>
      </DocSection>

      <DocSection title="Detection">
        <P>
          These are read-only and also run in <code>--dry-run</code>. Give the step an <code>id</code> and read
          its outputs.
        </P>
        <DocTable
          head={["Action", "with", "Outputs"]}
          rows={[
            ["xo/detect-pm", "", "value: pnpm | bun | yarn | npm"],
            ["xo/detect-lang", "", "value: typescript | javascript | dart | go | rust | python | unknown"],
            ["xo/file-exists", "path", "exists"],
            ["xo/pkg-installed", "pkg", "installed, version"],
            ["xo/read-json", "file, path", "value"],
          ]}
        />
        <CodeBlock code={detection} lang="yaml" />
      </DocSection>

      <DocSection title="Interaction">
        <ActionCard name="xo/ask" args="inputs (same schema as workflow inputs)" example={ex.ask}>
          Asks mid-workflow, for example after detection. The answers become outputs.
        </ActionCard>
        <ActionCard name="xo/message" args="message, level? (info | warn | success)" example={ex.message}>
          Prints a message.
        </ActionCard>
      </DocSection>

      <DocSection title="Custom actions">
        <P>
          Point <code>uses</code> at a folder with an <code>action.yaml</code>, a <code>.yaml</code> file, or a{" "}
          <code>.js</code> file. An action&apos;s <code>inputs</code> are filled from <code>with</code>, then from
          defaults, then by prompting. They&apos;re validated like workflow inputs.
        </P>
        <CodeBlock code={uses} lang="yaml" />

        <h3 className="text-base font-semibold">Composite action</h3>
        <P>
          A reusable list of steps. Inside it, <code>inputs</code> and <code>steps</code> refer to the
          action&apos;s own values, and <code>from:</code> paths resolve against the action&apos;s folder.
        </P>
        <CodeBlock code={composite} lang="yaml" />

        <h3 className="text-base font-semibold">Node action</h3>
        <P>A JS file whose default export gets a context object and may return outputs.</P>
        <CodeBlock code={nodeYaml} lang="yaml" />
        <CodeBlock code={nodeJs} lang="js" />
        <Callout variant="warning">
          Node actions are skipped in <code>--dry-run</code>. Files written without calling <code>track()</code>{" "}
          first can&apos;t be reverted by <code>xo undo</code>.
        </Callout>
      </DocSection>
    </article>
  );
}
