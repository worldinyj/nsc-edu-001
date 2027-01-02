# Task list
- [x] Restore original directory structure; preserve root originals
- [x] PRD review, TRD draft, UX draft
- [x] Local session state, guest token, vote, close, reveal, repeat, end
- [x] Unit and HTTP tests (see TEST_RESULTS.txt)
- [x] QR generation and dedicated projector
- [x] Multiple cases/questions, content schema and approval workflow (fictional cases only)
- [x] Firebase authentication, Firestore transactions/rules, expiry cleanup and request limits (emulator only)
- [ ] Browser/mobile/accessibility and real network testing
- [ ] AI Studio build verification and pilot approval

## v0.5
- [x] Rate limits and HTTP security headers
- [x] Published aggregate CSV API and local UI
- [x] Local expiry cleanup
- [x] Poll backoff and basic accessibility changes
- [x] Local regression / CI workflow definition
- [ ] Firebase browser authentication and emulator validation
- [ ] Browser/mobile accessibility and network impairment validation
- [ ] AI Studio build and GitHub sync

## RC17 (REQ ID 기준, 2027-01-02 착수)
트랙 운영: 이 세션에서는 A·B·C를 병렬 에이전트가 아닌 리드 1인이 순차로 수행했다.

| ID | REQ | 트랙 | 작업 | 의존성 | 테스트 | 상태 |
|---|---|---|---|---|---|---|
| T17-01 | SC-05/SC-02 | C | 서버 수신 시각 제한시간(10~3600초, 무제한 기본) | — | rc17-session-guards, rc17-http | 완료(U,H) |
| T17-02 | SC-03/SC-05 | C | 상태 revision 및 오래된 강사 명령 거부 | — | rc17-session-guards, rc17-http | 완료(U,H) |
| T17-03 | SC-04 | C | 소수 응답 보호 기준 `MIN_GROUP_SIZE` 설정·방별 고정·스냅샷 검증 | — | rc17-session-guards | 완료(U,H) |
| T17-04 | SC-03/SC-04 | B | 클라이언트 revision 역행 무시, 서버 시각 카운트다운, 미응답 표시, 투사 화면 통신 실패 시 이전 결과 숨김 | T17-01,02 | 로컬 Chrome·WebKit E2E | 완료(B). 실기기 미검증 |
| T17-05 | SC-02 | A/B | 세션당 사례 1~10개 선택(고른 순서로 진행) | 콘텐츠 계약 | rc17-session-guards, rc17-http | 완료(U,H). 사례 안 문항 순서 변경은 미착수 |
| T17-06 | SC-01 | A | 상태 명칭 draft→review→approved→retired 정렬, 승인판만 실사용(시연 예외 명시) | — | admin_http, archive | 완료(U,H). 명칭은 PRD 5.1의 draft→in_review→published→archived를 유지하고 화면에 한국어로 표시. 승인 사례 전용 실행은 `APPROVED_CASES_ONLY=true` |
| T17-07 | SC-01 | A | 사용자 제공 공개 자료 기반 사례 MD+JSON | — | content_test, rc17-draft-preview, 브라우저 전 질문 진행 | 완료(U,B): 42건, 질문 126개. 소유자 승인 2027-01-02(전문가 검토 아님). 전문가 검토와 공개 발행은 대기 |
| T17-08 | SC-05 | C | Firestore Emulator 규칙·트랜잭션 실검증 | firebase-tools 14 | firebase.emulator, rc17-firestore.emulator | 완료(E) |
| T17-09 | SC-03/04/07 | B/C | 실제 브라우저 E2E(강사·참가·투사 다중 세션), 접근성 측정 | 브라우저 있는 환경 | 로컬 Mac Chrome·WebKit E2E, axe | 부분(가상 휴대폰 10종·투사 2크기·읽기 트리 50/50, `tests/e2e/devices.mjs`, RELEASE_RC17_DEV 15차). 실기기·실제 스크린리더 미검증 |
| T17-10 | 전체 | C | 50~100명 부하 30분 지속·복구, P95·오류율 기록 | — | scripts/load-test.mjs | 완료(파일 저장소). Firestore 부하는 응답 구조 개선 후 |
| T17-13 | 전체 | C | Node 22에서 firebase-admin이 설치되지 않던 잠금파일 수정(중첩 @firebase 패키지 고정) | — | npm ci + Emulator(Node 22) | 완료 |
| T17-14 | SC-05 | C | 폴링 읽기 트랜잭션 제거 | — | firestore-contract, Emulator | 완료(U,E) |
| T17-15 | SC-05 | C | Firestore 동시 쓰기 경합 해소(그룹 커밋) | — | firestore-contract, rc17-firestore.emulator | 완료(U,E). 다중 인스턴스 확장 시 응답 개별 문서 설계로 전환 |
| T17-16 | 운영 | C | AI Studio Build(Cloud Run) 운영 전제 반영 | — | 문서 | 완료 |
| T17-11 | SC-02/SC-03 | B | 쉬운 접속: 대기실에 큰 참가 코드(3+3 띄어쓰기)·접속 주소·QR, QR 실패 시 코드 안내, 강사 "참가 안내 문구 복사", 코드 입력 시 공백·하이픈 허용, QR 링크 입장 시 버튼 하나로 입장, 코드 오류 안내 문구 개선 | — | 로컬 Chrome·WebKit E2E, 화면 캡처 QR 해독 | 완료(B). 실제 휴대폰 카메라 미검증 |
| T17-12 | SC-03/SC-04 | B/C | 강사·교육생 상호작용: 익명 신호(질문 있어요·시간이 더 필요해요·이해했어요), 강사·투사 화면은 인원수만, 문항 이동 시 초기화 | — | rc17-session-guards, rc17-http | 완료(U,H,B) |
| T17-17 | SC-02/03/04 | B/C | 30초 연장, 익명 선택 이유, 1차 선택·변화 안내, 사례 순서 조정 | T17-01,12 | rc17-classroom, rc17-http, tests/e2e, rc17-classroom.emulator | 완료(U,H,E,B) |
| T17-18 | SC-07 | B | 강사용 진행안 보기·인쇄(오프라인 손들기 진행) | — | rc17-classroom, tests/e2e | 완료(U,H,B) |
| T17-19 | SC-01 | A/B | 콘텐츠 관리·누적 현황 화면 개편, 가상 사례 3건, 읽기용 Markdown | — | content_test, admin_http, tests/e2e | 완료(U,H,B). 가상 사례 내용은 제품 책임자 검토 전 |
| T17-20 | SC-02/05 | B/C | 강사 수업 이어가기, 종료·나가기 두 번 확인, 버전 표기 RC17 | T17-02 | rc17-classroom, firestore-contract, tests/e2e, load-test, rc17-classroom.emulator | 완료(U,H,E,B) |
| T17-21 | SC-05/07, 운영 | B/C | 보안 헤더, 프록시별 요청 제한, 정적 파일 압축·재검증, 오류 번호, 고대비·키보드, 개인정보 안내, 강사·운영 안내서 | — | rc17-web-quality, tests/e2e | 완료(U,H,B). 실제 프록시 미검증 |
| T17-22 | SC-05/06, 운영 | C | Firestore 만료 세션 자동 삭제(`FIRESTORE_AUTO_PURGE`, 기본 꺼짐) | 보존기간 승인 | cleanup, rc17-classroom.emulator | 구현 완료(삭제 동작 U,E). 켜는 시점은 기관 결정 |
| T17-23 | SC-02/03/05 | A | 독립 검토 결함: 두 번 누름, 이전 수업 재진입, 재입장 자리 유지, 인증 장애 503, 탭 간 표식, 스냅샷 호환, 접속 제한, QR 재시도 | — | rc17-lesson-flow, tests/e2e, rc17-classroom.emulator | 완료(U,H,E,B). 실제 Firebase 미검증 |
| T17-24 | SC-01/02/06, PRD 2·7·9·11 | B | 사례별 결과, 승인 즉시 반영, 입장 마감, 대기 중 종료, 출처 링크, 재연결 버튼 | — | rc17-lesson-flow, admin_http, tests/e2e | 완료(U,H,B). 출처 링크는 합성 자료로 확인 |
| T17-25 | PRD 7.1, 7.2-1, 6장 | B | 수업명, 질문 선택·재투표 설정, 일시정지, 최근 수업·필터, 콘텐츠 중복 경고, Firestore 사례 저장소 | — | rc17-lesson-setup, content_test, case-registry, rc17-case-registry.emulator, tests/e2e | 완료(U,H,E,B). 실제 Firebase와 Python 포함 이미지 미검증 |

사용자 방향(2027-01-02, 제품 책임자): 앞으로의 게임은 사용자 편의성을 최우선으로 한다. QR을 보여 주고 강사·관리자가 코드를 전달해 쉽게 접속하게 하고, 강사와 교육생 간 상호작용에 관심을 둔다.
