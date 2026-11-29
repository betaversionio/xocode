# @betaversion/xo

Run generator workflows from GitHub or local folders against your project. Every change can be undone.

```bash
npm install -g @betaversion/xo
```

## Usage

```bash
xo <source> [-i key=value]... [--dir <path>] [--dry-run] [--fresh]
```

```bash
xo @github/me/generators/stripe            # subfolder of a GitHub repo (branch main)
xo @github/me/generators/stripe@v1.2.0     # pinned tag, cached forever
xo @github/me/next-app --dir my-app        # scaffold into a new folder
xo ./my-generator -i name=Button           # local folder, input answered up front
xo ./my-generator --dry-run                # show what would change
```

| Command | |
|---|---|
| `xo undo` / `xo history` | revert the last run / list runs in this project |
| `xo link [source] --as <name>`, `xo unlink <name>`, `xo links` | short names for sources |
| `xo init [dir]` | scaffold a new generator |
| `xo cache list` / `clear [owner]` | downloaded GitHub repos |
| `xo config list` / `get` / `set` / `unset` | global settings (`githubToken`, `autoUpdate`) |
| `xo self-update` | update xo |

For private repos, run `xo config set githubToken <token>` or set `XO_GITHUB_TOKEN`.

## Docs

- [Writing generators](https://github.com/betaversionio/xocode/blob/main/docs/workflows.md)
- [Actions](https://github.com/betaversionio/xocode/blob/main/docs/actions.md)
- [CLI reference](https://github.com/betaversionio/xocode/blob/main/docs/cli.md)

MIT
