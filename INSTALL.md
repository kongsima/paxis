# P.AXIS 설치 안내 — 시스템을 함께 고치는 팀원용

이 문서는 P.AXIS 시스템(스킬·도구) 원본 저장소 **`pulip-axis-work/p.axis`**(비공개)를 받아 자기 PC에서 쓰고 고치기까지의 설치 순서입니다. Windows PC 기준이고, 처음 한 번만 하면 됩니다. 설치가 끝나면 고치는 순서는 [CONTRIBUTING.md](CONTRIBUTING.md)를 따릅니다.

> 프로젝트 작업만 하는 팀원(시스템은 고치지 않음)은 이 문서 대신 팀데스크 「내 PC에서 만들기」의 **「P.AXIS 설치·업데이트 한 줄 복사」**를 Windows PowerShell에 붙여 넣습니다(공개 저장소 `kongsima/paxis`의 `install/setup.ps1` — GitHub 로그인·git 작성자를 묻지 않고, 처음이면 설치·이미 있으면 업데이트, 점검을 통과해야 「설치가 끝났습니다」). 새 버전이 나와도 같은 한 줄입니다.
>
> ```powershell
> irm https://raw.githubusercontent.com/kongsima/paxis/main/install/setup.ps1 | iex
> ```

## 0. 준비물

| 준비물 | 확인 명령 | 없을 때(PowerShell) |
| --- | --- | --- |
| Git | `git --version` | `winget install --id Git.Git -e` |
| Node.js 18 이상(LTS) | `node --version` | `winget install --id OpenJS.NodeJS.LTS -e` |
| GitHub CLI | `gh --version` | `winget install --id GitHub.cli -e` |
| Claude 데스크톱 앱(Code 탭) 또는 Claude Code | — | https://claude.ai/download |

설치한 뒤에는 PowerShell 창을 닫고 새로 엽니다(새 프로그램 경로를 읽게).

## 1. GitHub 계정 준비

1. GitHub 계정에 **2단계 인증**을 켭니다: GitHub → Settings → Password and authentication. 작업 조직에서 필수로 켜게 되면, 꺼져 있는 사람은 조직에서 빠집니다.
2. 메일로 온 **작업 조직 `pulip-axis-work` 초대**를 수락합니다. 메일이 없으면 https://github.com/pulip-axis-work 에 들어가 수락합니다.

## 2. GitHub 로그인

```powershell
gh auth login --web
gh auth setup-git
```

- 첫 줄은 브라우저를 열어 로그인합니다. 묻는 것은 `GitHub.com` · `HTTPS` · `Login with a web browser`를 고릅니다.
- 둘째 줄은 git이 이 로그인을 쓰게 합니다(비밀번호를 따로 넣지 않음).
- 확인: `gh auth status`에 내 아이디가 보이면 됩니다.

## 3. 원본 받아 오기

```powershell
gh repo clone pulip-axis-work/p.axis C:\P.AXIS\agency-library
```

`C:\P.AXIS\agency-library`가 이미 있으면 그 폴더를 지우거나 이름을 바꾼 뒤 받습니다.

## 4. 설치 스크립트 실행

```powershell
powershell -ExecutionPolicy Bypass -File C:\P.AXIS\agency-library\install\setup.ps1 -Repo pulip-axis-work/p.axis
```

이 스크립트가 차례로 합니다: ① 준비물 확인 ② GitHub 로그인 확인 ③ git 작성자 이름·메일 ④ P.AXIS 플러그인 설치·업데이트 ⑤ 도구 패키지 설치와 상태 점검.

- **git 작성자 이름**을 물으면 팀 기록에 쓸 이름을 넣습니다(실명이 아니어도 됩니다). 이 이름이 커밋에 남습니다.
- 원본이 비공개라 **플러그인 등록이 실패**하면 받아 온 폴더로 등록합니다:
  ```powershell
  claude plugin marketplace add C:\P.AXIS\agency-library
  claude plugin install paxis@paxis
  ```
- 끝나면 **Claude 앱을 다시 시작**합니다(새 플러그인을 읽게).

## 5. 상태 점검과 올리기 전 검사 연결

```powershell
node C:\P.AXIS\agency-library\tools\doctor.mjs --fix
```

마지막 줄이 `✔ 이상 없음`이고, 목록에 **`✔ 올리기 전 검사 — 연결됨`**이 보이면 설치 끝입니다. 올리기 전 검사는 main에 바로 올리는 것을 막고, 구문이 깨진 도구를 올리지 않게 합니다.

`✖`가 남으면 그 줄의 「고치는 법」을 따라 하고, 그래도 남으면 출력 전체를 담당자에게 보냅니다.

## 6. 처음 확인 — 브랜치 하나 올려 보기(선택)

규칙대로 올라가는지 한 번 해 봅니다. 고친 내용 없이 브랜치만 올렸다가 지웁니다.

```powershell
cd C:\P.AXIS\agency-library
git switch -c try/설치-확인
git push -u origin try/설치-확인
git switch main
git push origin --delete try/설치-확인
git branch -D try/설치-확인
```

`git push origin main`처럼 main에 바로 올리면 `✖ main에 바로 올리지 않습니다`가 나와야 정상입니다.

## 7. 최신으로 맞추기(평소)

```powershell
cd C:\P.AXIS\agency-library
git switch main
git pull
node tools\doctor.mjs
```

플러그인 버전이 오르면 Claude 앱에서 플러그인을 업데이트하거나, 4번 설치 스크립트를 다시 실행합니다.

## 막히면

| 증상 | 해결 |
| --- | --- |
| `gh repo clone`이 「찾을 수 없음」 | 1-2번 초대를 아직 수락하지 않았거나, 다른 GitHub 계정으로 로그인함 — `gh auth status` 확인 |
| `git push`가 비밀번호를 물음 | `gh auth setup-git`을 다시 실행 |
| 설치 스크립트가 실행되지 않음(보안 정책) | 명령 앞의 `-ExecutionPolicy Bypass`를 빼지 않았는지 확인 |
| 도구가 「패키지 없음」 | `node C:\P.AXIS\agency-library\tools\doctor.mjs --fix` |
| 그 밖 | `node C:\P.AXIS\agency-library\tools\doctor.mjs` 출력을 담당자에게 보냄 |
