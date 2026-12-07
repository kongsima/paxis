---
name: proposal-deck
description: P.AXIS 4단계 정식 명령(기획안 “4단계 · /proposal-deck 고객 제시용 시안”). 승인된 디자인 시안으로 고객 리뷰 묶음(시안 사본·지문·안내 페이지)과 공유 링크, 고객 제안 발표(PULIP 발표 템플릿 — 고객 과제 → 제안 방향 → 실제 시안·동작 → 요구사항 반영 → 변경 전후 → 판단 근거 → 확인·결정 요청)를 만들어 고객에게 보이고, 받은 피드백을 수정 요청으로 접수·분류해 반영표를 만든 뒤, 고객 승인 근거와 함께 시안을 확정(버전 고정)한다. 옛 이름 /proposal도 이 명령이다. P.AXIS 프로젝트 폴더에서 "고객 시안", "시안 제안", "고객 발표", "제안 발표", "시안 보고", "고객 리뷰", "피드백 정리", "시안 승인", "/proposal-deck", "/proposal"을 요청받으면 사용한다.
version: 0.5.0
---

# /proposal-deck — 고객 제시용 시안·발표 (P.AXIS 4단계)

기획안 4단계를 그대로 실행하는 정식 명령이다(옛 이름 `/proposal`도 이 절차). 안에서는 리뷰 묶음(`review pack`)·공유 링크(`/deploy`)·고객 제안 발표(`pt --audience client --focus proposal`)·수정 요청(`/change-request`)·승인을 차례로 쓴다.

고객에게 무엇을 보였는지(정확한 판), 고객이 무엇을 말했는지(원문), 그걸 어떻게 처리했는지(분류·PM 결정·반영), 고객이 무엇을 승인했는지(근거)를 빠짐없이 남기는 고정 절차다.

## 기록 규칙

`/rfp-analysis`의 「기록 규칙」과 같다. 고객 피드백은 지시 기록(`run note`)이 아니라 **수정 요청**(`/change-request`, `cr` 명령)으로 남긴다 — 팀원이 한 말만 지시 기록이다.

## 기본 모드 — 고객 컨펌 단계 없음(2026-12-02, 설계 `C:/P.AXIS/docs/paxis-flow-first-delivery.md` 2차)

`node PAXIS mode`가 `basic`이면 이 스킬의 0~5절을 쓰지 않는다. 기본 모드는 기획 → 디자인 → 개발 → **서지 게시**까지 한 번에 가고, 고객에게는 서지 주소(`<슬러그>-dev-vN.surge.sh`)를 보이며 컨펌은 P.AXIS 밖에서 받는다. 고칠 것은 팀원이 정리해 팀데스크 개발 단계의 「N차 작업 시작」에 붙여 넣는다.
- 고객용 발표 자료가 따로 필요하면 `/pt`(`node PAXIS pt --audience client`)로 만든다. 예전 제안 기록(`proposals/P-…`)이 있는 프로젝트의 `review pack --proposal`은 이력 확인용으로만 남아 있다.
- 이 스킬이 고객 컨펌을 기록하지 않는다(그런 단계가 없음). 정밀 모드는 아래 0~5절 그대로.

## 0. 준비

- 도구: `../../tools/paxis.mjs`를 **절대경로로 바꿔** 쓴다(아래 `PAXIS`). `BRAIN.md`를 읽는다.
- 3단계 승인 묶음(`03-design:*`, approved)이 있어야 한다. 없으면 멈추고 진행 여부를 묻는다(진행하면 결정으로 남김).
- 보일 시안: 3단계 결과물(코드 시안 HTML, 내보내기본 PNG·PDF, 스타일 가이드). Figma·아티팩트 시안은 **내보내기본**을 보인다(판을 고정하기 위해).
- **요청 양식(`briefs/04-proposal.yaml`)을 먼저 읽는다.** 회차, 보일 시안(`show_files`), 고객에게 확인받을 것(`asks`), 회신 기한, 고객·우리 담당, 전달 방법, 게시 허용 여부, 발표 판(PDF·PPTX)이 여기 있다.
  - 필수 칸(`round`, `show_files`, `asks`, `reply_due`, `client_contact`, `our_contact`, `delivery_method`)이 비어 있으면 묶음을 만들지 말고 PM·아트디렉터에게 **한 번에 모아** 묻는다. 답은 양식에 적어 커밋한 뒤 실행을 시작한다(양식은 실행 입력). 실행 중에 받은 답은 양식을 고치지 않고 `run note --kind answer --question`으로 남긴다.
  - 양식 파일이 없는 예전 프로젝트는 라이브러리의 `templates/project/briefs/04-proposal.yaml`을 복사해 채운다. 회차마다 양식을 고쳐 다시 커밋한다.
  - 고객 피드백은 양식에 적지 않는다(3절 `/change-request`).

## 1. 실행 시작과 제시 범위 결정

