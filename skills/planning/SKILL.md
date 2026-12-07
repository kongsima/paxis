---
name: planning
description: P.AXIS 2단계 공용 명령. 승인된 요구사항(requirements.yaml)으로 정보 구조(IA)와 화면 목록(screens.yaml), 화면별 기능정의, 아키텍처 검토 문서를 만들고 모든 화면·기능 요구사항을 화면에 연결한 뒤 실행 기록과 승인 묶음 초안까지 남긴다. P.AXIS 프로젝트 폴더에서 "기획", "IA", "사이트맵", "화면 설계", "기능정의", "/planning"을 요청받으면 사용한다.
version: 0.1.4
---

# /planning — 기획 (P.AXIS 2단계)

누가 실행해도 같은 구조·같은 검사 기준을 통과하는 기획 결과를 내는 고정 절차다. 순서를 건너뛰거나 바꾸지 않는다.

## 기록 규칙 (모든 절에 적용)

`/rfp-analysis`의 「기록 규칙」과 같다: 팀원이 한 말은 `run start --instruction --by`·`run note`로 원문 그대로, 처리한 뒤 `instruction result`로 반영 결과, 실행자 판단은 `decision add`로 남긴다. 이 기록은 `PROMPTS.md`·`HISTORY.md`로 문서화되는 산출물이다.

## 0. 준비

- 도구: 이 스킬 폴더의 `../../tools/paxis.mjs`를 **절대경로로 바꿔** 쓴다(아래 `PAXIS`). 작업 폴더는 P.AXIS 프로젝트 폴더.
- `BRAIN.md`를 먼저 읽고, 원본은 `project.yaml`·`requirements.yaml`·`screens.yaml`이다. `design_profile`이 `krds`면 `../../profiles/krds/rules.md`도 읽는다.
- **입력 확인**:
  - 요구사항이 있으면 1단계 승인 묶음(`approvals/`에서 `01-rfp:requirements`, 상태 `approved`)이 있어야 한다. 없으면 멈추고 “1단계 승인 전에 기획을 시작할지” 실행자에게 묻는다. 진행하면 결정으로 남긴다.
  - 1단계를 건너뛴 프로젝트(요구사항 없음)면 `briefs/02-planning.yaml`(목적·사용자·화면 범위)을 입력으로 쓴다. 비어 있으면 한 번에 모아 묻는다. 이때는 요구사항 연결 대신 브리프 항목 연결로 점검한다.

## 1. 실행 시작과 사람의 결정

```bash
node PAXIS run start --stage 02-planning --target ia --skill planning@0.1.4 --executor "<실행자>" \
  --inputs requirements.yaml,project.yaml --model "<모델>" --instruction "<요청한 말 그대로>" --by "<말한 사람>"
```

`run start`가 알려 주는 시작 지시 번호(`ℹ 시작 지시 기록: INS-…`)를 기억한다.

팀원 지시가 이 단계 산출물 일부만 말해도(예: “IA랑 기능정의까지”) IA·기능정의·아키텍처 검토는 모두 만든다(단계 산출물이 다음 단계의 입력이므로). 지시에 없던 것을 만들었다고 보고에 적는다.

설계안이 이 단계 시작에 사람에게 정하게 한 것: **주 사용자·우선순위, 기술 구조**. 실행자에게 한 번에 묻고 답을 `run note --kind answer --question`으로 기록한다. 답이 없으면 요구사항·질문지에서 알 수 있는 것만 쓰고 모르는 것은 질문(Q-…)으로 남긴다.

## 2. 정보 구조와 화면 목록 (`run step <RUN> ia`)

`screens.yaml`을 쓴다(스키마 `../../schemas/screens.schema.json`).

