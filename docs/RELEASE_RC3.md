# RC3 targeted release review
- Transaction adapter: optimistic retry simulator covers 100 concurrent participants and votes, conflicting duplicate vote and size limit. This is not an emulator or real Firestore benchmark.
- Expired document may be replaced atomically when its code is randomly selected. Old tokens remain invalid. Firestore TTL deletion still needs configuration and verification.
- Server rejects missing or shorter-than-16-character teacher keys at startup, matching game engine; explicit preflight still requires 24 characters.
- Supply chain: package-lock.json absent; npm dependency ranges and mutable action tags remain. Require lockfile, npm ci, audit and trusted action commit pins before production. No vulnerability-free claim.
- Firestore rules deny client reads and writes; Admin SDK bypasses rules and service authorization is necessary. Real rules, transaction retries, latency, quotas and cleanup remain release blockers.
- AI Studio: preserve frame protection; verify preview compatibility without weakening production policy. Firebase SDK bundle, Docker and mobile/projection browser tests remain outstanding.
- Read-only sync check: scripts/check-sync.sh REPO PATCH; no automatic commit or push. Review current remote HEAD before applying.
- Acceptance: confirm all HTTP suites; real Firebase emulator and 100-user workload; mobile QR and reconnection; projection; dependency lock/audit; GitHub sync; explicit production approval. Production gate stays closed.
