# P.AXIS 시스템 고치기 — 팀원 작업 규칙

이 저장소(`pulip-axis-work/p.axis`, 비공개)는 P.AXIS의 스킬·도구 원본입니다. 2026-12-07부터 담당자뿐 아니라 초대받은 팀원도 고칩니다. 여기를 고치면 모든 프로젝트의 결과가 바뀌므로 아래 순서를 지킵니다. 저장소 규칙 `CLAUDE.md`도 함께 따릅니다(팀원의 Claude도 같은 규칙을 읽습니다).

## 처음 한 번

설치 전체 순서(준비물·로그인·설치 스크립트·플러그인)는 **[INSTALL.md](INSTALL.md)**에 있습니다. 요약:

1. GitHub 초대 메일(작업 조직 `pulip-axis-work`)을 수락합니다.
2. 받아 오기: `gh repo clone pulip-axis-work/p.axis C:\P.AXIS\agency-library`
3. 상태 점검과 올리기 전 검사 연결: `node C:\P.AXIS\agency-library\tools\doctor.mjs --fix`
   - 「올리기 전 검사 — 연결됨」이 보여야 합니다. 이 검사는 main에 바로 올리는 것을 막고, 구문이 깨진 도구를 올리지 않게 합니다.

## 고칠 때마다

1. main을 최신으로: `git switch main` → `git pull`
2. 브랜치를 땁니다: `git switch -c fix/짧은-설명`
3. 고치고, 고친 기능을 **실제 데이터로 직접 돌려 확인**합니다(`CLAUDE.md` 5번). 시험은 고친 기능의 짧은 시험만 — `node tools/test.mjs <영역> --only <번호>` 또는 `node tools/test.mjs`(바뀐 파일에 맞는 영역).
4. 올리고 수정 제안(PR)을 엽니다: `git push -u origin fix/짧은-설명` → `gh pr create`
5. 자기 PC에서 돌린 **바뀐 영역 시험** 결과(`node tools/test.mjs` 마지막 줄 — 통과·실패 수)를 PR 설명에 적습니다. GitHub 자동 검사는 쓰지 않습니다(2026-12-08 담당자 결정 — 결제 없이 씀, PR을 열어도 자동으로 돌지 않음).
6. 담당자(또는 담당자가 정한 검토자)가 확인한 뒤 main에 합칩니다.

## 지킬 것

- **main에 바로 올리지 않습니다.** 무료 요금제라 GitHub가 강제로 막지는 못하고, 올리기 전 검사와 이 규칙으로 막습니다. 실수로 올렸으면 담당자에게 알리고 되돌립니다.
- **플러그인 버전(`.claude-plugin/plugin.json`·`marketplace.json`)은 합치는 사람이 올립니다.** 브랜치에서 올리면 서로 겹칩니다. 스킬을 고친 경우 스킬 `version`은 고친 사람이 올립니다(`CLAUDE.md` 1번).
- **공개 배포(`paxis release export` → 공개 저장소 `kongsima/paxis`)는 담당자만** 합니다. 대외비 이름 목록(`config/confidential-names.local.txt`)이 담당자 PC에만 있어, 다른 PC에서는 공개 전 대외비 검사가 빠지기 때문입니다.
- 고객 자료·실명·비밀 값을 저장소에 넣지 않습니다.
- 전체 시험(`node tools/test.mjs --all --final`, 약 50분)은 담당자가 요청할 때만 돌립니다.

## 담당자 PC만

- 합친 main을 올리는 PC에서만: `git config paxis.mainpush allow`(올리기 전 검사가 main 올리기를 허용).
- 팀원을 더 초대하면 작업 조직의 기본 권한(쓰기) 때문에 그 사람도 이 원본을 고칠 수 있게 됩니다. 프로젝트만 맡길 사람이 생기면 원본을 시스템 전용 조직으로 옮기는 것을 다시 정합니다.
