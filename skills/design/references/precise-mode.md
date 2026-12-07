# /design 정밀 모드 — 0~8절(입력·방향 비교·승인 방향·토큰·시안·DESIGN.md·검수·마무리)·기록 규칙·채점·KRDS

> /design 스킬의 참고 문서 — 정밀 모드(`node PAXIS mode`가 precise 또는 칸 없음) 프로젝트에서 읽는다. 입구 `skills/design/SKILL.md`의 「필수 읽기 표」에서 이 파일로 온다. 두 모드 공통 원칙(디렉팅 원칙·기준 적용 순서·외부 도구 규칙)은 입구에 있고, 이 문서의 「아래·위 절」은 원래 한 문서였을 때의 표현이다(효율화 2단계, 2026-11-27에 줄 그대로 옮김).
> 경로 기준: 이 문서의 스킬·라이브러리 경로(`../../tools/paxis.mjs`·`../../schemas/…`·`references/…` 등)는 이 파일이 아니라 **입구 `skills/design/SKILL.md`가 있는 스킬 폴더** 기준이다(예: `references/research.md` = `skills/design/references/research.md`, `../../tools/paxis.mjs` = 라이브러리의 `tools/paxis.mjs`). 프로젝트 산출물 경로(`03-design/…`·`design/…`·`work/…`·`queue/…`)는 프로젝트 폴더 기준이다.
> 두 모드 공통 의무: 이 정밀 모드에도 「참고 조사」(`references/research.md`, 2절 방향 비교 전)·「자기 비평」(`references/critique.md`, 5절 시안 뒤)·레퍼런스 세 장 제시를 기본 모드와 똑같이 적용한다 — 그 단계에 이르면 그 파일을 먼저 읽는다.

흐름: **입력 정리 → 방향 비교 → 방향 승인 → 토큰·컴포넌트 → 시안 → DESIGN.md·스타일 가이드 → 검수 → 승인.** 미적 판단은 사람(아트디렉터)이 하고, 이 명령은 그 판단을 원본 파일·검사·기록으로 고정한다.

## 기록 규칙

`/rfp-analysis`의 「기록 규칙」과 같다(지시 원문 `run note`, 반영 결과 `instruction result`, 실행자 판단 `decision add`, 사람의 답이 없으면 지어내지 않음). AD의 방향 선택·시안 피드백은 모두 지시 원문으로 남긴다.

**디자인 도출 기록**(이 디자인이 어떤 말에서 어떤 해석을 거쳐 나왔는지 — 다음 디벨롭의 출발점, `/pt` 디자인 도출 과정 발표):
- 3단계 실행을 시작할 때 도구가 그때의 브리프 해석(감성어·참고 역할·제안·가정·열린 영역)을 **전달본**(`run.context`)으로 남긴다 — 브리프를 먼저 채우고 실행을 시작한다.
- 방향 후보·표현 비교·승인 방향 규칙에 **어디서 나왔는지** `from: [INS-…, REF-…, PRN-…, DEC-…]`을 적는다(고른 방향·고른 표현에 없으면 `design check`가 경고).
- `direction.yaml`·`directions.yaml` 등 **고객이 볼 수 있는 자유 문장**(`why`·`rule`·`reason`·`leads_with`·`structure`·`solves` 등)에는 지시·결정 번호(INS-…·DEC-…·CR-…·REF-… 등)를 적지 말고 **`from:` 칸에만** 적는다 — 고객용 발표는 문장 속 번호를 자동으로 걷어내지만, 걷어낸 뒤 문장이 어색해지고 남으면 생성이 막힌다.
- 팀원의 말을 처리할 때 **어떻게 읽었는지** 한 줄을 남긴다: `instruction result <INS> --result … --outcome "…" --reading "‘과하지 않게’는 장식을 줄이라는 뜻으로 읽었다"`.
- 시작할 때 `03-design/lineage.yaml`(이전 도출 기록)이 있으면 먼저 읽는다 — 확정된 해석·버린 대안과 이유·열린 영역·남은 가정을 이어받고, 이미 확정된 해석을 처음부터 다시 하지 않는다.
- 고객에게 과정을 보일 지시는 `instruction share <INS> --public "정제된 표기" --by <이름>`.


## 0. 준비

- 도구: `../../tools/paxis.mjs`를 **절대경로로 바꿔** 쓴다(아래 `PAXIS`). `BRAIN.md`를 읽는다. `design_profile: krds`면 `../../profiles/krds/rules.md`를 반드시 읽는다.
- 2단계 승인 묶음(`02-planning:*`, approved)이 없으면 멈추고 진행 여부를 묻는다(진행하면 결정으로 남김).

## 1. 디자인 입력을 먼저 채우고 실행 시작 (`run step <RUN> input`)

순서가 중요하다: **브리프를 채운 뒤에 실행을 시작**해야 시작 시점의 해석(전달본 `run.context`)이 기록에 남는다. 실행을 먼저 시작하면 이 기록이 비고, `/pt` 디자인 도출 과정의 “P.AXIS 해석” 단계가 빈다.

```bash
node PAXIS design brief      # ① 승인된 기획 버전(승인·실행·screens.yaml 지문)과 그 기획의 사람 답변을 입력 양식에 기록(실행 없이 됨)
# ② 아래 목록대로 briefs/03-design.yaml 빈 칸을 채우고 커밋한다
node PAXIS run start --stage 03-design --target system --skill design@0.5.3 --executor "<실행자>" \
  --inputs screens.yaml,requirements.yaml,project.yaml,briefs/03-design.yaml --instruction "<요청한 말 그대로>" --by "<말한 사람>"   # ③ 이때 브리프 해석이 전달본으로 남음
# ④ ②에서 AD·PM에게 받은 답을 run note --kind answer --question 으로 기록
```

