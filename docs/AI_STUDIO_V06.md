# v0.6 AI Studio integration preparation

Status: local source and mock tests only. No cloud provisioning, publishing, GitHub push, actual Firebase login or AI Studio preview was performed.

## Local / AI Studio Node runtime

Node 22. Install dependencies with `npm install`, then `npm run build` (bundles Firebase browser SDK locally; no CDN scripts). Commit a reviewed lockfile once installation succeeds. For authoring install Python requirements and run `python3 scripts/catalog.py > content/catalog.snapshot.json` after each approved catalog change. CI compares the snapshot against the validated registry. Snapshot mode is for a trusted, reviewed checkout; never allow users to upload or edit this file at runtime. Default Python mode validates at startup. QR uses npm qrcode when installed, with the previous Python fallback for local tests.

For local memory demo (no cloud):

```sh
export STORAGE_MODE=memory CATALOG_MODE=snapshot
export TEACHER_KEY='replace-with-local-random-key'
export PUBLIC_ORIGIN=http://localhost:3000
npm run dev
```

For AI Studio: Build > Add files > Import from GitHub once the development branch is pushed. Preserve the existing API routes and use `npm run build` followed by `npm start` (or configure the runtime's equivalent). Add the server environment in Settings/Secrets, not source code. Set `CATALOG_MODE=snapshot`, `STORAGE_MODE=memory`, `TEACHER_KEY`, and the correct HTTPS `PUBLIC_ORIGIN`. Start in private preview only. Existing clickjacking policy denies framing; if preview requires an iframe use a separately verified exact preview parent origin, never broadly disable CSP. Do not expose a shared teacher key publicly. Preview compatibility has not been verified. Official guide: https://ai.google.dev/gemini-api/docs/aistudio-build-mode

## Firebase emulator (local, no cloud)

Install dependencies, build SDK bundle, configure both emulators and a demo-* project. Enable email/password and anonymous auth; create a test instructor with custom claim teacher=true using Admin SDK against emulator only (see existing emulator test). Use FIREBASE_WEB_API_KEY=demo-key, FIREBASE_PROJECT_ID=demo-safe-choice, FIREBASE_AUTH_DOMAIN=demo-safe-choice.firebaseapp.com and loopback FIREBASE_BROWSER_EMULATOR_URL=http://127.0.0.1:9099. Browser and server must reach their own appropriate emulator address. Existing FIREBASE_V04.md documents emulator commands. Start app with STORAGE_MODE=firebase, ALLOW_FIREBASE_CLOUD=false. Test anonymous join, email/password instructor login, rejected non-instructor, refresh, QR, CSV, session closure. Instructor claims are checked by server on each protected request. Browser Firebase config is public; Admin credentials and teacher key are never returned by /api/config. Firebase client persists identity on device; use logout on shared devices. Projection remains a read-only bearer capability and does not use Firebase browser auth.

## Release gates

- npm install/build and lockfile, actual emulator auth/Firestore writes, 100 concurrent Firestore clients, browser smoke (including auth refresh and QR/CSV).
- Firestore retention, contention and operating costs; actual OPIS content remains blocked until human review.
- Content author/reviewer/admin authenticated UI is not implemented. Instructor catalog shows published demo version and question count only; authoring remains CLI. No new permissions for publishing.
- GitHub development branch sync, private AI Studio preview, verified origin and deployment approval. Do not set ALLOW_FIREBASE_CLOUD=true or provision resources without explicit approval.
