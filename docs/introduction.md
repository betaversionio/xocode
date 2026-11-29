---
title: Introduction
description: What xo is, and why generators should be safe to run on real projects.
icon: DeveloperDocs
keywords: overview what is xo generator scaffold workflow undo
---

xo runs **generators** against a project. A generator is a folder with a `workflow.yaml` (inputs plus steps) and the files it copies or renders. It usually lives in a GitHub repo, so there's nothing to publish or install:

```bash
xo @github/betaversionio/xocode/examples/monorepo --dir my-app   # scaffold a new project
cd my-app
xo @github/betaversionio/xocode/examples/next-app                # add a Next.js app to it
xo undo                                                          # changed your mind? revert it
```

## How it works {#how-it-works}

1. **Resolve the source.** An `@github/owner/repo/path` ref is downloaded as a tarball and cached, a `./path` is used as-is, and a short name comes from `xo link`.
2. **Check it fits.** The workflow's `detects` rules (files, packages), `requires` and `conflicts` must pass, or xo refuses to run.
3. **Ask for inputs.** Missing answers are prompted for. Pass them up front with `-i key=value`.
4. **Run the steps** top to bottom. Built-ins (`xo/template`, `xo/inject`, `xo/json`, …), custom actions, or shell commands.
5. **Record the run.** Every file a step wrote was snapshotted first, so `xo undo` can put the project back exactly as it was.

## Why xo {#why}

- **One command, any source.** `xo <source>`, whether the generator scaffolds a project or adds a feature to one.
- **Safe on real projects.** Writes outside the project are refused, edits are idempotent (running a generator twice changes nothing), and `xo undo` also cleans up a run that failed halfway.
- **Preview first.** `--dry-run` shows every file it would create or change and every command it would run.
- **No framework knowledge in the engine.** Generators declare what they need and what to do. Supporting a new stack means writing a generator, not changing xo.
- **Built for AI agents too.** `xo skill install` teaches Claude Code how to run and write generators, so your agent applies a tested generator instead of improvising.

## Next steps {#next}

- [Install xo](./installation.md) and run your first generator.
- [Write a generator](./workflows.md) for your own setup.
- Browse the [examples](./examples.md): a pnpm + Turborepo monorepo, Next.js, NestJS and Prisma.
