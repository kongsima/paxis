# /teamdesk — 팀데스크 저장소 권한(게시할 때 선언)

> /teamdesk 스킬의 참고 문서 — 팀데스크를 다시 게시할 때 읽는다. 절 번호는 원래 그대로(예약 지시문·다른 스킬이 절 번호로 가리킴). 입구 `skills/teamdesk/SKILL.md`의 「상황별 참고 문서」 표에서 온다(효율화 2단계, 2026-11-27에 줄 그대로 옮김).
> 경로 기준: 이 문서의 스킬·라이브러리 경로(`../../tools/paxis.mjs`·`../../schemas/…`·`references/…` 등)는 이 파일이 아니라 **입구 `skills/teamdesk/SKILL.md`가 있는 스킬 폴더** 기준이다(예: `references/research.md` = `skills/teamdesk/references/research.md`, `../../tools/paxis.mjs` = 라이브러리의 `tools/paxis.mjs`). 프로젝트 산출물 경로(`03-design/…`·`design/…`·`work/…`·`queue/…`)는 프로젝트 폴더 기준이다.

## 게시 전에 — 만드는 중인 팀원이 있는지 확인

팀데스크를 다시 게시하면 열려 있는 화면이 모두 새 버전으로 다시 열리고, 그 화면에서 내 Claude로 만들던 기획·문서·버전이 끊긴다(2026-12-08 「16퍼센트쯤 가다가 창 자체가 사라졌어」). 게시 직전에 감시가 받아 둔 자료로 확인한다.

```powershell
node PAXIS desk pending --pulled C:/P.AXIS/teamdesk/sync/watch/pulled --config C:/P.AXIS/teamdesk/sync.yaml --json
```

`making`이 비어 있지 않으면 게시하지 않고 기다린다(누가·무엇·언제 시작했는지 담당자에게 알림). 표시는 15분이 지나면 저절로 빠진다.

## 팀데스크 저장소 권한(게시할 때 선언)

```json
{ "sample": {}, "downloads": true, "desktop": {}, "assets": { "upload": "interact" }, "user": { "scopes": ["profile"] },
  "db": { "rules": [
    { "path": "", "read": "view", "write": "admin" },
    { "path": "posts", "read": "view", "write": "admin" }, { "path": "posts/{self}", "read": "view", "write": "interact" },
    { "path": "members", "read": "view", "write": "admin" }, { "path": "members/{self}", "read": "view", "write": "interact" },
    { "path": "results", "read": "view", "write": "admin" }, { "path": "projects", "read": "view", "write": "admin" },
    { "path": "design", "read": "view", "write": "admin" }, { "path": "desk", "read": "view", "write": "admin" } ] } }
```

- `sample`: 화면 안 「Claude로 만들기·정리」(누른 사람의 사용량 — 2026-11-25 결정). 예전 목록에 빠져 있었지만 게시 때는 늘 선언해 왔음.
- `downloads`(2026-12-04 설계안 2차 4-4): 「HTML 받기」·「원래 파일 받기」. 아티팩트는 `<a download>`가 동작하지 않아 이 권한으로 저장한다(보는 사람이 저장 확인 창에서 확인). 목록은 **통째로** 선언하는 것이라, 하나라도 빼고 게시하면 그 권한이 꺼진다 — 권한을 바꾸지 않는 다시 게시는 `capabilities`를 아예 넘기지 않는다.
- `desktop`(2026-12-08 담당자 지정): 팀데스크를 바탕화면 앱으로 설치했을 때 앱 아이콘을 P.AXIS 로고로 지정한다(`desktop.app.dock.setIcon`). 권한 목록(manifest)은 쓰지 않는다 — 파일·명령 같은 묻는 권한을 쓰지 않음. 아이콘 원본은 `templates/teamdesk/app-icon.png`, 자산 주소는 화면 틀의 `APP_ICON`.

