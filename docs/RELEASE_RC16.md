# SAFE CHOICE v1.0.0-RC16

## Scope
- Corrected all active AI Studio preview package version references from RC15 to RC16.
- Corrected package scripts so `prepare:ai-studio` and `verify:ai-studio` use the RC16 archive name.
- Added a read-only external connectivity probe for GitHub read access, npm Registry access, and local tool availability. It performs no remote writes.
- Added RC16 tests for release manifest consistency, GitHub branch protection, and read-only external probes.
- Retained the production release gate. No cloud resource, billing, public deployment, or GitHub write was performed.

## Validation
- Node.js full suite and Python suite results are recorded in `TEST_RESULTS.txt`.
- AI Studio package generation and archive verification are local checks only; actual Google AI Studio Import and Preview are not claimed.
- GitHub patch checks are local checks only; actual remote branch creation and Push are not claimed.
- npm lockfile and `npm audit` remain blocked until npm Registry access is available. No lockfile was fabricated.

## External blockers
- GitHub connector is disabled by workspace policy in this ChatGPT environment.
- Direct GitHub and npm Registry connectivity may fail due DNS/network policy; run `bash scripts/check-external-connectivity.sh` on the connected development workstation.
- Firebase CLI / Docker / Playwright availability depends on the connected workstation.
- Public deployment remains prohibited while preview uses memory storage and production Firebase integration is unverified.

## Final local test evidence
- `npm test`: 70/70 Node.js tests passed in one run (33.09 seconds).
- `python3 -m unittest discover -s tests -p '*_test.py' -v`: 7/7 passed.
- AI Studio source package: 32 entries, 79,315 uncompressed bytes; verifier passed.
- Local preview server: `/healthz` returned `{"status":"ok"}` and `/api/cases` returned the three fictional sample cases.
- Valid local preflight passed. Default preflight correctly failed when required local environment values were absent.
- `npm run build` did not run because `esbuild` is not installed and npm Registry DNS is unavailable. No lockfile was created.
- Chromium executable exists, but headless browser navigation did not complete within the execution limit. Browser E2E is not claimed.
- GitHub and npm Registry DNS probes failed. No remote Push, npm audit, Firebase Emulator, AI Studio Import/Preview or deployment was performed.
- Extracted the final AI Studio source ZIP to a clean directory and launched it with restricted Preview settings. `/healthz`, `/`, `/projector`, `/coverage`, `/api/config`, and `/api/cases` all returned HTTP 200; `/api/cases` returned the three fictional cases. This is a local Node.js smoke test, not a Google AI Studio Preview test.
