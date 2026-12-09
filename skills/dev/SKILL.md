---
name: dev
description: P.AXIS 5단계 공용 명령. 승인된 요구사항·화면·디자인(토큰 CSS)으로 구현 방식을 정하고, 구현·테스트를 기록하며, 모든 요구사항에 유형별 검증 근거(verification.yaml)를 남겨 검증 리포트와 승인 묶음 초안까지 만든다. P.AXIS 프로젝트 폴더에서 "개발", "구현", "검증 리포트", "테스트 근거", "/dev"를 요청받으면 사용한다. 기본 모드(디자인 체계 3판)는 최종 인계 manifest로 구현하고, 운영용 모션·인터랙션·WebGL을 장면표대로 구현하며, dev fidelity·design lint·기술 검수 결과(dev/checks.json)와 디자인 리드의 구현 결과 확인(D4)을 거쳐 확정한다.
version: 0.7.0
---

# /dev — 개발과 검증 (P.AXIS 5단계)

넘어가는 기준(설계안): **모든 요구사항에 유형별 검증 근거, 개발 리드 승인.** 이 명령은 코드를 대신 결정하지 않는다 — 구현 방식은 개발 리드가 정하고, 이 명령은 구현과 검증을 기록·검사 가능한 형태로 고정한다.

## 기본 모드 — 먼저 확인 (디자인 체계 3판, 2026-11-25)

`node PAXIS mode`가 `basic`이면 **이 절의 흐름만** 따른다(아래 1~4절의 단계 승인·지시 기록 명령은 적용하지 않음). 설계 원문: `C:/P.AXIS/docs/paxis-design-system-v3.md` 8·10절, 데이터 계약 `C:/P.AXIS/docs/paxis-design-system-v3-contracts.md` C5·C6.

**개발 파트의 책임**: 확정된 디자인을 그대로 재현하고, **운영용 모션·인터랙션·WebGL을 구현**하고, 데이터를 연결하고, 성능·접근성(움직임 줄이기·대체 표현)을 지킨다. 모션의 의도·상태(무엇이 왜 움직이나, 시작·끝 상태, 순서·속도의 인상)는 디자인이 정한 **장면표**를 따르고, 구현 결과가 의도에 맞는지는 **디자인 리드가 확인**한다.

### D0. 대기열 작업 받기
<!-- pc-only: 대기열 개발 작업 집기·진행 단계 알리기(queue take·step) -->
- 팀데스크 「만들기」(개발)·「다시 만들기」는 대기열 작업이다(`stage_dev` · `stage_dev_revise`). `node PAXIS queue take <키>` — 접수 때 고정한 **최종 인계 manifest**(`pin.manifest`, `handoffs/H-…/manifest.yaml`)와 S5 기준 묶음(`bundles/B-…`)·기획의 동작 요구만 입력으로 쓴다. 단계는 `queue step <키> --step implementing|checking`. 단계 안에서도 새 일을 시작할 때마다(늦어도 10분에 한 번) 같은 단계로 `--note "지금 하는 일 한 줄"`(예: 「화면 3/8 구현 중」, 「검사 실패 2건 고치는 중」) — 감시가 1분마다 팀데스크에 올려 팀원이 진행을 본다(2026-11-30).
<!-- /pc-only -->

