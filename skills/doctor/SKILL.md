---
name: doctor
description: P.AXIS 설치·상태 점검 — 이 PC에서 P.AXIS가 제대로 도는지(Node·Git·GitHub 로그인·git 작성자·플러그인 버전·도구 패키지·작업 기록 훅·Claude 명령줄)를 실제로 돌려 보고, 고칠 수 있는 것(도구 패키지)은 고친다. "P.AXIS 상태 점검", "paxis doctor", "설치 확인", "P.AXIS가 안 돼", "도구가 안 떠", "작업 기록이 안 남아", 플러그인 설치·업데이트 직후에 사용한다.
version: 0.1.0
---

# /doctor — P.AXIS 상태 점검

## 하는 일

1. 이 스킬 폴더의 `../../tools/doctor.mjs`를 **절대경로로 바꿔** 실행한다: `node <절대경로>/tools/doctor.mjs`
   - 이 점검은 외부 패키지 없이 돈다(도구 패키지가 빠져 `paxis.mjs`가 안 뜰 때도 동작).
2. ✖가 있으면 사용자에게 무엇이 문제인지 한국어로 짧게 알리고, **도구 패키지**처럼 도구가 고칠 수 있는 것은 사용자에게 알린 뒤 `--fix`로 다시 실행한다(`npm ci`로 패키지를 받음 — 몇 분 걸릴 수 있음).
3. Git·Node.js·GitHub CLI 설치, GitHub 로그인(`gh auth login --web`), git 작성자 이름·메일처럼 **사람이 해야 하는 것**은 고치는 법(점검 결과의 “고치는 법” 줄)을 그대로 안내한다. 로그인·비밀번호 입력을 Claude가 대신하지 않는다.
4. 플러그인 버전이 다르면(△) Claude 앱에서 `/plugin update paxis@paxis` 뒤 앱을 다시 시작하라고 안내한다.
5. 고친 뒤 다시 실행해 ✔ 이상 없음을 확인하고 결과를 보고한다.
6. 디자인 체계 3판 도구(작업 PC): `claude mcp list`에 **awwwards**(`npx -y awwwards-mcp@1.22.0`)가 있는지, `~/.claude/skills/dimensional-drawing/SKILL.md`가 있는지 확인한다. 없으면 설치 명령을 안내한다 — MCP: `claude mcp add --scope user awwwards -- npx -y awwwards-mcp@1.22.0`(첫 실행 때 색인을 만드는 데 시간이 걸림), 도면 스킬: `git clone --depth 1 https://github.com/enesozturk/dimensional-drawing` 뒤 `skills/dimensional-drawing`을 `~/.claude/skills/`로 복사. 설치는 사용자 확인 뒤.

## 처음 설치하는 팀원

담당자(또는 운영자)가 준 한 줄을 PowerShell에 붙여 넣으면 설치부터 점검까지 한다:

```powershell
irm https://raw.githubusercontent.com/<저장소>/main/install/setup.ps1 | iex
```

## 하지 않는 것

- 비밀번호·토큰을 묻거나 출력하지 않는다. GitHub 로그인은 브라우저에서 사람이 한다.
- 점검 결과에 없는 설정(전역 설정 파일·권한)을 바꾸지 않는다.
