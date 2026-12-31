# v0.4 저장 및 인증 기반 (부분 구현)

- memory: 기존 로컬 시연; file: 단일 프로세스 파일 저장; firebase: Admin SDK 기반 서버 API 실험 모드. Firebase 브라우저 로그인은 아직 연결하지 않았다.
- 세션별 `safeChoiceRooms/{code}` 문서에 JSON snapshot과 expiresAt을 저장한다. 서버 트랜잭션에서 상태를 읽고 변경한다. 모든 클라이언트 직접 읽기/쓰기는 Rules에서 거부한다. Admin SDK는 Rules를 우회하므로 서버의 역할 검증이 필수다.
- 세션 토큰은 코드와 난수로 구성되고 서버에는 SHA-256만 저장한다. Firebase 모드의 강사/교육생은 별도의 `X-Firebase-ID-Token` 헤더가 필요하다. 강사는 teacher=true custom claim 및 비익명 계정이어야 한다. 강사/교육생 토큰은 UID에 귀속된다. 투사 토큰은 읽기 전용 bearer capability (QR 포함)이며 최대 10개 발급한다. 투사 링크 공유에 유의한다.
- 동일 UID의 재입장은 거부한다. 기존 토큰을 유지해야 재접속할 수 있다. 다른 익명 계정 생성에 의한 재참여 방지, 분실 토큰 복구, API rate limit은 미구현.
- 단일 세션 문서의 동시 쓰기 경합 및 800KB 제한, 1초 polling 비용은 운영 전에 반드시 검증하고 개선한다. 만료 시 접근은 차단되지만 자동 삭제는 설정하지 않았다. 실제 UID와 응답을 포함한 저장 데이터 보존·삭제 정책은 승인 필요.
- 콘텐츠 검토 CLI는 기존대로이며 Firebase 검토자 인증, 감사로그, 브라우저 Firebase 로그인 및 실시간 구독은 미완료.

## 로컬 파일 모드
```sh
python3 -m pip install -r requirements.txt
STORAGE_MODE=file DATA_DIR=.data TEACHER_KEY=local-demo-key-123456 PUBLIC_ORIGIN=http://localhost:3000 npm start
```
서버 재시작 후 같은 브라우저 토큰으로 조회한다. .data는 커밋하지 않는다. 다중 프로세스/전원 장애 내구성 미지원.

## Emulator 테스트 (미실행)
Firebase CLI와 Java 설치가 필요하다. `npm install`로 firebase-admin을 확보한 후 다음 명령을 실행한다. 운영 프로젝트가 아닌 demo 프로젝트만 사용한다.
```sh
firebase emulators:start --only auth,firestore --project demo-safe-choice
```
별도 터미널:
```sh
FIREBASE_PROJECT_ID=demo-safe-choice FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run test:firebase
```
API 서버 실행:
```sh
STORAGE_MODE=firebase FIREBASE_PROJECT_ID=demo-safe-choice FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PUBLIC_ORIGIN=http://localhost:3000 npm start
```
POST /api/create 및 /api/join: X-Firebase-ID-Token. 다른 API에는 Authorization: Bearer <session token>도 필요하다. Firebase 모드 브라우저는 인증 미구현 안내 화면만 표시한다. 실제 클라우드 연결은 기본 차단하며 별도 승인 후에만 허용한다.
