---
name: handover
description: P.AXIS 6단계 공용 명령. 운영가이드(화면 캡처 자리 포함)·장애 대응 순서표·관리자 교육 자료·인수인계서·교육 기록·검수확인서를 양식대로 만들고, 남은 검증 근거를 채운 뒤, 승인된 결과물과 인계 문서를 납품 묶음(지문 목록)으로 모아 고객 검수확인서와 함께 납품을 마감한다. 납품 뒤 유지보수 요청은 /change-request로 받는다. P.AXIS 프로젝트 폴더에서 "납품", "인수인계", "운영가이드", "검수", "/handover"를 요청받으면 사용한다.
version: 0.5.2
---

# /handover — 납품·인계 (P.AXIS 6단계)

넘어가는 기준(설계안): **고객 검수확인서.** 무엇을(지문 목록), 어떤 승인에 근거해(승인 묶음), 어떤 문서와 함께(운영가이드·장애 대응 순서표·관리자 교육 자료·인수인계서·교육 기록) 넘겼는지 남긴다.

## 기록 규칙

`/rfp-analysis`의 「기록 규칙」과 같다.

## 0. 준비

- 도구: `../../tools/paxis.mjs`를 **절대경로로 바꿔** 쓴다(아래 `PAXIS`). `BRAIN.md`, `05-dev/verification-report.md`를 읽는다.
- 5단계 승인이 있어야 한다. `PAXIS approval recheck`를 먼저 돌려 승인 뒤 바뀐 결과물이 없는지 본다(있으면 멈추고 알림).
- **요청 양식(`briefs/06-ops.yaml`)을 먼저 읽는다.** 납품 형식(설계안의 이 단계 사람 결정: 무엇을 어떤 형태로 — 소스·디자인 원본·문서·계정), 하자보수 시작일, 교육 일정, 관리 화면·캡처 크기, 접속 주소, 계정 전달 방법, 백업·장애 연락 순서, 고객 검수 담당이 여기 있다.
  - 필수 칸(`deliverables`, `warranty.start`, `training.sessions`, `access.account_handoff`, `operations.contacts`, `client_acceptor`)이 비어 있으면 문서를 만들지 말고 PM에게 **한 번에 모아** 묻는다. 답은 양식에 적어 커밋한 뒤 실행을 시작한다(양식은 실행 입력). 실행 중에 받은 답은 양식을 고치지 않고 `run note --kind answer --question`으로 남긴다.
  - 양식 파일이 없는 예전 프로젝트는 라이브러리의 `templates/project/briefs/06-ops.yaml`을 복사해 채운다.
  - 비밀번호·접속 키는 양식에도 쓰지 않는다(전달 방법만).

## 1. 실행 시작

```bash
node PAXIS run start --stage 06-ops --target handover --skill handover@0.5.1 --executor "<실행자>" \
  --inputs requirements.yaml,verification.yaml,briefs/06-ops.yaml --instruction "<요청한 말 그대로>" --by "<말한 사람>"
```

## 2. 인계 문서 (`run step <RUN> docs`)

`references/`의 양식 그대로 `06-ops/`에 쓴다.

