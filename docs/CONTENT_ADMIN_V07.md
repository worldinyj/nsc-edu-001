# v0.7 콘텐츠 관리 (로컬 개발판)

기본 비활성화. 기존 원본 및 가상 콘텐츠만 사용한다. 실제 OPIS 사건 발행은 기존 검증 엔진에서 차단한다.

## 실행
Python requirements 설치 후 CATALOG_MODE=python, ENABLE_CONTENT_ADMIN=true, STORAGE_MODE=memory 또는 file 설정. TEACHER_KEY와 다른 24자 이상의 서로 다른 무작위 CONTENT_AUTHOR_KEY, CONTENT_REVIEWER_KEY, CONTENT_ADMIN_KEY를 로컬 환경 변수로 주입한다. 키를 GitHub에 올리지 않는다. npm start 후 /admin 접속. 로컬 키는 공유 역할 키이므로 운영 인증에 사용하지 않는다. 신뢰된 로컬 환경에서만 사용한다.

Firebase Emulator에서는 contentRole custom claim (author/reviewer/admin 중 하나)으로 권한을 결정한다. 익명 계정에는 부여하지 않는다. teacher claim은 콘텐츠 권한이 아니다. 실제 SDK 및 Emulator 연동은 아직 미검증. 클라우드 모드에서는 아래 Firestore 사례 저장소를 켠 경우에만 관리자 기능을 허용한다.

## 업무 흐름
작성자: JSON 붙여넣기 및 검증, 사유 입력 후 검토 요청. 검토자: 목록에서 사건을 선택, 원문 및 근거를 직접 확인하고 승인/발행. 관리자: 발행본 보관. 등록 후 같은 버전 변경 불가. 작성자와 승인자의 UID가 같으면 승인 불가. 기본 DEMO-0001 v1은 변경 금지. 역할별 인증 및 모든 상태 전이는 서버에서 확인한다.

발행/보관 결과는 Python catalog 모드에서 새로 만드는 수업부터 바로 반영된다(RC17부터 재시작 불필요). 진행 중인 수업은 시작할 때의 내용과 버전을 그대로 쓴다. 목록을 새로 읽지 못하면 화면에 재시작 안내가 나온다. 파일 저장 모드는 기존 세션을 보존하며 콘텐츠 버전도 유지한다. 메모리 모드는 재시작 시 세션이 사라지므로 진행 중인 교육이 없는 때에만 재시작한다. 스냅샷 모드에서는 관리 API를 켤 수 없다. 실제 자료 및 개인정보 반입 금지.

## 검증 결과와 중복 후보 (RC17)
검증은 찾은 문제를 최대 20건까지 한 번에 알려 준다. 한 줄에 하나씩 `수정할 위치 $.questions[0].prompt: 내용이 비어 있습니다.` 형식이며, 더 있으면 마지막 줄에 나머지 건수를 적는다. 구조 검사와 참조 연결 검사를 함께 보여 준다.

검증을 통과하면 다른 사례 ID 중 제목, 상황 설명, 출처(제목·주소)가 같거나 비슷한 사례를 "중복 후보"로 보여 준다. 검토자가 검토 대기 사례를 열 때도 자동으로 확인한다. 글자 두 개씩의 겹침으로 계산한 참고값(제목 70%, 상황 설명 60%, 출처 제목 90% 이상)이며 검토 요청이나 승인을 막지 않는다. 같은 사례 ID의 다른 버전은 표시하지 않는다.

`public_event`(실제 사건)에만 추가로 요구하는 항목(PRD 4.2.1, 5, 5.1, 5.2):
- `analysisReport`: `version`, `status`, 그리고 `url` 또는 `fileId`
- 날짜는 ISO 8601. `event.occurredAt`은 null·unknown, `publishedAt`은 unknown 허용. 연도나 연·월만 아는 경우 그대로 적는다
- 원인, 안전문화 분석, 질문마다 근거 1개 이상(`insufficient_evidence`인 분석은 제외)
- 안전문화 분석은 근본원인 또는 기여원인에 연결
- 현장 적용 질문 3개, 팀 토론 시나리오 2개, 개인·팀 실천 과제 각 1개 이상

`analysisReport`의 필드 이름은 PRD에 정해져 있지 않아 이 구현에서 정했다. 실제 사건의 발행은 모든 항목을 갖춰도 계속 막혀 있다.

## Firestore 사례 저장소 (기본 꺼짐)
여러 서버가 같은 사례 목록을 쓰도록 `content/registry` 파일 대신 Firestore 컬렉션 `safeChoiceCases`에 저장한다.

| 환경값 | 값 |
|---|---|
| `CASE_REGISTRY` | `firestore`. 비워 두거나 `local`이면 기존 파일 저장소. 다른 값이면 시작하지 않음 |
| `STORAGE_MODE` | `firebase` 필수. 아니면 시작하지 않음 |
| `ENABLE_CONTENT_ADMIN` | 관리 화면을 쓰는 서버만 `true`(`CATALOG_MODE=python` 필요) |
| `ALLOW_FIREBASE_CLOUD` | 그대로 `false`. 별도 승인 전에는 로컬 Emulator에만 연결된다 |

- **실행 이미지에 `python3`와 `jsonschema`(requirements.txt)가 필요하다.** 검증과 상태 변경 규칙은 `scripts/content.py` 한 곳에만 있고 서버가 이를 호출한다. 현재 Dockerfile에는 Python과 `scripts/`가 없으므로 이 기능을 쓰려면 이미지를 따로 바꿔야 한다. 없으면 발행된 사례를 확인할 수 없어 서버가 시작되지 않는다.
- 문서 ID는 `사례ID_v버전`이다. 필드는 `caseId`, `version`, `status`, `hash`, `content`, `audit`이며, `content`는 해시가 달라지지 않도록 JSON 문자열로 저장한다.
- 상태 변경은 판단에 쓴 기록이 그대로일 때만 트랜잭션으로 저장한다. 그 사이 다른 사람이 처리했으면 새 상태로 다시 판단한다.
- 강사 목록은 기본 제공 사례와 사례별 최신 발행 버전이다. 승인·보관을 처리한 서버는 바로, 다른 서버는 60초 안에 반영한다. 새로 읽지 못하면 마지막 정상 목록을 유지하고 `case_registry_refresh_failed` 한 줄을 남긴다(사례 내용은 남기지 않음).
- 시작할 때 Firestore를 읽지 못하면 서버가 시작되지 않는다. `APPROVED_CASES_ONLY=true`이면 첫 승인 전까지 빈 목록으로 시작한다.
- 로컬 `content/registry` 파일은 읽지도 옮기지도 않는다. `scripts/backup.py`는 Firestore 사례를 백업하지 않는다.
- 브라우저의 직접 접근은 `firestore.rules`가 모두 거부한다. 서버 SDK는 규칙을 거치지 않으므로 IAM은 별도로 관리한다.

## 제약
아래 단일 서버 제약은 파일 저장소에 해당한다. 단일 서버/운영자용 로컬 파일 레지스트리이며 CLI와 웹의 동시 쓰기는 지원하지 않는다. 별도 초안 보관, 승인과 발행의 독립 단계, 페이지별 근거 뷰어, 버전 diff, 세션 이력 대시보드 및 브라우저 시각 검증은 미완료. 목록은 JSON 전체를 반환하는 초기 구현이며 페이지네이션 미지원. 웹 인증 없이 CLI에 접근할 수 있는 로컬 OS 사용자는 신뢰된 운영자여야 한다. 운영 전 TLS, 실제 신원 기반 인증, 감사 로그 보호, 분산 트랜잭션, 보존 정책이 필요하다.
