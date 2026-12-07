---
name: report
description: P.AXIS 공용 명령(단계 공통). 프로젝트 기록(실행·승인·검증·수정 요청·지시와 반영·결정)으로 종합 보고서(내부용·고객용 HTML)를 만들고, 필요하면 결과 발표 자료(/pt — PULIP 발표 템플릿 HTML)와 공유 문서(문서 아티팩트)를 승인된 정보만으로 만든다. P.AXIS 프로젝트 폴더에서 "보고서", "결과 보고", "발표 자료", "PT", "프로젝트 정리", "/report"를 요청받으면 사용한다.
version: 0.2.1
---

# /report — 종합 보고서와 발표 자료 (P.AXIS 단계 공통)

보고서·발표 자료는 **기록에서만** 만든다. 기억이나 요약으로 숫자를 쓰지 않는다. 설계안 원칙: 발표 자료는 공개 범위를 나누고 **승인된 정보만** 쓴다.

## 기록 규칙

`/rfp-analysis`의 「기록 규칙」과 같다. 보고서 실행도 실행 기록을 남긴다(작업 이름표 `<마지막 승인 단계>:report:<audience>`).

## 1. 공개 범위 정하기

실행자에게 묻는다(답은 기록): **누구에게**(내부 팀 / 고객 / 외부 발표), 형식(보고서 HTML / 슬라이드 / 문서), 기준 시점.

| 대상 | `--audience` | 들어가는 것 | 빼는 것 |
| --- | --- | --- | --- |
| 내부 팀·회고 | `internal` | 전체: 단계·요구사항·검증·수정 요청·지시 원문과 반영·결정·품질 지표 | — |
| 고객 보고 | `client` | 승인된 단계, 요구사항·검증 현황, 결정이 난 수정 요청, 납품 | 지시 원문, 내부 결정, 사람 이름, 결정 전 요청 |
| 외부 발표(사례 공유) | `client` + 고객 동의 | 고객 보고와 같되 고객사 이름·화면은 **고객 동의가 있을 때만** | 대외비 표시 자료 전부 |

## 2. 보고서 만들기

```bash
node PAXIS run start --stage <마지막 승인 단계> --target report --variant <internal|client> --skill report@0.1.1 --executor "<실행자>" --instruction "<요청한 말 그대로>" --by "<말한 사람>"
# 먼저: 이번 실행의 지시(시작 지시 포함)에 instruction result를 남긴다 — 보고서가 지시 반영 결과까지 담도록
node PAXIS brain                         # HISTORY.md·PROMPTS.md 최신화
node PAXIS report --audience internal    # reports/report-internal.html
node PAXIS report --audience client      # reports/report-client.html (승인된 정보만)
```

- **제작 프롬프트 변화(make-together 6)**: 기본 모드 프로젝트는 보고서에 「제작 프롬프트 변화」 한 장이 붙는다 — 단계(기획·디자인·개발)마다 제출된 버전들의 `prompt.yaml`에서 처음 버전과 확정(없으면 마지막) 버전의 「무엇을 노렸나」·지킬 것, 의견을 거치며 더한·뺀 기준, 반영 수, 버전마다 통로(내 PC·Claude 앱·팀데스크·P.AXIS에 맡기기). 고객용은 지시문 원문·사람 이름·의견 키 없이 **의도만**(지킬 것 칸·더한·뺀 기준을 싣지 않음 — 2026-12-01 담당자 결정, 정리본 나.18. 내부용은 그대로). 기록(버전·반영 보고)에서만 뽑는다 — 고치려면 버전을 새로 낸다.
- 보고서에 빈 곳(검증 미완료, 결정 전 수정 요청)이 있으면 그대로 보인다 — 채우려고 기록을 고치지 않는다.
- 보고서를 만든 뒤 기록을 더 남겼으면(지시 반영 등) 보고서를 다시 만들고 다시 등록한다.
- 등록: `run output <RUN> --locator reports/report-<audience>.html`. 보고서 파일은 단계 폴더 밖(`reports/`)이라 검토 요청 검사의 단계 결과물 규칙을 받지 않지만, 등록해 두면 어떤 판을 보냈는지 남는다.

## 3. 발표 자료 (선택)

발표 자료는 `/pt`(client·internal·sales)가 이 보고서를 근거로 만든다. 영업·제안용 사례(`--audience sales`)는 `/pt sales`를 쓴다. 아래는 보고서와 함께 간단히 만들 때의 요약이다.

- 발표 자료는 `/pt`(`paxis pt --audience …` — PULIP 발표 템플릿 HTML)로 만든다. 프로젝트 종료 시의 완료 보고서는 `paxis doc completion`(읽는 문서), 디자인 도출 과정은 `pt --audience process`. 이 보고서(`report`)는 팀데스크 스타일의 진행 현황판으로 그대로 둔다(2026-11-20 결정). 보고서와 같은 기록에서 숫자를 가져온다.
- 팀이 함께 고칠 보고 문서가 필요하면 **문서(Docs) 아티팩트**로 같은 내용을 옮긴다.
- 아티팩트는 비공개로 만들어지고 공유는 사람이 한다. 고객 자료·대외비가 든 자료는 고객용·외부용에 넣지 않는다.
- 등록: `run output <RUN> --kind artifact --locator "<아티팩트 주소>" --external-id "<이름>"`. PULIP 템플릿 발표의 PDF·pptx는 `paxis pt … --pdf --pptx`로 HTML에서 만든다. 슬라이드 아티팩트로 만든 판은 담당자가 페이지의 공유 › 내보내기에서 받아 `reports/`에 저장해 함께 등록한다.

## 4. 마무리

```bash
node PAXIS run check <RUN> --name source --result pass --detail "보고서 데이터는 기록에서 생성, audience=<…>"
node PAXIS run finish <RUN> --status review
node PAXIS brain
```

보고: 만든 파일(경로·아티팩트 주소), 공개 범위, 빈 곳(검증 미완료·결정 전 요청), 다음 할 일.

## 하지 않는 것

- 기록에 없는 숫자·성과를 쓰지 않는다. 기록을 보고서에 맞춰 고치지 않는다.
- 고객용·외부용에 지시 원문·내부 결정·사람 이름·대외비를 넣지 않는다.
- 고객 동의 없이 고객사 이름·화면을 외부 발표에 쓰지 않는다.