```bash
node PAXIS run start --stage 04-proposal --target review --skill proposal-deck@0.5.0 --executor "<실행자>" \
  --inputs briefs/04-proposal.yaml,<보일 시안 파일들> --instruction "<요청한 말 그대로>" --by "<말한 사람>"
```

제시 범위는 요청 양식(`show_files`·`show_scope`·`asks`·`reply_due`·`client_contact`·`delivery_method`)을 그대로 쓴다. 양식에 없고 실행 중에 정한 것만 사람(PM·아트디렉터)에게 한 번에 묻고 `run note --kind answer --question`으로 기록한다: **제시 범위**(어느 시안·몇 안), 고객에게 확인받을 것(3~5개), 회신 기한, 고객 쪽 담당자, 전달 방법.

## 2. 고객 리뷰 묶음 (`run step <RUN> pack`)

```bash
node PAXIS review pack --title "<N차 시안 검토>" --files <시안 파일들> --asks "<확인1>|<확인2>|<확인3>" --due <YYYY-MM-DD> --contact "<우리 담당>"
# 값은 요청 양식에서: --title ← round, --files ← show_files, --asks ← asks, --due ← reply_due, --contact ← our_contact
```

- `04-proposal/review-NN/`에 시안 사본, `manifest.yaml`(보인 파일과 지문), 고객용 안내 페이지 `index.html`이 생긴다. 이 폴더가 “무엇을 보였는가”의 증거다. 보인 뒤에는 고치지 않는다 — 다시 보이면 새 회차.
- **전달**: 파일로 보내거나, 공유 주소가 필요하면 Claude 아티팩트(비공개 기본, 링크 공유)나 `/deploy`(Surge 무료, `고객사-proposal-v번호.surge.sh`, 점검 통과 실행만·게시 때마다 실행자 확인)로 게시한다. 외부 게시는 실행자 확인을 받고, 고객 자료·대외비가 들어 있으면 게시하지 않는다. 게시했으면 `run output <RUN> --kind artifact|deploy --locator "<주소>"`.
- 등록: `run output <RUN> --locator 04-proposal/review-NN/index.html`, `…/manifest.yaml`, 그리고 사본 파일들.

## 2-1. 고객 제안 발표 (`run step <RUN> deck`)

리뷰 묶음을 만든 뒤, 같은 회차를 고객에게 설명할 발표를 만든다. 사실은 기록에서만 — 발표용으로 따로 적지 않는다.

```bash
node PAXIS pt --audience client --focus proposal [--pdf] [--pptx] [--deck review]   # 04-proposal/deck-NN/ (근거 목록 deck-NN.sources.json)
node PAXIS run output <RUN> --locator 04-proposal/deck-NN/index.html
```

- 구성(`config/publishing.yaml` toc.client_proposal): **고객의 과제**(필수 요구) → **제안 방향**(고른 방향·먼저 보여 줄 것·확인된 인상) → **실제 시안과 동작**(캡처 + 공유 링크 `deployments.yaml`) → **요구사항 반영**(필수 요구 ↔ 화면, 확인 여부) → **변경 전후**(결정된 수정 요청) → **판단 근거**(판단 기준 적합도·감수한 점) → **확인·결정 요청**(리뷰 묶음의 확인 요청·보류/견적 건).
- 고객이 판단할 정보가 먼저 보이게 한다. 내부 도구·기술 설명은 판단에 필요한 만큼만 — 내부 표기(명령·기록 번호)가 보이면 도구가 생성을 막는다. 사람 이름은 넣지 않는다.
- 회사 표기는 “P.AXIS │ by PULIP”(팍스지오 사이트와 같은 방식, `config/publishing.yaml` brand). 프로젝트마다 바꿀 것은 `project.yaml`의 `publishing:`.
- 덱 번호: 같은 입력으로 다시 돌리면(HTML → `--pdf` → `--pptx`를 따로 돌려도) **마지막 덱 폴더에 판을 더한다**(새 번호를 만들지 않음). 리뷰 묶음 회차와 번호를 맞추려면 `--deck review`(최신 `review-NN`과 같은 번호), 특정 번호는 `--deck <번호>`.
- 변경 전후 장은 수정 요청의 바뀐 곳(`cr add|apply --where "#요소id"`)으로 스크롤해 찍고, 위치가 없으면 전체 페이지 축소본을 쓴다. 요청 양식에서 고객에게 “보이지 않음”으로 정한 탈락안(`hide_directions: [DIR-B]` 또는 `show_scope`의 “DIR-B는 보이지 않음”)은 고객용 발표에서 뺀다.
- 보낼 판이 필요하면 `--pdf`(정적)·`--pptx`(이미지형 + 발표자 노트). 효과가 있는 HTML이 원본이다. 만들지·어떤 판인지는 요청 양식 `deck`(make·formats·with_process)을 따른다.
- 디자인을 어떻게 도출했는지 고객에게 함께 설명하려면 `pt --audience process --client`(디자인 도출 과정 — 공개로 지정한 팀원의 말만 정제된 표기로, `instruction share`)를 덧붙인다.