### D1. 구현 계획
- **SEO·AEO·GEO(전체 사이트 구축 회차부터 — 2026-12-09 담당자 결정)**: 인계 manifest에 `geo: true`가 있으면 **먼저 `references/seo-geo.md`를 읽고 그대로 따른다**(파일이 없으면 멈추고 알린다). 화면을 만들기 전에 `dev/seo-pages.yaml`(운영 도메인·페이지 주소·질문 카드·JSON-LD 유형 — 앞 회차 화면 포함 모든 화면)을 정하고, 코딩은 그 기준(최초 HTML에 본문·고유 title·description·canonical·robots·sitemap·화면과 같은 값의 JSON-LD·첫 부분의 직접 답)으로 한다. 1차 제안과 「제안 수정」 회차(`geo` 없음)에는 적용하지 않는다. 검사·진단은 팍스지오가 한다(서지 게시 뒤 — 참고 문서 7절).
- **개발 보드 카드**(2026-12-07): 「디자인 확정 인계」(`dv-input`)는 인계 manifest 범위 그대로, 「기술 기준」(`dv-stack` — 사이트 형식·호스팅·지원 브라우저·기기·첫 로딩 용량)은 `dev/run.json`의 `stack`으로, 「장면별 모션」(`dv-motion` — 장면마다 만드는 길 css·실시간·미리 렌더링 영상, 시작, 기술, 모바일, 움직임 줄이기·재생 실패 대체, 출력 사양)은 장면별 `spec.yaml`과 `references/motion.md`의 만드는 길로 옮긴다. 「확인 필요」(직접 적은 기술·빈 사양)로 온 줄은 정한 값과 이유를 보고에 적는다.
- 화면마다 manifest의 확정 이미지·원본 HTML을 기준으로, 기준 묶음의 `tokens.css`·`components.yaml`(사용 지침)·`DESIGN.md`를 먼저 읽는다.
- 장면표(`scenes.yaml`)가 있으면 아래 「모션·인터랙션 구현」의 만드는 길을 정한다. 장면표가 없으면 모션은 상태 변화(호버·포커스 등)만, 디자인의 상태 견본대로.

### D2. 구현
- 색·간격·글꼴은 `tokens.css` 변수만. 조작 요소는 기준 묶음 컴포넌트(`data-component`)로. 확정 시안의 `data-part` 이름을 같은 부품에 그대로 단다(대조의 키 — 화면·부품마다 고유).
- 화면 파일 이름은 기획 화면 ID(`SCR-01.html` 등).
- **회차 범위만 만든다**(2026-12-02, 설계 `C:/P.AXIS/docs/paxis-flow-first-delivery.md` 2차): 인계 manifest의 `scope`(1차 = 메인 + 고른 서브, 2차부터 = 앞 회차 화면 + 추가 화면) 화면만. 메뉴·버튼이 아직 만들지 않은 화면을 가리키면 링크를 끊지 말고 **「준비 중」 안내**(같은 페이지 안 알림 또는 안내 화면 — 고객이 서지에서 눌러도 깨진 링크가 없게)로 둔다. 다음 회차에 그 화면이 생기면 실제 링크로 바꾼다.

### D3. 검사 — `dev/checks.json` (계약 C6)
<!-- pc-only: 개발 검사 명령·dev/checks.json 기록·버전 만들기(dev fidelity·tokens check·design lint·motion check·version cut·preview) -->
```bash
node PAXIS dev fidelity --version <개발 버전> --out dev/fidelity.json   # manifest의 확정 시안과 부품 단위 대조(누락·중복·위치·크기, 픽셀은 신호)
node PAXIS tokens check --files <CSS·HTML> --dims
node PAXIS design lint --files <HTML들> --mode post --bundle <B-…>     # 넘침·잘림·글꼴·대비·컴포넌트 우회·토큰
```
- 모션이 있으면 기술 검수(M-01~M-08·C-08, `paxis motion check`), 접근성.
- **GEO가 처음 켜진 개발본**(앞 인계에 `geo`가 없고 이번 인계에 `geo: true`)은 앞 회차에서 가져온 화면까지 모두 `references/seo-geo.md`대로 고치고 자기 점검(6절 — `dev/checks.json`의 `seo_geo`)도 모든 화면으로 한다. 아래 「바뀐 것만」으로 줄이지 않는다. robots·sitemap·title 중복·내부 링크는 회차마다 전체를 다시 본다.
- **바뀐 것만 골라 검사**(2026-12-08 — 설계 `C:/P.AXIS/docs/paxis-plan-dev-cards.md` 10절): 고쳐 낸 개발 버전이면 먼저 `node PAXIS dev changed --version <새 버전>`으로 앞 개발 버전과 비교한다 — 바뀐·새 화면과 다시 볼 파일 목록(`design lint --files`·`tokens check --files`에 그대로)을 보여 준다. 화면 재현은 `dev fidelity --version <새 버전> --since --out dev/fidelity.json`: 같은 인계·같은 폭·같은 허용 오차로 대조한 앞 버전 기록(`dev/fidelity.json`)이 있고 공통 파일(CSS·JS·자산)이 그대로면, HTML이 같은 화면은 앞 결과를 이어 쓴다(`carried_from`).
  이어 쓰려면 앞 기록이 **그 파일로 대조한 것**이어야 한다 — 대조 기록에 화면마다 대조한 파일(`dev_file`·`dev_sha256`)과 공통 파일 지문(`shared_sha256`)이 남고, 앞 버전 파일과 맞지 않거나 이 칸이 없는 예전 기록이면 다시 대조한다.
  그러니 **화면을 고쳤으면 `dev/fidelity.json`을 다시 만든 뒤** 버전에 넣는다. 화면은 묶음 맨 위 HTML만이고, 하위 폴더 HTML(머리글 조각 등)은 공통 파일로 센다. 공통 파일이 바뀌었거나 앞 기록이 맞지 않으면 도구가 이유를 알리고 모든 화면을 대조한다. 이어 쓴 결과도 `dev/checks.json`의 `fidelity.result`에 그대로 합쳐 적는다. 다른 항목(lint·tokens check·a11y·flows)도 바뀐 화면만 다시 돌렸으면, 그대로인 화면은 앞 버전 결과를 근거로 적고 지어내지 않는다. 화면 재현 기록 `dev/fidelity.json`은 버전에 함께 넣는다(다음 버전이 이어 쓰는 근거).