- `06-ops/operation-guide.md` — 운영가이드(`operation-guide-template.md`): 관리 화면 사용법(화면 번호별), 콘텐츠 등록 절차, 계정·권한, 백업·장애 대응, 문의처.
  - **화면 캡처**: 관리 화면마다 양식의 캡처 자리(`captures/<화면id>-<desktop|mobile>.png` — 3단계 `shots`·리뷰 묶음과 같은 이름, 예전 `-pc.png`도 인정, 폴더 `06-ops/captures/`, 크기는 요청 양식의 `capture_sizes`)를 남긴다. 검수용 화면(가상 데이터)을 `node PAXIS capture <html 파일 | 검수 주소> --screen <화면id> --out 06-ops/captures`로 찍는다 — 크기를 적지 않으면 양식의 `capture_sizes`를 읽고, 모바일은 390px·데스크톱은 1440px 폭으로 정확히 맞춘다(헤드리스 크롬 화면 폭 맞추기). 한 구획만 찍으려면 주소 끝에 `#요소id`를 붙인다(그 요소로 스크롤해 찍음). 찍은 화면이 거의 한 색(빈 화면)이면 저장하지 않고 종료 코드 7(“빈 화면 — 다시 찍기 필요”)로 끝나므로, 원인을 고쳐 다시 찍는다. 출력에 △(폭이 다름·로드 신호 없음·가로 넘침)가 있으면 그 캡처를 그대로 쓰지 말고 원인을 보고한다. 로그인이 필요한 관리 화면처럼 명령으로 열 수 없는 화면은 사람이 찍어 같은 이름으로 넣는다. 캡처를 지어내거나 다른 화면 캡처로 채우지 않는다. 못 찍은 캡처는 “캡처 예정”으로 두고 문서 끝 「남은 것」과 보고에 적는다.
- `06-ops/incident-runbook.md` — 장애 대응 순서표(`incident-runbook-template.md`): 연락 순서, 증상별 **증상 → 먼저 확인할 것 → 연락 순서 → 임시 조치 → 기록**, 복구 뒤 확인, 장애 기록 표. 연락처·서버 정보는 요청 양식의 `operations`·`access`와 인수인계서에서만 옮기고, 없으면 “확인 필요”로 둔다.
- `06-ops/training-material.md` — 관리자 교육 자료(`training-material-template.md`): 목차, 화면별 따라 하기(운영가이드와 같은 캡처), 자주 묻는 질문, 확인 문제. 운영가이드와 다른 내용을 새로 쓰지 않는다. 교육 **전에** 만든다(교육 실시 기록과 다름).
- `06-ops/handover.md` — 인수인계서(`handover-template.md`): 납품 목록(납품 묶음 지문과 연결), 계정·접속 정보 **전달 방법**(비밀번호 자체는 문서에 쓰지 않음), 하자보수 기간·범위(요구사항 번호), 남은 일.
- `06-ops/training-record.md` — 교육 실시 기록(`training-record-template.md`): 일시·대상·내용·참석자. 실제로 실시한 뒤에만 쓴다.
- 운영·납품 요구사항(operation·delivery)의 남은 검증 근거를 더한다: `verify add <REQ> --type guide|training|handover|document --locator 06-ops/<문서> --result pass …`. 교육 자료 제공 요구사항은 `06-ops/training-material.md`, 교육 실시 요구사항은 `06-ops/training-record.md`가 근거다. 근거를 더해도 5단계 승인은 유지된다(앞부분만 비교).
- 최종 검증 리포트는 6단계 폴더에 새로 만든다(5단계 리포트는 승인본이라 덮어쓰지 않음): `PAXIS verify report --out 06-ops/verification-report.md`. 미완료가 남으면 검사를 `conditional`로 남기고 승인 때 조건을 적는다.

### 완료 보고서

납품 묶음을 만들기 전에 프로젝트 종료 보고서를 만든다 — `node PAXIS doc completion --pdf` → `reports/doc-completion/`(읽는 문서, PULIP 보고서 템플릿, 근거 목록 `doc-completion.sources.json`). 수행 범위·요구사항별 결과(**완료 = 검증 근거가 붙은 것**, 진행·계획·제외는 따로)·검증·검수 결과·최종 산출물(납품 묶음 지문)·인수인계 문서·남은 사항. 숫자와 상태는 기록에서만 나오고 보고서에 따로 적지 않는다. 상태는 “근거 확인”·“구현함 · 고객 자료 받은 뒤 확인”·“확인 못함 · 자료 대기”·“미구현 · 조정 필요”를 섞지 않는다(화면·시험 근거가 통과한 항목을 미구현으로 쓰지 않음). 보고서는 묶음보다 먼저 만들므로 “납품 묶음과 함께 전달”로 적힌다 — 묶음을 만든 뒤 다시 만들면 묶음 차수가 들어간다. 고객 제출용이라 내부 번호·파일 경로·도구 이름은 도구가 쉬운 말로 바꾸고, 남으면 만들지 않는다(파일도 남지 않음). 등록: `run output <RUN> --locator reports/doc-completion/index.html`(PDF는 `deliver pack --files`에 함께 넣어도 된다).