- **화면의 단위는 고유한 틀(템플릿)**이다. 내용 종류만 다르고 틀이 같은 페이지(예: 공연·전시·교육 상세)는 한 화면으로 두고 `functions`·`notes`에 대상을 적는다. 틀이 정말 다르면(입력 단계·구성 요소가 다름) 나눈다. 팝업은 **되돌릴 수 없는 동작의 확인**(삭제·취소·제출)일 때만 화면으로 둔다. 안내·알림 팝업은 화면이 아니라 그 화면의 `functions`에 적는다.
- 화면 번호 `SCR-001`부터. `name`은 사용자가 보는 이름, `path`는 주소 예정값(모르면 생략), `kind`는 page·section·popup·admin·external, `parent`로 계층(IA)을 만든다. 최상위는 `parent`를 쓰지 않는다.
- `reqs`: 이 화면이 실현하는 요구사항. **feature·content 요구사항은 모두 하나 이상의 화면에 연결**한다(도구가 검사). design·performance·security·accessibility·operation·delivery는 화면에 억지로 붙이지 않는다 — 여러 화면에 걸친 것은 기능정의의 「공통 기준」에 적는다.
- `functions`: 화면의 주요 기능을 짧은 명사구로(기능정의의 요약). `audience`: 주 사용자 — **목록(배열)**으로 쓴다. 한 명이어도 `audience: [일반 방문자]`처럼 대괄호로 감싼다(문자열로 쓰면 `validate`가 “must be array”로 막음).
- 관리자 기능은 `kind: admin` 화면으로 따로 둔다. **관리 기능 요구사항(CMS 등록·수정 등)은 관리자 화면에만 연결**하고, 그 결과가 보이는 사용자 화면에는 붙이지 않는다.
- 요구사항의 동작 일부라도 **그 화면에서 일어나면**(예: 상세 화면의 신청 버튼) `reqs`에 넣는다. 화면에서 아무 동작도 하지 않고 존재만 필요하면 전제 화면이다.
- 요구사항이 암시하는 관리자 화면(예: “처리 상태”를 바꿀 주체)은 전제 화면으로 만들고, 필요 여부를 질문으로 확인한다. security 요구사항의 합격 조건에 “조회”가 있어도 조회 화면은 만들지 않고 질문으로 돌린다.
- 요구사항이 **전제하는 화면**(“로그인한 회원” → 로그인)은 만들되 `reqs`에 넣지 않고 `notes`에 “REQ-004 전제”로 적는다. 방식이 정해지지 않았으면(회원 방식 등) 질문을 만든다.
- 그 밖에 원문·요구사항에 근거가 없는 화면(메인, 정책 페이지 등)은 꼭 필요할 때만 만들고 `notes`에 “요구사항 없음 — 필요 이유”를 적는다. 같은 성격의 화면은 질문 하나로 묶어 확인한다. **요구사항을 새로 만들지 않는다.**
- YAML 문자열에 `: `(예: “예: …”)가 들어가면 따옴표로 감싼다.
- 새 질문은 `requirements.yaml`의 `questions`에 마지막 번호 다음부터 더하고(`about`에 관련 REQ), 6절에서 등록한다. 질문을 더해도 1단계 요구사항 승인은 유지된다(도구가 요구사항 내용만 비교).
- 화이트보드에서 팀과 IA를 먼저 그렸다면(아래 5절), 확정된 내용만 옮긴다. 화이트보드가 원본이 아니다 — `screens.yaml`이 원본이다.

## 3. 기능정의 (`run step <RUN> spec`)

`02-planning/functional-spec.md` — `references/functional-spec-template.md` 목차 그대로.

- 화면마다: 목적, 주 사용자, 구성 요소, 기능(요구사항 번호와 합격 조건 연결), 상태·예외(빈 결과·오류·권한 없음), 관리 방법(CMS 등).
- 「공통 기준」: 화면에 붙이지 않은 요구사항(디자인·성능·보안·접근성·운영·납품)을 번호와 함께 어디서 어떻게 확인하는지(검증 근거 유형).
- 수치·조건은 요구사항·질문 답변에 있는 것만 쓴다. 없으면 “Q-00N 답변 기준”.

## 4. 아키텍처 검토 (`run step <RUN> architecture`)

`02-planning/architecture.md` — `references/architecture-template.md` 목차 그대로. `project.yaml`의 `constraints`(CMS·회원·연동·호스팅·브라우저)를 기준으로 구성안, 미정 항목과 질문 번호, 위험을 적는다. 기술 선택을 확정하지 않는다 — 선택지는 “제안”으로 적고 개발 리드 결정을 받는다. 새로 알게 된 기술 조건과, 요청 양식(`known_constraints`)에 있었는데 `constraints`에 빠진 값을 `project.yaml`의 `constraints`에 반영한다(`/rfp-analysis` 5절 형식). 고객이 아니라 개발 리드가 정할 항목은 질문을 만들지 않고 `notes`에 `"<항목>: 개발 리드 결정 — architecture.md"`로 적는다.

