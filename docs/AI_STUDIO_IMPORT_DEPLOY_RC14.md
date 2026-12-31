# SAFE CHOICE - GitHub and Google AI Studio handoff (RC14)

## Current release decision

RC14 is a private-preview handoff, not a production release. The current AI Studio source package uses `STORAGE_MODE=memory` and `CATALOG_MODE=snapshot`. Memory sessions are lost on restart and are not shared reliably across multiple Cloud Run instances. Do not publish this configuration for a real classroom or public use.

## 1. Synchronize the development branch to GitHub

Target repository: `https://github.com/worldinyj/nsc-edu-001`

Preserve `main` and `planning-docs`. Apply the RC14 patch only to a new development branch. First inspect the remote state; do not assume the remote `planning-docs` HEAD matches the archive metadata.

```bash
git clone https://github.com/worldinyj/nsc-edu-001.git
cd nsc-edu-001
git fetch origin --prune
git branch -r
git log -1 --oneline origin/planning-docs
git switch -c develop/safe-choice origin/planning-docs
git status --short

git apply --check ~/Downloads/SAFE_CHOICE_v1.0.0-RC14_sync.patch
git apply ~/Downloads/SAFE_CHOICE_v1.0.0-RC14_sync.patch

npm install
npm run build
npm test
python -m unittest discover -s tests -p '*_test.py'

# Review the staged diff before committing.
git add .
git diff --cached --stat
git commit -m "feat: SAFE CHOICE RC14 integration"
git push -u origin develop/safe-choice
```

If the branch does not exist, has unexpected commits, or `git apply --check` fails, stop and reconcile instead of forcing the patch. Do not push to `main` or `planning-docs`. The preserved original planning documents contain some pre-existing trailing whitespace; do not bulk-reformat or silently rewrite those source documents as part of synchronization.

## 2. Import the existing GitHub branch into Google AI Studio Build

1. Open Google AI Studio Build.
2. Use the `+` menu and choose `Import from GitHub`.
3. Select `worldinyj/nsc-edu-001` and branch `develop/safe-choice`.
4. Keep the existing repository and branch as the source of truth. Do not create a second repository.
5. Verify that the imported workspace shows the expected repository connection before editing.
6. In the GitHub panel, confirm the selected branch before any push. Review the file-change list and do not overwrite remote commits.

Google's developer forum guidance describes importing an existing repository into a new Build workspace and then linking/pushing through the GitHub panel. See the official Google AI Developers Forum links below.

## 3. Private preview configuration

Use the generated `SAFE_CHOICE_RC14_AI_STUDIO_source.zip` only if GitHub import is unavailable. The ZIP is source-only and contains no credentials.

The preview manifest pins direct dependency versions but intentionally has no lockfile; transitive dependency installation is therefore not yet reproducible. For preview-only verification, install dependencies and build the local Firebase browser bundle. Do not treat this as production dependency approval:

```bash
npm install
npm run build
npm start
```

Set server secrets/environment in the AI Studio workspace, never in source files:

- `RELEASE_PROFILE=preview`
- `STORAGE_MODE=memory`
- `CATALOG_MODE=snapshot`
- `TEACHER_KEY`: a newly generated random value of at least 24 characters
- `PUBLIC_ORIGIN`: the exact HTTPS origin assigned to the preview
- `ENABLE_CONTENT_ADMIN=false`
- `ALLOW_FIREBASE_CLOUD=false`

Verify `/healthz`, `/api/cases`, participant join, one full vote round, projector read-only access, and the browser console. Keep the existing restrictive frame policy; do not broadly relax CSP or `X-Frame-Options` to make an embedded preview work. If the embedded pane is blocked, test the supported full-tab preview instead and record the result.

## 4. Production deployment gate

Do not publish a public production URL from the memory-only preview. Before public deployment, complete all of the following:

- Firebase Authentication enabled for instructor email/password and participant anonymous sign-in.
- Instructor accounts provisioned with verified custom claims; no shared teacher key exposed to the public.
- Firestore durable storage configured and server identity granted least-privilege access.
- Firestore rules deny direct client reads/writes; all privileged writes pass through the server.
- Retention, deletion, backup, restore, privacy notice, and operational ownership approved.
- Actual Firebase Emulator and cloud integration tests passed, including concurrent writes and ambiguous commit recovery.
- Browser E2E tests passed on desktop, Android, and iOS; QR, reconnect, CSV, projector, and accessibility checked.
- Sustained load, memory, error rate, and cost limits verified.
- Actual OPIS content reviewed and approved by an authorized human; fictional samples remain clearly labelled.

AI Studio Publish provisions a hosted Cloud Run app. Eligible Starter Tier accounts may publish up to 10 apps without a billing account (Google announcement, 2026-12-15), but eligibility and quotas are account-dependent; if the UI asks to enable paid billing or add a payment method, stop and request an explicit cost decision. Do not enable billing, create paid resources, or deploy publicly automatically.

## 5. Official references

- AI Studio Build overview: https://ai.google.dev/gemini-api/docs/aistudio-build-mode
- Google Cloud Run for AI-assisted developers: https://docs.cloud.google.com/run/docs/ai/cloud-run-for-ai-assisted-developers
- Cloud Run continuous deployment: https://docs.cloud.google.com/run/docs/continuous-deployment
- AI Studio Starter Tier announcement (2026-12-15): https://developers.googleblog.com/en/publish-more-apps-google-ai-studio/
- Google AI Developers Forum - importing/linking an existing repository: https://discuss.ai.google.dev/t/ritical-github-sync-disconnection-restore-existing-repository-binding/212019

No GitHub push, AI Studio import, preview, Firebase provisioning, Cloud Run deployment, or billing change is performed by generating this guide.

## 6. GitHub two-way sync in AI Studio

For a new Build workspace, use `+` → `Import from GitHub`, then select the existing `worldinyj/nsc-edu-001` repository and `develop/safe-choice` branch. After import, open the GitHub panel and inspect the selected repository and branch. The current AI Studio GitHub workflow supports pulling and pushing changes for a linked repository; use the existing-repository option in the GitHub panel rather than creating a second repository. Review the changed-file list and overwrite warning before confirming any push.

If an older AI Studio workspace has lost its GitHub binding and only offers creation of a new repository, do not disconnect or overwrite anything. Preserve its ZIP export, then create a fresh Build workspace by importing the existing repository. Google AI Developers Forum guidance notes that a disconnected workspace may not support re-binding to the same repository.

## 7. RC14 dependency gate

The full repository now pins direct npm dependencies and declares npm 10.9.2. It still has no reviewed `package-lock.json`. `npm ci`, the production Docker build, and the dependency readiness check must remain blocked until a connected environment generates and reviews the lockfile. The preview ZIP has exact direct dependency versions but no lockfile, so it is not a reproducible production artifact.
