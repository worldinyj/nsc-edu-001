# v1.0.0-rc.1 — local release candidate, not approved for production

## Backup and restore
Stop the server and all registry writers first. Run `python3 scripts/backup.py backup content /absolute/new-backup` and `python3 scripts/backup.py restore /absolute/new-backup /absolute/new-restore`. Parent directories must exist. Compare the restored directory against the original before any manual deployment. Never restore over live data. SHA-256 detects accidental changes, not malicious replacement of both payload and manifest. Content only: session data, credentials and exported aggregate files are not included. Restrict backup access and keep it outside the repository.

## Release gates
- Production remains blocked by preflight. Do not bypass it.
- Run full Node and Python regression tests on the final tree.
- Verify npm dependency installation, Docker, Firebase Emulator, mobile browsers, AI Studio preview and 100-device pilot on an authorized environment.
- Keep actual OPIS publication disabled until human source review is complete.
- Obtain explicit approval before deployment, costs, security changes or main merge.

## Pilot quick guide
Instructor: select a fictional case, create session, display QR/code, open vote, close, reveal, discuss, repeat vote, end, export aggregate. Participant: join with code, read scenario, choose A/B/C, submit, discuss, vote again and copy practice task. Administrator: use local authorized console, validate JSON, submit for independent review, publish fictional cases and restart server to reload catalog. Never treat group distribution as a correct answer or individual score. See PILOT_V09.md and CONTENT_ADMIN_V07.md for details.
