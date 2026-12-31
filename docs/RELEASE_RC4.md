# RC4 release verification

- Firestore transaction failures (gRPC 4, 8, 10, 14) return sanitized HTTP 503. SDK retries remain authoritative; no blind application retry.
- Explicit purgeFirestoreExpired(db, now, limit) queries at most 100 expired candidates and transactionally rechecks the current snapshot and indexed expiry before deletion. It is not wired to a timer or cloud CLI. The expiry field index is restored in local configuration; no index deployment or deletion of live data was performed. Operator approval and actual emulator tests are required before enabling cleanup. Malformed JSON fails the maintenance invocation; inconsistent metadata is skipped. The operation is not a substitute for a retention policy.
- Catalog subprocess has a 20-second deadline. Python QR fallback is asynchronous with a 15-second deadline and a sanitized 503 on failure. HTTP readiness probes are individually bounded; the game HTTP test uses the validated snapshot and explicit memory mode. The admin HTTP test retains Python catalog mode.
- Projection main width increased to 1248px; static CSS review only, no visual browser verification.
- Production gate unchanged. No cloud deployment or paid resources created.

## Acceptance status
- Unit/contract: 36 Node tests passed, including 2 new cleanup/error tests. Initial cleanup test syntax error fixed.
- HTTP game: 100 participants, two rounds (200 votes), passed after QR fallback correction; initial QR HTTP 500 observed. Exact cause of initial 500 not proven.
- Health and shutdown: passed after changes. Runtime tests also re-run (overlap with unit count).
- Python: 5 passed. JavaScript syntax checks passed.
- Admin HTTP and full sequential test: time limit reached, root cause unresolved.
- External gates: Firebase SDK/emulator, real Firestore and TTL/index behavior, Docker, mobile/projection browser, AI Studio, supply chain/lockfile, remote GitHub push, pilot all outstanding.
