# 2026-12-31 — local prototype v0.1
Snapshot: 30357c24eca07c33603938cb7319d6d4eafc2d07 (archive metadata, not verified remote HEAD). Original documents unchanged. Added docs/PRD_REVIEW.md, TRD.md, DESIGN.md, TASK_LIST.md, src/, public/, tests/, package.json, DEVELOPMENT_README.md, .env.example, .gitignore and TEST_RESULTS.txt. Restored docs/PRD.md, prompts/ and content/samples/.
Decision: dependency-free Node local server before Firebase integration; 4-hour expiry, 100 guests, minimum 3 for distribution, one fictional draft question. No real report, external deployment, remote commit or cost. In-memory sessions and polling; no production security claim. Teacher shared key is prototype-only; no rate limits or durable data. Tests: see actual output. Browser rendering, mobile, Firebase and AI Studio unverified. Next: QR/projector, content validation, Firebase integration and security hardening.

## v0.2
- Added QR endpoint, read-only projector role and route, catalog selection interface, question sequence and stale question guard.
- Changed src/game.mjs, src/server.mjs, public/app.js, public/style.css, tests, environment and dependency documentation.
- Original fictional demo preserved. Multiple cases/questions tested with synthetic fixtures only; default catalog has one case/question. Prior question history is not retained. QR requires Python and configured public origin. Browser, real devices, Firebase, AI Studio and remote GitHub remain unverified.
- Next: content schema, catalog loader, approval workflow and durable history.

## v0.3
Added draft JSON Schema, exact 40 attribute labels extracted from original prompt, local review registry, startup catalog, session version snapshot regression and aggregate question history. Node 5/5 and Python 3/3 tests passed; JS syntax passed. Initial HTTP startup readiness timeout resolved by extending test wait to 10 seconds. No GitHub push, Firebase, browser or AI Studio validation. Real-event publishing deliberately blocked. Local registry has no authenticated reviewers or multi-writer locking; schema is partial for real-event report metadata. Next: authenticated Firebase persistence and review workflow, full source/report validation.

## v0.4 — 저장/인증 기반 부분 구현
- 세션별 저장소 추상화, 파일 저장 및 Firestore 트랜잭션 어댑터, Firebase ID 토큰 및 역할 검증, 직접 DB 접근 차단 Rules 추가.
- 실제 실행: Node 7/7, Python 3/3, JS 문법 검사 통과. 최초 로컬 teacher 권한 오류 수정 후 재실행 통과. 100명 HTTP 시험은 memory 모드. 파일 저장 시험은 서비스 객체 재생성으로 검증.
- Firebase Admin SDK 설치 및 Emulator 실제 실행, 브라우저 Firebase 인증, 실시간 구독, 인증된 콘텐츠 검토, 데이터 정리, 부하 검증 미완료. 운영 배포 및 GitHub 반영 없음.
- 다음: Firebase Emulator 실행 및 인증 UI 연결, 동시 쓰기 부하·비용과 보존정책 검토.

## v0.5 — 2026-12-31
- Implemented process-local bounded per-IP/API rate limiting, 429 Retry-After, HTTP request timeouts, referrer/frame headers and JSON object validation.
- Implemented teacher-only published aggregate CSV export (including completed questions; suppressed counts remain blank), and memory/file expired-session purge at startup and every minute.
- Added client request timeout, polling backoff (up to 30s), online/visibility recovery, expired token handling, numeric code input, focus restoration and responsive styling.
- Added GitHub Actions local regression workflow. Not pushed or remotely executed.
- Tests: 10 Node tests and 3 Python tests passed; browser JS syntax check passed. Existing HTTP 100 parallel submissions plus CSV access and rate-limit HTTP assertions passed.
- Decisions: per-IP limits accommodate a shared classroom NAT (240 joins/minute; 20 creates/minute; 180 QR/minute; 18000/minute other known API paths). Single-process only; not a distributed DDoS defense. Expired local sessions are irreversibly purged after existing four-hour validity; this applies only to local development stores, not Firestore or backups. Export before expiry.
- Pending: Firebase browser authentication, Firestore emulator/TTL verification, authenticated content reviewer, actual mobile/browser accessibility and network impairment testing, AI Studio build, remote GitHub sync. No production deployment or paid resources.

- Additional browser smoke test authored (`tests/browser_smoke.py`) and attempted; Chromium policy blocked navigation to localhost (`ERR_BLOCKED_BY_ADMINISTRATOR`). Browser verification remains pending.

