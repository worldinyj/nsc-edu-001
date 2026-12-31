# SAFE CHOICE v0.9 — 파일럿 및 검증 가이드

## 로컬 시연 (운영 배포 금지)
1. Node.js 22, Python 3 및 requirements.txt 의존성을 준비한다.
2. `python3 -m pip install -r requirements.txt` 실행. `TEACHER_KEY`는 16자 이상의 임의 비밀로 환경에 설정하고 커밋하지 않는다.
3. `STORAGE_MODE=memory PUBLIC_ORIGIN=http://localhost:3000 npm start` 실행. 같은 교육장 LAN에서 시험하려면 PUBLIC_ORIGIN을 실제 접근 가능한 테스트 서버 주소로 변경한다. 로컬 모드는 신뢰된 격리 환경에서만 사용한다.
4. 강사는 사례를 선택하고 세션을 만든 뒤 전용 투사 링크를 연다. 교육생은 QR 또는 6자리 코드로 입장한다. 가상 사례만 사용한다.
5. 질문 열기 → 선택 제출 → 투표 마감 → 결과 공개 → 해설/토론 → 재투표 → 결과 공개 → 해설 → 세션 종료. 선택의 이유를 토론하고 개인·팀 실천 과제를 확인한다. 다수결은 정답이나 개인 평가가 아니다.
6. 강사는 CSV, 텍스트 리포트 및 종료 후 익명 JSON을 저장한다. 외부 공유 전 소수 응답의 추론 위험을 검토한다. 참가 토큰/실명/소속을 수집하지 않는다.

## 파일럿 체크리스트 (미실행)
- [ ] 강사/교육생/투사 화면 실제 브라우저 및 iOS/Android에서 확인
- [ ] 3명 시험 후 50명, 100명 순차 확대; 두 회차의 집계 및 응답 누락 확인
- [ ] QR 카메라 인식, 교실 가독성, 키보드 조작 및 스크린리더 확인
- [ ] 네트워크 단절 후 복구, 중복 응답, 늦은 제출, 브라우저 새로고침 확인
- [ ] 강사 외 결과 다운로드 및 관리자 승인 금지 확인
- [ ] 교육생의 판단 근거 및 토론 진행에 관한 익명 의견 수렴
- [ ] 실제 사건은 전문가 승인 전 반입/발행 금지

## 출시 게이트
- 로컬: `npm test`, `python3 -m unittest discover -s tests -p '*_test.py'`.
- 브라우저: Playwright 및 Chromium 설치 후 `python3 tests/browser_smoke.py`. 브라우저 관리자 정책에 의해 차단되는 경우 PASS로 기록하지 않는다.
- SDK: `npm install`, `npm run build`. 의존성 lockfile 및 취약점 검사 결과 검토 필요.
- Firebase: 로컬 Auth/Firestore emulator와 demo-* 프로젝트만 사용. `docs/FIREBASE_V04.md` 참조. 실제 100명 동시 쓰기 및 비용 검토 미완료.
- AI Studio: `docs/AI_STUDIO_V06.md` 참조. 실제 미리보기 검증 필요. 현재 X-Frame-Options DENY 및 frame-ancestors none 정책은 임베디드 미리보기와 충돌할 수 있으므로 검증 후 제한적 허용 여부를 별도 결정한다.
- 운영: HTTPS, 데이터 보존/삭제 정책, 인증, 분산 rate limit, 관리자 동시 편집, 익명성 및 실제 사건 검토 완료 후 사용자 승인. 현재 운영 출시 불가.
