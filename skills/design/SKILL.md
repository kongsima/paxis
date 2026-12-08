---
name: design
description: P.AXIS 3단계 공용 명령. 승인된 기획 버전에서 디자인 입력을 채우고, 서로 다른 방향 후보 2~3개를 미리보기로 비교해 AD가 고른 방향을 승인 방향(direction.yaml)으로 고정한 뒤, 디자인 토큰(DTCG)·컴포넌트·핵심 화면 시안·DESIGN.md·스타일 가이드(HTML, 선택: Figma)를 만들고, 기본 품질·일관성·완성도 검수까지 남겨 승인 묶음 초안을 만든다. P.AXIS 프로젝트 폴더에서 "디자인", "시안", "방향", "토큰", "스타일 가이드", "DESIGN.md", "디자인 검수", "/design"을 요청받으면 사용한다. 기본 모드 프로젝트(디자인 체계 3판, 2026-11-25)는 팀데스크 단계 버전 위에서 해석·질문·시각 결정 카드 → 참고 조사(Awwwards MCP, 세 갈래) → 시안 3종(출발점이 다른 콘텐츠 흐름·참고 질서·사용자 장면 — 흑백 스케치를 사람이 확인한 뒤 따로 제작, design distinct로 나란히) → 디자인 리드가 팀데스크에서 고름 → 고른 시안 다듬기(디자인파트장 paxis:design-lead 에이전트가 디자인 기준·출발점 표·제작 지시·비평·판단 자료를 맡고, 세 시안 제작에는 손대지 않음)(design lint·자기 비평 최대 5회 뒤 이미지 제출, 레퍼런스 3장) → 의견 → 다시 만들기 → 기준 시안·기준 묶음(토큰·컴포넌트 사용 지침·스타일 가이드·도면·장면표) → 나머지 화면 → 디자인 확정(최종 인계 manifest)으로 진행한다. 운영용 모션·WebGL 구현은 /dev로 넘긴다. 팀원이 자기 PC에서 만든 디자인 결과를 팀데스크에 버전으로 올릴 때(「제출해 줘」·「paxis submit」 — 제작 프롬프트 prompt.yaml과 함께)도 이 스킬의 references/submit.md를 쓰고, 팀원이 자기 PC에서 대기열 없이 바로 만들 때(「/design 내 작업」·팀데스크 「내 PC에서 만들기」)는 references/mine.md를 쓴다.
version: 0.21.6
---

# /design — 디자인 (P.AXIS 3단계)

<!-- pc-only: 작업별 필수 읽기 표(작업 PC의 모드 확인·대기열 작업 기준) | app: 앱 스킬 입구 SKILL.md의 「참고 문서 — 이 순서로 읽는다」 표를 따릅니다 -->
이 파일은 **입구**다. 아래 표에서 모드와 작업에 맞는 참고 문서를 **Read 도구로 먼저 읽고** 그 절차를 따른다(효율화 2단계 2026-11-27 — 예전에는 모든 절차가 이 한 파일에 있어 부를 때마다 약 3만 토큰을 읽었다).
- 표에 적힌 파일을 읽지 않고 그 단계를 진행하지 않는다. **파일이 없거나 읽을 수 없으면 멈추고** 「디자인 스킬 참고 문서 없음: <파일>」로 보고한다(대기열 작업이면 `node PAXIS queue held <키> --reason "디자인 스킬 참고 문서 없음: <파일>"`).
- 단계를 넘어갈 때(예: S3-3에서 고른 뒤 S3-4로) 그 단계의 파일을 읽었는지 확인하고 넘어간다. 아래 공통 원칙(디렉팅 원칙·기준 적용 순서·외부 도구 규칙)은 모든 작업에 적용된다.

## 필수 읽기 표

기본 모드는 어느 작업이든 **`references/basic-common.md`를 가장 먼저** 읽고, 표의 나머지 파일을 적힌 순서대로 읽는다(대기열·예약 동기화를 거쳐 와도 같음).

모드: `node PAXIS mode` → `basic`(기본 모드) 또는 `precise`(정밀 모드, 칸 없음도 정밀).