## v0.6 — AI Studio preparation
- Added browser Firebase email/password instructor / anonymous participant adapter, fresh ID token on API/QR/CSV, config endpoint public-only fields, local SDK bundle script, npm QR path with Python fallback, prevalidated catalog snapshot mode and instructor catalog metadata.
- Decisions: email/password rather than Google popup; no external SDK CDN; retain strict frame policy; snapshot mode trusts reviewed checkout, CI validates it; publishing/admin UI deferred.
- Local tests: 13 Node + 3 Python passed, including 100 HTTP participants and mock Firebase browser adapter. SDK install offline ENOTCACHED; build missing esbuild. No real Firebase/AI Studio/browser test or GitHub push; no cloud provisioning.
- Next: dependency install and lockfile, browser/emulator integration, authenticated content review UI, Firestore contention/retention, private AI Studio preview and Git sync.

## v0.7 — 콘텐츠 관리 로컬 UI/API
- 신규 /admin 화면: 역할 인증, 목록/검색, JSON 검증, 검토 요청/승인·발행/보관, 감사 이력.
- 작성자/검토자/관리자 분리, 인증된 UID 또는 로컬 역할로 감사 기록, 기존 버전 불변, 자기 승인 차단, 실제 사건 발행 차단 유지.
- 파일 기반 단일 서버로 제한; snapshot 및 실제 cloud 모드에서 관리자 기능 비활성화. 카탈로그 반영은 재시작 필요.
- 변경: src/admin.mjs, src/server.mjs, src/firebase.mjs, scripts/admin.py, public/admin.html, public/admin.js, public/auth.js, public/style.css, tests/admin*.test.mjs, docs/CONTENT_ADMIN_V07.md, package.json, .env.example.
- 검증: Node 17/17, Python 3/3. 최초 HTTP 시험에서 테스트용 TEACHER_KEY 누락으로 실패, 수정 후 통과. 실제 브라우저/Firebase/GitHub 미검증.
- 다음: 근거/속성 구조화 뷰, 버전 비교, 세션 이력 및 익명 교육 분석, 브라우저/Emulator 검증. 실제 사건 발행과 운영 배포는 승인 전 금지.

## v0.8 — 집단 판단 변화 분석 (부분 구현)
- 신규 src/analytics.mjs, tests/analytics.test.mjs, docs/ANALYTICS_V08.md.
- 변경 game/service/server, public/app.js, public/admin.js, admin.mjs, HTTP test, package.json.
- 강사 전용 공개 집계 분석, 회차별 비율 및 %p, 기존 속성 명칭, 소수 응답 보호, 실천 과제 복사.
- 관리자 Python 브리지 시간 제한 조정. Node 19개 및 Python 3개 테스트 통과; 브라우저 미검증.
- 다음: 콘텐츠 근거/버전/분류 UI와 장기 이력, 신규 가상 시나리오, 통합 검증. 운영 배포 및 GitHub Push 없음.

## v0.8.1
- Added ten-principle reference generated from original prompt, evidence metadata viewer, section-level version comparison, teacher-only text report download.
- Actual source PDFs are not embedded or verified; real-event publication remains blocked. No long-term session archive or new scenarios added.
- Local unit and Python tests recorded in TEST_RESULTS.txt. Full HTTP suite timed out; no claim of HTTP or browser validation. GitHub/cloud deployment not performed.

## v0.8.2
- Added two schema-validated fictional samples, snapshot regeneration, case search by title/ID/attribute code and completed-session aggregate JSON export with suppression and coverage metadata.
- HTTP test harness bounded and serialized; previous timeout did not recur, exact prior cause unproven.
- Pre-archive regression: 22 Node tests passed; after archive change, 2 new unit tests and updated 100-client HTTP test passed; 3 Python tests passed. Full final regression not yet repeated.
- Remaining: principle-name filter, cumulative multi-session dashboard, long-term server retention policy, practice commitment improvements, actual browser/Firebase/AI Studio checks and GitHub sync.

## v0.9.0 — pilot preparation
- Baseline: v0.8.2 ZIP. Hardened action allowlist, static route lookup, admin rate limit category and emulator loopback enforcement.
- Extended HTTP test to two rounds of 100 parallel submissions and stale-round rejection; added recovery and malformed-action tests.
- Added pilot manual, release gates and synchronization instructions.
- Actual browser navigation blocked by administrator; SDK build unavailable (esbuild missing); Firebase emulator and AI Studio not verified. Git remote DNS failed. No production deployment or paid resources.
- See TEST_RESULTS.txt for actual run results. Next: resolve environment gates, complete browser/emulator/AI Studio validation and classroom pilot before v1.0.

