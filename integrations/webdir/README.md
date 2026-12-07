# WEB-DIR 스킬 연결 규칙

WEB-DIR 스킬(`C:\WEB DIR`, WEB-DIR 저장소, 확인 버전 `4dd2603`)은 **프로모션형 시안사이트(단일 HTML)와 영상**을 만드는 부서입니다. P.AXIS는 WEB-DIR 원본을 고치지 않고, 이 문서의 규칙으로 일을 넘기고 결과를 받아 기록합니다.

## 실제 정의로 확인한 역할 (2026-11-18, `.claude/agents/*.md` 기준)

| WEB-DIR 담당 | 실제 하는 일 | P.AXIS 단계 |
| --- | --- | --- |
| webdir-orchestrator (부서장) | 요청 해석, 파트 배정, 판단, 보고 | 3–4단계 시안 작업의 입구 |
| product-marketer | 무엇을 앞에 놓고 뺄지, 카피 표 (`brief.md` 4절) | 3단계 |
| reference-curator | 레퍼런스 혼합표·캡처·실측 (`brief.md` 5절) | 3단계 (1단계 참고 조사에도 활용 가능) |
| concept-director | 이야기 컨셉, 컨셉 판(HTML) — 필요할 때만 | 3단계 |
| art-director | 실제 카피로 조판·화면 확인 후 제작 지시서(`direction.md`) | 3단계 |
| motion-director | 모션 문법·장면 안무, 연속 프레임 검토 — 필요할 때만 | 3–4단계 |
| ui-rebuilder | 제품 화면을 HTML/CSS/SVG 부품으로 재현 | 3–4단계 |
| builder | **시안용 단일 HTML·영상용 HTML** 구현 (실제 사이트 개발 아님) | 4단계 |
| qa-critic | 시안의 기능·전달력·시각 완성도 판정 (읽기 전용) | 4단계 |
| observer | **WEB-DIR 부서장의 절차 이행 감사** (훅으로 자동 실행) | P.AXIS 단계 아님 — WEB-DIR 내부 장치 |

v1.0 설계안의 이름 기준 배치와 다른 점:

- builder는 5단계 개발 담당이 아니라 **4단계 시안 제작** 담당입니다. 5단계(실제 구축)는 P.AXIS의 별도 개발 공용 명령이 맡습니다.
- observer는 6단계 운영 담당이 아니라 **WEB-DIR 내부 감사** 장치입니다.
- qa-critic은 시안 검수 담당입니다. 5단계 코드 검수는 별도입니다.

## 넘겨주기 (P.AXIS → WEB-DIR)

> **넘기기·돌려받기는 아직 별도 공용 명령(스킬)이 아니라 사람이 하는 수동 절차입니다.** `webdir-handoff`라는 스킬은 없습니다. 실행 기록은 이 일을 시킨 P.AXIS 명령의 이름으로 남깁니다 — 3단계 시안이면 `/design`(경로 B, `skills/design/SKILL.md`), 4단계 고객 제시용 시안이면 `/proposal-deck`. `--skill` 칸에는 그 명령의 `SKILL.md` 맨 위 `version`을 적고(형식 `이름@x.y.z`), WEB-DIR 쪽 판은 `--skill`이 아니라 `library.lock`·`project.yaml`의 `webdir_commit`으로 남깁니다.

1. P.AXIS 프로젝트에서 실행을 시작합니다 (작업 이름표 예: `03-design:concept:main`, 다른 안은 `:B`, `:C`).
   ```bash
   # <버전>: skills/design/SKILL.md 맨 위 version (4단계면 proposal-deck과 그 version)
   node <라이브러리>/tools/paxis.mjs run start --stage 03-design --target concept --skill design@<버전> --executor <이름> \
     --inputs requirements.yaml,project.yaml,03-design/DESIGN.md,03-design/tokens.css --order-file <요청.yaml> \
     --instruction "<요청한 말 그대로>" --by "<말한 사람>"
   ```
   - `--order-file`은 `/design`의 작업 요청 양식(`mode: explore|build`, `keep`·`change`·`free`·`targets`·`done_when`)입니다. 기준 버전은 도구가 자동으로 기록합니다.
2. `handoff-brief.md` 양식으로 WEB-DIR 요청서를 손으로 만들어 `C:\WEB DIR`에서 Claude Code로 “웹디로 … 시안 만들어줘”와 함께 넘깁니다. WEB-DIR 부서장이 `work/<프로젝트>-<날짜>/_process/brief.md`를 직접 만듭니다.
3. WEB-DIR의 우선순위 규칙에 따라 **요청서의 필수 요건(요구사항 번호)이 WEB-DIR 규칙보다 앞섭니다.**

## 돌려받기 (WEB-DIR → P.AXIS)

1. WEB-DIR 결과 `work/<프로젝트>-<날짜>/<프로젝트명>_v1.html`과 `_process/qa/` 판정 문서를 P.AXIS 프로젝트의 `03-design/` 또는 `04-proposal/`로 복사합니다.
2. 복사한 파일을 바로 등록합니다.
   ```bash
   node <라이브러리>/tools/paxis.mjs run output <RUN> --locator 04-proposal/<이름>_v1.html
   node <라이브러리>/tools/paxis.mjs run check <RUN> --name webdir-qa --result pass --detail "qa-critic 합격"
   ```
3. qa-critic이 불합격이면 `run finish --status failed`로 끝내고, 고칠 내용을 정리해 WEB-DIR에 다시 넘깁니다(같은 이름표, `--mode revise`).

## 버전 고정

- 프로젝트마다 `library.lock`의 `webdir_commit`에 쓴 버전만 사용합니다.
- WEB-DIR 갱신은 `evals/`로 시험한 뒤 새 프로젝트부터 적용합니다. 진행 중 프로젝트의 버전을 바꾸려면 영향 검토 후 PR로 결정합니다.
- KRDS 프로젝트에서는 WEB-DIR 역할을 `profiles/krds/rules.md`의 “WEB-DIR 역할 조정”대로 좁혀서 요청합니다.
