# RC8 release verification

- Production NODE_ENV now requires explicit preview profile; production profile remains blocked. This is a configuration guard, not a security boundary against an operator who can change process environment or code. Local legacy startup remains supported.
- File storage requires a private directory owned by the server user and private regular files. Symlinks at the final path, hardlinks, nonregular files and snapshots exceeding 800000 bytes are rejected. Existing permissive directories/files require an operator-reviewed permission correction; no automatic chmod or deletion. Use a trusted parent directory, POSIX filesystem, single process. This is not protection against a malicious same-UID operator or concurrent directory replacement.
- Repeated lifecycle test: 20 sessions, simulated four-hour expiry per session, old participant capability rejected. Not a wall-clock soak or cloud test.
- Local acceptance: 49 Node tests completed before outer execution timeout; remaining 4 Node tests and 5 Python tests passed separately. No full single-command pass claimed.
- External gates remain open: reviewed package-lock, npm audit, Firebase Emulator, Docker, AI Studio preview, real browser and classroom pilot. No production approval.

## External handoff
On an authorized isolated development host, inspect the source and dependency manifests. Generate and review a lockfile before npm ci; run scripts/check-dependencies.sh --online-audit, npm run build, scripts/acceptance-local.sh, and the emulator test against demo-only loopback services. Record versions, exit status, logs and commit SHA; redact credentials. For AI Studio, use the reviewed source and preview profile only, configure server secrets separately, verify iframe restrictions without disabling security headers, and test QR origin and mobile clients. No deployment or Push is implied.
