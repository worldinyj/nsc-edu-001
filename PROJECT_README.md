# NSC EDU 001 / SAFE CHOICE

## 프로젝트 개요
OPIS 공개 사건 자료를 활용하는 원자력안전문화 교육용 QR 참여 게임. 실제 사건에서 교훈을 얻고 가상 상황에 대한 선택, 결과 비교, 해설, 재투표와 실천 연결을 제공한다.

지정 GitHub: https://github.com/worldinyj/nsc-edu-001  
개발/배포 계획: Google AI Studio Build + GitHub, Firebase Firestore(추천).  
기획 상태: 2026-12-31 PRD v0.2 초안. 소스 저장소는 로그인 전 404가 표시되어 기존 파일이나 브랜치를 확인하지 못했다. 실제 레포 변경·커밋·배포는 수행하지 않았다.

## 문서 및 샘플
- docs/PRD.md: 기능, UX, 교육 설계, 데이터 구조·실시간 집계, AI Studio/GitHub의 개발 단계 및 검증 기준.
- prompts/OPIS_ANALYSIS_PROMPT.md: 사용자 제공 6항목, 한수원 10원칙·40속성 원문과 근거 검증 보완 지침. 강사용 상세 MD 작성에 사용.
- content/samples/DEMO-0001_v1.json: 가상 시연 데이터. 실제 OPIS 사고 자료가 아니며 초안(draft). 분석보고서·원인/속성 연결에 대비한 필드 포함.

## 다음 개발 순서
1. GitHub 저장소의 권한·기본 브랜치와 기존 구조 확인.
2. PRD 검토 후 TRD(스키마, 권한, API, 상태전이) → DESIGN.md → TASK_LIST.md.
3. 가상 JSON을 사용해 AI Studio Phase 0 UI 확인.
4. Firestore 및 실제 여러 기기 연결을 검증하고 공개 원본 기반 MD/JSON 콘텐츠를 검토·발행.
5. 소규모 교육 파일럿 후 개선.

이 문서는 기획 단계의 결과다. 실제 OPIS 보고서는 아직 분석하지 않았으며, 현재 GitHub 및 Google AI Studio에 변경사항을 반영하지 않았다.


## GitHub 기획 검토 브랜치
이 브랜치에는 빠르게 읽고 Google AI Studio에 제공할 수 있도록 개별 파일을 루트에 두었습니다. 기존 README는 그대로 유지합니다. 전체 원래 폴더 구조는 `nsc-edu-001_planning.zip`에 포함되어 있습니다. 기존 개발 구조에 맞춰 내용을 이동하거나 압축을 풀고 검토한 뒤 사용하세요.