## v0.9.1
Added strict opt-in preflight, production release gate, health endpoint, redacted error logs, Docker preview recipe, offline coverage CLI, and release checklist. External environment and full HTTP regression still pending (combined run timed out); no remote changes. See TEST_RESULTS.txt.

## v0.9.2 - Release stability
- Converted admin Python bridge to asynchronous subprocesses with a serialized, bounded eight-job queue and 20-second per-process timeout; registry operations remain single-server only.
- Added SIGTERM/SIGINT graceful HTTP shutdown and cleanup timer cancellation, with a 30-second drain deadline.
- Added per-file bounded regression runner and shutdown test.
- All 33 Node tests passed across two runs (18 tests in the first nine files, 15 in the remaining six files); Python 3/3 passed. The first runner was interrupted by the outer execution limit, so a single uninterrupted full suite was not verified. Both admin HTTP and 100-participant two-round HTTP tests passed. Root cause of historical timeout remains unconfirmed.
- No cloud deployment, remote push, retention changes or security-policy relaxation. Docker, Firebase, AI Studio, browser and field checks remain outstanding.

## v1.0.0-rc.1
- Added offline content backup/restore with SHA-256 verification and no overwrite.
- Restored seven content JSON files to separate directory; diff matched. Python 5 tests and selected Node 5 tests passed. Full Node regression timed out; release remains blocked.
- Docker, Firebase, AI Studio, browser and GitHub push not verified in this run.

## 1.0.0-rc.2
Added random archive ID for new rooms, shared coverage engine, local browser dashboard, duplicate/conflict handling and legacy warning; retained four-hour local retention and production gate. New tests cover archive ID stability and deduplication. Full sequential run reached 28 passing tests before execution timeout; remaining 7 passed in separate runs. Python 5 passed. No browser/cloud/container verification or remote push. See docs/RELEASE_RC2.md. Next: actual environment validation and security review.

## RC3 — targeted review
- Added mock Firestore transaction tests, expired-code reuse, startup key validation, read-only sync check and release review.
- 34 selected Node tests and 5 Python tests passed; full run timed out after three observed passes. HTTP regression not established.
- Production, GitHub push and external validation remain blocked/unperformed.

## v1.0.0-RC4
Three tracks: bounded Firestore cleanup contract and sanitized transient failures; HTTP readiness and async QR fallback; projection CSS and local cumulative patch. 39 distinct Node tests and 5 Python tests passed in separate executions; admin HTTP and full sequential suite did not finish. No cloud cleanup or production release. See docs/RELEASE_RC4.md and TEST_RESULTS.txt.

## 1.0.0-rc.5
Admin queue deadlines and shutdown, lazy validator import, diagnostic readiness, mock ambiguous commit recovery. See docs/RELEASE_RC5.md and TEST_RESULTS.txt. Final isolated admin HTTP workflow passed; complete TAP summary saved. 43 distinct Node tests plus 5 Python tests passed across separate runs.

## 1.0.0-rc.6
Recovered unfinished RC6 changes; all 44 Node tests across 18 files and 5 Python tests passed in isolated runs, including both HTTP workflows. Browser emulator port validation, administrator busy/error UX and responsive styles updated. npm lockfile generation blocked by registry DNS (online) and missing cache (offline). Browser, Firebase, Docker, AI Studio, dependency audit and remote synchronization remain unverified. Production gate remains closed. See docs/RELEASE_RC6.md.

## 1.0.0-rc.7
Bounded byte-oriented UTF-8 JSON parsing and strict Bearer scheme; reject missing verified UID; deterministic expiry and retry tests; local acceptance runner and fail-closed dependency audit wrapper. All 49 Node and 5 Python tests passed across separated executions, including both HTTP suites. Single runner interrupted by outer limit after 38 passes; remaining 11 passed separately. Lockfile absent; audit blocked. External validation and production remain blocked. See docs/RELEASE_RC7.md.

## v1.0.0-rc.8
Startup configuration guard, private local storage validation, repeated session lifecycle tests. 53 Node + 5 Python tests passed in split runs; single acceptance invocation timed out. External release gates unchanged. Estimated development progress 89.1% (subjective existing 11-stage basis).

## 1.0.0-rc.9
- File snapshot corruption isolation and cleanup continuation; four concurrent memory sessions (200 guests); read-only release blocker inventory.
- 56 Node and 5 Python tests passed across separate runs. External acceptance and production remain blocked. Estimated progress 89.5% (prior 89.1%, runtime stabilization +5 points across 11 stages; rounded).

