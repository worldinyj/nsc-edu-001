# SAFE CHOICE — Google AI Studio Build 인계 (현행본)

이 문서는 버전별 인계 문서(`GITHUB_AI_STUDIO_HANDOFF_RC16.md`, `AI_STUDIO_BUILD_PROMPT_RC16.md`)를 대체하지 않고, 현재 기준과 절차만 모은다.

## 현재 기준
- 저장소: `worldinyj/nsc-edu-001`, 기준 브랜치 `develop/safe-choice` (RC16 `7b909af`).
- RC17 개발분은 로컬 작업 브랜치 `work/rc17-session-guards`에만 있다. 원격 반영은 사용자 확인 후 진행한다.
- `main`, `planning-docs`는 변경하지 않는다. force push 금지.

## 절차 (사용자가 인증된 브라우저에서 수행)
1. Google AI Studio Build(https://aistudio.google.com/apps)를 연다. 현재 UI·지원 범위는 공식 문서 https://ai.google.dev/gemini-api/docs/aistudio-build-mode 에서 확인한다.
2. 기존 GitHub 저장소를 Import하고 `develop/safe-choice`(또는 사용자가 승인한 RC17 브랜치)를 선택한다.
3. 비공개 Preview로만 유지한다. Preview는 운영 배포가 아니다.
4. 환경값: `STORAGE_MODE=memory`, `CATALOG_MODE=snapshot`, `ENABLE_CONTENT_ADMIN=false`, `TEACHER_KEY`(16자 이상, 플랫폼 비밀 저장소), `PUBLIC_ORIGIN`(Preview 주소), 선택 `MIN_GROUP_SIZE`(3~20, 기관 검토 전 기본 3).
5. 점검: `/healthz`, `/`, `/projector`, `/api/cases`. 강사 세션 생성 → 제한시간 선택 → 참가 → 투표 → 마감 → 공개 → 해설 → 재투표 → 종료.

## 금지·승인 필요
- Firebase·Cloud Run 신규 생성, Publish, 공개 범위 변경, 비용 발생: 사용자 승인 전 금지.
- 인증정보·API 키·실제 사용자 자료·원문 PDF는 저장소나 채팅에 넣지 않는다. `.env.example`만 유지.
- memory 저장소는 재시작 시 세션이 사라진다. 공개 교육용으로 쓰지 않는다.

## 이 개발 환경에서 수행하지 못한 것
- AI Studio Import/Preview: 인증된 사용자 브라우저가 필요해 수행하지 않음.
- 대체 수단: `npm run prepare:ai-studio` 로 소스 ZIP을 만들고 `npm run verify:ai-studio` 로 검증(로컬 검사일 뿐 Preview 성공 증거 아님).
