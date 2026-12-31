# RC5

- Admin queue: reject requests waiting longer than 3 seconds; expired mutations never start. Limit 8 pending requests, existing worker limit 20 seconds. Shutdown closes queue to new and waiting work; active operation drains under existing server deadline. In-flight ambiguous outcomes still require state verification.
- Lazy JSON Schema import avoids loading validator for registry list/reference. No change to validation requirements.
- HTTP admin diagnostics record action, role, status, elapsed time only. Readiness uses 25-second deadline and detects child exit. Baseline failed readiness on restart; no definitive root cause established.
- Added mock ambiguous-commit recovery test: adapter returns sanitized 503 without application replay; read after recovery observes committed state.
- Production gate remains closed. No cloud deletion, deployment or GitHub push. SDK, lockfile, supply-chain scan, browser, Docker, AI Studio and real Firebase verification outstanding.

Final isolated admin HTTP test passed (35.69 seconds), including publication and archive after restart. The outer execution wrapper timed out, but the saved Node TAP report contains the completed passing summary. No single-command full regression claim.