## RC10 (2027-01-01)
- Track A: local file snapshot structural and cross-field validation; read-only diagnostic. Firestore unchanged.
- Track B: four concurrent HTTP sessions with 200 guests, 416 successful calls; full Node suite 60/60; Python log 5/5 OK.
- Track C: RC10 package, release notes and test logs; external acceptance still blocked. Next: reproducible dependencies and actual external environment validation. No remote push or production deployment.

## RC11
Firestore read/write validation, diagnostic tests and 200-person repeat-vote/polling HTTP test completed. 63 Node and 5 Python tests passed. Prior RC10 estimate 90.5%; RC11 estimated 91.0% (subjective; external gates unchanged).

## RC12
Firestore cleanup validation, browser smoke harness, AI Studio source handoff. See docs/RELEASE_RC12.md.

## 1.0.0-rc.13 — GitHub / AI Studio handoff preparation
- Inspected the exact RC12 source archive, AI Studio package, environment policy, Firebase adapter, Firestore rules, and release notes.
- Added a dedicated AI Studio preview package manifest that omits `firebase-admin`, uses Node 22, and retains only the Firebase browser SDK, QR generator, and esbuild needed for the preview build.
- Added an archive verifier and a deterministic Build import prompt. The preview remains memory-backed and is explicitly not approved for public classroom deployment.
- Added a branch-preserving GitHub-to-AI-Studio handoff runbook. It imports the existing repository branch rather than creating a new repository and forbids writes to `main` / `planning-docs`.
- GitHub connector is disabled by workspace policy; direct `git ls-remote` failed because `github.com` could not be resolved. No push was performed.
- Google AI Studio / Cloud Run UI is not accessible from this chat execution environment. No import, publish, Firebase provisioning, billing activation, or deployment was performed.
- Current full Node test rerun reached the outer 120-second execution limit after 55 reported tests; no full-suite pass is claimed from that rerun. RC13 adds isolated package-generator / verifier tests.
- Production remains blocked: memory sessions are ephemeral, shared teacher-key preview is not suitable for public use, Firebase cloud mode and custom claims are unverified, and browser / mobile E2E remains outstanding.
- Final RC13 verification: AI Studio package 32 entries / 79,249 bytes, verifier PASS; Python 7/7 PASS; 10 Node test files / 24 test cases passed in isolated runs, but the next HTTP test hit the outer 180-second execution limit, so the complete Node suite is not claimed. Patch applied to a fresh planning-docs snapshot and resulting tree matched. No GitHub push or AI Studio import/publish.

## 1.0.0-rc.14 — dependency reproducibility gate
- Pinned direct npm dependency versions and declared npm@10.9.2; added a read-only lockfile/manifest consistency checker and tests.
- Docker build now uses `npm ci` and requires a reviewed package-lock.json; production image build intentionally fails closed until the lockfile is created and reviewed.
- AI Studio preview package manifest updated to RC14 and exact direct dependency versions. The preview archive still omits a lockfile and is not a reproducible production build.
- npm registry access is unavailable in this execution environment; no package-lock.json was fabricated. Actual npm audit, Firebase Emulator, browser, AI Studio import, GitHub push and production deployment remain unverified.

## RC14 final verification update
- Pinned direct npm dependencies (`firebase` 11.0.0, `qrcode` 1.5.4, `firebase-admin` 13.0.0, `esbuild` 0.25.0) and declared npm 10.9.2. Added dependency-readiness checks and three fixture tests.
- `npm install --package-lock-only --offline` failed with `ENOTCACHED` for esbuild; no package-lock.json was created. Docker now requires `npm ci` and therefore remains intentionally blocked until a reviewed lockfile is committed.
- Node suite: 66/66 tests passed in per-file runs; Python suite: 7/7 passed. The all-in-one acceptance command exceeded the outer execution limit in a prior attempt, so a single uninterrupted acceptance run is not claimed.
- AI Studio preview ZIP: 32 entries / 79,283 uncompressed bytes; archive verifier passed. Extracted package started locally with preview settings; `/healthz` returned ok and `/api/cases` returned three fictional cases.
- Git patch: 128 changed files / 7,555 added lines; forward apply check passed against a fresh planning-docs snapshot. No remote push was performed.
- npm audit, Docker build, Firebase Emulator, actual AI Studio import/publish, browser E2E, GitHub remote synchronization and classroom pilot remain unverified. Production remains blocked.

