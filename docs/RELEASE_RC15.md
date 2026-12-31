# SAFE CHOICE v1.0.0-RC15

## Scope
- Added a guarded GitHub publishing helper for `develop/safe-choice`.
- The helper checks that `planning-docs` exists and that the target branch does not already exist, applies the supplied cumulative patch, installs dependencies in a connected environment, generates the lockfile through npm, runs dependency readiness and audit checks, builds, tests, and pushes without force.
- The helper never targets `main` or `planning-docs`; it stops if the target branch already exists or if the patch does not apply cleanly.
- Added a Firebase Emulator runner restricted to `demo-*` project IDs and loopback emulator hosts.
- Updated the AI Studio preview package and verifier to RC15.
- Added RC15 tests for shell syntax, non-overwrite GitHub publishing safeguards, and refusal to target non-demo Firebase projects.

## Validation
- Local DNS lookup for `github.com` and `registry.npmjs.org` failed; network-dependent operations could not be completed in this runtime.
- `firebase` CLI, Docker, and Playwright are not installed in this runtime.
- `package-lock.json` is intentionally absent. Do not create a synthetic lockfile. The GitHub helper generates it using `npm install` on a connected workstation and then runs `npm ci`-compatible readiness checks, audit, build, and tests before pushing.
- The Firebase Emulator runner is prepared but not executed because Firebase CLI and SDK dependencies are unavailable.
- Google AI Studio import and preview remain user-account/browser actions; no workspace import or deployment is claimed.

## Release decision
RC15 remains a development candidate. It is not approved for public production deployment. Memory storage loses sessions on restart and does not provide reliable shared state across multiple instances. Complete GitHub sync, lockfile review, npm audit, Firebase Emulator/cloud verification, browser E2E, Docker build, AI Studio Preview, field pilot, retention/backup approval, and operator approval before production.
