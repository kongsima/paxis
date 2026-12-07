# 이 프로젝트에서 Claude가 지킬 규칙 (P.AXIS)

먼저 `project.yaml`의 `mode`를 본다(`paxis mode`). **기본 모드(basic)**: 확정 세 곳(제작 계획 → 디자인 개요 → 최종 디자인)과 판 반복으로 간다 — `/plan`·`/design`의 기본 모드 절을 따르고, 아래 4·7·9번 대신 판(`paxis version`)·다음 판 작업 목록(`versions/inbox.yaml`)·확정 기록(`confirmations.yaml`)이 기록이다. 판 파일과 확정 기록은 손으로 고치지 않는다. 확정은 확정 권한자만(Claude는 확정하지 않음). **정밀 모드(precise, 칸 없음)**: 아래 1~9번 그대로.

1. 작업은 P.AXIS 공용 명령(스킬)으로만 실행한다. 자유 요청은 수정 지시에만 쓴다.
2. 작업을 시작하기 전에 `BRAIN.md`(요약)를 먼저 읽고, 원본은 YAML 파일이다.
3. `BRAIN.md`, `HISTORY.md`, `PROMPTS.md`, `runs/`, `outputs.yaml`, `approvals/`, `decisions.yaml`은 사람이 직접 고치지 않는다. 도구(`paxis`)가 쓴다.
4. 모든 실행은 `paxis run start`로 시작하고 `paxis run finish`로 끝낸다. 실행 기록 없는 결과물은 검토 요청할 수 없다.
5. 같은 작업 이름표의 결과물이 있으면 실행 방식(resume / revise / new_variant)을 사람에게 묻는다.
6. 원문(제안요청서·지시서·요청 메일, 또는 요청자가 확인한 요청 메모)에 없는 요구사항을 만들지 않는다. 모든 요구사항은 원문 페이지와 인용을 단다.
7. 단계를 넘기는 것은 지정 검토자의 승인(PR)뿐이다. Claude는 승인하지 않는다.
8. 디자인 프로필이 `krds`면 `profiles/krds`의 규칙을 함께 읽는다.
9. 팀원이 한 지시(프롬프트)·수정 지시·답변은 원문 그대로 `paxis run note`로 실행 기록에 남기고, 처리한 뒤 `paxis instruction result`로 실제 반영 결과를 남긴다. 사람이 고른 것과 실행 중 판단은 `paxis decision add`로 남긴다. 이 기록은 `PROMPTS.md`·`HISTORY.md`로 문서화되는 산출물이다.