- `briefs/03-design.yaml`의 빈 칸을 채운다: 대상·과업, 정보 우선순위, **실제 콘텐츠**(가장 긴 제목·실제 행정·업무 용어·숫자·표), 원하는/피할 인상, 참고(가져올 원리), 필수 제약, 화면 상태, 판단 기준(REQ와 함께).
  - 자동으로 채워진 `from_planning`(승인된 기획의 사람 답변)에서 옮길 수 있는 것은 옮기고 출처 INS 번호를 적는다. 기획 승인 전 내용이나 승인되지 않은 기획 버전에서 가져오지 않는다.
  - 모르는 칸은 AD·PM에게 한 번에 묻는다. 받은 답은 브리프에 옮기고, 실행을 시작한 뒤(③) 답 원문을 `run note --kind answer --question`으로 기록한다(④). 답이 없으면 비워 두고 보고에 적는다.
- 실제 콘텐츠가 원문·요구사항에 없으면(가장 긴 제목 등) 지어내지 않는다. 길이 시험이 필요하면 화면에 **“길이 시험용”으로 표시한 문구**를 쓰고, 실제 콘텐츠를 요청하는 질문을 남긴다(K-05는 실제 콘텐츠를 받을 때까지 확인 못함).
- 아이디어·제안(“대형 3D 히어로를 넣자”)은 `proposals`에 `status: proposed`로 적는다. 채택은 사람이 결정했을 때만 `adopted`와 결정 번호(DEC)로.
- **팀원 의견 정리**: 원문은 지시 기록(INS)에만 둔다 — 실행 중이면 `run note`, 실행이 끝난 뒤(검토 대기·승인)에 받은 의견도 `run note --received-at <받은 시각> --channel <경로>`로 남긴다(도구가 `after_close`로 표시하고 다음 수정 회차로 넘김, 승인은 그대로). 브리프 `proposals`에는 해석만: `ins`(원문 연결)·`type`(사실·요구사항·아이디어·선호·우려)·`intent`·`target`·`relation`(현재 기준과 일치·보완·충돌·신규).
- **의견 충돌 유형**(`conflict`): 단어만 반대(`words` — “넓게”가 본문 폭인지 카드 안 여백인지) / 목표는 같고 수단만 다름(`means`) / 서로 다른 장면·사용자(`scene`) / 실제 충돌(`real` — 양쪽 의도와 영향을 정리해 결정으로). 투표 수·작성 시각만으로 결정하지 않는다.
- **감성어 번역**: “고급스럽게·트렌디하게”를 금색·세리프 같은 고정 공식으로 바꾸지 않는다(“부드러움 = 24px 라운드” 같은 번역표도 만들지 않는다 — 같은 말도 업종·장면마다 다름). 문맥에 맞는 관찰 가능한 해석(위계·여백·이미지·타이포·색 비중·움직임)으로 적고 가설임을 표시한다: `brand.want: [{ word, observable, status: proposed }]`.
- **해석 되짚기**(여러 뜻 중 하나를 너무 빨리 고르지 않기): 받은 말을 네 가지로 나눠 처리한다.
  | 구분 | 처리 |
  | --- | --- |
  | 사람이 분명히 말한 것 | 그대로 보존(원문은 INS) |
  | 맥락으로 충분히 알 수 있는 것 | Claude가 채워 초안을 만든다(`assumptions`, 영향 낮음) |
  | 결과를 크게 바꾸는 모호함 | 해석을 한두 문장으로 되짚고, 그래도 갈리면 **작은 비교 화면**(아래 「표현 비교」)으로 확인 |
  | 구현 세부값 | Claude가 시험하고 조정(`design tune`) |
  - 되짚는 말 예: “여기서 ‘부드러움’은 색을 연하게 만드는 것보다 여백·행간·라운드·전환의 흐름으로 해석했습니다. 브랜드 컬러는 선명하게 유지하겠습니다. / ‘과하지 않게’는 정적인 보고서가 아니라 한 화면 한 메시지와 읽기 쉬운 크기로 해석했습니다.” — 해석과 **하지 않을 해석**을 함께 말한다.
  - 사람의 답은 `run note --kind answer --question "<되짚은 말>"`로 남기고, 그 인상에 `status: confirmed`(고쳐 받았으면 `revised`와 고친 observable)·`ins`를 적는다. 답 없이 확인됨으로 적으면 도구가 막고, 확인 전 해석으로 방향을 고르면 경고한다.
  - 피드백이 “느낌이 없다·딱딱하다”처럼 오면 구체적 원인(크기 위계·여백·색 면적·움직임 세기 등) 후보를 짚어 되짚고, 이미 결정한 요소(승인 구조·고른 표현)는 바꾸지 않는다.
