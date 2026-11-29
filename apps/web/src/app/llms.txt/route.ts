import { NextResponse } from "next/server";

const content = `# xo

> xo runs generator workflows from GitHub repos or local folders against a project. One command: \`xo <source>\` (e.g. \`xo @github/owner/repo/path\`, \`xo ./local-generator\`). A generator is a folder with a workflow.yaml (name, detects, requires, conflicts, inputs, steps). Every file change is snapshotted, so \`xo undo\` reverts the last run, and edits are idempotent.

## Getting started

- [Getting Started](https://xocode.dev/docs/getting-started): Install (npm i -g @betaversion/xo), run a generator, scaffold into a new dir with --dir, preview with --dry-run, history and undo, links.

## Building generators

- [Creating a Generator](https://xocode.dev/docs/creating-generators): Generator layout, multiple generators per repo (addressed by subpath), xo init, testing locally, publishing and pinning tags.
- [Workflow Reference](https://xocode.dev/docs/workflows): workflow.yaml fields: detects (file/pkg rules), requires/conflicts, inputs (text/select/multiselect/confirm + validation), steps (uses/run/with/id/if/name/parallel), expressions ({{ }} Handlebars in strings; if: is plain JavaScript over inputs/steps/config/env), undo and idempotency.
- [Actions Reference](https://xocode.dev/docs/actions): Built-ins: xo/copy, xo/template, xo/append, xo/inject, xo/replace, xo/json, xo/env, xo/ast-import, xo/install-pkg, xo/script, xo/detect-pm, xo/detect-lang, xo/file-exists, xo/pkg-installed, xo/read-json, xo/ask, xo/message. Custom composite (action.yaml with steps) and node (main: index.js, receives { inputs, cwd, actionDir, dryRun, env, track }) actions.

## Tools

- [CLI Reference](https://xocode.dev/docs/cli-reference): xo <source> options (-i, --dir, --dry-run, --fresh), source formats (@github/owner/repo[/path][@tag|#branch], ./path, linked name), undo, history, link/unlink/links, init, cache, config (githubToken, autoUpdate), and the files xo uses (.xo/state.json, .xo/snapshots, xo.config.yaml, ~/.xo).

## Optional

- [Generator Registry](https://xocode.dev/generators): Browse published xo generators.
`;

export function GET() {
  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