| 모드 | 작업 | 반드시 먼저 읽을 파일(이 순서로) |
|---|---|---|
| 기본 | 모든 기본 모드 작업 | `references/basic-common.md` (개요·S0 대기열·S7·하지 않는 것) |
| 기본 | `stage_design` 새 디자인 | `references/basic-common.md` → `references/basic-new-design.md`(S1~S3-3) → 시안을 만들 때 `references/basic-production.md`(S3-2·S3-4 규칙) |
| 기본 | `stage_design` S1 질문 답 뒤 재개(`step: interpreting`, `answers`에 `S1-` 답 있음 — 다시 묻지 않고 S2부터) | `references/basic-common.md` → `references/basic-new-design.md`(S1의 「답을 받고 다시 집었을 때」 → S2~S3-1) → `references/research.md` |
| 기본 | `stage_design` 시안 3종 답 뒤 재개(`distinct.pick` 있음 — S3-4 다듬기) | `references/basic-common.md` → `references/basic-production.md` (+ 참고 질서를 골랐으면 `references/research.md` 6절 — skeleton.json) |
| 기본 | `stage_design` 「셋 다 아니에요」(`none`)·스케치 「겹쳐요」 뒤 다시 | `references/basic-common.md` → `references/basic-new-design.md`(S3-1부터) |
| 기본 | `stage_design` + `redo`(「이 방향이 아니에요」) | 위와 같고 + `references/basic-revise.md`(S4-1) |
| 기본 | `stage_design_revise` 의견 반영 | `references/basic-common.md` → `references/basic-revise.md`(S4) → `references/basic-production.md` |
| 기본 | `stage_design_base` 기준 묶음 | `references/basic-common.md` → `references/basic-bundle-next.md`(S5) |
| 기본 | `stage_design_next` 나머지 화면 | `references/basic-common.md` → `references/basic-bundle-next.md`(S6) → `references/basic-production.md` |
| 기본 | **내 PC에서 「내 작업」 모드로 만들기**(`/design 내 작업 <프로젝트>`·팀데스크 「내 PC에서 만들기」 시작 키트 — make-together 5, 대기열 작업이 아님: 해석·질문·참고 조사·시안 3종·디자인파트장·lint·자기 비평을 그 자리에서, 끝에 prompt.yaml 초안·제출) | `references/basic-common.md` → `references/mine.md` → 단계마다 mine.md가 가리키는 문서(`references/basic-new-design.md`·`references/research.md`·`references/basic-production.md`·`references/critique.md`·`references/submit.md`) |
| 기본 | **내 PC에서 만든 결과 제출**(「제출해 줘」·`paxis submit` — make-together 1A·1B, 대기열 작업이 아님) | `references/basic-common.md` → `references/submit.md` |
| 기본 | **내 PC에서 의견으로 고치기**(팀데스크 「이 의견으로 수정」 → 「내 PC에서 고치기」(옛 이름 「나도 고칠게요」), `paxis revise prompt` → `submit --revise-of`, 합본 — make-together 2, 대기열 작업이 아님) | `references/basic-common.md` → `references/basic-revise.md`(S4-2) → `references/basic-production.md`(고치는 규칙) → `references/submit.md`(5절) |
| 정밀 | `/design` 단계 실행(입력·방향·승인 방향·토큰·시안·스타일 가이드·검수·마무리) | `references/precise-mode.md` |
| 정밀 | 2절 방향 비교 전(참고 조사) · 5절 시안 뒤(자기 비평·레퍼런스 세 장) | `references/research.md` · `references/critique.md` — 정밀 모드에도 똑같이 적용(아래 「두 모드 공통 의무」) |
| 둘 다 | 참고 조사·자기 비평·장면 고르기 | 기본 모드는 절차가 가리킬 때, 장면 고르기·출처 지도는 두 모드 모두 `references/research.md`·`references/critique.md`·`references/sources.md`·`references/scenes.md` |

디자인파트장(`paxis:design-lead`)을 부를 때는 그 작업의 파일 목록도 함께 넘긴다.
<!-- /pc-only -->

