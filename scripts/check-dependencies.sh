#!/usr/bin/env bash
# Explicit network audit only, never installs or auto-fixes dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f package-lock.json ]]; then echo 'BLOCKED: reviewed package-lock.json required' >&2; exit 2; fi
if [[ "${1:-}" != '--online-audit' ]]; then echo 'Lockfile present; run with --online-audit to query npm registry.'; exit 2; fi
npm audit --package-lock-only --audit-level=high
