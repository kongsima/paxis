# learning — 팀 프롬프트·반영 기록 모음

P.AXIS는 팀원이 쓴 지시(프롬프트)와 그것이 실제로 어떻게 반영됐는지를 산출물로 남깁니다(설계 원칙 “프롬프트는 코드처럼”). 이 폴더는 여러 프로젝트의 기록을 모아 팀이 배우고, 좋은 지시를 공용 명령(스킬) 규칙으로 올리는 곳입니다.

## 프로젝트에서 남는 것

| 파일 | 내용 | 쓰는 곳 |
| --- | --- | --- |
| `runs/RUN-….yaml`의 `instructions` | 지시 원문(INS-번호·누가·언제·종류)과 반영 결과(반영 / 일부 반영 / 반영 안 함 + 무엇을 어떻게) | 원본 |
| `PROMPTS.md` | 프롬프트·반영 기록 문서. 고객·내부 보고에 산출물로 낼 수 있음 | `paxis prompts` / `paxis brain` |
| `HISTORY.md` | 실행·지시·결정·승인을 시간순으로 이은 작업 이력 | `paxis history` / `paxis brain` |
| `decisions.yaml` | 결정(DEC-번호·이유·다른 안·관련 REQ) | `paxis decision add` |

기록 명령: `run start --instruction`, `run note`, `instruction result`, `decision add` (`node tools/paxis.mjs help`).

## 이 폴더로 모으기

1. 프로젝트에서 학습용 내보내기: `node <라이브러리>/tools/paxis.mjs prompts --jsonl exports/prompts.jsonl --project <프로젝트>`
2. **고객 정보 확인**: 고객사 이름, 대외비·영업비밀 내용, 개인정보를 지우거나 바꾼 뒤에만 이 폴더로 옮깁니다(이 저장소는 팀 전체가 봄). 확인이 안 되면 옮기지 않습니다.
3. `learning/prompts/<연도>/<프로젝트-별칭>.jsonl`로 PR을 올립니다. 검토자는 PM.
4. 분기마다 모인 기록에서 반복되는 수정 지시(같은 고침을 여러 번 요청한 것)를 찾아 해당 스킬 규칙으로 올립니다 → 스킬 version 올림 → `evals` 재시험.

jsonl 한 줄: `project, client, id, at, by, kind, stage, task_key, run_id, skill, model, text, result, outcome, outputs`.
