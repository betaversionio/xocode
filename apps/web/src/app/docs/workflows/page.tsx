import type { Metadata } from "next";
import { CodeBlock } from "@/components/code-block";
import { Callout } from "@/components/callout";
import { DocHeader, DocSection, DocTable, P } from "@/components/docs-ui";

export const metadata: Metadata = { title: "Workflow Reference" };

const full = `name: stripe                 # used by history, requires/conflicts (default: folder name)
description: Add Stripe checkout

detects:                     # all must pass, or xo refuses to run
  - file: package.json
  - pkg: next
    matches: "^\\\\^?1[45]"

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
        STRIPE_SECRET_KEY: ""`;

const stringExpr = `to: "src/components/{{ kebabCase inputs.name }}.tsx"
run: "echo {{ steps.pm.outputs.value }}"`;

const ifExpr = `if: inputs.db === 'postgres'
if: inputs.features.includes('auth') && !steps.next.outputs.installed`;

const parallel = `steps:
  - id: pm
    uses: xo/detect-pm
    parallel: true
  - id: lang
    uses: xo/detect-lang
    parallel: true
  - run: "{{ steps.pm.outputs.value }} install"   # waits for both`;

export default function WorkflowsPage() {
  return (
    <article className="max-w-3xl space-y-10">
      <DocHeader section="Building Generators" title="Workflow Reference">
        Every field of <code>workflow.yaml</code>.
      </DocHeader>

      <DocSection title="Full example">
        <CodeBlock code={full} lang="yaml" filename="workflow.yaml" />
      </DocSection>

      <DocSection title="detects">
        <P>Each rule checks one thing in the target project. All rules must pass.</P>
        <DocTable
          head={["Rule", "Passes when"]}
          rows={[
            ["file: path", "the file or dir exists"],
            ["pkg: name", "the package is in package.json (deps, devDeps or peerDeps)"],
            ["exists: false", "added to either rule: passes when the file or package is absent"],
            ['equals: "^15.0.0"', "the value equals this (for pkg: the version range; for file: the path)"],
            ['matches: "regex"', "the value matches the regex"],
            ['message: "..."', "shown instead of the rule when it fails"],
          ]}
        />
      </DocSection>

      <DocSection title="requires and conflicts">
        <P>
          Lists of workflow <code>name</code>s, checked against successful runs recorded in{" "}
          <code>.xo/state.json</code>.
        </P>
      </DocSection>

      <DocSection title="inputs">
        <DocTable
          head={["Field", "Meaning"]}
          rows={[
            ["type", "text (default), select, multiselect, confirm"],
            ["prompt", "question shown (falls back to description, then the key)"],
            ["default", 'used without prompting; a multiselect default can be a list or "a,b"'],
            ["choices", "for select/multiselect: [a, b] or [{ value: a, label: A }]"],
            ["required, pattern, min, max", "text validation"],
          ]}
        />
        <P>
          Each input is resolved in this order: <code>-i key=value</code>, then <code>default</code>, then an
          interactive prompt. Values from <code>-i</code> and <code>default</code> are validated too. If an
          input has no value and there&apos;s no TTY, the run fails and names the missing input.
        </P>
      </DocSection>

      <DocSection title="steps">
        <P>
          Steps run top to bottom. Each step has exactly one of <code>uses</code> or <code>run</code>.
        </P>
        <DocTable
          head={["Field", "Meaning"]}
          rows={[
            ["uses", <>xo/&lt;builtin&gt;, ./path/to/action (relative to the generator), or &quot;@github/owner/repo/path&quot; (quote it: YAML reserves @)</>],
            ["with", "arguments for the action; every string is rendered with Handlebars first"],
            ["run", "a shell command, run in the project directory (rendered first)"],
            ["id", "stores the step's outputs as steps.<id>.outputs.*"],
            ["if", "a JavaScript expression; the step runs only when it's truthy"],
            ["name", "label shown in the output"],
            ["parallel", "consecutive parallel: true steps run concurrently"],
          ]}
        />
        <CodeBlock code={parallel} lang="yaml" />
      </DocSection>

      <DocSection title="Expressions">
        <P>
          There are two kinds, and they don&apos;t mix. <strong>{"{{ }}"} in strings</strong> (<code>with:</code> values,{" "}
          <code>run:</code>, template files, file names) is Handlebars:
        </P>
        <CodeBlock code={stringExpr} lang="yaml" />
        <P>
          <strong>if:</strong> is plain JavaScript. Don&apos;t put <code>{"{{ }}"}</code> in it:
        </P>
        <CodeBlock code={ifExpr} lang="yaml" />
        <Callout variant="warning">
          A broken <code>if:</code>, like a typo or a syntax error, fails the run. It doesn&apos;t silently skip the step.
        </Callout>
        <P>Both kinds see the same values:</P>
        <DocTable
          head={["Name", "What"]}
          rows={[
            ["inputs", "answers to the workflow's inputs (inside a composite action: that action's inputs)"],
            ["steps.<id>.outputs", "outputs of earlier steps that had an id"],
            ["config", "the project's xo.config.yaml / .json, if there is one (read-only)"],
            ["env", "environment variables"],
          ]}
        />
        <P>
          Handlebars helpers: <code>eq</code>, <code>ne</code>, <code>and</code>, <code>or</code>, <code>not</code>,{" "}
          <code>includes</code>, <code>capitalize</code>, <code>camelCase</code>, <code>pascalCase</code>,{" "}
          <code>kebabCase</code>, <code>snakeCase</code>. A missing value renders as an empty string.
        </P>
      </DocSection>

      <DocSection title="Undo and re-running">
        <ul className="ml-5 list-disc space-y-2 text-sm leading-relaxed text-muted-foreground">
          <li>
            Every file a step writes is snapshotted first. <code>xo undo</code> deletes files the last run
            created and restores the ones it changed. This covers built-ins, composite actions, and node actions
            that call <code>track()</code>.
          </li>
          <li>
            <code>run:</code> commands and <code>xo/script</code> aren&apos;t tracked. <code>xo/install-pkg</code>{" "}
            snapshots <code>package.json</code> and the lockfile before installing.
          </li>
          <li>If a run fails partway, what it changed so far is recorded, so <code>xo undo</code> cleans it up.</li>
          <li>
            Edits are idempotent: <code>xo/append</code> and <code>xo/inject</code> skip content that&apos;s already
            there, and writes that wouldn&apos;t change a file are skipped. Running a generator twice is safe.
          </li>
          <li>Writes outside the project directory are refused.</li>
        </ul>
      </DocSection>
    </article>
  );
}
