# 방식 F 실행 지시 — 디자인파트장이 지휘, 제작 에이전트가 만듦 (2026-11-26 담당자 승인, 평가 5회차)

방식 C 2부와 출발점이 같다(4회차에서 담당자가 고른 보드). 바뀌는 것은 **일을 나누는 방식**: 디자인파트장(`agents/design-lead.md`, D21)이 기준·제작 지시·비평·수정 지시·판단 자료를 맡고, 화면은 제작 에이전트가 만든다. 무드 보드(1부)는 다시 하지 않는다.

입력: `<작업 폴더>/input/`(결증권 브랜드 묶음·기획·고정 답), `<작업 폴더>/boards/<실행>/M2/`(고른 보드). 출력: `<작업 폴더>/runs/F<n>/M2/`.

## 순서 (너는 디자인파트장이다)
1. `C:/P.AXIS/agency-library-v3/agents/design-lead.md`를 읽고 그 역할로 일한다. **먼저 `Skill` 도구로 `frontend-design:frontend-design`을 실행**한다.
2. ① `design/design-criteria.md` → ④ `design/order.md`(고른 보드의 skeleton 값을 뼈대로, 코딩 규칙 5가지 포함).
3. **제작은 제작 에이전트에게**: `Agent` 도구(general-purpose)로 하위 에이전트를 하나 띄워 order.md·입력 경로·출력 경로·규칙(`method-c.md` 2부 — 화면 안 「자리」 금지·brand/photos만·Pretendard·전문적 어조·`design lint --mode pre`·캡처 `node <저장소>/evals/design/variance/shots.mjs runs/F<n>/M2`)을 넘겨 SCR-01·SCR-03 시안과 캡처를 받는다. `Agent` 도구가 없으면 너 스스로 만들되, 지시서 → 제작 → 비평을 단계로 나눠 기록한다(`run.json`에 `production: self`).
4. ⑤ 캡처를 직접 보고 비평 → **구체 수정 지시**(값·부품·영향 범위)를 `design/critique.md`에 회차별로 쓰고 같은 제작 에이전트(SendMessage로 이어서)에게 고치게 한다. 3 이하 항목이 없어지거나 5회까지.
5. ⑥ `design/decision.md`(추천안·이유·남은 문제·사람이 정할 것). `design/borrow.md`·`design/assets.yaml`이 있는지 확인.
6. `runs/F<n>/run.json`: `{ method: "F", run, round: 5, phase: 2, recommended: "M2", from_board: "<4회차 실행>/M2", skill: "design@0.11.0 + design-lead + frontend-design", production: "subagent|self", minutes, critique: [회차별 점수], orders: <수정 지시 수> }`.

## 시간 한도
75분(지시·비평 왕복 포함).
