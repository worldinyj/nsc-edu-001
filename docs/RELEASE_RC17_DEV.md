# SAFE CHOICE RC17 개발 기록 (진행 중, 릴리스 아님)

- 기준: `develop/safe-choice` RC16 `7b909af` (원격 확인, 공개 저장소 읽기).
- 작업 브랜치: `work/rc17-session-guards` (로컬 전용, 원격 미반영).
- 변경: 서버 시각 제한시간, 상태 revision·오래된 강사 명령 거부, `MIN_GROUP_SIZE` 설정, 클라이언트 카운트다운·revision 역행 무시·미응답 표시·투사 화면 오래된 결과 숨김, 문서(ACCEPTANCE_MATRIX, AI_STUDIO_HANDOFF, TASK_LIST, TRD).
- 실측(2027-01-02, Node 22.24.0, 의존성 미설치 상태):
  - RC16 그대로: Node 69/70, Python 7/7. 실패 1건은 `tests/http.test.mjs`의 QR 생성 503(`qrcode` npm/Python 패키지 미설치). 코드 결함이 아닌 환경 요인으로 판단하나, 의존성 설치 후 재확인 전까지 통과로 보지 않는다.
  - RC17 변경 후: Node 77/78(같은 1건 실패), Python 7/7, `node --check public/app.js` 통과.
  - 신규 실제 로컬 HTTP: 60명 병렬 입장, 제한시간 10초, 마감 전 50건 전부 200, 마감 후 10건 전부 409, 동일 응답 3중 재전송 저장 1건, 오래된 revision 마감 명령 409.
- 수행하지 못함: npm 의존성 설치(`npm ci`)·빌드·audit, Firestore Emulator, 실제 브라우저 E2E, 실기기, 30분 부하, 원격 CI 확인, GitHub Push, AI Studio Import.

## 2차 (같은 날): 쉬운 접속과 상호작용
- 대기실에 큰 참가 코드, 접속 주소, QR을 함께 표시. QR이 실패해도 코드로 안내. 강사용 "참가 안내 문구 복사".
- 참가 코드 입력에서 공백·하이픈 제거, Enter 입장, QR 링크로 온 경우 버튼 하나로 입장, 잘못된 코드 안내 문구 개선.
- 익명 신호 `POST /api/signal`(질문 있어요·시간이 더 필요해요·이해했어요). 강사·투사 화면은 인원수만 표시.
- 실측: Node 79/80(기존 QR 환경 실패 1건 동일), Python 7/7, RC17 HTTP 시험에 신호 경로 포함 통과.

## 3차 (같은 날): 설치 승인 후 실검증과 보강
- 설치(클라우드 작업공간): `npm ci`, pip 요구 패키지, firebase-tools 14.27.0(Java 21 호환). 브라우저는 환경 설정으로 다운로드가 막혀 설치하지 못함.
- 발견: RC16 잠금파일이 firebase-admin 하위 @firebase 패키지를 Node 24.12 이상 전용 버전으로 묶어, Node 22(CI 기준)에서 `npm ci`가 firebase-admin을 조용히 건너뜀. overrides로 Node 20+ 호환 버전(database-compat 2.1.7, database-types 1.0.22) 고정 후 해결.
- 추가: 세션당 사례 1~10개, 요청 도착 시각 기준 마감, Firestore 상태 읽기 트랜잭션 제거, QR 512px, 사례 승인 상태 표시, 부하 스크립트, Emulator RC17 시험.
- 실측은 ACCEPTANCE_MATRIX의 "실측 요약" 참조. 원시 결과: 부하 JSON은 저장소 밖 산출물로 보관.
