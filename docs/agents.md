---
title: AI agents
description: The xo skill teaches coding agents to run, preview and write generators.
icon: DeveloperApi
keywords: claude code agent skill ai llm automation SKILL.md
---

An agent that runs a tested generator gets the same result every time, and you can undo it. xo ships a [Claude Code skill](https://docs.anthropic.com/en/docs/claude-code/skills) that teaches agents how.

## Install the skill {#install}

```bash
xo skill install             # ~/.claude/skills/xo, available in every project
xo skill install --project   # ./.claude/skills/xo, just this project (commit it to share)
```

The skill is bundled inside the CLI, so it always matches the installed version. Run it again after `xo self-update`.

## Tell agents which generators to use {#project-generators}

List your project's generators in `xo.config.yaml`. The skill tells agents to look there first:

```yaml
generators:
  next-app:
    source: "@github/betaversionio/xocode/examples/next-app"
    description: Next.js 15 app in apps/<name>
    example: xo @github/betaversionio/xocode/examples/next-app -i name=web
```

The [example monorepo](./examples.md) writes this for you.

## What the agent learns {#what}

- **Running generators safely:** `--dry-run` first, then the real run, then a build or type-check, with `xo undo` if anything is off.
- **No TTY:** agents can't answer prompts, so every input without a default must be passed with `-i key=value`.
- **Writing generators:** the full `workflow.yaml` schema, every built-in action with its arguments and outputs, and custom actions.
- **The mistakes people make:** `{{ }}` in `if:` (it's plain JavaScript), unquoted `@github/…` in YAML, template file names in `from:`, non-idempotent edits.
- **A test loop:** dry run writes nothing, real run, re-run changes 0 files, `xo undo --all` restores the project byte for byte.
- **Turning existing code into a generator:** what becomes an input, `files/` vs `templates/`, and edits instead of overwrites.

## Other agents {#other-agents}

Print the skill and add it to the agent's instructions:

```bash
xo skill print                  # SKILL.md
xo skill print reference.md     # full schema and built-ins
xo skill print examples.md      # worked examples
```

## Try it {#try}

Ask your agent:

> Turn `src/components/button.tsx` into an xo generator that adds a component with a given name, and test it.

The agent should create a `workflow.yaml` with a `name` input and a templated file name, then run the dry run, real run, re-run and undo loop before reporting back.
