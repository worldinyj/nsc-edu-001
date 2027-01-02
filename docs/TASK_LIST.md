# Task list
- [x] Restore original directory structure; preserve root originals
- [x] PRD review, TRD draft, UX draft
- [x] Local session state, guest token, vote, close, reveal, repeat, end
- [x] Unit and HTTP tests (see TEST_RESULTS.txt)
- [ ] QR generation and dedicated projector
- [ ] Multiple cases/questions, content schema and approval workflow
- [ ] Firebase authentication, Firestore transactions/rules, expiry cleanup and request limits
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
| T17-04 | SC-03/SC-04 | B | 클라이언트 revision 역행 무시, 서버 시각 카운트다운, 미응답 표시, 투사 화면 통신 실패 시 이전 결과 숨김 | T17-01,02 | node --check(브라우저 미검증) | 부분 |
| T17-05 | SC-02 | A/B | 세션당 사례 1~10개 선택과 문항 배열 | 콘텐츠 계약 | 예정 | 미착수 |
| T17-06 | SC-01 | A | 상태 명칭 draft→review→approved→retired 정렬, 승인판만 실사용(시연 예외 명시) | 사용자 결정 | 예정 | 미착수 |
| T17-07 | SC-01 | A | 사용자 제공 공개 자료 기반 사례 MD+JSON | 자료·권리 확인 | 예정 | BLOCKED(자료 없음) |
| T17-08 | SC-05 | C | Firestore Emulator 규칙·트랜잭션 실검증 | firebase-tools 설치 승인 | tests/firebase.emulator.mjs | BLOCKED |
| T17-09 | SC-03/04/07 | B/C | 실제 브라우저 E2E(강사·참가·투사 다중 세션), 접근성 측정 | 브라우저 설치 승인 | tests/browser_smoke.py 확장 | BLOCKED |
| T17-10 | 전체 | C | 50~100명 부하 30분 지속·복구, P95·오류율 기록 | — | 예정 | 미착수 |
