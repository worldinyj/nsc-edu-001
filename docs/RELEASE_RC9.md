# RC9 release validation

- File storage: reject malformed UTF-8, malformed JSON and basic invalid snapshot structure, including mismatched filename/session code. Return a sanitized 503 on reads; never automatically overwrite or delete unreadable data. Cleanup continues with other expired files, then reports failure counts. This is logical isolation, not moving files or a full schema validation. A trusted private POSIX directory and single server process remain prerequisites. Operator must investigate and approve any recovery/deletion separately.
- Load: four concurrent logical sessions, 50 guest accounts per session, 200 votes in a memory-backed service test (not HTTP or real Firestore). Existing 100-client HTTP two-round test also rerun.
- Release: `node scripts/release-readiness.mjs` reports missing evidence and always returns exit 2; it is an inventory, not an approval mechanism. Production remains blocked.
- Local tests: 52 Node tests completed during acceptance before the outer 120-second limit; remaining four Node and five Python tests run separately, all passed. JavaScript syntax checks passed. No external environment verification.
- External prerequisites: reviewed npm lockfile and audit, Firebase Emulator, browser, Docker, AI Studio, remote GitHub and field pilot. GitHub DNS failed on retry. No actual cloud changes, cost, deployment or main branch changes.
