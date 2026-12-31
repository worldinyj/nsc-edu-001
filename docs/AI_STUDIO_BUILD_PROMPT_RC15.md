# Google AI Studio Build prompt — SAFE CHOICE RC15 private preview

Import the existing repository `worldinyj/nsc-edu-001`, branch `develop/safe-choice`. Preserve the repository history and existing branch. Do not create a new GitHub repository, do not force-push, and do not modify `main` or `planning-docs`.

You are continuing an existing full-stack Node.js application named SAFE CHOICE for nuclear safety culture education. Do not rewrite the application from scratch. First inspect the complete codebase, package scripts, environment variables, Firebase adapters, storage adapters, content registry, and tests. Preserve the existing product requirements, the 10 principles / 40 attributes taxonomy, source references, content approval workflow, instructor, participant, and projector roles.

For this first pass, use private Preview only with:
- `RELEASE_PROFILE=preview`
- `STORAGE_MODE=memory`
- `CATALOG_MODE=snapshot`
- `ENABLE_CONTENT_ADMIN=false`
- `ALLOW_FIREBASE_CLOUD=false`
- a newly generated server-side `TEACHER_KEY` of at least 24 random characters
- `PUBLIC_ORIGIN` set to the exact HTTPS preview origin

Do not enable billing, provision production Firebase resources, create a public deployment, or expose secrets in client code. Do not weaken CSP or frame restrictions broadly.

Tasks:
1. Confirm the imported repository and branch.
2. Inspect dependency installation and report if the lockfile is missing; do not invent one.
3. Build the Firebase browser client using the existing build script if dependencies install successfully.
4. Start the app and verify `/healthz` and `/api/cases`.
5. Verify instructor session creation, participant join, vote open/submit/close, projector read-only behavior, CSV export, and reconnection behavior with test data.
6. Check desktop and mobile layouts, keyboard accessibility, and browser console errors.
7. Run all existing Node.js and Python tests.
8. Fix only reproducible defects while preserving existing architecture and test coverage.
9. Report actual commands, results, failures, and anything not tested. Do not claim Firebase production integration or deployment unless it was actually completed.

The current memory-based preview loses sessions on restart and is not safe for public classroom use. Do not click Publish until the production gates are separately completed and explicitly approved.