- 결과를 `dev/checks.json`에: `{ manifest: { id, sha256 }, fidelity: { result }, tokens: { result }, lint: { result }, motion_tech: { result } | "none", a11y: { result }, flows: { result, items: [{ scene, path: "normal"|"error"|"return", result, evidence }] }, unresolved: [{ item, why, accepted_by }] }`.
- **기능·흐름 검증 `flows`**(2026-12-07 — 설계 `C:/P.AXIS/docs/paxis-plan-dev-cards.md` 2차): 기획의 장면마다 정상 경로와, 기획에 적힌 오류·복귀 경로(`scenes[].flow`의 `kind: error|return`)를 미리보기에서 직접 눌러 보고 장면·경로·결과·근거(캡처 경로나 확인한 동작 한 줄)를 적는다. 하나라도 실패면 `result: fail`. 기획에 오류·복귀 흐름이 있으면 D5가 이 항목의 통과(또는 사람이 받아들인 미해결 `item: flows`)를 요구한다. 받아들인 미해결만 `accepted_by`(사람 이름)를 단다 — Claude가 스스로 받아들이지 않는다.
- 버전: `node PAXIS version cut --kind stage_dev --files <화면들>,dev/checks.json,… --upstream <manifest의 디자인 버전>@<지문>` → `queue done <키> --version <버전>` → `preview pack/map`(움직이는 미리보기).
<!-- /pc-only -->

