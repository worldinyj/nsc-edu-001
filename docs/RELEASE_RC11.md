# RC11 (2027-01-01)

- Firestore transaction reads and writes now use the RC10 snapshot validator. Read additionally checks serialized size and expiry index equality (Date or Timestamp). Invalid data returns sanitized 503; no automatic repair. Explicit cleanup routine unchanged. Mock contracts only, no real emulator.
- Diagnostic CLI tests valid/missing/corrupt file and verifies corrupt bytes unchanged.
- Four local memory-backed HTTP sessions, 200 guests, two voting rounds and three state polling waves, 1232 requests. Full regression run: 1305 ms, p50 85 ms, p95 211 ms, 944 requests/s. Short burst, not endurance or real classroom; no memory measurement.
- Node 63/63 (single run), Python 5/5. Logs in TEST_RESULTS.txt.
- External dependencies, real Firebase, browser, Docker, AI Studio, GitHub push and field pilot remain unverified. Production remains blocked.
- AI Studio handoff: see AI_STUDIO_V06.md; do not upload private session data or credentials. Build and dependency lock verification must happen in connected development environment before acceptance.
