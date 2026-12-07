# 이 프로젝트에서 Claude가 지킬 규칙 (P.AXIS)

1. 작업은 P.AXIS 공용 명령(스킬)으로만 실행한다. 자유 요청은 수정 지시에만 쓴다.
2. 작업을 시작하기 전에 `BRAIN.md`(요약)를 먼저 읽고, 원본은 YAML 파일이다.
3. `BRAIN.md`, `HISTORY.md`, `PROMPTS.md`, `runs/`, `outputs.yaml`, `approvals/`, `decisions.yaml`은 사람이 직접 고치지 않는다. 도구(`paxis`)가 쓴다.
4. 모든 실행은 `paxis run start`로 시작하고 `paxis run finish`로 끝낸다. 실행 기록 없는 결과물은 검토 요청할 수 없다.
5. 같은 작업 이름표의 결과물이 있으면 실행 방식(resume / revise / new_variant)을 사람에게 묻는다.
6. 원문(제안요청서·지시서·요청 메일, 또는 요청자가 확인한 요청 메모)에 없는 요구사항을 만들지 않는다. 모든 요구사항은 원문 페이지와 인용을 단다.
7. 단계를 넘기는 것은 지정 검토자의 승인(PR)뿐이다. Claude는 승인하지 않는다.
8. 디자인 프로필이 `krds`면 `profiles/krds`의 규칙을 함께 읽는다.
9. 팀원이 한 지시(프롬프트)·수정 지시·답변은 원문 그대로 `paxis run note`로 실행 기록에 남기고, 처리한 뒤 `paxis instruction result`로 실제 반영 결과를 남긴다. 사람이 고른 것과 실행 중 판단은 `paxis decision add`로 남긴다. 이 기록은 `PROMPTS.md`·`HISTORY.md`로 문서화되는 산출물이다.