- **참고 자료 넣기**(어느 길로 와도 같은 형식): 사이트 주소·이미지 파일·Figma 파일(프레임)·아티팩트 주소를 `node PAXIS design ref <출처> [--label 이름] [--capture 본 화면.png] [--seen]`로 넣는다 — 번호(REF-01)·종류(`kind`)·확인일이 붙고 이미지와 캡처는 `03-design/refs/`로 복사된다.
  | 들어온 길 | 확인하는 법 | 남길 것 |
  | --- | --- | --- |
  | 사이트 주소 | 브라우저(데브툴)로 열어 대표 화면을 데스크톱·모바일로 캡처 | `--capture` + `--seen`. 상품 소개용 연출과 실제 제품 화면을 구분 |
  | 이미지 | 파일 그대로 확인 | 이미지 자체가 근거(`seen: viewed`) |
  | Figma 파일·프레임 | Figma 연결(`get_screenshot`, 필요하면 `get_design_context`·`get_variable_defs`)로 프레임을 보고 캡처 저장 | 주소의 node-id가 `node`로 들어감. 읽은 변수 값은 **참고 값**이지 프로젝트 토큰 원본이 아님(KRDS+경로 A만 예외) |
  | 아티팩트 | 아티팩트 읽기로 보고 캡처 | `--capture` + `--seen` |
  | 참고 원리(PRN-…) | 공용 `library/principles`의 원리(라이선스 없는 사이트에서 본 것을 우리 말로 적은 것) — `paxis principle list` | `design ref PRN-001` — 원리의 가져올 것·안 가져올 것이 출발점으로 들어옴, 캡처 없음 |
  - 캡처가 있으면 팀데스크 디렉팅 보드의 「브리프 참고 자료」에 보이고, 팀원이 그 화면에 바로 영역을 짚을 수 있다(의견에 참고 번호가 붙어 제작 요청 묶음에서 그 참고 아래로 모인다). 캡처는 내부 검토용 — 외부 사이트 캡처를 고객 공유·공개 저장소에 넣기 전에 `license`를 확인한다.
- **참고 자료 해석**(`references`): 실제 화면·이미지를 직접 확인한 뒤 적는다(`seen: viewed`, 주소만 읽고 봤다고 하지 않음). 자유도(`fidelity`)는 사람이 결정(DEC)으로 정하고, 정하지 않았으면 참고 충실형으로 본다. `take`·`leave`·`keep`·`reinterpret`·`compare`(비교할 장면)를 적는다. 상품 소개용 연출과 실제 제품 UI를 구분한다.
  - **역할별로 가져오기**: 참고를 둘 이상 섞으면 가져올 것마다 역할을 적는다 — `take: [{ what: 큰 글자와 채움·아웃라인 대비, role: typography, scene: 표지·구분 장면 }, …]`(역할: typography·layout·rhythm·color·imagery·motion·interaction·tone·content). “A와 B를 섞어”가 A·B의 색·사진까지 섞는 일이 되지 않게, 브랜드 색처럼 참고에서 가져오지 않을 것은 `leave`에 적는다. 같은 역할을 두 참고에서 가져오면 장면별로 나눈다(`scene` 또는 승인 방향 규칙의 `scope` — 예: “표지·구분 장면은 큰 타이포, 설명 장면은 제목을 줄이고 읽는 순서를 분명히”). 두 장점이 함께 성립하지 않을 때(큰 타이포 + 많은 정보) 그 조합 판단을 Claude가 추천한다.
- **디렉팅 보드 의견**(팀데스크 아티팩트의 “디자인 디렉팅” 화면): 팀원이 참고 이미지에서 사각형으로 짚은 영역 의견(`ref-note`)과 후보 반응(`reaction`)은 참여 창구 의견과 같은 길(`inbox import`)로 지시 기록(INS, 영역·반응 칸 포함)이 된다. Claude는 이 의견들을 브리프 초안으로 정리한다 — 영역 의견은 해당 참고의 `references[].regions: [{ ins: INS-…, note }]`와 `take`·`leave`로, 방향 제안은 `proposals`로. 자유도·의견 충돌처럼 **사람이 정할 것만 짧게 묻는다.** 반응 수로 결정하지 않는다(의견은 결정이 아님).
- **AI의 가정**(`assumptions`): 원문·사람 답에 없는데 진행에 필요한 추정은 `{ text, basis, impact, status }`로 따로 적는다. 영향이 큰 가정은 사람 답(`ins`)이나 결정 없이 확정하지 않는다(도구가 막음).
- **열린 영역**(`open_areas`)과 **탐색 범위·한도**(`exploration`: 범위·대표 장면·안 수·회차·판단 시점)를 착수 때 정한다(프로젝트마다 다름, 기본값 없음). 한도를 넘기면 같은 방식으로 다시 만들지 말고 입력·방향·제작 방식 중 무엇을 바꿀지 보고한다.
- 디자인 경로(A Figma 중심 / B 코드 중심)를 정해 `project.yaml`의 `design_path`를 바꾸고(팀원 답이면 결정으로 다시 남기지 않음) `project.yaml`을 결과물로 등록한다. 앞 단계 승인은 깨지지 않는다(도구는 project.yaml의 식별 항목만 비교하고, 예전 방식 승인도 단계·디자인 경로 줄 차이는 같은 것으로 본다).

## 2. 방향 비교 (`run step <RUN> directions`)

`03-design/directions.yaml`(스키마 `../../schemas/design-directions.schema.json`)에 **방향 후보 2~3개**를 쓴다.