**두 모드 공통 의무**: 정밀 모드에도 「참고 조사」(`references/research.md`)·「자기 비평」(`references/critique.md`)·레퍼런스 세 장 제시는 기본 모드와 똑같이 적용한다(원래 기본 모드 절에 있던 문장 — 효율화 2단계 Codex 검토 F1로 입구에 둠).

## 디렉팅 원칙 (모든 절에 적용)

정형화하는 것은 **디자인의 정답이 아니라 과정**이다: 의견 수집 → 해석 → 선택·결정 → 작업 요청 → 결과 검증.

- 목적과 필수 조건을 충족하면서, **열린 영역에서는 프로젝트에 맞는 표현을 적극적으로 탐색**한다(레이아웃·타이포·이미지·모션·3D).
- **사람은 어떤 인상을 원하는지 판단하고, Claude는 그것을 만들 수단을 먼저 제안한다.** 사람에게 디자인 용어나 YAML 작성을 요구하지 않는다. 형식이 갖춰진 기록과 의도를 정확히 이해한 것은 따로 확인한다(아래 「해석 되짚기」).
- 사실·확정 요구사항·아이디어·AI의 가정을 구분한다. 영향이 큰 가정은 질문이나 결정으로 넘긴다(`assumptions`).
- 참고 자료는 “이 스타일로”가 아니라 **읽는 방법**으로 쓴다: 자유도(충실·재해석·자유 — 사람이 결정), 가져올 것·가져오지 않을 것·유지·재해석·비교 장면.
- 방향 비교는 색 교체가 아니라 정보 구성과 표현 방식의 차이로 만든다. 토큰을 모두 확정하기 전에 실제 콘텐츠로 대표 장면을 만들어 본다.
- 문제가 생기면 기법 전체를 금지하지 않고 **기법·강도·배치·구현 중 무엇이 문제인지** 가려 그 부분을 고친다. 한 프로젝트의 실패는 맥락이 있는 사례로 남긴다.
- 검수는 **필수 결함 / 승인 의도 이탈 / 선택적 제안 / 확인 못함**으로 나눈다. 새롭거나 낯설다는 이유만으로 문제로 보지 않고, 창의적이라는 이유로 필수 조건을 건너뛰지 않는다.
- 승인된 표현은 보존한다. 더 좋은 대안은 `suggestion`으로 남겨 다음 변경 회차에 모은다(현재 실행에서 승인 기준을 조용히 바꾸지 않음).
- 작업 권한과 산출물 승인은 별개다. 기존 승인의 유효성·재승인 필요 여부는 도구의 지문 검사(`approval recheck`)가 판정한다.
- 완료 보고에는 실제 확인한 화면·동작·검증 결과와 남은 항목을 적는다.

## 기준 적용 순서 (모든 절에 적용)

1. 프로젝트 필수 기준·KRDS·브랜드 요구(요구사항·`profiles/krds`)
2. 승인된 디자인 방향(`03-design/direction.yaml`)
3. 프로젝트 토큰·컴포넌트(`tokens/`, `03-design/components.yaml`)
4. 화면별 구성 규칙
5. 외부 스타일 참고·도구 제안

뒤의 것이 앞의 것을 덮어쓰지 못한다. 화면별 예외는 `tokens/exceptions.yaml`에 이유와 함께 적고 승인받는다. 형식: `exceptions:` 아래 항목마다 `value`(예: `600px`, `#e0262f`)와 `reason`. **`file`을 붙이면 그 값만이 아니라 그 파일 전체가 검사에서 빠지므로**, 값 예외에는 `file`을 쓰지 않는다(파일 통째 제외는 외부 라이브러리 CSS 같은 경우만). 외부 자료의 절대 규칙(“○○ 금지”)은 그대로 가져오지 않고 “이 프로젝트에 필요한가?”라는 판단 질문으로 바꾼다.

## 기록 규칙

<!-- pc-only: 지시·결정 기록 명령과 디자인 도출 기록(lineage) | app: 사람의 말을 어떻게 읽었는지·고른 것·버린 대안과 이유는 prompt.yaml의 text에 정제해 남깁니다 -->
`/rfp-analysis`의 「기록 규칙」과 같다(지시 원문 `run note`, 반영 결과 `instruction result`, 실행자 판단 `decision add`, 사람의 답이 없으면 지어내지 않음). AD의 방향 선택·시안 피드백은 모두 지시 원문으로 남긴다.

