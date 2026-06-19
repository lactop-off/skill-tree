#!/bin/bash
# SessionStart hook: install dependencies so tests, typecheck and builds work
# in Claude Code on the web sessions.
set -euo pipefail

# Only run in the remote (web) environment; local sessions manage their own setup.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

# Ensure the repo-pinned pnpm (packageManager field) is available.
corepack enable >/dev/null 2>&1 || true
corepack prepare --activate >/dev/null 2>&1 || true

# Idempotent: safe to re-run. Builds esbuild's native binary
# (allow-listed via package.json pnpm.onlyBuiltDependencies) so tsup builds work.
pnpm install --frozen-lockfile
