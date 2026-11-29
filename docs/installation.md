---
title: Installation
description: Install the CLI, run your first generator, and undo it.
icon: DeveloperDeploy
keywords: install npm global quick start first run node requirements
---

## Install {#install}

```bash
npm install -g @betaversion/xo
xo --version
```

xo needs Node.js 18 or newer. The package is `@betaversion/xo`; the command is `xo`.

## Run a generator {#run}

Try the example monorepo generator in an empty folder:

```bash
xo @github/betaversionio/xocode/examples/monorepo --dir my-app --dry-run   # preview
xo @github/betaversionio/xocode/examples/monorepo --dir my-app             # run it
```

xo asks for the inputs it needs (project name, npm scope, …). Answer them up front with `-i`:

```bash
xo @github/betaversionio/xocode/examples/monorepo --dir my-app -i name=my-app -i scope=acme
```

## Check and undo {#undo}

```bash
cd my-app
xo history   # what ran here
xo undo      # revert the last run
```

`xo undo` deletes the files the run created and restores the ones it changed. See [what undo covers](./workflows.md#undo-and-re-running).

## Private repos and rate limits {#github-token}

GitHub sources are downloaded through the GitHub API. For private repos, or if you hit the rate limit, set a token:

```bash
xo config set githubToken <token>   # or: export XO_GITHUB_TOKEN=<token>
```

## Update {#update}

```bash
xo self-update
```

xo also prints a one-line notice when a new version is out (turn it off with `xo config set autoUpdate false`).

## Use it with AI agents {#agents}

```bash
xo skill install
```

This teaches Claude Code how to run and write xo generators. See [AI agents](./agents.md).
