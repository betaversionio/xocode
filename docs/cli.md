---
title: CLI reference
description: Sources, options, undo, links, config and the files xo uses.
icon: DeveloperTerminal
keywords: command line xo use undo history link init cache config self-update skill dry-run
---

```bash
npm install -g @betaversion/xo
```

## Run a workflow

```bash
xo <source> [options]        # same as: xo use <source>
```

| Source | Example |
|---|---|
| GitHub repo | `xo @github/me/generators` |
| Subfolder of a repo | `xo @github/me/generators/stripe` |
| Pinned tag or commit (cached forever) | `xo @github/me/generators/stripe@v1.2.0` |
| Branch (default `main`) | `xo @github/me/generators/stripe#dev` |
| Local folder | `xo ./stripe`, `xo ../generators/stripe` |
| Linked name | `xo stripe` (see `xo link`) |

| Option | |
|---|---|
| `-i, --input key=value` | answer an input up front (repeatable). Multiselect: `-i features=auth,api` |
| `-d, --dir <path>` | run in another directory (created if missing), e.g. to scaffold a new project |
| `--dry-run` | prompt for inputs and show what would change, without writing or running anything |
| `--fresh` | re-download GitHub sources even if they're cached |

GitHub sources are downloaded as a tarball to `~/.xo/cache/github/`. Branches are re-downloaded on each run. Pinned tags and commits are reused.

## Undo and history

```bash
xo undo        # revert the last run in this project
xo undo --all  # revert every recorded run, newest first
xo history     # list runs: time, status, workflow, files changed, source
```

Both accept `-d <dir>`. See [Undo and re-running](./workflows.md#undo-and-re-running) for what undo covers.

## Links

A link is a short name for a source. Use it for local development and for generators you use often.

```bash
xo link                                   # link the generator in the current folder (name from workflow.yaml)
xo link ../generators/stripe --as stripe  # link a local folder
xo link @github/me/generators/ui --as ui  # name a GitHub source
xo links                                  # list
xo unlink ui
```

## Other commands

| Command | |
|---|---|
| `xo init [dir] [--name n] [--description d]` | scaffold a new generator (flags make it non-interactive) |
| `xo skill install [--project \| --dir <path>]` | install the agent skill for Claude Code (`~/.claude/skills/xo`) |
| `xo skill print [file]` | print the skill (`SKILL.md`, `reference.md`, `examples.md`) to paste into other agents |
| `xo cache list` / `xo cache clear [owner]` | inspect or delete downloaded repos |
| `xo config list` / `get` / `set` / `unset` | global settings |
| `xo self-update` | install the latest version from npm |

Global settings (`~/.xo/config.json`):

| Key | |
|---|---|
| `githubToken` | token for private repos and higher rate limits. The `XO_GITHUB_TOKEN` env var takes precedence |
| `autoUpdate` | show a notice when a new version is out (checked once a day, default `true`) |

## AI agents

`xo skill install` teaches Claude Code how to run xo and write generators: the schema, every built-in, the rules that trip people up, and a test loop. The skill ships inside the CLI, so reinstall after upgrading. For other agents, use `xo skill print` and add the output to their instructions.

## Files xo uses

| Path | |
|---|---|
| `<project>/.xo/state.json` | run history, used by `undo`, `history`, `requires` and `conflicts` |
| `<project>/.xo/snapshots/` | original file contents for undo |
| `<project>/.xo/.gitignore` | written on the first run, containing `*`, so `.xo/` stays out of git. To share run history with your team (so `requires` / `conflicts` work for everyone), change it to `snapshots/` and commit `state.json` |
| `<project>/xo.config.yaml` (or `.yml`, `.json`) | optional values you write yourself, available as `config.*` in workflows. xo never writes it. By convention, a `generators:` map (`name: { source, description, example }`) lists the generators a project uses, so people and AI agents know what to run. [`examples/monorepo`](./examples.md) writes one |
| `~/.xo/links.json` | links |
| `~/.xo/config.json` | global settings |
| `~/.xo/cache/github/` | downloaded repos |
