# v0.9.1 release preparation

Private preview only. Production gate deliberately closed. Preflight is a configuration check, not proof of Firebase connectivity. /healthz measures process liveness only, not database readiness. Logs contain generic server error status and method, never request body, URL or token.

Local: set TEACHER_KEY (random >=24 characters), PUBLIC_ORIGIN=http://localhost:3000, RELEASE_PROFILE=local, CATALOG_MODE=snapshot; run npm run preflight then npm start. Docker: build with docker build -t safe-choice:0.9.1 . ; use docker run --rm -p 127.0.0.1:3000:3000 --env-file .env -e RELEASE_PROFILE=local safe-choice:0.9.1. Docker image targets snapshot/memory mode only; no Python admin tooling. Build requires network and a reviewed dependency lockfile remains pending. AI Studio private preview: set RELEASE_PROFILE=preview, CATALOG_MODE=snapshot, STORAGE_MODE=memory and verified HTTPS PUBLIC_ORIGIN; existing frame restrictions remain unchanged. Never expose demo credentials publicly.

Retention: existing four-hour local expiry unchanged. No automatic long-term retention; export aggregate files only after session ends. Proposed production retention and backup schedule requires owner approval, encryption, access control, restore drill, deletion verification and cost review. Never archive raw participant tokens or individual votes for educational analytics.

Release gates: reviewed dependency lockfile, Docker build and runtime, real browser and QR, Firebase emulator authentication and Firestore concurrency, verified security and retention policy, private AI Studio preview, GitHub sync, physical pilot and explicit production approval. No cloud provisioning performed.

Offline coverage: `node scripts/aggregate.mjs export1.json export2.json`. Repeated files are counted repeatedly; no deduplication of sessions is claimed.
