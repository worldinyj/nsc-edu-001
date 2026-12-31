# SAFE CHOICE v1.0.0-RC13

## Scope
- Prepared a dedicated, source-only Google AI Studio Build handoff package.
- Preview package uses a reduced manifest without `firebase-admin`, memory storage, and the prevalidated catalog snapshot.
- Added an archive verifier that rejects secret-like files, session data, test data, generated Firebase bundles, unsafe paths, and server manifests that do not bind to the platform port.
- Added GitHub branch-preserving synchronization and AI Studio import/deployment instructions.
- Added a Build prompt that explicitly prevents destructive branch changes, billing activation, cloud provisioning, and public deployment during the first preview.

## Release decision
RC13 is **not approved for public production deployment**. The AI Studio package is suitable only for a private preview because it uses in-memory sessions and a shared teacher key. A Cloud Run instance restart or scale-out can lose or split session state. Firebase cloud mode and authenticated instructor claims have not been verified in a real project.

## Validation performed
- Source archive inspected from RC12.
- GitHub remote access attempted; DNS resolution for `github.com` failed in this execution environment.
- GitHub connector is disabled by workspace administrator policy.
- AI Studio and Cloud Run browser access are not available in this chat execution environment.
- The existing full Node test invocation reached the outer execution timeout after 55 reported tests; no complete result is claimed from that run.
- Package generator and package verifier tests are added for local execution.

## Remaining blockers
- npm registry DNS and reviewed lockfile / dependency audit.
- Actual GitHub branch inspection and push.
- Actual AI Studio GitHub import and private preview.
- Actual Firebase Authentication / Firestore integration and emulator/cloud tests.
- Browser E2E on desktop and mobile.
- Sustained load and memory tests.
- Human review of real OPIS-derived content.
- Production data retention, privacy, backup/restore and cost review.

See `docs/AI_STUDIO_IMPORT_DEPLOY_RC13.md` and `docs/AI_STUDIO_BUILD_PROMPT_RC13.md`.

## RC13 final local verification update
- AI Studio source ZIP: 32 entries, 79,249 uncompressed bytes; archive verifier passed; no `firebase-admin`, `.env`, session data, test data, or generated browser bundle.
- Python suite: 7/7 passed, including 2 package generator/verifier tests.
- Node syntax: all source, browser, public, and script JavaScript modules checked separately (see final TEST_RESULTS.txt).
- Node test rerun: 10 test files (24 test cases) completed successfully in isolated runs; the next HTTP test exceeded the outer execution time limit. The full Node suite is therefore not claimed as passed for RC13.
- Git patch: applied to a fresh planning-docs snapshot and resulting tree matched the RC13 source tree. Existing source-document trailing whitespace was preserved rather than bulk-reformatted.
