# 방식 E 실행 지시 — 방식 C + 디자인파트장(frontend-design, 옛 이름 달랑무) (2026-11-26 담당자 승인, 평가 5회차)

방식 C(D20) 2부와 같되 **하나만 바꾼다**: 시안을 쓰기 전에 디자인파트장(`frontend-design:frontend-design` 스킬)을 불러 그 지침으로 만들고, 디자인파트장 코딩 규칙 5가지를 지킨다. 무드 보드(1부)는 다시 하지 않는다 — 4회차에서 담당자가 고른 보드를 그대로 쓴다(비교 대상 4회차 C1~C3와 출발점이 같게).

입력: `<작업 폴더>/input/`(4회차와 같은 결증권 브랜드 묶음·기획·고정 답), `<작업 폴더>/boards/<실행>/`(4회차 같은 번호 실행의 고른 보드 M2: `skeleton.json`·`moodboard.png`·`about.md`·뼈대 캡처). 출력: `<작업 폴더>/runs/E<n>/M2/`.

## 순서
1. **디자인파트장 불러오기**: `Skill` 도구로 `frontend-design:frontend-design`을 실행하고 그 지침을 읽는다. 무드 보드·브랜드 묶음을 입력으로 **미적 방향을 한 단락**(`design/direction.md`: 인상·타이포·구성·움직임·피할 흔한 틀)으로 정한다 — 브랜드 규칙(색·글꼴 Pretendard·전문적 어조)과 고른 뼈대의 구조 측정값이 먼저다(디자인파트장 지침이 이것과 부딪치면 브랜드·뼈대를 따르고 적는다).
2. **디자인파트장 코딩 규칙 5가지**:
   - 기존 CSS 네이밍 규칙 따르기 — 이 실행 안에서 한 가지 규칙(예: BEM)으로 통일
   - 불필요한 div 중첩 금지 — 의미 있는 요소(header·nav·main·section·article·figure·ul)로
   - mobile-first — 기본 스타일은 휴대폰, 넓은 화면은 `min-width` 미디어 쿼리
   - 접근성 — `button`·`label`·`alt`·`aria` 빠짐없이
   - 고치기 전 영향 범위 요약 — 수준 비교로 고칠 때마다 `design/critique.md`에 무엇을 바꾸면 어디가 영향받는지 먼저 한 줄
3. 나머지는 방식 C 2부와 같다(`method-c.md` 2부): `skeleton.json` 값을 뼈대로 SCR-01·SCR-03, `design/borrow.md`, `design/assets.yaml`(brand/photos만), 화면 안 「자리」 금지, `design lint --mode pre`, 수준 비교 최대 5회(critique.md 4절), 캡처 `node <저장소>/evals/design/variance/shots.mjs runs/E<n>/M2`.
4. `runs/E<n>/run.json`: `{ method: "E", run, round: 5, phase: 2, recommended: "M2", from_board: "<4회차 실행>/M2", skill: "design@0.10.0 + frontend-design", minutes, critique: [회차별 점수], rules_check: { naming, no_div_nesting, mobile_first, a11y, impact_summary } }`.

## 시간 한도
60분.
