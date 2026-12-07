# 디자인 편차 평가 세트 (디자인 체계 3판 7-5)

방식 A(기존: 기획에서 바로 시안)와 방식 B(3판: 해석·질문 → 참고 조사 → 방향 → 결함 검사·자기 비평)를 같은 기획으로 3번씩 돌려, **하한선(가장 못한 결과)**을 블라인드로 비교한다. 규칙은 `protocol.md`(실행 전에 고정).

| 파일 | 하는 일 |
|---|---|
| `protocol.md` | 고정 조건·채점 기준·판단 규칙(바꾸면 다시 돈다) |
| `method-a.md` · `method-b.md` | 실행 지시 — A는 0.34.0 지시문 글자 그대로, B는 `/design` 기본 모드 S1~S3 |
| `shots.mjs` | `node shots.mjs <시안 폴더>` — SCR-01·SCR-03을 1440·390으로 캡처 |
| `make-blind.mjs` | `node make-blind.mjs <작업 폴더>` — 무작위 순서 블라인드 채점 화면 + 봉인된 짝 정보 |
| `tally.mjs` | `node tally.mjs <작업 폴더>` — 방식별 최저값·판단 → `results.md`(점수만) |

## 순서
1. **고정 답 확정**: 작업 폴더 `input/answers.yaml`의 `[담당자 확인 필요]` 칸(원하는 인상·피할 인상)을 담당자가 정하고 `status: fixed`로.
2. **실행 6번**: A1~A3, B1~B3 — **실행마다 새 세션**(앞 실행 기억 없음). 결과는 `runs/<실행>/`, 기록은 `run.json`.
3. **캡처**: A는 `runs/A<n>`, B는 `runs/B<n>/<방향>`마다 `shots.mjs`.
4. **블라인드 화면**: `make-blind.mjs` → `blind/blind.html`을 담당자가 혼자 채점 → `scores.json`을 `blind/`에. `sealed/key.json`은 채점이 끝날 때까지 열지 않는다.
5. **합산**: `tally.mjs` → `results.md`. 판단 규칙(protocol 7절)이 자동으로 적힌다.
6. **수정 과제**(protocol 5절): 방식마다 대표 실행 1개에 같은 수정 하나 → 수정 회차·시간·좋은 부분 훼손을 `results.md`에 덧붙임.
7. 과정(질문·참고 조사·비평)은 채점 뒤 공개.

## 작업 폴더
고객 기획·시안·캡처는 저장소 밖 작업 폴더(예: `C:/P.AXIS/eval-workspace/variance-1/`)에만 둔다. 저장소에는 규칙·도구·점수(`results.md`)만.
