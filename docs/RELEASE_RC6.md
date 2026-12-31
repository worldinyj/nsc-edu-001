# RC6 — local release candidate validation

- Recovered the unfinished RC6 working tree and completed independent regression runs. Browser admin buttons are disabled during work; ambiguous errors direct the user to refresh before retry. Browser auth emulator port must match configured auth emulator port. Narrow viewport and focus styles adjusted. These UI changes have not been tested in a real browser.
- All 44 Node tests in 18 files and 5 Python tests passed in isolated invocations; HTTP 100-client two-round and admin registry workflows passed. No single-command suite claim.
- Lockfile generation failed both offline (ENOTCACHED) and online (EAI_AGAIN registry.npmjs.org). No lockfile fabricated. No dependency audit, SDK build or real Firebase/Docker/AI Studio verification completed.
- Production gate remains closed. No remote push, cloud changes, data deletion or cost-bearing operations.

## External acceptance sequence
1. In an authorized clean development checkout, apply the cumulative patch using git apply --check first. Do not apply directly on main.
2. Generate and review package-lock.json with npm install --package-lock-only --ignore-scripts. Inspect dependency changes; run npm audit --package-lock-only and review findings. Commit the reviewed lockfile only on the development branch. Use npm ci for subsequent reproducible installs.
3. Install Python requirements; run npm run build, npm test and Python unittest discovery. Verify the private memory/snapshot preview first, using a unique local teacher key and explicit PUBLIC_ORIGIN. Never share keys or enable production.
4. Run Firebase Auth and Firestore emulators against a demo project on loopback; run npm run test:firebase. Confirm direct client database access denial, authentication and concurrent votes. See FIREBASE_V04.md.
5. Follow AI_STUDIO_V06.md and PILOT_V09.md for private preview and actual browser/device acceptance. Check QR scanning, focus, pending admin controls, ambiguous-response recovery, projector legibility and 100-person classroom readiness. Do not relax frame security without review.
6. Review dependency scan, retention policy and deployment approval separately. Local passing tests do not authorize production.