## 3. 피드백 받기 (`run step <RUN> feedback`)

- 고객 회신은 요청 하나마다 `/change-request` 절차로 접수한다(`cr add --stage 04-proposal`, 원문 그대로). 한 메일에 여러 의견이면 의견마다 따로.
- 분류(결함·범위 내 수정·추가 요청)와 영향 범위까지 `/change-request` 2절대로 한다. PM 결정은 PM이 한다.
- 피드백 분류표를 만든다:

```bash
node PAXIS cr report --stage 04-proposal --out 04-proposal/feedback-NN.md
node PAXIS run output <RUN> --locator 04-proposal/feedback-NN.md
```

- 반영으로 결정된 것은 3단계 작업을 `--mode revise --cr <CR>`로 다시 실행하고(팀원의 새 지시가 없으면 `--instruction` 없이), **고친 시안을 3단계 지정 검토자에게 다시 승인받은 뒤** 다음 회차 묶음을 만든다(1~3절 반복). 3단계 재승인 없이는 도구가 4단계 승인을 거부한다. 회차마다 같은 실행을 이어 쓰지 말고 회차별로 이 명령을 새로 실행한다(`--mode revise`, 새 지시가 없으면 `--instruction` 없이 — 앞 회차 지시를 이어받음). 앞 회차 실행은 피드백 분류표를 등록한 뒤 `run finish --status review`로 끝낸다(승인 묶음은 마지막 회차에서만).
- 피드백 분류표는 보인 회차 폴더(`review-NN/`) 밖에 둔다 — 회차 폴더는 보인 뒤 고치지 않는다.

## 4. 고객 승인 (`run step <RUN> approval`)

- 고객이 승인하면 **승인 근거**(회신 메일·회의록·서명 문서)를 `sources/approvals/` 등 프로젝트 안에 저장하거나 주소를 확보한다. 말로 받은 승인은 근거가 아니다 — 글로 다시 받는다.
- 반영한 수정 요청은 4단계 승인 전에 `cr confirm <CR> --evidence "<같은 근거>"`로 고객 확인을 기록한다.
- 보류·별도 견적으로 결정된 요청은 열린 상태로 남는다(`cr list`). 견적이 승인되면 PM이 다시 `cr decide … --decision accept`, 끝내려면 `cr close`.

```bash
node PAXIS run check <RUN> --name client-feedback --result pass --detail "N건 중 반영 a·보류 b·견적 c·반영 안 함 d, 결정 전 0"
node PAXIS run finish <RUN> --status review
node PAXIS approval draft --run <RUN>
# 지정 검토자(아트디렉터)가 PR을 승인한 뒤 — 고객 승인 근거 없이는 도구가 승인을 거부한다
node PAXIS approval approve <APV> --approver "<아트디렉터 이름>" --client-evidence "<근거 경로·주소>" [--note "<승인 메모>"]   # project.yaml people에 역할→사람이 있으면 사람 이름으로(기록은 “이름(역할)”)
# 최종 관문은 git 승인(PR 리뷰 · CODEOWNERS 지정 검토자)이다. approval approve는 그 전의 확인 기록이다.
node PAXIS brain
node PAXIS pr-check
```

- 결정 전인 수정 요청이 남아 있으면 `client-feedback` 검사는 `fail`이다(먼저 PM 결정).

보고: 회차, 보인 시안(파일·지문), 피드백 건수(분류·결정별), 다시 그린 것, 고객 승인 근거, 남은 것(보류·견적). 다음: 5단계 개발.

## 채점과 모범 답안 (기획안 10장)

- 결과물을 다 만든 뒤 `references/rubric.yaml`로 스스로 채점한다: `node PAXIS run score <RUN> --scores 항목=점수,…`(0~3). 모든 항목 2점 이상이면 통과.
- 미달이면 도구가 미달 항목과 2점 기준을 보여 준다. **미달 항목만** 다시 만들고 다시 채점한다(나머지는 그대로 둔다). 다시 생성은 최대 2회.
- 2회 뒤에도 미달이면 더 만들지 않는다. 도구가 사람 판단 필요로 기록하고 멈춘다 — 보고서 “확인이 필요한 것”에 미달 항목과 시도한 것을 적고 검토자에게 넘긴다.
- `references/exemplars/`에 모범 답안이 있으면 시작 전에 읽고 **형식·수준의 기준**으로만 쓴다(내용·문장을 베끼지 않는다). 승인되고 채점을 통과한 좋은 결과물은 담당자가 `exemplar promote`로 올린다(고객 정보 제거 확인, 시험 문제와 다른 사업, 최대 3개).

## 하지 않는 것

- 보인 회차 폴더를 고치지 않는다(새 회차를 만든다).
- 고객 피드백을 요약해서 기록하지 않는다(원문 그대로, 요청마다).
- 반영 여부·일정을 고객에게 약속하지 않는다(PM 결정 뒤 안내).
- 고객 승인 근거 없이 4단계를 승인하지 않는다.
