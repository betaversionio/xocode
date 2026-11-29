import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock, TerminalBlock } from "@/components/code-block";
import { Callout } from "@/components/callout";
import { DocHeader, DocSection, P } from "@/components/docs-ui";

export const metadata: Metadata = { title: "Creating a Generator" };

const layout = `my-generator/
├── workflow.yaml
├── templates/        # rendered with Handlebars (xo/template)
├── files/            # copied as-is (xo/copy)
└── actions/          # optional custom actions`;

const multiRepo = `generators/                 ← github.com/me/generators
├── stripe/
│   ├── workflow.yaml       ← xo @github/me/generators/stripe
│   └── templates/
└── ui/
    ├── workflow.yaml       ← xo @github/me/generators/ui
    └── files/`;

const example = `name: component
description: Add a React component

detects:
  - pkg: react

inputs:
  name:
    prompt: Component name?
    required: true
    pattern: "^[A-Za-z][A-Za-z0-9]*$"
  withTest:
    type: confirm
    default: true

steps:
  - uses: xo/template
    with:
      from: templates/component.tsx
      to: "src/components/{{ kebabCase inputs.name }}.tsx"

  - if: inputs.withTest
    uses: xo/template
    with:
      from: templates/component.test.tsx
      to: "src/components/{{ kebabCase inputs.name }}.test.tsx"

  - uses: xo/append
    with:
      file: src/components/index.ts
      content: "export * from './{{ kebabCase inputs.name }}';"`;

const template = `// templates/component.tsx
export function {{ pascalCase inputs.name }}() {
  return <div className="{{ kebabCase inputs.name }}">{{ inputs.name }}</div>;
}`;

export default function CreatingGeneratorsPage() {
  return (
    <article className="max-w-3xl space-y-10">
      <DocHeader section="Building Generators" title="Creating a Generator">
        A generator is a folder with a <code>workflow.yaml</code>, usually in a GitHub repo next to the
        templates and files it uses.
      </DocHeader>

      <DocSection title="Layout">
        <CodeBlock code={layout} />
        <P>
          One repo can hold many generators. Each subfolder with a <code>workflow.yaml</code> is its own
          generator, addressed by path:
        </P>
        <CodeBlock code={multiRepo} />
      </DocSection>

      <DocSection title="Start one">
        <TerminalBlock commands={["xo init my-generator"]} />
        <P>
          This writes a working <code>workflow.yaml</code>, a sample template and a README.
        </P>
      </DocSection>

      <DocSection title="A complete example">
        <CodeBlock code={example} lang="yaml" filename="workflow.yaml" />
        <CodeBlock code={template} lang="tsx" />
        <P>
          Strings in <code>with:</code>, <code>run:</code>, template contents and file names use Handlebars
          (<code>{"{{ inputs.name }}"}</code>). <code>if:</code> is plain JavaScript. See the{" "}
          <Link href="/docs/workflows" className="text-primary hover:underline">
            workflow reference
          </Link>{" "}
          for every field.
        </P>
      </DocSection>

      <DocSection title="Test it locally">
        <TerminalBlock
          commands={[
            "cd ~/code/my-app",
            "xo ../my-generator --dry-run -i name=Button",
            "xo ../my-generator -i name=Button",
            "xo undo",
          ]}
        />
        <P>Or give it a short name while you iterate:</P>
        <TerminalBlock commands={["cd ~/code/my-generator && xo link   # name comes from workflow.yaml", "cd ~/code/my-app && xo component"]} />
        <Callout variant="tip">
          File edits are idempotent and every write is snapshotted, so the edit → run → <code>xo undo</code>{" "}
          loop is safe on a real project.
        </Callout>
      </DocSection>

      <DocSection title="Publish">
        <P>
          Push the repo to GitHub. People run it with <code>xo @github/&lt;owner&gt;/&lt;repo&gt;[/path]</code>.
          Tag releases (<code>@v1.0.0</code>) so they can pin a version; branches are re-downloaded on every run.
          For private repos, users set <code>xo config set githubToken &lt;token&gt;</code>.
        </P>
      </DocSection>
    </article>
  );
}