## RC14 completion status
- Current release candidate: `v1.0.0-rc.14`.
- Direct dependencies pinned: firebase 11.0.0, qrcode 1.5.4, firebase-admin 13.0.0, esbuild 0.25.0; npm package manager pinned to 10.9.2.
- Added a fail-closed dependency manifest/lockfile consistency checker and three tests. Docker now requires a reviewed lockfile via `npm ci`.
- Final local tests: Node.js 66/66 across per-file runs; Python 7/7. AI Studio package verifier passed (32 entries / 79,283 bytes); extracted preview server health and catalog API passed.
- Dependency lockfile remains unavailable because offline npm resolution returned ENOTCACHED. The readiness gate correctly returns blocked. No lockfile was fabricated.
- GitHub patch has 130 changed files and 7,690 added lines; forward and reverse apply checks passed against a fresh planning-docs baseline. No remote push was performed.
- Estimated feature-development progress: 92.2% on the existing 11-stage subjective scale. External release blockers remain and are not counted as complete.

## v1.0.0-RC15 — 2027-01-01

- Added guarded GitHub branch publishing helper for `develop/safe-choice`; no force-push and no writes to `main` or `planning-docs`.
- Added local Firebase Emulator runner restricted to `demo-*` project IDs and loopback endpoints.
- Updated AI Studio source-only preview manifest/verifier to RC15.
- Added tests for shell syntax, branch overwrite prevention, and refusal to run emulator tests against non-demo projects.
- External execution remains blocked in this runtime: DNS resolution for GitHub/npm Registry fails; Firebase CLI, Docker, and Playwright are unavailable. No GitHub push, npm lockfile, npm audit, Firebase Emulator run, AI Studio import, or deployment is claimed.

## v1.0.0-RC15 — 2027-01-01

- Added guarded GitHub publisher: clones `planning-docs`, refuses an existing target branch, applies the cumulative patch, generates the npm lockfile in a connected workstation, runs `npm ci`, dependency readiness, npm audit, build and tests, then pushes only `develop/safe-choice` without force.
- Updated GitHub Actions to require a reviewed `package-lock.json` and use `npm ci`.
- Added a Firebase Emulator runner restricted to `demo-*` projects and loopback hosts.
- Updated AI Studio source-only preview manifest and verifier to RC15; added import guide and Build prompt.
- Local validation: Node.js tests 69/69 passed; Python tests 7/7 passed; AI Studio package 32 entries verified; shell syntax checks passed; non-demo Firebase project refusal test passed.
- External blockers remain: DNS for GitHub and npm Registry unavailable in this runtime; Firebase CLI, Docker, and Playwright unavailable. No lockfile, npm audit result, GitHub push, Firebase Emulator run, AI Studio import, or deployment is claimed.


## v1.0.0-RC16 — handoff consistency and external readiness
- Corrected AI Studio preview manifest, verifier, package scripts and publisher commit message to RC16.
- Added a read-only external connectivity probe for GitHub read access, npm Registry DNS/access and Firebase CLI/Docker/Chromium availability. It performs no remote writes.
- Added RC16 handoff, AI Studio Build prompt and release-gate documentation.
- GitHub publishing remains blocked in this ChatGPT environment because the GitHub connector is disabled by workspace policy and direct DNS/network access is unavailable. Google AI Studio Import/Preview is not executed here.
- npm lockfile and npm audit remain pending; no lockfile was fabricated. Public production deployment remains blocked because the preview package uses memory storage and Firebase production integration is unverified.

## v1.0.0-RC16 — external handoff hardening
- Corrected all active AI Studio package references, verifier expectations, npm scripts and GitHub commit message to RC16.
- Added read-only `scripts/check-external-connectivity.sh` for GitHub read access, npm Registry connectivity, and Firebase CLI / Docker / Chromium availability. The probe performs no remote writes.
- Added RC16 handoff guide, Build prompt, release notes and version-consistency tests.
- Final local verification: Node.js 70/70 passed in one `npm test` run (33.09s); Python 7/7 passed. AI Studio source package 32 entries / 79,315 uncompressed bytes passed archive verification.
- Local server check: `/healthz` returned ok; `/api/cases` returned three fictional cases. Valid local preflight passed; default preflight correctly failed with missing environment values.
- `npm run build` blocked because esbuild is not installed; npm Registry DNS failed. No package-lock was fabricated. `npm audit` remains unperformed.
- Chromium executable was present, but headless navigation did not finish within the execution limit; browser E2E is not claimed. Firebase CLI and Docker executables are unavailable.
- GitHub and npm Registry DNS probes failed. GitHub connector remains disabled by workspace policy. No remote Push or Google AI Studio Import/Preview was performed. Production remains blocked.
- Final extracted AI Studio source ZIP smoke test: launched from a clean extraction with restricted Preview environment; `/healthz`, `/`, `/projector`, `/coverage`, `/api/config`, and `/api/cases` returned HTTP 200; catalog returned three fictional cases. This is local runtime verification, not an AI Studio-hosted Preview.
