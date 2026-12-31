#!/usr/bin/env bash
# Safely publish the cumulative patch to a new development branch.
# This script never modifies main/planning-docs and never force-pushes.
set -euo pipefail

usage() {
  echo "Usage: $0 /absolute/path/to/SAFE_CHOICE_v1.0.0-RC16_sync.patch --push" >&2
  exit 2
}

[[ $# -eq 2 && "$2" == "--push" ]] || usage
PATCH_PATH=$(realpath "$1")
[[ -f "$PATCH_PATH" ]] || { echo "Patch not found: $PATCH_PATH" >&2; exit 2; }

REPO_URL="https://github.com/worldinyj/nsc-edu-001.git"
BASE_BRANCH="planning-docs"
TARGET_BRANCH="develop/safe-choice"
WORK_DIR=${SAFE_CHOICE_SYNC_DIR:-"$(mktemp -d "${TMPDIR:-/tmp}/safe-choice-sync.XXXXXX")"}
KEEP_WORK_DIR=${SAFE_CHOICE_KEEP_SYNC_DIR:-0}
PUBLISH_SUCCEEDED=0

cleanup() {
  if [[ "$KEEP_WORK_DIR" == "1" || "$PUBLISH_SUCCEEDED" != "1" ]]; then echo "Working copy retained: $WORK_DIR"; else rm -rf "$WORK_DIR"; fi
}
trap cleanup EXIT

command -v git >/dev/null 2>&1 || { echo 'git is required' >&2; exit 2; }
command -v node >/dev/null 2>&1 || { echo 'Node.js 22+ is required' >&2; exit 2; }
command -v npm >/dev/null 2>&1 || { echo 'npm is required' >&2; exit 2; }
command -v python3 >/dev/null 2>&1 || { echo 'Python 3 is required' >&2; exit 2; }

if [[ -e "$WORK_DIR/.git" || -n "$(find "$WORK_DIR" -mindepth 1 -maxdepth 1 -print -quit 2>/dev/null)" ]]; then
  echo "Working directory must be empty: $WORK_DIR" >&2
  exit 1
fi
mkdir -p "$WORK_DIR"

echo "Checking remote branch $BASE_BRANCH..."
git ls-remote --exit-code --heads "$REPO_URL" "refs/heads/$BASE_BRANCH" >/dev/null || {
  echo "Remote base branch $BASE_BRANCH is unavailable; stop without changes." >&2
  exit 1
}
if git ls-remote --exit-code --heads "$REPO_URL" "refs/heads/$TARGET_BRANCH" >/dev/null 2>&1; then
  echo "Remote target branch $TARGET_BRANCH already exists. Reconcile it manually; no overwrite attempted." >&2
  exit 1
fi

git clone --single-branch --branch "$BASE_BRANCH" "$REPO_URL" "$WORK_DIR/repo"
cd "$WORK_DIR/repo"
[[ -z "$(git status --porcelain)" ]] || { echo 'Fresh clone is not clean; stop.' >&2; exit 1; }

git switch -c "$TARGET_BRANCH"
git apply --check "$PATCH_PATH"
git apply "$PATCH_PATH"

# Resolve and lock transitive dependencies only in a connected environment.
npm install --no-audit --no-fund
npm ci --no-audit --no-fund
npm run check:dependencies
npm audit --audit-level=high
npm run build
npm test
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -p '*_test.py'

# Never stage credentials, local data, or installed dependencies.
git add -A
STAGED=$(git diff --cached --name-only)
if printf '%s\n' "$STAGED" | grep -E '(^|/)\.env$|(^|/)service-account[^/]*\.json$|(^|/)\.data/|(^|/)node_modules/' >/dev/null; then
  echo 'Sensitive or generated path detected in staged files; aborting.' >&2
  exit 1
fi
[[ -n "$STAGED" ]] || { echo 'No changes to commit; stop.' >&2; exit 1; }

git diff --cached --stat
git commit -m "feat: SAFE CHOICE RC16 integration"
git push -u origin "$TARGET_BRANCH"
PUBLISH_SUCCEEDED=1
echo "Published $TARGET_BRANCH successfully. main and planning-docs were not modified."
