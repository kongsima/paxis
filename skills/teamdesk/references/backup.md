# /teamdesk — 3-2. 백업과 되살리기

> /teamdesk 스킬의 참고 문서 — 팀데스크 데이터를 되살려야 할 때 읽는다. 절 번호는 원래 그대로(예약 지시문·다른 스킬이 절 번호로 가리킴). 입구 `skills/teamdesk/SKILL.md`의 「상황별 참고 문서」 표에서 온다(효율화 2단계, 2026-11-27에 줄 그대로 옮김).
> 경로 기준: 이 문서의 스킬·라이브러리 경로(`../../tools/paxis.mjs`·`../../schemas/…`·`references/…` 등)는 이 파일이 아니라 **입구 `skills/teamdesk/SKILL.md`가 있는 스킬 폴더** 기준이다(예: `references/research.md` = `skills/teamdesk/references/research.md`, `../../tools/paxis.mjs` = 라이브러리의 `tools/paxis.mjs`). 프로젝트 산출물 경로(`03-design/…`·`design/…`·`work/…`·`queue/…`)는 프로젝트 폴더 기준이다.

## 3-2. 백업과 되살리기

- `desk sync`는 처리 전에 내려받은 데이터를 `C:/P.AXIS/teamdesk/backup/<날짜-시각>/`으로 복사한다(최근 `backup_keep`개, 기본 60). 자산(캡처·첨부)은 들어가지 않는다.
- **팀데스크 아티팩트를 잃었을 때**(실수로 지움): ① 화면 틀로 새로 게시(`paxis desk --artifact …` → `Artifact` publish, 새 주소, 권한 선언 그대로) ② `sync.yaml`의 `artifact`를 새 주소로 ③ 가장 최근 백업 폴더의 `members`·`posts`·`results` 문서를 `ArtifactData` batch(`op: set`)로 새 팀데스크에 다시 쓴다 — 아직 처리되지 않은 글이 다시 처리 대상이 되고, 처리 결과가 있는 글은 다시 처리되지 않는다 ④ 동기화를 한 번 돌려 현황(`desk`·`projects`·`design`)을 다시 올린다 ⑤ 담당자가 팀원에게 새 주소를 공유(편집자·참여자 권한)하고 메모의 팀데스크 주소를 고친다. 마지막 동기화 뒤에 올라온 글은 되살릴 수 없다고 보고한다.
- 되살리기는 담당자가 요청했을 때만 한다(새 게시·공유는 사람의 확인 뒤).

