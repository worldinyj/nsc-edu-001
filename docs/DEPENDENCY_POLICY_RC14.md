# Dependency reproducibility policy — RC14

## Current state
- Direct npm dependencies are pinned to exact versions in `package.json`.
- The repository declares `npm@10.9.2` as its package manager.
- A reviewed `package-lock.json` is still required. It has deliberately not been fabricated because the execution environment cannot reach the npm registry and its cache does not contain the required package metadata.
- The production Docker build now uses `npm ci` and requires `package-lock.json`; it fails closed until a reviewed lockfile is committed.
- The AI Studio private-preview archive carries a reduced exact-version manifest. It remains a separate preview artifact and does not prove the full production dependency tree is reproducible.

## Required connected-environment procedure
1. Use Node.js 22 and npm 10.9.2.
2. From the repository root, run `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` with registry access.
3. Review `package-lock.json`; verify all registry URLs, integrity hashes, optional dependencies and platform-specific packages.
4. Run `npm ci --no-audit --no-fund` in a clean checkout.
5. Run `npm run check:dependencies`, `npm run build`, the full Node test suite and Python tests.
6. Run `npm audit --package-lock-only --audit-level=high` and review each finding. Do not apply automatic fixes without review.
7. Commit the lockfile with the development branch. Do not update `main` or `planning-docs`.

## Release rule
No production Docker build or public deployment is approved until the lockfile exists, matches the manifest, `npm ci` succeeds from a clean checkout, and the dependency audit has been reviewed. The readiness script reports missing evidence; it never approves deployment by itself.

## RC14 implementation notes
- `scripts/dependency-readiness.mjs` is a read-only gate and returns exit code 2 when the lockfile is absent or inconsistent.
- `Dockerfile` now uses `npm ci`; it intentionally cannot build until the reviewed lockfile is committed.
- The AI Studio preview package is for private preview only and does not include the full production Firebase Admin dependency tree.
