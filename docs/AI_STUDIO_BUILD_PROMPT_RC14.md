# Prompt for Google AI Studio Build - SAFE CHOICE RC14

Import the existing GitHub repository `worldinyj/nsc-edu-001`, branch `develop/safe-choice`. Do not create another repository and do not modify `main` or `planning-docs`.

This is an existing Node.js 22 application. Preserve its current architecture, API routes, game state machine, anonymous aggregate reporting, 10 principles / 40 attributes catalog, content approval boundaries, and strict security headers. Do not rewrite the project as a new React-only prototype.

First inspect the complete repository and report the detected runtime, entry point, routes, environment variables, dependencies, and known release blockers. Then install dependencies, generate a reviewed lockfile matching the pinned direct dependencies and npm@10.9.2, run `npm run build`, `npm test`, and the Python tests. Do not claim a test passed unless its command completed successfully and the exit code is zero.

For the first preview only, configure `RELEASE_PROFILE=preview`, `STORAGE_MODE=memory`, `CATALOG_MODE=snapshot`, a new server-side `TEACHER_KEY` with at least 24 random characters, the exact HTTPS `PUBLIC_ORIGIN`, `ENABLE_CONTENT_ADMIN=false`, and `ALLOW_FIREBASE_CLOUD=false`. Keep the preview private. Verify `/healthz`, `/api/cases`, instructor session creation, guest join, voting, projector read-only behavior, and the coverage page. Record any iframe/CSP issue; do not weaken frame protections broadly.

Do not enable Firebase cloud access, provision Firestore, create service accounts, enable billing, publish a public URL, or deploy to production in this pass. The memory store loses sessions on restart and is not suitable for real classes. Stop before any step that asks for paid billing or creates cloud resources, and report the exact approval needed.

After preview validation, produce a concise list of required changes before production: Firebase Authentication with instructor custom claims and anonymous participants, durable Firestore storage, retention/backup/restore, concurrent-write and sustained-load tests, privacy/operations review, and human approval of any real OPIS-derived content.

Before any preview build, verify that the imported source is RC14 and inspect the dependency gate. The full repository pins direct dependencies but intentionally has no reviewed lockfile; do not claim a reproducible build or production readiness. The AI Studio preview manifest pins direct dependencies but omits the lockfile and is preview-only. Do not publish or enable billing during this task.