**디자인 도출 기록**(이 디자인이 어떤 말에서 어떤 해석을 거쳐 나왔는지 — 다음 디벨롭의 출발점, `/pt` 디자인 도출 과정 발표):
- 3단계 실행을 시작할 때 도구가 그때의 브리프 해석(감성어·참고 역할·제안·가정·열린 영역)을 **전달본**(`run.context`)으로 남긴다 — 브리프를 먼저 채우고 실행을 시작한다.
- 방향 후보·표현 비교·승인 방향 규칙에 **어디서 나왔는지** `from: [INS-…, REF-…, PRN-…, DEC-…]`을 적는다(고른 방향·고른 표현에 없으면 `design check`가 경고).
- `direction.yaml`·`directions.yaml` 등 **고객이 볼 수 있는 자유 문장**(`why`·`rule`·`reason`·`leads_with`·`structure`·`solves` 등)에는 지시·결정 번호(INS-…·DEC-…·CR-…·REF-… 등)를 적지 말고 **`from:` 칸에만** 적는다 — 고객용 발표는 문장 속 번호를 자동으로 걷어내지만, 걷어낸 뒤 문장이 어색해지고 남으면 생성이 막힌다.
- 팀원의 말을 처리할 때 **어떻게 읽었는지** 한 줄을 남긴다: `instruction result <INS> --result … --outcome "…" --reading "‘과하지 않게’는 장식을 줄이라는 뜻으로 읽었다"`.
- 시작할 때 `03-design/lineage.yaml`(이전 도출 기록)이 있으면 먼저 읽는다 — 확정된 해석·버린 대안과 이유·열린 영역·남은 가정을 이어받고, 이미 확정된 해석을 처음부터 다시 하지 않는다.
- 고객에게 과정을 보일 지시는 `instruction share <INS> --public "정제된 표기" --by <이름>`.
<!-- /pc-only -->

## 외부 도구 규칙

<!-- pc-only: 초안 생성·읽기 전용 검토·결과물 직접 고치기 도구의 기록 방법(run output·qa add·run start) -->
- **초안 생성**(예: 디자인 가이드 초안 생성 스킬): 결과는 `03-design/drafts/`에 두고 `run output`으로 등록한다. AD가 고르고 고치기 전까지 **원본이 아니다** — 원본은 `direction.yaml`·토큰·`components.yaml`. 초안의 “페이지별 덮어쓰기” 같은 규칙은 기준 적용 순서와 예외 규칙으로 바꿔 옮긴다.
- **읽기 전용 검토**(예: 디자인 비평·접근성 감사 명령): 결과는 `qa add --source "<도구 이름>"`로 남긴다. 도구 의견은 문제(`fail`, 근거 있음) 또는 제안(`suggestion`)이며, 디자인 완성도의 통과 판정은 사람만 한다(도구가 막음).
- **결과물을 직접 고치는 기능**은 이 명령의 갱신 실행(`run start --mode revise`) 안에서만 쓴다. 승인·격리를 건너뛰거나 기록 없이 파일을 바꾸는 실시간 편집 경로는 쓰지 않는다.
<!-- /pc-only -->
- 외부 사이트·이미지·프롬프트는 브리프 `references`에 출처·확인일·라이선스와 함께 적고, 참고 해석(자유도·가져올 것·가져오지 않을 것)을 붙여 쓴다. 원본 파일·캡처는 라이선스가 허락할 때만 저장소에 넣는다. (`../../references/design-directions/` 방향 카드는 선택 — 여러 프로젝트에서 반복해 쓸 때만)
- 참고 사이트·표현 재료·기능 UI 기반은 **역할별 지도** `references/sources.md`(무료 여부·재사용 조건, 확인일 포함)에서 고른다. 유료(Pro) 항목은 쓰지 않는다. 쓰기 직전에 라이선스 원문을 다시 확인한다.

