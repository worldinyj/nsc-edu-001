# SAFE CHOICE v1.0.0-RC15 — Google AI Studio Build handoff

## Recommended path: import the existing GitHub development branch

Google AI Studio Build supports importing an existing GitHub repository and two-way GitHub synchronization. Use the existing repository as the source of truth; do not create a second repository.

1. Complete the RC15 GitHub synchronization to `develop/safe-choice` first.
2. Open Google AI Studio Build.
3. In the prompt input, select `+` and choose `Import from GitHub`.
4. Select `worldinyj/nsc-edu-001` and branch `develop/safe-choice`.
5. Confirm the imported workspace and selected branch in Settings > GitHub.
6. Keep the workspace in private Preview. Do not click Publish yet.
7. Use `docs/AI_STUDIO_BUILD_PROMPT_RC15.md` as the initial verification prompt.

Official guide: https://ai.google.dev/gemini-api/docs/aistudio-build-mode

## Fallback: source-only ZIP

If GitHub import is unavailable, import `SAFE_CHOICE_RC15_AI_STUDIO_source.zip` as source files in a new Build workspace. This package is for private preview only. It intentionally excludes credentials, session data, tests, Firebase Admin service-account material, and a lockfile.

The preview package uses memory storage and a content snapshot. Sessions are lost on server restart and state is not shared across multiple instances. It is not suitable for a real classroom or public production use.

## Preview configuration

Set secrets/environment in the AI Studio server-side settings, never in source files:

- `RELEASE_PROFILE=preview`
- `STORAGE_MODE=memory`
- `CATALOG_MODE=snapshot`
- `TEACHER_KEY`: newly generated random value, at least 24 characters
- `PUBLIC_ORIGIN`: exact HTTPS preview origin
- `ENABLE_CONTENT_ADMIN=false`
- `ALLOW_FIREBASE_CLOUD=false`

Run build and preview. Verify `/healthz`, `/api/cases`, instructor session creation, participant join, one complete vote round, projector read-only access, CSV export, and browser console errors.

Do not relax CSP or frame restrictions broadly to make an embedded preview work. If an embedded panel is blocked, use the supported full-tab preview and record the outcome.

## Production gate

Do not publish a public URL until all production gates are complete: reviewed npm lockfile and clean audit, Firebase Auth and Firestore real integration, verified instructor claims, server-side least-privilege access, retention and deletion approval, backup/restore validation, desktop/mobile E2E, sustained load and cost limits, and an authorized human review of any real OPIS-derived educational content.

AI Studio Publish deploys to Cloud Run. If the UI requires billing or paid resource activation, stop and obtain an explicit cost decision. No billing or production deployment is authorized by this guide.
