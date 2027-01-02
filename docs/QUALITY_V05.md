# v0.5 local quality and security

## API
- GET /api/export: teacher bearer token (and Firebase ID token if Firebase mode), only while current results are public. CSV UTF-8 BOM, columns question,round,total,A,B,C and, since RC17, case,version; no participant identifiers. Small-group counts blank. Previous completed questions included. Export before moving to an unpublished question or session expiry.
- 429 with Retry-After: process-local per-source-IP fixed windows, no trust in X-Forwarded-For. Shared classroom network considered. Behind reverse proxies all users may share a limit; distributed ingress controls are still needed for production.
- Header and request timeouts: 10 and 15 seconds. Referrer-Policy no-referrer and frame denial. POST JSON must be an object.

## Lifecycle
Memory/file stores purge expired sessions at startup and every 60 seconds, based on existing 4-hour lifetime. File mode single process only. No change to cloud retention. Firestore expiresAt exists, but TTL policy and backups require separate deployment review. No external data deletion performed in this development run.

## Client
10-second API timeout, exponential polling retry up to 30s, immediate retry on network recovery/foreground, polling suspended when hidden. 401/410 clears expired local token; user must rejoin. Same-choice retry remains idempotent in game engine; no offline queue or guarantee of submission after close. Focus restoration is best-effort by button label. QR generation is still synchronous, and QR refresh on lobby state changes can cause extra calls. Browser accessibility and network simulation not executed.

## Verification
`npm test`; `python3 -m unittest discover -s tests -p '*_test.py'`; `node --check public/app.js`. GitHub Actions workflow mirrors these commands; cloud/emulator is excluded. Firebase UI is still disabled (API-only); do not use for production.

Browser smoke test: `python3 tests/browser_smoke.py` (requires Playwright and Chromium). Attempted in current environment; navigation blocked by administrator policy before assertions.