### D3-1. 내 PC에서 만든 개발본 제출 (make-together 6)
- 카드 묶음(2026-12-07 단계 보드): 팀데스크 시작 안내 끝에 「[P.AXIS 카드 묶음 — …]」이 붙어 오면 그 카드(입력 카드 — 예전에 대화로 묻던 것, 직접 더한 메모·요청·참고·결정)를 만들기의 첫 입력으로 읽고 적힌 것을 먼저 따른다. 비어 있는 입력 카드는 자료를 보고 가정으로 진행해 가정으로 표시하고, 카드로 이미 답한 것을 다시 묻지 않는다. 받은 카드는 `prompt.yaml`의 `cards`(`[{ id, col_name, title, type, text, by }]` — 안내의 카드 제목·내용 그대로)로 남긴다 — 팀데스크 버전 창의 「이 버전을 만든 카드」 기록이다.
- 대기열(D0)을 거치지 않고 **내 PC에서 코딩·모션을 구현**한 팀원도 같은 고리로 올린다 — 디자인 제출과 같은 제출 번호·묶음 지문·계정 셋 대조·한 번만 버전·보류. 결과는 `stage_dev` 버전(앞 단계 = 인계한 디자인 버전)이고, **검사(D3 `dev/checks.json`)·확인(D4)·개발 확정(D5) 관문은 그대로**다(제출 때는 막지 않고, 확정 때 본다).
- 작업 폴더에 둘 것: **미리보기 HTML**(폴더 맨 위 — `index.html`·`SCR-01.html` 등 화면 번호 이름, 필수) · 그 HTML이 쓰는 CSS·JS·자산 · `prompt.yaml`(필수, 계약 C9 — 과정 발표의 「프롬프트 카드」가 이것을 씀. 팀데스크 버전이면 `run.prompt`에 `target`·`keep`·`text`가 있어야 하고 없으면 버전 기록이 막힘(0.45.0) — `stage: dev`, `based_on.handoff: { id: H-…, sha256 }` = **지금 최종 인계 manifest**, 고쳐 낸 개발본이면 `based_on.from`에 원래 `stage_dev-vN`) · 있으면 `dev/checks.json`(D3 — `manifest`가 같은 인계여야 함).
- 보류되는 경우: 인계 지문이 다름 · 제출 뒤 디자인이 다시 확정돼 **인계가 바뀜**(지금 인계로 다시 검사해 새로 제출) · 확정되지 않은 디자인의 인계 · `dev/checks.json`이 다른 인계 기준 · 계정·지문 불일치.
<!-- pc-only: 개발 제작 프롬프트 초안·제출 명령(prompt draft --stage dev·submit) | app: Claude 앱 올리기 통로는 디자인만 받습니다 — 개발본은 내 PC의 P.AXIS로 제출합니다 -->
```bash
node PAXIS prompt draft <작업 폴더> --stage dev    # 지금 인계(based_on.handoff)·화면으로 prompt.yaml 초안 — 확인·고친 뒤 첫 줄 「# paxis: 초안」을 지운다
node PAXIS submit <작업 폴더>                      # based_on.handoff를 비워 두면 지금 인계로 채움 → 제출 코드
```
<!-- /pc-only -->
- 그다음 팀데스크 → **개발 단계** → 「만든 것 올리기」(양식 「내 작업 제출」)(본인 계정 글). 버전이 되면 D4(디자인 리드 확인)·D5(개발 확정)로 이어진다.

### D4. 구현 결과 확인 (디자인 리드)
- 팀데스크 개발 버전 화면의 「구현 결과 확인」(`dev-check`)으로 디자인 리드가 장면표·확정 시안과 비교해 「의도대로입니다 / 다시 고쳐 주세요」(모션이 있는지는 `dev/checks.json`의 `motion_tech`로 정해지므로 따로 고르지 않는다 — 2026-12-04 「모션 없음 — 의도대로」 버튼 없앰). 이 개발본 지문에만 유효(바뀌면 다시 확인). D4는 구현 결과 확인이지 디자인 기준 변경 승인이 아니다.

### D5. 개발 확정
- 확정 권한자가 「확정」 → 동기화가 확인: `dev/checks.json`이 지금 manifest 기준이고 필수 항목 통과(미해결은 사람이 받아들임), 기획에 오류·복귀 흐름이 있으면 `flows` 통과, 모션이 있으면 같은 지문의 D4 「의도대로」. 아니면 확정되지 않고 이유가 보인다.
- **서지 게시**(개발 확정 뒤, 프로젝트 팀원 누구나 자기 PC에서 — 팀데스크 개발 단계 「서지 게시」의 「게시 요청문 복사」): `/deploy` 기본 모드(`paxis deploy plan|publish --stage-version <개발 확정본> --project <폴더>`). 고객 컨펌은 서지 주소를 보고 P.AXIS 밖에서 받고, 고칠 것은 「N차 작업 시작」에 붙여 넣는다(고객 컨펌 단계 없음). 공개 금지 프로젝트는 게시하지 않고 결과 묶음(zip)으로 전달. Figma 내보내기는 그대로.