## 3. 납품 묶음 (`run step <RUN> pack`)

KRDS 프로젝트(`design_profile: krds`)는 먼저 적용·검증표를 납품 기준으로 맞춘다: `node PAXIS krds check --delivery` — 모든 기준이 검증 완료(근거)·해당 없음(근거)·예외(근거+승인 결정)이고 판본이 확정돼야 한다. 채우지 못하면 `deliver pack`이 멈춘다. `compliance.yaml`은 납품 묶음에 넣어 고객에게 제출한다(`--files`에 추가). 규칙: `../../profiles/krds/rules.md`.

```bash
node PAXIS deliver pack --files 06-ops/operation-guide.md,06-ops/incident-runbook.md,06-ops/training-material.md,06-ops/handover.md,06-ops/verification-report.md[,06-ops/training-record.md][,06-ops/captures/<화면id>-<desktop|mobile>.png …][,reports/doc-completion/doc-completion.pdf]
```

- `06-ops/delivery-NN/`에 작업 이름표별 최신 승인 결과물과 인계 문서 사본, `manifest.yaml`(파일·지문·근거 승인)이 생긴다. **고객 제출용 목록 원칙: 결과물·안내서·보고서만** — 내부 기록(요청 양식 `briefs/*`의 팀원 발언 원문, `project.yaml`의 사람·검토자, `qa.yaml`, 실행·승인·결정 기록, 디자인 해석 기록)과 고객에게 보이지 않기로 한 탈락안은 도구가 빼고 `manifest.yaml`의 `excluded`에 이유를 남긴다. 발표·보고서 사본은 그림·글꼴 등 부속 파일까지 함께 들어간다. 승인 뒤 바뀐 결과물이 있으면 도구가 멈춘다. 등록은 `manifest.yaml`만 하면 묶음 안 사본은 등록된 것으로 본다.
- **납품 폴더 안 사본은 고객에게 그대로 간다** — 사람 이름·내부 번호(RUN-·INS-·APV-·DEC-·CR-·EV-)를 넣지 않는다. 도구가 `manifest.yaml`의 승인자를 역할(예: PM·개발리드)로 적고 승인 번호를 빼며, `verification.yaml` 사본은 근거·실행 번호를 빼고 기록한 사람을 역할로 바꾼다(근거 파일 지문 sha256은 그대로, manifest에는 승인 원본 지문과 사본 지문 `delivered_sha256`을 함께). **전체 기록(승인 번호·승인자 이름·원본 대응)은 납품 폴더 밖 `06-ops/delivery-NN.record.yaml`에** 남는다 — 손으로 고치지 않으며(`pr-check`가 지문 대조), 고객에게 보내지 않는다.
- **다른 승인 문서의 텍스트 사본(.md·.html·.yaml·.json·.txt 등)도 같다** — 원본은 그대로(승인 지문 유지) 두고, 납품 폴더 사본에서만 내부 번호(RUN-·INS-·APV-·DEC-·CR-·EV-·REF-)를 걷어내고 사람 이름을 역할로 바꾼다(REQ-·Q-·SCR- 번호는 남김, manifest에 `delivered_sha256`). 걷어낼 수 없는 발표 PDF·PPTX는 근거 목록(`<덱>.sources.json`)으로 내부 번호 검사를 통과한 판인지 확인하고, 확인 안 되는 예전 판은 빼서 `excluded`에 “예전 판 — 다시 만들기 필요”로 남긴다(`pt`로 다시 만든 뒤 묶음). 걷어낸 뒤에도 남으면 파일·줄을 알리고 묶음을 막는다 — 원본을 고쳐 다시 승인받거나 다시 만든다.
- 인수인계서의 납품 목록에는 지문을 옮겨 적지 않고 “`06-ops/delivery-NN/manifest.yaml` 참조”라고 쓴다(문서가 묶음 안에 들어가므로).
- 고객 검수확인서는 `references/acceptance-template.md` 양식으로 받는다. 한 줄 메일은 검수확인서가 아니다 — 양식 회신을 요청한다.
- 코드·Figma 원본처럼 Git 밖 결과물은 인수인계서에 주소·커밋·버전을 적는다.