- 안마다 **먼저 보여 주는 것**(`leads_with`: 예 서비스 탐색 / 신뢰 근거 / 브랜드 이미지)과 **정보 배치·탐색 구조**(`structure`)가 달라야 한다. 색만 바꾼 안은 후보가 아니다(도구가 막음).
- 안마다 잘 해결하는 것(`solves`: REQ·판단 기준), 양보하는 것(`tradeoffs`), 참고한 자료(`references`)를 적는다.
- 미리보기는 토큰을 만들기 전이므로 토큰 이탈 검사 대상이 아니다(방향 비교용). 고른 방향의 시안부터 토큰 규칙을 따른다.
- 안마다 **대표 장면 미리보기**(`previews`)를 만든다: `03-design/directions/DIR-A-<장면>.html` — 실제 콘텐츠(가장 긴 제목 포함), 상태 하나 이상. 장면은 예쁜 메인 한 장이 아니라 **표현·구현이 어려운 장면**을 고르고 이유를 적는다(`exploration.scenes[].why_hard`, 유형별 예시: `references/scenes.md` — 고정 목록 아님). 탐색 미리보기는 개발의 입력이 아니다(도구가 막음 — 채택한 탐색 결과를 그대로 쓰려면 결정 번호와 검증·승인 절차를 거친다). 경로 A면 Figma 프레임의 내보내기본(PNG)을 같은 폴더에 둔다. 미리보기도 결과물로 등록한다.
- **조합 안**: AD가 “A의 첫 화면 + B의 아래 흐름”처럼 부분을 섞자고 하면 새 안(`DIR-C`)을 만들고 `combines: [{from: DIR-A, take: …}, {from: DIR-B, take: …}]`로 어디서 무엇을 가져왔는지 적는다. 조합 안은 원래 안과 앞 화면·구조가 같아도 된다(도구가 차이 검사에서 뺌). 없는 안을 가리키면 막힌다.
- **실제 맥락 비교**: 고객 실제 콘텐츠·실제 화면 흐름 안에 넣어 본 미리보기는 `context: real`, 따로 떼어 본 것은 `standalone`으로 적는다. 최종 선택 전에는 가능하면 `real`로 한 번 본다.
- **한 안으로 진행**: 담당자가 방향을 지정했거나 이미 승인된 방향을 이어가는 경우에만 `single: { basis: assigned | approved, note: … }`를 적고 후보 하나로 진행한다(검사는 경고로 남김). 근거 없이 한 안만 내면 막힌다.
- **추천과 근거**(결정 도움 — 고르는 것은 AD): 후보를 브리프의 판단 기준·REQ·정보 우선순위에 대어 안마다 `fit: [{ criterion, level: strong|partial|weak, note }]`를 적고, 파일 끝에 `recommendation: { pick, why[], risks[], ask[], by }`를 쓴다. 근거는 취향이 아니라 기준 문장·REQ로 적는다(기준과 이어지지 않으면 도구가 경고). 위험(양보)을 반드시 적고, 사람이 정해야 결정이 쉬워지는 것은 `ask`로. 예전에 뺀 방향 카드를 되살리는 것이 아니다 — 후보 목록에 근거 칸을 더한 것이다.
- **비교 캡처**: 안마다 대표 장면을 데스크톱·모바일로 캡처해 `shots: { desktop: …png, mobile: …png }`로 적는다(디렉팅 보드에서 나란히 보임). 팀데스크에 올릴 때는 `paxis desk --share-dir <폴더> --share-design` → 캡처를 아티팩트 자산 보관함에 올리고 `--asset-map`으로 다시 실행(디자인 정보를 팀에 공유한다는 것을 알고 켬).
- **표현 비교**(방향을 고른 뒤, 감각을 맞출 때): 구조·콘텐츠는 고정하고 표현 **하나만** 바꾼 짧은 장면 2~3개를 같은 콘텐츠로 만든다 — 제목을 굵게/크고 가볍게, 브랜드 색을 포인트/넓은 면, 라운드 외곽선/여백으로 구분, 모션을 짧고 명확하게/조금 길고 유연하게. `directions.yaml`의 `variants: [{ id: V1, direction: DIR-B, about: 제목 표현, scene, fixed: [구조, 콘텐츠], options: [{ key: a, label, preview, shot }], recommendation: { pick, why } }]`에 적는다(방향 후보 차이 검사 대상이 아님 — 전체 방향을 다시 비교할 때는 후보로). Claude가 추천과 이유를 붙인다(“본문의 읽는 힘을 고려하면 b — a의 큰 타이포는 표지에만”). 사람이 고르면 `node PAXIS design variant V1 --pick b --reason "<말한 이유>" --by "<AD>"` → 결정(DEC). 고른 표현은 승인 방향 규칙으로 옮긴다. 값 하나로 되는 차이는 아래 조절해 보기로.
- **조절해 보기**(필요한 표현에만): 속도·흐림·높이처럼 값으로 고를 표현이면 미리보기의 해당 요소에 `data-paxis-param="이름:최소:최대:간격[:단위]"`(CSS 변수 `--이름`)을 달고 `node PAXIS design tune <미리보기> --direction DIR-B`로 조절 화면(사본)을 만든다. 고른 값은 화면이 만들어 주는 `design params DIR-B --values … --by <AD>` 명령으로 저장한다. 모든 결과물에 강제하지 않는다.
- AD에게 보여 주고 고른 것을 기록한다: `node PAXIS design choose DIR-B --reason "<AD가 말한 이유>" --by "<AD>" [--reject-others]` — 결정(DEC, 추천과 같은지 다른지 포함)을 남기고 고른 안 `status: chosen`, 나머지 `rejected`로 바꾼다(디렉팅 보드의 “선택 명령 복사”가 같은 명령을 만든다). 추천과 다른 안을 골라도 된다. 선택은 AD의 말(지시 원문)도 함께 남긴다.

## 3. 승인 방향 (`run step <RUN> direction`)

`03-design/direction.yaml`(스키마 `../../schemas/direction.schema.json`) — DESIGN.md의 글 부분 원본.

