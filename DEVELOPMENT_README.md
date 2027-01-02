# SAFE CHOICE local prototype v0.1
Node.js 22+, no npm dependencies. Local trusted network only; not production ready.

```sh
export TEACHER_KEY="$(node -e 'console.log(require("crypto").randomBytes(24).toString("hex"))')"
echo "$TEACHER_KEY"
npm test
npm start
```
Open http://localhost:3000. Enter teacher key, create session, share participant link using host LAN address rather than localhost. Guests use separate browser profiles/devices. Same browser localStorage shares identity across tabs. For local demo only. Server restart loses all sessions. No actual OPIS content. Original README and planning files preserved.

AI Studio: import development branch after local Git review; run npm start with server-side TEACHER_KEY and PORT. AI Studio compatibility has not been tested. Do not deploy this prototype publicly. Firebase Auth/Firestore, rate limiting, QR, dedicated projector, content validation/publishing and mobile/browser tests remain. No credentials committed.

Git: from an authenticated clone, verify planning-docs HEAD against snapshot 30357c24eca07c33603938cb7319d6d4eafc2d07, create development branch, copy new files after reviewing differences, run tests, commit and push development branch only. Do not overwrite main.

## v0.2
Install Python 3 and `python3 -m pip install -r requirements.txt` for QR generation. Set PUBLIC_ORIGIN to the actual reachable HTTP(S) origin (not localhost for participant phones). Teacher opens a read-only projector link. The catalog interface supports multiple cases and question sequences; the default catalog still contains only the original demo. Previous question votes are discarded when advancing; no historical export yet. The projector token is a session-limited bearer credential. Do not share it publicly. QR generation uses a local Python subprocess; production should cache QR images or use a native library. No browser or physical QR scanning validation yet.

## v0.3 content registry (local trusted operator)
Install Python dependencies with `python3 -m pip install -r requirements.txt`.
Run `python3 scripts/content.py validate path/to/draft.json`.
For a new fictional case, run `python3 scripts/content.py submit path/to/draft.json --actor AUTHOR --reason REASON`, then `approve` with the same file and reviewer identity, then optionally `archive`. Restart the server to reload the catalog. Only the original DEMO-0001 sample bypasses approval. Do not put new drafts in samples. The registry stores audit records and content hashes; use a new version for edits. CLI actor names are self-declared, not authenticated. Restrict filesystem access and run one operator at a time. Real event publication is disabled pending source verification and authenticated approval. Never treat schema validation as fact verification.
Run `npm test`, `python3 tests/content_test.py`, `node --check public/app.js`.

## v0.4
See [Firebase and persistence guide](docs/FIREBASE_V04.md). Firebase mode is experimental API-only; local browser demo supports memory/file modes.

## v0.5
Local quality additions: see `docs/QUALITY_V05.md`. Export anonymized results using the teacher screen after results are published. Local expired sessions are automatically purged; export before expiry. CI workflow runs local regressions when pushed; Firebase browser auth and cloud verification remain pending.

## v0.6
See [AI Studio preparation](docs/AI_STUDIO_V06.md). `npm install && npm run build` builds the browser Firebase SDK; `npm run dev` starts the same Node server. `CATALOG_MODE=snapshot` uses a trusted prevalidated catalog generated during authoring. Default Python mode remains unchanged. Firebase and AI Studio runtime remain unverified.

## v0.7 콘텐츠 관리
기본 비활성화된 로컬 /admin UI의 환경 설정 및 역할별 작업 절차는 [CONTENT_ADMIN_V07](docs/CONTENT_ADMIN_V07.md)를 참조한다. 실제 운영 환경에서 활성화하지 않는다.

### v0.8.2
Search the instructor case selector by title, case ID or attribute code. After ending a session, use the aggregate JSON download to preserve a local group-only record. It does not extend server retention. See docs/QUALITY_V082.md.

## v0.9 pilot gate
See `docs/PILOT_V09.md` for the instructor/participant workflow and release checklist, and `docs/SYNC_V09.md` for the local-baseline patch procedure. The application is not cleared for production.

See docs/RELEASE_V091.md for strict startup validation, private preview container and offline aggregate analysis.

## v0.9.2
See docs/RELEASE_V092.md for bounded tests and graceful shutdown.

RC1 backup/restore and release checklist: docs/RELEASE_RC1.md. Production remains blocked.

### RC2: Offline coverage dashboard
Open `/coverage` on the running local server and select completed-session aggregate JSON exports. The page reads files locally; only the static attribute dictionary is fetched from the server. The CLI shares the same validation and counting engine. New sessions have a random archive ID independent of participant tokens and join codes; duplicate IDs with matching normalized data count once, conflicting IDs reject the batch. Older exports lack IDs and are counted separately with a warning about identical-content candidates. No automatic retention extension or session backup is enabled. Use authorized local computers; exported group aggregates may still carry inference risk.

### RC7 local acceptance
Run `bash scripts/acceptance-local.sh` in a disposable development checkout with Node 22+ and Python requirements installed. For dependency review, see `docs/RELEASE_RC7.md`; the audit wrapper requires a reviewed lockfile and explicit online option. Neither script deploys or pushes code.

## RC9

See docs/RELEASE_RC9.md. Run `node scripts/release-readiness.mjs` for a read-only blocker inventory (exit 2 by design).

RC12: source-only preview export: `python3 scripts/prepare-ai-studio.py /path/to/new.zip`. Browser smoke: `python3 scripts/browser-smoke.py` (requires Playwright and Chromium). See docs/AI_STUDIO_RC12.md.


## RC16 external handoff
- Run `bash scripts/check-external-connectivity.sh` on a connected workstation before attempting remote sync.
- Use `docs/GITHUB_AI_STUDIO_HANDOFF_RC16.md` for branch-safe GitHub sync and Google AI Studio Preview.
- `npm run prepare:ai-studio` and `npm run verify:ai-studio` now target the RC16 archive.
- Production remains blocked until a reviewed lockfile, npm audit, Firebase integration, browser/device validation, backup/retention review and field pilot are complete.

## RC17 개발 검증 명령 (클라우드 작업공간 기준, 2027-01-02)
```sh
npm ci --no-audit --no-fund          # Node 22. RC17 잠금파일은 Node 22에서 firebase-admin까지 설치됨
python3 -m pip install -r requirements.txt
npm run check:dependencies && npm run build && npm audit
npm test                              # 단위 + 실제 로컬 HTTP
python3 -m unittest discover -s tests -p '*_test.py'
# Firestore/Auth Emulator (demo-* 프로젝트, loopback 전용). Java 21 환경에서는 firebase-tools 14.x 사용(15 이상은 Java 25 필요)
npm install -g firebase-tools@14 && CI=true npm run test:firebase:emulator
# 지속 부하·재시작 복구 (파일 저장소, 100명, 30분)
node scripts/load-test.mjs --guests 100 --minutes 30 --storage file --restart-at 0.5
```
브라우저 E2E는 이 클라우드 환경에서 브라우저 다운로드가 막혀 있어 실행하지 못했다. 브라우저가 있는 개발 PC에서 `tests/browser_smoke.py` 또는 Playwright로 강사·참가·투사 3개 창을 확인한다.
