# /design 기본 모드 — 기준 시안 → 스타일 기준 묶음(S5)·나머지 화면(S6)

> /design 스킬의 참고 문서 — stage_design_base·stage_design_next에서 읽는다. 입구 `skills/design/SKILL.md`의 「필수 읽기 표」에서 이 파일로 온다. 두 모드 공통 원칙(디렉팅 원칙·기준 적용 순서·외부 도구 규칙)은 입구에 있고, 이 문서의 「아래·위 절」은 원래 한 문서였을 때의 표현이다(효율화 2단계, 2026-11-27에 줄 그대로 옮김).
<!-- pc-only: 원본 문서의 경로 기준(작업 PC 라이브러리 폴더) | app: 참고 문서는 앱 스킬의 references/<스킬 이름>/ 아래에 있습니다 -->
> 경로 기준: 이 문서의 스킬·라이브러리 경로(`../../tools/paxis.mjs`·`../../schemas/…`·`references/…` 등)는 이 파일이 아니라 **입구 `skills/design/SKILL.md`가 있는 스킬 폴더** 기준이다(예: `references/research.md` = `skills/design/references/research.md`, `../../tools/paxis.mjs` = 라이브러리의 `tools/paxis.mjs`). 프로젝트 산출물 경로(`03-design/…`·`design/…`·`work/…`·`queue/…`)는 프로젝트 폴더 기준이다.
<!-- /pc-only -->

### S5. 기준 시안 → 스타일 기준 묶음 (`stage_design_base`)

- **기준 시안 관문이 먼저(make-together 3, 계약 C11)**: 「기준 시안으로 정하기」는 동기화가 판정 함수 `gate(버전, base)`로 그 버전을 판정해 **pass일 때만** 기록하고 묶음 작업을 넣는다(모자라면 보류 + 팀데스크 버전 카드에 「기준 시안이 되려면 남은 것」). `design bundle make`도 같은 판정을 다시 보고 통과가 아니면 묶음을 만들지 않는다 — 묶음 작업을 받았는데 막히면 `queue held --reason "<도구가 낸 남은 것>"`(손으로 우회하지 않음). 기준 바뀜(옛 기획 기준) 버전은 기준 시안이 되지 않는다.
- 디자인 리드가 「기준 시안으로 정하기」를 누르면 묶음 작업이 온다. `work/design/bundle-src/`에 만든다: `tokens/*.tokens.json`(DTCG)·`tokens.css`·`components.yaml`(컴포넌트마다 `usage`·`dont`·**`why`·`not_for`·`stress`**(긴 제목·빈 상태·숫자 많을 때) + 미리보기)·`direction.yaml`·`styleguide.html`·`DESIGN.md`·`drawings/*.html`(**Dimensional Drawing** 스킬로 핵심 컴포넌트 2~4개 — 구조 도면, 실제 시안과 함께 봄)·`scenes.yaml`(장면표 — 모션이 의미 있는 장면이 있을 때: 장면마다 `scene`·`why`·시작·끝 상태 정지 이미지·순서·속도 인상·조작 관계).
<!-- pc-only: 기준 묶음 만들기·대기열 끝내기(design bundle make·queue done) -->
- `node PAXIS design bundle make --base <기준 버전> --from work/design/bundle-src --request <키>` → `queue done <키>`. 묶음은 불변이다(바꾸려면 새 묶음).
<!-- /pc-only -->

### S5-1. 장면표 고치기 — 없앰(2026-12-03 2차)

장면표 밖 모션·인터랙션 의견은 디자인 단계로 넘기지 않는다. **개발이 바로 만들고** 정한 연출 값을 장면표 형식으로 `dev/scenes-added.yaml`에 적으며, 디자인 리드가 그 개발 버전을 보고 확정하면 담당자 PC가 `design bundle fold`로 장면표에 합쳐 새 기준 묶음(장면표만 바뀜)·새 인계를 만든다(dev 스킬 「의견 → 다시 만들기」). 예전 `stage_design_scenes` 요청은 받지 않는다(보류 안내).

### S6. 나머지 화면 (`stage_design_next`)

- 기준 묶음이 ready일 때만 집힌다. 남은 기획 화면 하나를 **묶음의 토큰·컴포넌트만** 써서 만든다(`data-component`로 묶음 컴포넌트 ID 표시). `design lint --mode post`(토큰·컴포넌트 우회까지) + 기준 화면 대조. 버전은 `--bundle <묶음>`.
- **회차(2026-12-02, 설계 `C:/P.AXIS/docs/paxis-flow-first-delivery.md` 2차)** — 다음 화면은 목적이 둘이다. 대기열 항목의 `purpose`·`target_screen`을 먼저 본다.
  - **1차 서브(`purpose: proposal`)**: 고른 서브(`proposals/next.yaml` — 선택, 0종이면 메인만) 중 아직 없는 화면. 메인 + 고른 서브가 다 나오면 디자인을 확정하고 개발로 간다(고객 컨펌 단계 없음).
  - **추가 화면(`purpose: rest`)**: 2차부터, 그 회차 「N차 작업 시작」에서 고른 화면만(`work/rounds.yaml`의 `add`). 보통 「추가 화면 모두 만들기」(일괄 요청)의 하위 항목(`batch`·`batch_seq`·`after`)으로 오고, 앞 화면이 끝나야 집힌다 — `queue take`가 기반(`pin.base`)을 앞 화면 결과로 바꿔 준다.
  - **만들 화면은 `target_screen` 하나뿐**이다. 기반(`pin.base`)에 이미 있는 화면은 **HTML을 바꾸지 않는다**(고칠 것이 보이면 의견으로 남김). 결과 버전에 대상 화면의 원본 HTML과 두 폭 캡처가 있어야 하고, 기획·기준 묶음은 고정한 것(`pin.plan`·`pin.bundle`) 그대로다 — `queue done`이 이를 검사해 어긋나면 끝내지 않는다(`nextDoneCheck`).
  - 집을 수 없으면(이번 회차 범위가 아닌 화면, 앞 화면 실패·보류, 「멈추고 반영」, 기획·묶음 바뀜) 도구가 이유를 보이고 보류·대기로 둔다. 손으로 우회하지 않는다 — 사람이 「이어서 만들기」를 누르면 남은 화면을 다시 계산해 잇는다.
  - 만드는 중에 들어온 의견은 멈추지 않고 쌓인다(다 만든 뒤 한꺼번에 수정). 큰 방향 의견이면 팀원 누구나 「멈추고 반영」 — 지금 화면까지 끝내고 멈춘다.

