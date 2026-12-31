# Google AI Studio Build prompt — SAFE CHOICE RC16 private Preview

Import the existing repository `worldinyj/nsc-edu-001`, branch `develop/safe-choice`. Preserve repository history and existing branches. Do not create a second repository, force-push, or modify `main` / `planning-docs`.

This is an existing full-stack Node.js education application. Do not rewrite it. Inspect the current project, environment variables, storage adapters, Firebase integration, content registry, security rules and tests before changing anything.

For the first pass, use private Preview only:
- `RELEASE_PROFILE=preview`
- `STORAGE_MODE=memory`
- `CATALOG_MODE=snapshot`
- `ENABLE_CONTENT_ADMIN=false`
- `ALLOW_FIREBASE_CLOUD=false`
- server-side `TEACHER_KEY` with at least 24 random characters
- `PUBLIC_ORIGIN` set to the exact HTTPS Preview origin

Tasks:
1. Confirm repository and branch.
2. Check whether a reviewed `package-lock.json` exists. Do not invent one.
3. Install dependencies only if the lockfile and registry access permit reproducible installation.
4. Run the existing build and test scripts.
5. Start the server and verify `/healthz` and `/api/cases`.
6. Test instructor session creation, participant join, vote open/submit/close, projector read-only access, CSV export and reconnect behavior using fictional data.
7. Inspect desktop/mobile layouts, keyboard accessibility and browser console errors.
8. Report exact commands, results and untested items.
9. Fix only reproducible defects and preserve the existing architecture and 10-principle / 40-attribute taxonomy.

Do not enable billing, create production Firebase resources, publish a public URL, or expose secrets in client code. The memory store loses sessions on restart and is not suitable for public classroom use. Do not click Publish until production gates and an authorized human review are complete.