### 의견 → 다시 만들기 (`stage_dev_revise`)
- 디자인과 같은 흐름(체크 → 바로 보내기 → 반영 보고 → 이월). 확정 시안의 **화면 디자인**(레이아웃·색·글·컴포넌트)을 바꾸는 의견 부분은 만들지 않고 보류(나머지만 반영)하고 반영 보고에 `declined` + "디자인 리드 확인 필요"로 남긴다 — 디자인 변경은 디자인 단계에서.
- **모션·인터랙션 의견은 장면표 밖이어도 만든다**(2026-12-03 담당자 「모션을 만들어 달라는 거잖아 — 클로드가 만들어 줘야지, 디자인으로 넘기면 어떡해」). 보류하지 않는다(`--need scenes` 쓰지 않음):
  1. 요청대로 만들고, 정한 연출 값(길이·구간·속도·반복·움직이는 것과 움직이지 않는 것)을 **장면표와 같은 형식**으로 `dev/scenes-added.yaml`에 적는다 — `scenes:` 아래 장면마다 `scene`(새 장면은 다음 번호 `SC-0N …`), `why`, `said`(팀원 원문), `start`·`beats`·`end`·`order`·`pace`·`interaction`·`reduce`, 지금 장면을 바꾸면 `replaces: SC-01`. 정지 이미지는 `dev/scenes/`에.
  2. 반영 보고에 「장면표 밖 — 이번에 더한 장면 SC-0N(무엇)」으로 적는다. 디자인 리드는 이 개발 버전을 열어 모션을 직접 보고 D4·확정한다 — **확정하면 동기화가 그 장면을 장면표에 합친다**(`design bundle fold` — 새 기준 묶음·새 인계). 마음에 안 들면 의견 → 다시 만들기.
  3. 요청이 확정 장면표의 명시 조건과 정면으로 부딪치면(예: 「제목은 움직이지 않음」인데 「제목을 움직여 줘」) 그 한 가지만 `queue wait --questions`로 묻고, 답대로 만든다(나머지는 기다리지 않고 진행할 수 있으면 진행).

### 모션·인터랙션 구현 — `references/motion.md`
- 만드는 길(미리 렌더링 영상 / 실시간 3D·Canvas·셰이더 / CSS·SVG·Lottie)을 장면표의 의도·조작 관계·기기 성능으로 고르고 이유를 `dev/run.json`에 남긴다. 출력 사양·성능 예산·대체 표현(움직임 줄이기·실패 시 정지 이미지)·라이선스는 `references/motion.md`. Blender 스크립트 원본은 `../../templates/motion/`.
- 모션 참고 조사가 필요하면 Awwwards MCP의 `record_site_motion`·`get_motion_dna`·`analyze_scroll_map`(관찰 → 우리 장면표에 맞게 적용).
- 장면표에 있는 장면은 시작·끝 상태·순서·속도 인상을 그대로 구현한다. 팀원 의견으로 바꾸거나 새로 만든 장면은 위 「의견 → 다시 만들기」대로 `dev/scenes-added.yaml`에 적는다(적지 않은 연출 값을 만들지 않는다 — D4 「다시」 사유가 됨).

### 기본 모드에서 하지 않는 것
- 확정 시안과 다른 화면 디자인을 만들기(의견이 요구해도 — 디자인 변경은 디자인 단계에서), 장면표 밖 모션을 `dev/scenes-added.yaml`에 적지 않고 만들기, 미해결을 스스로 받아들이기, 확정을 스스로 하기, 공개 게시를 게시 승인 없이 하기.

<!-- pc-only: 정밀 모드 실행 절차(기록 규칙·준비·실행 시작·구현·검증 근거·마무리·채점·KRDS 점검 — 실행 기록 명령으로만 진행) -->
## 기록 규칙

`/rfp-analysis`의 「기록 규칙」과 같다. 개발 리드의 구조 결정, 코드 리뷰 의견도 지시 원문으로 남긴다.

## 0. 준비

- 도구: `../../tools/paxis.mjs`를 **절대경로로 바꿔** 쓴다(아래 `PAXIS`). `BRAIN.md`, `02-planning/architecture.md`, **`03-design/DESIGN.md`**(기준 적용 순서·방향·위계·레이아웃·용어·상태 규칙), `03-design/styleguide.html`·`tokens.css`를 읽는다. 구현 프롬프트(디자인파트장 등)에도 DESIGN.md를 함께 넘긴다.
- 2·3·4단계 승인이 있어야 한다(4단계는 고객 승인 근거 포함). 없으면 멈추고 진행 여부를 묻는다.
- **요청 양식(`briefs/05-dev.yaml`)을 먼저 읽는다.** 이번 대상, 고른 아키텍처(결정 번호), 코드 저장소·브랜치, 테스트 방식(단위·브라우저·접근성 자동 검사·사람 검수), 배포 환경, 성능 측정 조건, 개발 리드가 여기 있다.
  - 필수 칸(`target`, `architecture`, `repository.url`, `lead`)이 비어 있으면 구현을 시작하지 말고 개발 리드에게 **한 번에 모아** 묻는다. 기술 선택은 개발 리드가 정한다 — Claude가 대신 채우지 않는다. 답은 양식에 적어 커밋한 뒤 실행을 시작한다(양식은 실행 입력). 실행 중에 받은 답은 양식을 고치지 않고 `run note --kind answer --question`으로 남긴다.
  - 양식 파일이 없는 예전 프로젝트는 라이브러리의 `templates/project/briefs/05-dev.yaml`을 복사해 채운다.
