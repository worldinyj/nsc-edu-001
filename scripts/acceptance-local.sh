#!/usr/bin/env bash
# Local acceptance only. No cloud credentials, installs, pushes or deployment.
set -euo pipefail
cd "$(dirname "$0")/.."
export STORAGE_MODE=memory CATALOG_MODE=snapshot ENABLE_CONTENT_ADMIN=false
unset RELEASE_PROFILE ALLOW_FIREBASE_CLOUD FIREBASE_AUTH_EMULATOR_HOST FIRESTORE_EMULATOR_HOST FIREBASE_PROJECT_ID GOOGLE_APPLICATION_CREDENTIALS
if ! command -v node >/dev/null || ! command -v python3 >/dev/null; then echo 'Node and Python required' >&2; exit 1; fi
node -e 'if(Number(process.versions.node.split(".")[0])<22)process.exit(1)'
python3 -c 'import jsonschema,qrcode,PIL'
for f in src/*.mjs public/*.js public/*.mjs; do node --check "$f"; done
bash scripts/test-regression.sh
python3 -m unittest discover -s tests -p '*_test.py'