- **인상 → 규칙 연결**: 확인된 인상(`brand.want`)을 구현하는 규칙에 `want: "<인상>"`을 단다(`{ rule, level, scope, reason, want }`). 감성 설명(브리프)·구현 규칙(direction.yaml)·재사용 값(토큰)·시각 기준(기준 화면)이 한 줄로 이어져 제작 요청 묶음에 보인다. 연결되지 않은 확인된 인상은 도구가 경고한다.
- `chosen`(고른 안), `why`(사용자·목적과 고른 이유), `hierarchy`(정보 위계), `layout`(폭·그리드·정렬·밀도·반응형), `typography`(한글·영문·숫자의 역할, **긴 한국어 제목·조사 줄바꿈 처리**), `imagery`, `motion`(움직임 줄이기 포함), `terms`(용어 규칙), `states`(상태 표현 규칙), `dont`(피할 것 — 이유와 함께), `open_areas`(열린 영역), `priority_order`(기본값을 바꿀 때만).
- **규칙의 강도**: 규칙은 문자열(기본 권장으로 봄) 또는 `{ rule, level: required|default|open, scope, reason, source }`. 필수 기준(KRDS·접근성·확정 요구사항)은 `level: required`와 적용 범위·이유를 적는다. 금지(`dont`)는 기법·강도·배치·구현 중 무엇이 문제인지(`scope`)와 이유를 적는다 — 이유 없는 금지는 도구가 경고한다. **접근성·KRDS 의무는 강도를 낮추지 않는다.** 강도 변경은 이 문서의 수정 실행(revise)으로만.
- `node PAXIS design check`로 입력·방향·선택·기준 기획을 검사한다. 기준 기획 승인이 바뀌었으면 `design brief`부터 다시.
- **제작 요청 묶음**: 3단계 승인 뒤(시안·개발 작업자에게 넘길 때, 작업자가 바뀔 때) `node PAXIS design handoff`로 `03-design/handoff.md`를 만든다 — **이 화면을 기준으로(고른 안의 미리보기·캡처와 승인 판 여부) → 이 특징은 유지하고(필수 규칙·고른 표현·인상→규칙) → 이번에는 이 부분을 바꾸며(다음 작업 요청 초안 — `--order-file`로 저장해 `change`를 채움) → 이 장면에서 결과를 확인한다(기준 화면 대조 C-09·모션 M-08)**. 참고한 부분(본 화면 캡처·짚은 영역)·실제 콘텐츠·고른 조절값(시안에 반영됐는지)·쓴 표현의 소스·버전·권리·열린 영역·팀 반응도 함께 기록에서 뽑는다. 승인 전에는 “승인 전 초안”으로 표시된다. 손으로 고치지 않는다(원본을 고치고 다시 만듦). `handoff.md`는 BRAIN.md·`lineage.yaml`처럼 기록에서 다시 만드는 **파생 기록**이라 실행(`run start`) 밖에서 만들어도 되고 결과물로 등록하지 않는다 — 첫 줄 주석에 본문 지문(`지문 sha256:…`)이 들어가고 `pr-check`가 본문과 같은지 대조한다. 손으로 고쳤거나 지문 없는 예전 판이면 `pr-check`가 막으니 `design handoff`로 다시 만든다.

## 4. 디자인 토큰과 컴포넌트 (`run step <RUN> tokens`)

- 토큰 원본(설계안): **일반 = Git의 `tokens/*.tokens.json`(DTCG)**, **KRDS + 경로 A = Figma**(공식 키트 + 승인된 변경분 — Figma 변수(`get_variable_defs`)를 읽어 DTCG 파일로 내보낸 승인본만 Git에 둔다. DESIGN.md의 값도 이 내보내기본에서 생성됨), **KRDS + 경로 B**는 Git의 DTCG 파일이 원본이고 KRDS 공식 값과 다른 토큰은 `$description`에 이유를 적는다.
- 형식: 그룹에 `$type`, 값 `$value`, 설명 `$description`, 참조 `{color.primary}`. 예시 `references/example.tokens.json`(다른 사업 — 내용은 옮기지 않음). 색은 역할이 이름에 드러나게(…background·…surface·…line·…border·…text) — 스타일 가이드가 역할별 대비 기준을 적용한다.
- 컴포넌트 `03-design/components.yaml`(예시 `references/example-components.yaml`): 구분 `official`(구조·동작·형태가 같고 토큰 값만 다른 것 포함) / `modified`(형태·구성·동작 일부 변경) / `custom`(프로젝트 전용) — 변경·전용은 `change_reason` 필수. 상태·접근성·쓰이는 화면·요구사항.
- 토큰을 쓰면 바로 `node PAXIS styleguide`를 한 번 돌려 `03-design/tokens.css`를 만든다(시안이 이 변수를 씀).

## 5. 핵심 화면 시안 (`run step <RUN> mockup`)

- **작업 요청 양식**: 다른 실행자·WEB-DIR·Claude에게 넘길 때 `run start --order-file 요청.yaml`(`mode: explore|build`, `keep`(반드시 유지), `change`(이번에 바꿀 것), `free`(자유롭게 제안할 것), `targets`(화면·상태), `done_when`(완료 근거))을 쓴다. 기준 버전(최신 디자인 승인·`direction.yaml` 지문)은 도구가 자동으로 기록하고, 양식은 그 실행의 지시 기록(INS)에 붙는다(별도 원본 아님). 탐색 요청(`explore`)과 확정 방향 구현(`build`)을 구분한다. 수정 실행이면 `--cause input|direction|method|generation|scope`(입력 부족·방향·제작 방식·생성 품질·고객 범위 변경)를 남긴다.

- 경로 B: WEB-DIR 넘기기(`../../integrations/webdir/README.md`, 요청서에 DESIGN.md·tokens.css 첨부) 또는 직접 `03-design/<SCR 번호>-<영문 소문자 이름>.html`. 색·간격·글자 크기는 `tokens.css` 변수만, 실제 콘텐츠로, 설계한 화면 상태 포함.
- 경로 A: Figma(`use_figma`) 또는 디자인(Design) 아티팩트로 초안, 프레임 이름에 작업 키, 승인용 내보내기본을 `03-design/exports/`에.
- 등록: 파일은 `run output <RUN> --locator …`, Figma·아티팩트는 `--kind figma|artifact --locator "<주소>" --external-id "<노드·이름>"`. 고친 뒤에는 다시 등록.