- 코드 저장소: 프로젝트 저장소 안 `05-dev/`가 아니라 **별도 코드 저장소**가 보통이다. `project.yaml`의 `constraints.notes`나 결정에 저장소 주소를 남기고, 결과물은 `--kind other --locator <저장소 주소@커밋>`으로 등록한다.

## 1. 실행 시작과 구현 방식 결정

```bash
node PAXIS run start --stage 05-dev --target <대상: site | SCR-003 | api …> --skill dev@0.2.0 --executor "<실행자>" \
  --inputs requirements.yaml,screens.yaml,03-design/tokens.css,briefs/05-dev.yaml --instruction "<요청한 말 그대로>" --by "<말한 사람>"
```

구현 방식은 요청 양식(`architecture`·`repository`·`tests`·`environments`)을 그대로 쓴다. 양식에 없고 실행 중에 정할 것만 개발 리드에게 한 번에 묻는다(답은 `run note --kind answer --question`): 아키텍처 제안 중 무엇(A/B/…), 저장소·브랜치, 테스트 방식(단위·브라우저·접근성 자동 검사 도구), 배포 환경. 정해진 기술 조건은 `project.yaml`의 `constraints`에 적는다(양식 `constraints`와 같게).

## 2. 구현 (`run step <RUN> build`)

- 색·간격·글꼴은 `03-design/tokens.css`의 변수만 쓴다. 다 만든 뒤 `PAXIS tokens check --files <CSS·HTML>`로 이탈을 확인한다(코드가 이 저장소 밖이면 산출 CSS를 복사해 검사).
- 화면은 `screens.yaml`의 화면 번호와 대응시킨다(파일·라우트 이름이나 주석에 SCR 번호).
- 요구사항에 없는 기능을 넣지 않는다. 필요하면 질문이나 `/change-request`.

## 3. 검증 근거 (`run step <RUN> verify`)

요구사항마다 유형별 근거를 기록한다(유형 규칙은 도구가 검사):

| 요구사항 유형 | 필요한 근거(`--type`) | 예 |
| --- | --- | --- |
| feature | screen 또는 test | `tests/search.spec.ts` 통과, 화면 캡처 |
| content | screen 또는 document | 콘텐츠 반영 캡처, 이관 목록 |
| design | screen / approval / manual-check | 스타일 가이드 대조, 4단계 고객 승인 |
| performance | measurement | 측정 조건(질의서 답변 기준)과 결과 파일 |
| security | policy / config / test | 암호화 설정, 접근 기록 보관 설정, 권한 테스트 |
| accessibility | automated-check **와** manual-check | 자동 검사 보고서 + 키보드·스크린리더 검수표 |
| operation · delivery | guide / training / handover / document / approval | 운영가이드, 교육 실시 기록, 인수인계서 |

```bash
node PAXIS verify add <REQ> --type <유형> --locator <근거 파일·주소> --result pass|fail|na --by "<실행자>" --note "<측정 조건·검수 내용>" --run <RUN>
node PAXIS verify report        # 05-dev/verification-report.md, 모든 요구사항 완료면 통과
```

