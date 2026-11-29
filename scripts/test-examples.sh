#!/usr/bin/env bash
# End-to-end test of examples/: scaffold a monorepo, add every generator, then
# install, build, type-check, lint, format-check, validate compose, and re-run for idempotency.
# Usage: scripts/test-examples.sh [target-dir]   (default: a fresh temp dir)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EX="$ROOT/examples"
XO="node $ROOT/packages/cli/dist/index.js"
DIR="${1:-$(mktemp -d)/acme}"

step() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }

[ -f "$ROOT/packages/cli/dist/index.js" ] || { echo "CLI not built — run: pnpm build:cli"; exit 1; }
[ -e "$DIR" ] && { echo "$DIR already exists"; exit 1; }

step "monorepo → $DIR"
$XO "$EX/monorepo" --dir "$DIR" -i name=acme -i scope=acme -i author="Test" -i githubOwner=test -i install=false
cd "$DIR"

for g in "database" "package -i name=utils" "next-app" "nest-app"; do
  step "xo $g"
  # shellcheck disable=SC2086
  $XO "$EX/"$g
done

step "pnpm install";  pnpm install --reporter=silent
step "build";         pnpm build
step "type-check";    pnpm type-check
step "lint";          pnpm lint
step "format:check";  pnpm format:check
if command -v docker >/dev/null; then step "docker compose config"; docker compose config --services; fi

step "re-run (must change 0 files)"
for g in next-app nest-app; do
  out="$($XO "$EX/$g" 2>&1 | tail -2)"
  echo "$out"
  echo "$out" | grep -q "0 file(s) changed" || { echo "✖ $g is not idempotent"; exit 1; }
done

printf '\n\033[1;32m✔ examples OK\033[0m — project left at %s\n' "$DIR"