### 모션·3D 장면이 있을 때 — 의도·상태 설계까지(구현은 개발)

디자인 체계 3판(2026-11-25 담당자 결정·검토자 의견): 디자인은 모션의 **의도·상태 설계**까지 맡는다 — 장면표(`scenes.yaml`: 장면마다 무엇이 왜 움직이나, 시작·끝 상태 정지 이미지, 순서·속도의 인상, 조작과의 관계). 시안에는 상태별 정지 화면으로 보인다. 움직임이 핵심인 프로젝트(스크롤로 제품이 분해되거나 공간을 이동하는 등)만 핵심 장면 **하나**의 최소 프로토타입(운영 코드 아님)을 만든다.
운영용 모션·3D·three.js·WebGL 구현, 만드는 길 선택(영상 / 실시간 3D / CSS·Lottie)·출력 사양·성능 예산·대체 표현, Blender 템플릿, `paxis motion check`, 검수 M-01~M-08·C-08은 **개발 단계**(`/dev` 「모션·인터랙션 구현」, `../dev/references/motion.md`)가 한다. 디자인 리드는 개발 결과물을 장면표와 대조해 확인한다(D-04·D-05 완성도 판정 포함).

## 6. DESIGN.md와 스타일 가이드 (`run step <RUN> guide`)

```bash
node PAXIS styleguide          # 03-design/styleguide.html, tokens.css, DESIGN.md(direction.yaml이 있으면)
node PAXIS styleguide --check  # DESIGN.md가 원본과 같은지(손으로 고치면 불일치)
```

- DESIGN.md는 승인 방향·토큰·컴포넌트에서 **생성**한다. 고칠 것은 원본(`direction.yaml`·토큰·`components.yaml`)이다. 제작 단계(WEB-DIR·`/dev`·디자인파트장)는 DESIGN.md와 `tokens.css`를 먼저 읽고 시작한다.
- 스타일 가이드 오류(이유 없는 변경·없는 토큰·없는 화면)는 고친다. “확인” 항목(KRDS 전용 컴포넌트 검토)은 보고에 옮긴다.

### Figma로 스타일 가이드 만들기 (선택 — 경로 A·KRDS, 또는 요청 시)

같은 원본에서 Figma 파일을 만든다. 실행 전 Figma 사용 규칙(`figma-use` 스킬)을 먼저 읽고, 어느 팀·파일에 만들지 실행자에게 확인한다(외부 파일에 쓰는 일).

1. 파일: 지정 파일이 없으면 `create_new_file`(design)로 “<프로젝트> 스타일 가이드”.
2. 변수: 토큰을 Figma 변수 컬렉션으로(색 → COLOR, 간격·모서리 → FLOAT, 이름의 `.`을 `/`로). KRDS + 경로 A는 반대 방향 — Figma 변수가 원본이므로 읽어서 토큰 파일을 갱신하고 이 절차는 건너뛴다.
3. 구성: 「기준 적용 순서」「방향」「색상(견본·값·대비)」「글꼴」「간격·모서리」「컴포넌트(구분·상태·쓰는 법)」를 DESIGN.md와 같은 순서로. 텍스트·색·간격·모서리는 변수에 연결. **무료(Starter) 플랜은 파일당 페이지가 3개까지**라 페이지 1개(「스타일 가이드」) 안에 섹션 6개로 만든다(유료 플랜이면 페이지로 나눠도 됨). 고른 방식은 결정으로 남긴다.
   - 글자 스타일: 원본 글꼴이 Figma 계정에 없으면(`listAvailableFontsAsync`로 확인) **Noto Sans KR를 기본 대체 글꼴**로 쓰고(2026-11-20 사용자 결정 — 팀원 Figma에 Pretendard를 따로 설치하지 않음) 크기·줄 간격은 원본과 같게, 굵기 대응과 원본 글꼴을 스타일 설명에 적고 결정으로 남긴다. 그림자는 효과 스타일로. 시간(motion) 토큰은 Figma 변수 형식이 없어 옮기지 않는다(원본 토큰에서 확인).
4. 다시 읽어 대조: Figma에서 변수 값·코드 이름(`var(--…)`)·글자 스타일을 다시 읽어 `03-design/exports/figma-readback.json`으로 저장하고 원본 토큰과 항목별로 비교한다(값 다름 0건이어야 함). 결과는 `run check <RUN> --name figma-roundtrip`으로. 대비 기준(글자 4.5:1, 선·그래픽 3:1) 미달 색은 고치지 말고 검수 판단으로 넘긴다(`contrast-review`).
5. 등록: `run output <RUN> --kind figma --locator "<파일 주소>" --external-id "<페이지 노드 ID>"` + 섹션별 PNG 내보내기본을 `03-design/exports/`에 저장해 함께 등록.

디자인 시스템(Design System) 아티팩트로 공유할 때도 같은 원본에서 만들고 `--kind artifact`로 등록한다. 어느 쪽도 원본이 아니다.
- 토큰 이름을 프로젝트 CSS 변수 이름과 **같게**(`color-primary`·`space-4`·`radius-control`, 글꼴 묶음 `family-base` → `--font-family-base`) 옮긴다 — 그래야 `components.yaml`의 `preview` HTML이 그대로 미리보기로 동작한다. DTCG(이름→값 지도)는 이 형식이 읽지 못하므로 목록 형식으로 바꾼다.
- README는 DESIGN.md 절을 그대로 옮기고(원본 아님 표시), 컴포넌트마다 안내(README)를 두며 미리보기는 원본에 `preview`가 있는 것만 만든다(지어내지 않음). 글꼴 파일은 라이선스가 허락할 때만(Pretendard OFL 가능). 표지는 마지막에.
- 이 디자인 시스템은 같은 계정의 슬라이드·디자인 아티팩트가 설치해 쓴다(`/pt`).