- 근거 파일은 프로젝트 안(`05-dev/evidence/`)에 두면 지문이 남아, 바뀌면 리포트가 알려 준다. 측정 수치는 합격 조건에 있는 것만 판정에 쓴다.
- 실패(`fail`)는 지우지 않는다 — 고친 뒤 새 근거를 `pass`로 더한다(이력이 남음).
- **해당 없음(`na`)과 확인 못함(`unverified`)을 구분한다.** 확인하지 못한 것(자료 미수령, 실기기 없음, 고객 답 대기)은 `--result unverified --next "<추가로 확인할 방법>"` — 통과로 세지 않고 리포트에 다음 확인 방법이 남는다. 정말 해당하지 않을 때만 `na`와 이유.
- 화면 품질은 `qa add`(공통 검수표 `profiles/common/checks.yaml`)로도 남긴다 — 기본 품질·일관성(DESIGN.md 대조).
- **브라우저 자동 점검**: 주요 화면마다 `node PAXIS browser-check <html 파일 | 검수 주소> --run <RUN> --out 05-dev/evidence/browser-<화면id>.json` — 콘솔 오류, 모바일 390px·PC 1440px 가로 넘침, 대체 텍스트 없는 이미지, 이름 없는 버튼·링크, 탭으로 이동 가능한 요소 수를 보고 실행에 `browser-check` 검사로 남긴다. 실패 항목은 출력에 나온 `qa add … --result fail` 줄로 검수 기록에 옮긴다. 이 점검은 자동 검사(`automated-check`) 근거의 하나일 뿐 — 키보드·스크린리더 사람 검수(`manual-check`)를 대신하지 않는다. 크롬이 없으면 “확인 못함”(종료 7)이며 통과로 세지 않는다.
- 6단계에서 생기는 근거(운영 교육 실시 기록, 인수인계서)는 6단계에서 더한다. 5단계 승인 전 남은 것은 리포트에 “6단계 예정”으로 보고한다.

## 4. 마무리

```bash
node PAXIS run output <RUN> --locator verification.yaml
node PAXIS run output <RUN> --locator 05-dev/verification-report.md
node PAXIS run output <RUN> --kind other --locator "<코드 저장소 주소@커밋>"
node PAXIS run check <RUN> --name verification --result pass --detail "완료 M/전체 M"
# 미완료가 남으면(6단계 예정·na·자료 미수령): --result conditional --detail "완료 N/M, 남은 것: …" → 승인 때 --condition 필수
node PAXIS run finish <RUN> --status review
node PAXIS approval draft --run <RUN> --invalidate <검증한 REQ 번호들>
node PAXIS brain
node PAXIS pr-check
```

보고: 구현 범위, 검증 완료/전체, 실패·미완료 요구사항과 이유, 토큰 이탈, 코드 저장소·커밋. 다음: 개발 리드 승인 → 6단계 `/handover`.

## 채점과 모범 답안 (기획안 10장)

- 결과물을 다 만든 뒤 `references/rubric.yaml`로 스스로 채점한다: `node PAXIS run score <RUN> --scores 항목=점수,…`(0~3). 모든 항목 2점 이상이면 통과.
- 미달이면 도구가 미달 항목과 2점 기준을 보여 준다. **미달 항목만** 다시 만들고 다시 채점한다(나머지는 그대로 둔다). 다시 생성은 최대 2회.
- 2회 뒤에도 미달이면 더 만들지 않는다. 도구가 사람 판단 필요로 기록하고 멈춘다 — 보고서 “확인이 필요한 것”에 미달 항목과 시도한 것을 적고 검토자에게 넘긴다.
- `references/exemplars/`에 모범 답안이 있으면 시작 전에 읽고 **형식·수준의 기준**으로만 쓴다(내용·문장을 베끼지 않는다). 승인되고 채점을 통과한 좋은 결과물은 담당자가 `exemplar promote`로 올린다(고객 정보 제거 확인, 시험 문제와 다른 사업, 최대 3개).

## KRDS 프로젝트

`design_profile: krds`이면 `../../profiles/krds/rules.md`를 따른다. 착수 때 `krds init`으로 적용·검증표(`compliance.yaml`)를 만들고, 시안·개발 결과 HTML은 `node PAXIS krds check --files <파일들>`로 자동 점검(언어·확대·제목·대체 텍스트·레이블·건너뛰기·공식 배너)한 뒤, 기준별 적용 위치(where)·근거(evidence)를 표에 채운다. 조작으로만 확인되는 기준(키보드·오류 안내·확대)은 실제로 조작한 근거를 남긴다.
<!-- /pc-only -->

## 하지 않는 것

- 기술 선택을 혼자 확정하지 않는다(개발 리드).
- 근거 없이 “완료”로 보고하지 않는다. 실패 근거를 지우지 않는다.
- 토큰 밖 색·간격을 쓰지 않는다(예외는 `tokens/exceptions.yaml`).
