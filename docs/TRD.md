# TRD v0.1 — local pilot prototype
PRD v0.2 원본 유지. Node HTTP 서버와 브라우저 UI, 메모리 저장소로 멀티클라이언트 흐름을 먼저 검증한다. Firebase는 후속 어댑터이며 현재 연결되지 않는다. 단일 프로세스에서 동기 상태 변경으로 제출/마감 경합을 직렬화한다. 재시작 시 세션 소실.

상태: lobby → open → closed → results → explain → open(회차 증가, 최대 2) → ended. 첫 회차와 재투표 별도 저장. 종료는 explain에서 가능. 강사 비밀키로 세션 생성, 세션별 무작위 강사 토큰 및 참가자 토큰으로 접근. 참가 코드 만료 4시간. 집계 공개 전 응답 수만 제공. 참가자 원본 목록은 반환하지 않는다. 3명 미만 집계는 비공개. 교육용 샘플은 draft 상태 그대로 로컬 시연에만 사용.

API: POST /api/create (teacher key), POST /api/join (code), GET /api/state (Bearer session token), POST /api/action (teacher token, action), POST /api/vote (participant token, cycle, option). 응답은 JSON. 1초 폴링. QR은 후속 작업(현재 참가 링크/코드). 실제 발행 및 콘텐츠 관리 미구현.

운영 전 Firebase Auth 강사 custom claims, 익명 UID, 서버 검증 및 Firestore transaction으로 전환. sessions/{id}/rounds/{id}/votes/{cycle_uid}, participants/{uid}, aggregates/{cycle}, cases/{id}/versions/{version}. 원시 데이터 직접 클라이언트 접근 금지, 서버 IAM 최소권한, App Check, rate limit, TTL, 비용/보존 정책 승인 필요. 실제 Firebase 규칙과 통합 검증은 미완료.

## v0.3 content contract
Draft schema is content/case.schema.json; content/attributes.json preserves original labels. Registry status is separate from uploaded draft status. CLI writes audit and SHA-256 content digest; trusted single-writer filesystem only. Server validates catalog on startup, chooses latest available version per case and clones content on session creation. Previous question results retain aggregate counts only, with existing minimum-three threshold. History is volatile until persistent storage is implemented. Real event publication is disabled.

## v0.4 architecture delta
Per-room storage adapter and API-only Firebase auth prototype: see FIREBASE_V04.md. Single-document snapshot is a transitional design, not production schema.

## RC17 세션 계약 추가
- `POST /api/create` 선택 필드 `timeLimitSec`: 정수 10~3600, 생략·0·null이면 무제한(토론형). 범위 밖은 400.
- `GET /api/state` 및 상태 반환 응답에 `revision`(전이마다 +1), `timeLimitSec`, `deadline`(open 단계에서만, 서버 epoch ms), `serverNow`, `minGroup` 추가. 클라이언트는 `deadline - serverNow`로 남은 시간을 계산하고, 같은 세션의 낮은 revision 응답은 버린다.
- `POST /api/action` 선택 필드 `expectedRevision`: 현재 revision과 다르면 409(변경 없음). 생략 시 RC16과 동일.
- `POST /api/vote`: 서버 수신 시각이 `deadline` 이상이면 409. 마감 전에 접수된 동일 응답의 재전송은 기존처럼 같은 상태를 반환.
- 소수 응답 보호 기준은 서버 환경값 `MIN_GROUP_SIZE`(3~20, 기본 3)이며 세션 생성 시 방에 고정된다. 스냅샷 검증은 새 필드를 선택 필드로 받아 RC16 스냅샷과 호환된다.
- `POST /api/signal` (참가자 토큰) `{kind: 'question'|'more_time'|'understood', on: boolean}`: 익명 신호를 켜고 끈다. 같은 요청 반복은 한 번으로 센다. lobby·ended 단계는 409, 강사·투사 토큰은 403. 상태 응답에서 강사·투사는 `signals`(종류별 인원수)만, 참가자는 자기 신호 `mySignals`만 받는다. 다음 문항으로 넘어가면 초기화된다. 스냅샷에는 참가자 해시 목록으로 저장되며 구성원이 아닌 해시는 거부된다.
- 다중 사례 세션: `POST /api/create`의 `caseIds`(1~10개, 중복 금지, 고른 순서대로 진행, 전체 질문 50개 이하). 단일 사례는 RC16 구조 그대로이고, 2개 이상이면 `content.sessionCases`에 사례별 ID·버전·제목·출처·실천과제를 고정하고 각 질문에 `caseRef`를 둔다. 상태 응답에 `caseIndex`, `caseCount`, `cases`가 추가된다.
- Firestore 읽기 경로: `state`·`analytics`는 트랜잭션 없이 문서를 한 번 읽는다(쓰기 금지). 쓰기(`join`, `vote`, `signal`, `action`)만 방 문서 트랜잭션을 쓴다.

## RC17 Firestore 동시 쓰기: 그룹 커밋 (구현)
같은 방에 대한 쓰기(`join`, `vote`, `signal`, `action`)가 한 서버 인스턴스에 동시에 들어오면, 앞선 커밋이 진행 중인 동안 쌓인 요청을 도착 순서대로 한 트랜잭션 안에서 차례로 적용한다. 각 요청은 자기 결과나 오류만 받고, 자기 쓰기가 들어간 트랜잭션이 커밋된 뒤에만 응답을 받는다(실패를 성공처럼 보이지 않음). 트랜잭션 자체가 실패하면 묶음 전체가 503을 받고 클라이언트가 같은 요청을 다시 보내면 멱등 처리된다.
Emulator 실측(Node 22, 2027-01-02): 단일 인스턴스 100명 투표 P95 307ms(이전 50명 P95 약 14~18초), 입장 100명 123ms. 인스턴스 2개 100명 투표 P95 3.7초, 오류·중복·누락 0.
운영 권장: Cloud Run 최대 인스턴스 수를 낮게(교실 규모면 1) 고정하는 안을 비용·가용성 검토와 함께 결정. 인스턴스를 늘려야 하면 아래 응답 개별 문서 설계로 전환.

## (보류) 응답 개별 문서 설계안
Emulator 실측에서 50명이 거의 동시에 투표하면 한 방 문서에 트랜잭션이 몰려 전체 약 19초, P95 약 18초가 걸렸다. 실제 Firestore도 한 문서에 초당 지속 쓰기 한도가 낮아 100명 교실에서 같은 위험이 있다.
설계안(승인 후 구현):
1. 응답을 `safeChoiceRooms/{code}/responses/{questionIndex}_{cycle}_{memberHash}` 개별 문서로 `create()`(이미 있으면 같은 선택인지 비교해 멱등 처리). 문서에 서버 수신 시각 `receivedAt` 저장.
2. 방 문서는 단계·revision·deadline·closedAt만 트랜잭션으로 관리. `close` 시 `closedAt` 기록, 집계는 `receivedAt < min(deadline, closedAt)`인 응답만 센다.
3. 제출 인원은 집계 쿼리 또는 주기적 요약 문서로 제공해 폴링마다 전체 응답을 읽지 않는다.
4. 읽기 비용·인덱스·TTL·삭제 절차는 비용 검토 후 확정한다(운영 비용 발생 항목이므로 승인 필요).