## 7. 검수 (`run step <RUN> qa`)

검수표: `../../profiles/common/checks.yaml`(+ KRDS면 `../../profiles/krds/checks.yaml`). 화면·컴포넌트·흐름에 맞는 항목만 고른다(`applies_to`). 결과는 시안·화면마다 `qa add`로 남긴다.

| 영역 | 무엇을 | 누가·어떻게 |
| --- | --- | --- |
| 기본 품질(B·K — 모션 M은 개발 단계) | 넘침·잘림, 대비, 포커스·키보드, 입력 안내, 상태, 주요 행동, **한국어 긴 제목·조사 줄바꿈·한영 혼용·숫자·실제 용어**, **아웃라인 글자의 획 교차·글자 겹침·막힌 안쪽(K-06)**, (화면 모션 M-08은 개발 단계에서) | 도구 + 실제 화면·조작 |
| 일관성(C) | 토큰(`tokens check --dims`), **컴포넌트·레이아웃·정보 위계·이미지·용어·상태 표현**을 `direction.yaml`·`components.yaml`과 대조, 제작 요청 묶음의 기준 화면과 나란히 대조(C-09) | 대조 근거를 적음 |
| 디자인 완성도(D) | 브랜드 적합성, 위계·리듬, 이미지 선택 | **AD만 통과 판정**. 도구·AI는 `suggestion` |

```bash
node PAXIS tokens check --files 03-design/<시안>.html --dims
node PAXIS qa add 03-design/<시안>.html --check B-01 --result pass --evidence "<캡처 경로>" --evidence-kind screenshot --by "<실행자>" --run <RUN>
node PAXIS qa add 03-design/<시안>.html --check K-02 --result fail --note "<무엇이 기준에 못 미치나: 예) 본문 대비 3.8:1>" --evidence "<캡처 경로>" --by "<실행자>" --run <RUN>   # fail은 --note 필수
node PAXIS qa add 03-design/<시안>.html --check B-03 --result unverified --next "<추가 확인 방법: 실기기 키보드로 탭 순서 확인>" --by "<실행자>"
node PAXIS qa add 03-design/<시안>.html --check D-02 --result suggestion --note "<의견>" --source "<도구 이름>" --by "<실행자>"
node PAXIS qa add 03-design/<시안>.html --check C-05 --result deviation --basis "ref:<참고 자료> 또는 direction.yaml 규칙" --impact "<실제 영향>" --keep "<살릴 핵심 표현과 위치>" --fix "<그것을 유지하며 고칠 방법>" --by "<검토자>"
node PAXIS qa report           # 03-design/qa-report.md (해소 안 된 이탈·문제가 있으면 실패, 확인 못함만 있으면 종료 코드 7)
```

**검수 결과 네 가지**

| 결과 | 예 | 처리 |
| --- | --- | --- |
| 필수 결함 `fail` | 주요 버튼이 가려짐, 대비 부족, 저장 실패 후 입력 소실 | 고친 뒤 재검수 |
| 승인 의도 이탈 `deviation` | 고른 카드 구성 대신 큰 표로 바뀜, 충실형 참고의 특징이 빠짐 | 승인 방향에 맞추거나(재검수 `pass`), 새 방향을 결정으로 채택(`--decision DEC`) — 자동 허용 없음 |
| 선택적 제안 `suggestion` | 이미지 비중을 높이면 브랜드가 살 수 있음 | 다음 변경 회차 후보 |
| 확인 못함 `unverified` | 캡처만으로 키보드 조작 확인 불가 | 추가 확인 방법(`--next`) |

- **의도 이탈은 참고 자유도에 따라 판정**한다: 충실형 — 가져오기로 한 특징이 빠지면 이탈 / 재해석형 — 원리가 목적에 맞게 바뀌지 않았으면 이탈(이유 필수) / 자유 제안형 — 참고와 다른 것은 이탈이 아님(목적·사용자·브랜드에 안 맞으면 근거와 함께 문제로).
- 일관성·완성도의 문제·이탈에는 **살릴 핵심 표현(`--keep`)·실제 영향(`--impact`)·그것을 유지하며 고칠 방법(`--fix`)**을 함께 적는다(바뀌는 부분은 `--changes`). 재검수 때 `keep`에 적은 요소가 남았는지도 본다. 비평은 “어디가 → 어떤 목적·기준과 어긋나고 → 어떤 영향 → 무엇을 바꾸면”으로 쓴다. “AI스럽다·고급스럽지 않다·카드가 많다”만으로는 고치지 않는다.
- 참고 스타일과의 방향 비교(`--evidence-kind reference-compare`, 사람 판단)와 승인한 우리 화면의 회귀 검사(`visual-regression`)를 구분한다. 참고와 픽셀 단위로 같을 필요는 없다.
- 체크리스트에 없는 표현도 평가할 수 있다 — 항목 없이 남기는 통과에는 실제 확인한 근거(`--evidence`)가 필요하다.
- 검수 보고의 「판단 차이」(수정 회차, 수정 원인 — 고객 범위 변경과 그 밖, 반복 지적, 검토자 반려 이유)는 기준·입력을 고치기 위한 것이다. 사람별 평가에 쓰지 않는다. 지정 검토자의 반려는 `run finish <RUN> --status changes_requested --by <검토자> --reason "…"`로 남긴다.

