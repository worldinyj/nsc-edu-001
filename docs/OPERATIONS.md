# 운영 안내서 (RC17 개발판)

운영 판정은 **NO-GO**입니다. 정식 공개 전 조건은 `ACCEPTANCE_MATRIX.md`의 릴리스 게이트를 따릅니다. 아래에서 "운영 전"은 아직 실제 환경에서 확인하지 않은 절차입니다.

## 환경값
| 이름 | 용도 |
|---|---|
| `TEACHER_KEY` | 강사 키. preview·local 프로필은 24자 이상 무작위 값. 비밀 저장소에만 보관 |
| `PUBLIC_ORIGIN` | QR에 들어갈 주소. 경로 없이 `https://…`. https이면 HSTS 헤더를 보냄 |
| `STORAGE_MODE` | `memory`(재시작하면 사라짐), `file`(서버 1대), `firebase`(운영 전) |
| `CATALOG_MODE` | `snapshot`(배포용) 또는 `python`(콘텐츠 관리용) |
| `CASE_REGISTRY` | `local`(기본) 또는 `firestore`. `firestore`는 `STORAGE_MODE=firebase`에서만. `CONTENT_ADMIN_V07.md` 참고 |
| `MIN_GROUP_SIZE` | 분포를 보여 줄 최소 응답 수. 3~20, 기본 3. 기관 검토 대상 |
| `TRUST_PROXY_HOPS` | 앞단 프록시 수(0~5, 기본 0) |
| `APPROVED_CASES_ONLY` | `true`면 승인된 사례만 제공. 승인된 사례가 없으면 시작되지 않음 |
| `FIRESTORE_AUTO_PURGE` | `true`면 만료된 세션을 Firestore에서 자동 삭제 |
| `RELEASE_PROFILE` | `local` 또는 `preview`. `production`은 승인 전까지 시작되지 않음 |

**`TRUST_PROXY_HOPS`:** 요청 횟수 제한은 접속 주소별로 셉니다. 프록시 뒤에서 0으로 두면 모든 사람이 한 주소로 보여 제한을 함께 씁니다. 반대로 실제 프록시 수보다 크게 적으면 접속자가 주소를 속일 수 있습니다. 프록시 수를 확인하기 전에는 0으로 두세요.

## 시작 전 점검
1. `npm run preflight`가 `ok: true`인지 확인합니다.
2. `/healthz`가 `{"status":"ok"}`인지 확인합니다(서버 생존 확인이며 저장소 상태는 알려 주지 않음).
3. 세션 생성 → 휴대폰 1대 입장 → 투표 → 결과 → 종료를 한 번 해 봅니다.

## 장애 대응
로그는 한 줄 JSON이며 토큰, 응답, 오류 원문을 담지 않습니다. 사용자가 말한 오류 번호로 `errorId`를 찾으세요.

| 증상 | 확인 | 조치 |
|---|---|---|
| 503과 오류 번호 | 로그의 `kind`, 저장소 상태 | 저장소 복구 뒤 상태를 다시 조회. 같은 응답을 다시 보내도 중복되지 않음 |
| 503 "인증 서버에 잠시 연결할 수 없습니다" | Firebase 상태 | 참가자 화면은 자리를 유지하고 자동으로 다시 연결. 사용자가 새로 입장할 필요 없음 |
| `catalog_reload_failed` | 승인·보관 직후의 로그 | 결정은 저장됨. 서버를 다시 시작하면 목록에 반영 |
| `case_registry_refresh_failed` | 로그의 `kind`, Firestore 상태, 서버의 python3·jsonschema | 마지막 정상 목록으로 계속 동작. 원인이 사라지면 60초 안에 다시 읽음 |
| 정원(100명)이 외부 접속으로 참 | 참여 인원 | 수업을 새로 만들고, 입장이 끝나면 "새 입장 마감" |
| 429 | 응답의 `Retry-After` | 한 곳에서 요청이 몰렸는지, `TRUST_PROXY_HOPS`가 맞는지 확인 |
| `listen_error` | `kind`가 `EADDRINUSE`인지 | 포트를 쓰는 기존 서버 확인 |
| 재시작 뒤 세션이 사라짐 | `STORAGE_MODE` | memory의 정상 동작. 새 세션을 만들고 수업은 진행안으로 계속 |
| 특정 세션만 열리지 않음(file) | `node scripts/diagnose-session.mjs <폴더> <코드>` | 읽기 전용 진단. 파일을 직접 고치지 않음 |
| 강사 키 유출 의심 | — | 키를 바꾸고 재시작. 새로 만들기와 이어가기는 막히지만, 이미 발급된 강사 토큰은 세션 만료까지 유효. memory 모드에서는 재시작으로 모두 사라짐 |

## 되돌리기
1. 진행 중인 수업이 없는지 확인합니다.
2. 직전에 검증한 커밋으로 새로 배포합니다. 브랜치 기록은 지우거나 덮어쓰지 않습니다.
3. file·firebase 저장소에서 구버전으로 돌아가도 진행 중 세션은 열리지만 새 기능(선택 이유, 자리 이어가기, 입장 마감)은 동작하지 않습니다. 수업을 새로 만드는 편이 안전합니다. 다시 새 버전으로 올리면 짝이 맞지 않는 선택 이유만 버리고 세션을 엽니다.
4. 시작 전 점검을 다시 합니다.

## 백업
- 콘텐츠: 서버를 멈추고 `scripts/backup.py`를 사용합니다.
- 수업 결과: 서버에 오래 두지 않습니다. 강사가 종료 후 집계 파일을 저장합니다.

## 데이터
- 세션은 4시간 뒤 만료됩니다. memory·file 저장소는 약 1분마다 만료된 세션을 지웁니다.
- Firestore는 `FIRESTORE_AUTO_PURGE=true`일 때만 10분마다 만료된 세션을 지웁니다(한 번에 최대 100건, 기본 꺼짐). 보존기간을 승인받은 뒤 켜세요. 손상된 문서는 지우지 않고 로그에 개수만 남깁니다.
- 앱은 접속 주소를 메모리에서 횟수 제한에만 씁니다. 배포 플랫폼이 남기는 접속 로그의 보존기간은 별도로 정해야 합니다.

## 시험
| 명령 | 내용 |
|---|---|
| `npm test` | 엔진, HTTP, 보안 헤더, 이상 입력 |
| `python3 -m unittest discover -s tests -p '*_test.py'` | 콘텐츠, 패키지 |
| `node tests/e2e/classroom.mjs` | 실제 브라우저 수업 전체(준비물은 파일 첫머리) |
| `node scripts/load-test.mjs --guests 100 --minutes 30` | 부하와 재시작 복구 |
