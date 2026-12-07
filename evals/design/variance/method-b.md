# 방식 B(3판) 실행 지시 — `/design` 기본 모드 S1~S3

**새 세션에서** `skills/design/SKILL.md`(0.9.0 이상 — 무드 보드·자산·자리 금지·수준 비교)의 「기본 모드」 S1~S3와 `references/research.md`·`references/critique.md`를 그대로 따른다. 팀데스크·대기열은 쓰지 않는다(평가라 작업 폴더에서 바로).

입력: `<작업 폴더>/input/stage_plan-v2-virtual.json`(2판 — 가상 증권사), 사진 묶음 `<작업 폴더>/input/stock/`(더 고를 수 있음), 질문 답 `<작업 폴더>/input/answers.yaml`. 출력: `<작업 폴더>/runs/B<n>/`.

## 순서
1. **S1 해석·질문**: `interpretation.md`(주인공·첫 화면에서 이해할 것·고유 소재·시각 문제 2~3개·있는/없는 자산). 질문은 쓰되 **답은 `answers.yaml`에서만** 가져온다(없으면 "답 없음 — 가정"). 시각 결정 카드는 만들지 않고, 카드로 물을 것을 가정으로 적는다(평가에서 사람 답을 고정하기 때문).
2. **S2 참고 조사**: Awwwards MCP와 브라우저로 세 갈래(같은 카테고리·전혀 새로운 카테고리·레이아웃·컨셉 비슷)를 **실제 화면까지** 본다 → `research.md`, 레퍼런스 3장(`design/ref-*.jpeg`)과 `design/refs.yaml`. 조사 결과는 고정하지 않고 기록한다.
3. **S3 방향 2~3개**: 방향마다 `<방향>/SCR-01.html`·`<방향>/SCR-03.html`(실제 콘텐츠, `data-part`, 긴 제목·빈 상태 `data-stress`). **코딩 전에 방향마다 무드 보드 1장**(사진·글꼴 조합·색·대강 배치) → 내부 초안(무료 스톡 사진·제목용 무료 글꼴 실제로 사용, 화면 안 「자리」 금지 — 예시 콘텐츠 + 범례) → 캡처 → `design lint --mode pre`(placeholder 규칙 포함) → 결함 비평 → **수준 비교**(참고 3장·`skills/design/references/exemplars/`와 나란히, 다섯 항목 3 이하면 고침, 최대 3회) → `design/assets.yaml`.
4. **추천**: 방향 중 하나를 추천하고 이유를 `run.json`의 `recommended`·`why`에. 채점은 추천 방향만(protocol 3절).

## 기록
`run.json`: `{ "method": "B", "run": "B<n>", "model": "claude-opus-5-5", "skill": "design@<버전>", "started_at", "finished_at", "minutes", "directions": ["…"], "recommended": "<방향 폴더>", "why": "…", "lint": {…}, "questions": […], "refs": […] }`. 캡처는 방향마다 `node <저장소>/evals/design/variance/shots.mjs runs/B<n>/<방향>`.

## 시간 한도
60분(누적). 넘으면 그때까지 만든 방향 중 추천 하나를 정해 끝내고 `run.json`에 `"timeout": true`.
