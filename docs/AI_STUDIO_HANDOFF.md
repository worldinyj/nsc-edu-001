# SAFE CHOICE — Google AI Studio Build 인계 (현행본)

이 문서는 버전별 인계 문서(`GITHUB_AI_STUDIO_HANDOFF_RC16.md`, `AI_STUDIO_BUILD_PROMPT_RC16.md`)를 대체하지 않고, 현재 기준과 절차만 모은다.

## 현재 기준
- 저장소: `worldinyj/nsc-edu-001`, 기준 브랜치 `develop/safe-choice` (RC16 `7b909af`).
- RC17 개발분은 로컬 작업 브랜치 `work/rc17-session-guards`에만 있다. 원격 반영은 사용자 확인 후 진행한다.
- `main`, `planning-docs`는 변경하지 않는다. force push 금지.

## 운영 배포 전제 (제품 책임자 결정, 2027-01-02)
운영 배포는 Google AI Studio Build(앱빌더)를 기반으로 한다.
공식 문서(https://ai.google.dev/gemini-api/docs/aistudio-build-mode, 2026-11 기준 사본)로 확인한 내용:
- 배포 대상은 **Cloud Run**이며 공개 URL이 생긴다. 사용량에 따라 Cloud Run 요금이 발생할 수 있다.
- 웹앱에 Node.js 서버 런타임이 포함되고, Firebase Firestore와 Firebase Authentication을 자동으로 만들 수 있다.
- GitHub 가져오기와 양방향 동기화, 충돌 해결 창을 지원한다. 비밀값은 Secrets 패널에서 서버 측에만 주입된다.
- 앱은 기본 비공개이며, 공유받은 사람은 코드를 보고 포크할 수 있다.

### 이 전제가 설계에 주는 영향
| 항목 | 영향 | 조치 |
|---|---|---|
| Cloud Run 다중 인스턴스 | memory·file 저장소는 인스턴스마다 따로라 세션이 갈라진다 | 운영은 `STORAGE_MODE=firebase`만 허용. memory는 비공개 Preview 시연 전용 |
| Firestore 단일 방 문서 | 그룹 커밋 전 50명 동시 투표 P95 약 18초 | RC17 그룹 커밋 구현: 100명 P95 307ms(인스턴스 1). Cloud Run 최대 인스턴스 1 고정 여부를 비용·가용성과 함께 결정 |
| 폴링 읽기 | 100명×1초 폴링이 트랜잭션이면 경합 | RC17에서 상태 읽기를 트랜잭션 없는 읽기로 변경(완료) |
| 요청 제한 | 현재 프로세스 내 제한이라 인스턴스마다 따로 센다 | 운영 전 최대 인스턴스 수 고정 또는 공유 저장소 기반 제한 검토 |
| Firebase 자동 생성 | AI Studio가 새 Firebase 프로젝트를 만들 수 있다 | 생성·요금·IAM은 제품 책임자 승인 후. 서버는 서비스 계정(최소 권한)으로 firebase-admin 사용, 브라우저 직접 DB 접근은 Rules로 거부 유지 |
| 양방향 GitHub 동기화 | AI Studio가 만든 커밋이 개발 브랜치와 충돌할 수 있다 | AI Studio 전용 브랜치를 따로 두고, 검토 후 개발 브랜치로 병합 |
| 공유 시 코드 공개 | 공유받은 사람이 코드를 포크 가능 | 비밀값은 Secrets 패널에만, 실제 자료·원문 PDF는 저장소에 넣지 않음 |

### 단계 구분 (섞어 부르지 않는다)
1. **개발**: 이 저장소와 로컬·클라우드 테스트.
2. **비공개 Preview**: AI Studio에서 제품 책임자만 보는 실행. memory 저장소 가능. 운영 배포가 아니다.
3. **현장 인수**: 승인된 독립 Firebase 환경 + Cloud Run 비공개 또는 제한 공개, 파일럿 교육장.
4. **정식 운영**: 릴리스 게이트(ACCEPTANCE_MATRIX) 전부 통과 후 제품 책임자 승인으로만 Cloud Run 배포.

## 절차 (사용자가 인증된 브라우저에서 수행)
1. Google AI Studio Build(https://aistudio.google.com/apps)를 연다. 현재 UI·지원 범위는 공식 문서 https://ai.google.dev/gemini-api/docs/aistudio-build-mode 에서 확인한다.
2. 기존 GitHub 저장소를 Import(Add files → Import from GitHub)하고 AI Studio 전용 브랜치를 연결한다. 기준은 `develop/safe-choice`(또는 승인된 RC17 브랜치).
3. 비공개 Preview로만 유지한다. Preview는 운영 배포가 아니다.
4. 환경값: `RELEASE_PROFILE=preview`, `STORAGE_MODE=memory`, `CATALOG_MODE=snapshot`, `ENABLE_CONTENT_ADMIN=false`, `TEACHER_KEY`(24자 이상, 플랫폼 비밀 저장소), `PUBLIC_ORIGIN`(Preview의 https 주소), 선택 `MIN_GROUP_SIZE`(3~20, 기관 검토 전 기본 3).
5. 내장 미리보기 창이 아니라 **새 탭**에서 앱을 연 뒤 세션을 만든다. 내장 창에서는 투사 링크의 `#` 뒤 연결 정보가 빠질 수 있다. 그때는 강사 화면의 "투사 주소 복사"를 쓴다.
6. 점검: `/healthz`, `/`, `/projector`, `/api/cases`. 강사 세션 생성 → 제한시간 선택 → 참가 → 투표 → 마감 → 공개 → 해설 → 재투표 → 종료.

## 금지·승인 필요
- Firebase·Cloud Run 신규 생성, Publish, 공개 범위 변경, 비용 발생: 사용자 승인 전 금지.
- 인증정보·API 키·실제 사용자 자료·원문 PDF는 저장소나 채팅에 넣지 않는다. `.env.example`만 유지.
- memory 저장소는 재시작 시 세션이 사라진다. 공개 교육용으로 쓰지 않는다.

## 이 개발 환경에서 수행하지 못한 것
- AI Studio Import/Preview: 인증된 사용자 브라우저가 필요해 수행하지 않음.
- 대체 수단: `npm run prepare:ai-studio` 로 소스 ZIP을 만들고 `npm run verify:ai-studio` 로 검증(로컬 검사일 뿐 Preview 성공 증거 아님).
