#!/usr/bin/env bash
# Starts only local Firebase Auth and Firestore emulators; never targets cloud.
set -euo pipefail

export FIREBASE_PROJECT_ID="${FIREBASE_PROJECT_ID:-demo-safe-choice}"
export FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
export FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"

[[ "$FIREBASE_PROJECT_ID" == demo-* ]] || {
  echo 'Refusing to run emulator tests with a non-demo project ID.' >&2
  exit 2
}
command -v firebase >/dev/null 2>&1 || {
  echo 'Firebase CLI is not installed. Install firebase-tools in a connected development environment.' >&2
  exit 2
}
node -e "import('firebase-admin/app').then(()=>{}).catch(()=>process.exit(2))" || {
  echo 'firebase-admin dependency is not installed.' >&2
  exit 2
}

firebase emulators:exec \
  --only auth,firestore \
  --project "$FIREBASE_PROJECT_ID" \
  "npm run test:firebase"