## 5. 화이트보드·문서 아티팩트 (선택)

팀 회의로 IA를 정할 때는 Claude 앱의 **화이트보드**(Whiteboard) 아티팩트에 화면 묶음과 흐름을 그려 함께 고친다. 고객·팀 공유용 기획서가 필요하면 **문서**(Docs) 아티팩트로 기능정의를 옮긴다. 어느 쪽이든:

```bash
node PAXIS run output <RUN> --kind artifact --locator "<아티팩트 주소>" --external-id "<아티팩트 이름>"
```

아티팩트는 원본이 아니다. 원본은 `screens.yaml`·`02-planning/*.md`이고, 승인은 원본 파일로 받는다.

## 6. 등록과 점검 (`run step <RUN> verify`)

```bash
node PAXIS run output <RUN> --locator screens.yaml
node PAXIS run output <RUN> --locator 02-planning/functional-spec.md
node PAXIS run output <RUN> --locator 02-planning/architecture.md
node PAXIS run output <RUN> --locator project.yaml        # constraints를 고쳤을 때만
node PAXIS run output <RUN> --locator requirements.yaml   # 질문(Q-…)을 더했을 때만
node PAXIS validate
```

- `validate`가 “화면·기능 요구사항인데 연결된 화면이 없습니다”를 내면 고친다. 최대 2회, 그래도 실패면 `run finish --status failed`.
- `run score <RUN> --scores link=…,structure=…,reason=…,spec=…,numbers=…,arch=…`로 채점한다(아래 「채점과 모범 답안」).

## 7. 마무리

```bash
node PAXIS run check <RUN> --name schema --result pass
node PAXIS run finish <RUN> --status review
node PAXIS approval draft --run <RUN> --invalidate <화면에 연결한 REQ 번호들>
node PAXIS brain
node PAXIS pr-check
```

보고: 화면 수(종류별), 연결한 요구사항 수/전체 feature·content 수, 요구사항 없는 화면과 이유, 새 질문, 사람 결정이 필요한 것(아키텍처 제안), 실행·승인 묶음 번호. 다음: PR → 2단계 지정 검토자(기획 리드) 승인.

## 채점과 모범 답안 (기획안 10장)

- 결과물을 다 만든 뒤 `references/rubric.yaml`로 스스로 채점한다: `node PAXIS run score <RUN> --scores 항목=점수,…`(0~3). 모든 항목 2점 이상이면 통과.
- 미달이면 도구가 미달 항목과 2점 기준을 보여 준다. **미달 항목만** 다시 만들고 다시 채점한다(나머지는 그대로 둔다). 다시 생성은 최대 2회.
- 2회 뒤에도 미달이면 더 만들지 않는다. 도구가 사람 판단 필요로 기록하고 멈춘다 — 보고서 “확인이 필요한 것”에 미달 항목과 시도한 것을 적고 검토자에게 넘긴다.
- `references/exemplars/`에 모범 답안이 있으면 시작 전에 읽고 **형식·수준의 기준**으로만 쓴다(내용·문장을 베끼지 않는다). 승인되고 채점을 통과한 좋은 결과물은 담당자가 `exemplar promote`로 올린다(고객 정보 제거 확인, 시험 문제와 다른 사업, 최대 3개).

## 하지 않는 것

- `project.yaml`의 `stage`를 바꾸지 않는다(단계는 승인으로 넘어감). 고칠 수 있는 것은 `constraints`뿐이다.

- 요구사항을 새로 만들거나 고치지 않는다(바꿀 필요가 있으면 질문 또는 `/change-request`).
- 디자인 시안·컬러·레이아웃을 정하지 않는다(3단계).
- 기술 선택을 확정하지 않는다(개발 리드).
- 자동 생성 파일(`BRAIN.md`, `HISTORY.md`, `PROMPTS.md`, `runs/`, `outputs.yaml`, `approvals/`, `decisions.yaml`)을 손으로 고치지 않는다.