- **디자인 완성도(D)를 AD가 아직 판정하지 않았으면** `--result unverified --next "AD 판정"`으로 남긴다. AD가 판정하면 AD 이름으로 `pass`·`fail`.
- 문제(`fail`)를 고친 뒤 같은 대상·항목을 다시 검수해 `pass`를 남기면 보고에서 “해결”로 따로 센다.
- **확인 못함(`unverified`)은 통과가 아니다** — 추가 확인 방법(`--next`)을 반드시 적고, 남아 있으면 검사를 `conditional`로 기록해 승인 조건으로 넘긴다.
- 캡처만으로 키보드·포커스 같은 조작 항목을 통과로 보지 않는다(도구가 막음).
- 문제(`fail`)는 고쳐서 다시 검수한 기록을 남긴다(지우지 않음).

## 8. 마무리

```bash
node PAXIS run output <RUN> --locator briefs/03-design.yaml    # 입력 양식(실행 입력이자 결과)
node PAXIS run output <RUN> --locator 03-design/directions.yaml
node PAXIS run output <RUN> --locator 03-design/direction.yaml
node PAXIS run output <RUN> --locator tokens/<이름>.tokens.json
node PAXIS run output <RUN> --locator 03-design/components.yaml
node PAXIS run output <RUN> --locator 03-design/DESIGN.md
node PAXIS run output <RUN> --locator 03-design/styleguide.html
node PAXIS run output <RUN> --locator 03-design/tokens.css
node PAXIS run output <RUN> --locator qa.yaml
node PAXIS run output <RUN> --locator 03-design/qa-report.md
node PAXIS run check <RUN> --name design --result pass          # design check
node PAXIS run check <RUN> --name tokens --result pass --detail "이탈 0, 예외 N"
node PAXIS run check <RUN> --name qa --result pass|conditional --detail "문제 0, 확인 못함 N(다음 확인: …)"
node PAXIS run finish <RUN> --status review
node PAXIS approval draft --run <RUN> --tokens
node PAXIS brain
node PAXIS pr-check
```

**다시 쓸 표현 남기기(선택)**: 이번에 만든 히어로·배경·3D 정지 표현 중(움직임·전환은 개발 단계에서 남김) 다른 프로젝트에서 다시 쓸 가치가 있는 것이 있으면 `03-design/expressions.yaml`에 적는다(`../../library/expressions/README.md`). 있는 자료(미리보기·소스·영상·이미지·재현 지시문) 하나면 되고 조절값·토큰 연결·조건은 선택이다. 재사용 권리(`rights.reuse`)와 근거(`basis`)는 반드시 적는다 — 고객 소유 결과물은 계약을 확인하고, 모르면 `ask`. `expression check` 통과 후 공용으로 옮길 때는 고객 정보를 지웠는지 확인하고 `expression promote <EXP> --checked`. 다시 쓸 것이 없으면 적지 않는다. 시작할 때 `expression list --library --kind <종류>`로 쓸 만한 표현이 있는지 먼저 본다(쓰면 참고 자료 references에 적는다).

보고: 입력(기준 기획 버전, 비어 있는 칸), 방향 후보와 AD 선택(결정 번호), 토큰·컴포넌트 구분별 수, 시안 목록, DESIGN.md·스타일 가이드 위치, 검수(영역별 통과·문제·확인 못함·제안), 남은 조건. 다음: PR → 아트디렉터 승인 → 4단계 `/proposal`.

## 채점과 모범 답안 (기획안 10장)

- 결과물을 다 만든 뒤 `references/rubric.yaml`로 스스로 채점한다: `node PAXIS run score <RUN> --scores 항목=점수,…`(0~3). 모든 항목 2점 이상이면 통과.
- 미달이면 도구가 미달 항목과 2점 기준을 보여 준다. **미달 항목만** 다시 만들고 다시 채점한다(나머지는 그대로 둔다). 다시 생성은 최대 2회.
- 2회 뒤에도 미달이면 더 만들지 않는다. 도구가 사람 판단 필요로 기록하고 멈춘다 — 보고서 “확인이 필요한 것”에 미달 항목과 시도한 것을 적고 검토자에게 넘긴다.
- `references/exemplars/`에 모범 답안이 있으면 시작 전에 읽고 **형식·수준의 기준**으로만 쓴다(내용·문장을 베끼지 않는다). 승인되고 채점을 통과한 좋은 결과물은 담당자가 `exemplar promote`로 올린다(고객 정보 제거 확인, 시험 문제와 다른 사업, 최대 3개).

## KRDS 프로젝트

`design_profile: krds`이면 `../../profiles/krds/rules.md`를 따른다. 착수 때 `krds init`으로 적용·검증표(`compliance.yaml`)를 만들고, 시안·개발 결과 HTML은 `node PAXIS krds check --files <파일들>`로 자동 점검(언어·확대·제목·대체 텍스트·레이블·건너뛰기·공식 배너)한 뒤, 기준별 적용 위치(where)·근거(evidence)를 표에 채운다. 조작으로만 확인되는 기준(키보드·오류 안내·확대)은 실제로 조작한 근거를 남긴다.

## 하지 않는 것

- 요구사항·화면 목록을 고치지 않는다(필요하면 질문 또는 `/change-request`).
- 승인되지 않은 기획 버전을 디자인 입력으로 쓰지 않는다.
- 색만 바꾼 안을 방향 후보로 내지 않는다.
- 토큰 밖 색·간격·글자 크기를 쓰지 않는다(예외는 이유와 함께 `exceptions.yaml`).
- DESIGN.md·스타일 가이드·`tokens.css`를 손으로 고치지 않는다.
- 디자인 완성도를 도구·AI 평가로 통과시키지 않는다.
- Figma·아티팩트·외부 도구 초안을 원본으로 삼지 않는다(KRDS + 경로 A의 Figma 변수는 예외 — 설계안 결정 8).

