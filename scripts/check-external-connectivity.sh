#!/usr/bin/env bash
# Read-only external readiness probe. This script never writes to GitHub or cloud services.
set -u

REPO_URL="https://github.com/worldinyj/nsc-edu-001.git"
BASE_BRANCH="planning-docs"
REGISTRY="https://registry.npmjs.org/"

ok() { printf 'PASS | %s\n' "$1"; }
blocked() { printf 'BLOCKED | %s\n' "$1"; }
info() { printf 'INFO | %s\n' "$1"; }

printf '%s\n' 'SAFE CHOICE RC16 external connectivity (read-only)'
printf '%s\n' 'No credentials are printed; no remote writes are performed.'

if command -v getent >/dev/null 2>&1 && getent hosts github.com >/dev/null 2>&1; then
  ok 'DNS github.com'
else
  blocked 'DNS github.com'
fi

if command -v getent >/dev/null 2>&1 && getent hosts registry.npmjs.org >/dev/null 2>&1; then
  ok 'DNS registry.npmjs.org'
else
  blocked 'DNS registry.npmjs.org'
fi

if command -v git >/dev/null 2>&1 && timeout 10s env GIT_TERMINAL_PROMPT=0 git ls-remote --exit-code --heads "$REPO_URL" "refs/heads/$BASE_BRANCH" >/dev/null 2>&1; then
  ok "GitHub read access: $BASE_BRANCH"
else
  blocked "GitHub read access: $BASE_BRANCH"
fi

if command -v npm >/dev/null 2>&1 && timeout 10s npm ping --registry "$REGISTRY" --fetch-retries=0 --fetch-timeout=7000 >/dev/null 2>&1; then
  ok 'npm registry access'
else
  blocked 'npm registry access'
fi

for tool in firebase docker chromium; do
  if command -v "$tool" >/dev/null 2>&1; then
    ok "$tool executable available"
  else
    info "$tool executable unavailable"
  fi
done

info 'Google AI Studio Import/Preview requires an authenticated browser and must be verified manually.'
info 'GitHub write access is not tested by this read-only script.'
