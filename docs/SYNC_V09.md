# GitHub 동기화 가이드

원격 브랜치 및 HEAD는 확인되지 않았다. planning-docs 원본 ZIP을 기준으로 생성한 patch는 최신 원격 HEAD와 동일하다는 보장이 없다. 인증된 환경에서 다음 절차를 수행한다. 기존 main 및 planning-docs를 변경하지 않는다.

```sh
git clone https://github.com/worldinyj/nsc-edu-001.git
cd nsc-edu-001
git fetch origin
git switch -c develop/safe-choice-v09 origin/planning-docs
git apply --check /path/to/SAFE_CHOICE_v0.9_sync.patch
git apply /path/to/SAFE_CHOICE_v0.9_sync.patch
git diff --check
git status --short
# Review changes and run tests before committing.
git add -A
git commit -m 'feat: SAFE CHOICE v0.9 pilot preparation'
git push -u origin develop/safe-choice-v09
```
기존 원격 개발 브랜치가 있는 경우 중복 적용하지 말고 diff 및 이력을 검토한다. 강제 push 금지. 실제 비밀 및 내부 자료 커밋 금지.
