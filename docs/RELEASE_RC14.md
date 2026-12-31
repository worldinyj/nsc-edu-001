# SAFE CHOICE v1.0.0-RC14

## Scope
- Pinned direct npm dependencies and declared npm 10.9.2.
- Added `scripts/dependency-readiness.mjs` to validate exact direct versions and a reviewed npm lockfile, including root-manifest consistency and integrity metadata.
- Added dependency-readiness tests for missing lockfile, ranged dependency and matching lockfile fixtures.
- Changed the production Docker build to `npm ci` and require `package-lock.json`; it now fails closed rather than resolving floating transitive versions.
- Updated the AI Studio source-only preview package to RC14 with exact direct dependency versions and explicit warning that it has no lockfile.

## Validation
- Existing Node test files plus RC14 additions: 66 tests passed when executed per-file; the aggregate acceptance command exceeded the outer tool time limit after the initial files.
- New dependency-readiness tests: 3/3 passed.
- Python suite and AI Studio archive verifier: see `TEST_RESULTS.txt`.
- `npm install --package-lock-only` could not complete because registry DNS is unavailable and the npm cache lacks required metadata. No lockfile was invented.
- Docker image build is not claimed; it correctly requires the reviewed lockfile.

## Release decision
RC14 is a development candidate, not a production release. Exact direct dependency pins do not replace a lockfile. Production Docker builds, npm audit, Firebase Emulator, AI Studio import, GitHub push, browser E2E, sustained load and field pilot remain blocked or unverified.

## AI Studio handoff
- Updated the private-preview manifest to RC14 and exact direct dependency versions. The archive still excludes a lockfile and therefore does not establish transitive dependency reproducibility.
- See `docs/AI_STUDIO_IMPORT_DEPLOY_RC14.md` and `docs/AI_STUDIO_BUILD_PROMPT_RC14.md`.
