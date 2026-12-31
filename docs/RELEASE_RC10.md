# RC10 release candidate (2027-01-01)

- Local file snapshots now validate member/auth relationships, vote uniqueness, roles, phase, history totals and essential content fields before read/write. This is a runtime structural check, not complete content-schema validation or cryptographic authentication. Firestore adapter is unchanged.
- Read-only diagnostic: `node scripts/diagnose-session.mjs /path/to/private/session-directory 123456`. Stop the server first; use a trusted directory. Returns status only, never contents. No automatic repair or deletion.
- HTTP load test: `node --test tests/multisession-http.test.mjs`. Four concurrent sessions, 50 guests each, 200 votes; 416 requests including creation, joins, actions and voting. Single loopback server, memory mode, no polling or real devices. Observed 1338 ms workload, p50 360 ms, p95 523 ms, 311 requests/s; not a production SLA.
- External acceptance remains blocked pending dependency lock/audit, Firebase Emulator, Docker, actual browser and AI Studio tests, remote sync, field pilot and approval. No production deployment. Keep existing retention and release gates.
- Node suite: 60/60, exit 0. Python unittest log: 5/5 OK; outer execution tool timed out after output. No cloud or real browser tests executed.
