# SAFE CHOICE RC16 — GitHub and Google AI Studio handoff

## GitHub
1. Use a connected development workstation with Git and Node.js 22+.
2. Download the RC16 cumulative patch from the project conversation.
3. Confirm the remote `planning-docs` branch HEAD before applying the patch.
4. Run the branch-safe publisher only after checking that `develop/safe-choice` does not already exist:

```bash
bash scripts/publish-development-branch.sh /absolute/path/SAFE_CHOICE_v1.0.0-RC16_sync.patch --push
```

The publisher refuses an existing target branch, never force-pushes, runs dependency resolution, `npm ci`, dependency readiness, `npm audit`, build, Node tests and Python tests, then pushes only `develop/safe-choice`. It does not modify `main` or `planning-docs`.

## Connectivity preflight

```bash
bash scripts/check-external-connectivity.sh
```

This is read-only. It checks GitHub read access and npm Registry access, and reports whether Firebase CLI, Docker and Chromium executables are available. It does not test GitHub write permission.

## Google AI Studio
1. Open Google AI Studio Build in an authenticated browser.
2. Import the existing `worldinyj/nsc-edu-001` repository and select `develop/safe-choice`.
3. Keep the project in private Preview.
4. Use `docs/AI_STUDIO_BUILD_PROMPT_RC16.md` to inspect and test the imported app.
5. Do not Publish until Firebase persistence, authentication, data retention, backups, security review and classroom pilot are independently verified.

Fallback source archive: `SAFE_CHOICE_RC16_AI_STUDIO_source.zip`. It is memory-backed and preview-only. Sessions are lost on restart; it is not suitable for public classroom use.

No credentials should be pasted into chat, source files or repository commits. Use the platform's server-side secrets manager.