## 4. 고객 검수

- 고객 검수확인서(`acceptance-template.md` 양식, 고객 서명·회신)를 받아 `sources/approvals/` 등에 저장한다. 말로 받은 검수는 근거가 아니다.

```bash
node PAXIS run output <RUN> --locator 06-ops/operation-guide.md   # incident-runbook.md, training-material.md, handover.md, training-record.md, delivery-NN/manifest.yaml도 같은 방식
node PAXIS run check <RUN> --name verification --result pass --detail "모든 요구사항 검증 완료"   # 남은 것이 있으면 conditional + 승인 때 --condition
node PAXIS run finish <RUN> --status review
node PAXIS approval draft --run <RUN>
node PAXIS approval approve <APV> --approver "<PM 이름>" --client-evidence "<고객 검수확인서 경로>" [--note "<승인 메모>"]   # 06-ops 지정 검토자: PM·개발 리드 — project.yaml people에 역할→사람이 있으면 사람 이름으로(기록은 “이름(역할)”)
# 최종 관문은 git 승인(PR 리뷰 · CODEOWNERS 지정 검토자)이다. approval approve는 그 전의 확인 기록이며 Claude는 승인하지 않는다.
node PAXIS brain
node PAXIS report     # 프로젝트 종합 보고서
```

## 5. 운영·유지보수

- 납품 뒤 고객 요청은 모두 `/change-request`로 받는다(`--stage 06-ops`). 결함은 하자보수 기간·범위(인수인계서) 안인지 근거에 적는다.
- 정기 보고: `PAXIS cr report --stage 06-ops --out 06-ops/maintenance-<YYYY-MM>.md` — 기간 중 요청·분류·처리 결과.
- 반영은 해당 단계 명령을 `--mode revise --cr <CR>`로 실행하고, 바뀐 결과물은 다시 승인·납품 묶음(새 차수)으로 남긴다.

## 채점과 모범 답안 (기획안 10장)

- 결과물을 다 만든 뒤 `references/rubric.yaml`로 스스로 채점한다: `node PAXIS run score <RUN> --scores 항목=점수,…`(0~3). 모든 항목 2점 이상이면 통과.
- 미달이면 도구가 미달 항목과 2점 기준을 보여 준다. **미달 항목만** 다시 만들고 다시 채점한다(나머지는 그대로 둔다). 다시 생성은 최대 2회.
- 2회 뒤에도 미달이면 더 만들지 않는다. 도구가 사람 판단 필요로 기록하고 멈춘다 — 보고서 “확인이 필요한 것”에 미달 항목과 시도한 것을 적고 검토자에게 넘긴다.
- `references/exemplars/`에 모범 답안이 있으면 시작 전에 읽고 **형식·수준의 기준**으로만 쓴다(내용·문장을 베끼지 않는다). 승인되고 채점을 통과한 좋은 결과물은 담당자가 `exemplar promote`로 올린다(고객 정보 제거 확인, 시험 문제와 다른 사업, 최대 3개).

## 하지 않는 것

- 비밀번호·키를 문서에 쓰지 않는다(전달 방법만).
- 실시하지 않은 교육을 기록하지 않는다.
- 찍지 않은 화면 캡처를 있는 것처럼 쓰지 않는다(“캡처 예정”으로 남김).
- 고객 검수확인서 없이 6단계를 승인하지 않는다.
