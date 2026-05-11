import { NextResponse } from "next/server";

const content = `# xo

> xo is a universal workflow engine for developers. Install it once, then run generators from any GitHub repo to scaffold projects, add features, and automate repetitive setup — for any framework or language.

## Getting started

- [Getting Started](https://xocode.dev/docs/getting-started): Install xo, scaffold a project, add features, preview with --dry-run, and view history.

## Building generators

- [Creating a Generator](https://xocode.dev/docs/creating-generators): How to write a workflow.yaml, define inputs, jobs, and steps to build a reusable generator.
- [Workflow Reference](https://xocode.dev/docs/workflows): Complete reference for all workflow.yaml fields — name, on, inputs (with types and validation), jobs, steps (uses/run/if/parallel/id), step outputs, context variables, detects, dependencies, conflicts, provides.
- [Actions Reference](https://xocode.dev/docs/actions): All built-in xo/* actions — file operations (xo/copy, xo/template, xo/append, xo/inject, xo/replace, xo/json, xo/env), code actions (xo/ast-import), package actions (xo/install-pkg), execution (xo/run, xo/script), prompt (xo/prompt), detection actions, and custom prompt actions.
- [Signals & Detection](https://xocode.dev/docs/signals): Pre-flight detects rules and detection actions (xo/detect-pm, xo/detect-lang, xo/file-exists, xo/pkg-installed, xo/read-json) with context variables and Handlebars template usage.

## Tools

- [CLI Reference](https://xocode.dev/docs/cli-reference): Full reference for xo create, xo add, xo run, xo undo, xo history, xo link, xo registry, and xo cache commands.
- [Config Reference](https://xocode.dev/docs/config): xo.config.yaml structure (template, features, namespace blocks), .xo/state.json schema for undo support, and global ~/.xo/ machine config.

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
