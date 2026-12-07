# /teamdesk — 3-1. 예약 동기화

> /teamdesk 스킬의 참고 문서 — 예약 동기화를 켜거나 고칠 때 읽는다(예약 실행 자체는 예약 지시문을 따름). 절 번호는 원래 그대로(예약 지시문·다른 스킬이 절 번호로 가리킴). 입구 `skills/teamdesk/SKILL.md`의 「상황별 참고 문서」 표에서 온다(효율화 2단계, 2026-11-27에 줄 그대로 옮김).
> 경로 기준: 이 문서의 스킬·라이브러리 경로(`../../tools/paxis.mjs`·`../../schemas/…`·`references/…` 등)는 이 파일이 아니라 **입구 `skills/teamdesk/SKILL.md`가 있는 스킬 폴더** 기준이다(예: `references/research.md` = `skills/teamdesk/references/research.md`, `../../tools/paxis.mjs` = 라이브러리의 `tools/paxis.mjs`). 프로젝트 산출물 경로(`03-design/…`·`design/…`·`work/…`·`queue/…`)는 프로젝트 폴더 기준이다.

## 3-0. 파시스 시작 / 종료 — 담당자 PC 감시(2026-11-30, 지금 쓰는 방식)

담당자가 「파시스 시작」(또는 「파시스 켜」·「파시스 실행」·「파워 온」)이라고 하면 `node ../../tools/paxis.mjs desk watch start --config C:/P.AXIS/teamdesk/sync.yaml`, 「파시스 종료」(「파시스 꺼」·「파워 오프」)면 `… desk watch stop …`, 「파시스 상태」면 `… desk watch status …`를 실행하고 그 출력을 그대로 알린다(PowerShell). 확인 시간대(`sync.yaml` `schedule`, 기본 평일 9~19시) 밖이면 `start`가 켜지 않는다 — 담당자가 그래도 켜 달라고 하면 `--anytime`(시간대가 끝나도 스스로 꺼지지 않음).
- 켜져 있는 동안(데스크톱 앱 10분 예약을 대신함 — 예약 `paxis-teamdesk-sync`는 꺼 둠): 감시가 `watch.every_s`(기본 60초)마다 가벼운 Claude 실행(기본 haiku, ArtifactData만 — 셸·파일 쓰기·웹·하위 에이전트는 금지 목록)으로 팀데스크의 posts·results·desk를 `sync/watch/pulled`에 받고 감시 상태 `watch/pc`(켜짐·마지막 확인·다음 확인·마지막 동기화)를 올린다. 판단은 코드(`desk pending --strict --expect` — 받은 문서 수가 알린 수와 다르거나 깨졌으면 판단하지 않음).
- 「즉시 처리 요청」이 있으면 바로, 버튼 없는 작업 글·의견은 `batch_min`(기본 10분)마다 모아서, 할 일이 없어도 `safety_min`(기본 60분)마다 **동기화 작업**(`desk watch job sync` — 잠금 `sync`를 쥐고 `templates/scheduled/paxis-teamdesk-sync.md`의 2~6·8·10번을 헤드리스 Claude로)을 띄운다. 집을 수 있는 대기열이 있으면 **대기열 작업**(`job queue` — 잠금 `queue`, 7번)을 따로 띄운다. 잠금이 달라 시안을 만드는 중에도 즉시 동기화가 돈다. 만드는 중(대기열 running)인 프로젝트는 동기화가 저장소 받기·커밋을 건너뛴다.
- 잠금(`desk runlock`)은 원자적으로 잡고 잡을 때 받은 토큰으로만 풀기·갱신 — 작업 프로세스가 1분마다 갱신해 긴 작업도 넘겨받히지 않는다. 감시를 꺼도 하던 작업은 끝까지 하고 잠금을 푼다.
- 시간대가 끝나면(또는 「파시스 종료」) 감시가 `watch/pc`에 꺼짐을 올리고 끝난다. PC 절전·로그아웃으로 끊기면 팀데스크가 마지막 확인이 간격의 3배를 넘은 것을 보고 「응답 없음」으로 보인다(약속 대신 관측한 사실).
- 처리 표시는 요청한 사람마다(`desk/_meta.sync.handled[작성자]`) — 사람마다 브라우저 시계가 달라도 요청을 놓치지 않는다. 다른 사람이 요청했거나 처리 중이어도 내 요청은 더할 수 있다(처리 중에 들어온 요청은 끝난 뒤 바로 한 번 더).
- 사용량: 확인 1회 약 15초·haiku 약 15만 토큰(대부분 실행마다 붙는 기본 지시문 — 구독 사용량에서 빠짐). 켠 시간만큼만 쓴다. 연달아 3번 실패하면 간격을 3배로 늘린다. 기록: `C:/P.AXIS/teamdesk/sync/watch.log`, 작업 결과 `last-scheduled.md`(동기화)·`last-queue.md`(대기열).
- 설계·검토: Codex 검토 `reviews/REV-20261130-094942`(잠금·대기열 분리·요청별 처리·내려받기 확인·관측 표시), 결정 기록 `docs/paxis-decisions-2026-11-27.md` 11-30.

## 3-1. 예약 동기화(예전 방식 — 감시로 바꾸며 꺼 둠)

정해진 시각에 이 PC의 Claude가 `templates/teamdesk/scheduled-sync.md`의 절차로 1~3절을 돌린다(예약 작업으로 등록 — 담당자가 처음 한 번 시험 실행해 팀데스크 읽기·쓰기 인증이 되는지 확인한 뒤 켠다). 예약 실행은 **사람이 정할 것을 하지 않는다**: 승인·확정 명령 실행, 작업 요청 시작, 공개 게시, 아티팩트 다시 게시, 공유 목록(`share`) 변경은 하지 않고 보고에 “담당자 확인 필요”로 남긴다. 결과는 `C:/P.AXIS/teamdesk/sync/last-scheduled.md`에 쓴다. 겹친 실행은 동기화 잠금이 막는다.

**상단 처리 상태와 「즉시 처리 요청」(2026-11-27, 설계 `C:/P.AXIS/docs/paxis-teamdesk-sync-button.md`, 옛 이름 「지금 반영하기」)**: 팀데스크 상단 바의 처리 상태 칩이 시작을 기다리는 **작업 요청**(다시 만들기·디자인 시작·확정 요청 등 — `desk pending`의 작업 글과 같은 종류) 수와 **다음 확인까지 남은 시간**(타이머)을 보인다. 타이머는 `desk sync`가 `desk/_meta.sync.schedule`로 올리는 예약 정보(`sync.yaml`의 `schedule` — 예약 cron·시작 지연과 같게 적음, 없으면 평일 9~19시 10분마다)로 계산한다. 의견·질문은 바로 저장되므로 버튼이 나오지 않고, 결과는 작업이 끝나면 자동으로 올라온다. 「즉시 처리 요청」(작업 요청이 있을 때만)은 누른 사람의 `posts/{self}`에 고정 칸 `items.sync-request`(kind `sync-request`) 하나를 덮어쓴다 — 글이 쌓이지 않고, 의견·작업 글·「내 글 n건」 집계에 넣지 않는다(화면과 `desk sync` 둘 다). **예약은 하나**(`templates/scheduled/paxis-teamdesk-sync.md`, 10분·평일 9~19시)가 요청 확인과 1시간 안전망을 함께 맡는다.
- 잠금을 잡고 `sync/pulled`로 posts·results·desk만 내려받아(results를 빼면 처리한 글도 처리 전으로 보여 매번 전체 동기화가 돈다) `desk pending --json`으로 판단 — `need_sync`·`need_queue`·`sync_requested`가 모두 false이고 마지막 전체 동기화(`last-scheduled.md`)가 55분 안이면 한 줄 기록 후 끝. 그 밖에는 `sync_requested`면 `desk syncstate running`으로 「반영 중」을 올리고 전체 동기화를 한다.
- 따로 두었던 요청 확인 예약(`templates/scheduled/paxis-teamdesk-watch.md`)은 꺼 둔다 — 새 예약 작업은 팀데스크 내려받기 승인 창에 「한번 허용」만 떠 실행마다 멈췄다(2026-11-27 첫 운영). 승인이 저장된 예약 동기화 하나로 합쳤다. 예약 작업을 새로 만들지 않는다.
- `desk sync`는 끝에 `desk/_meta.sync`(`state: idle`·`finished_at`·`handled_until` = 이번에 본 가장 새 요청 시각·`trigger`·`request_by`)를 올린다. 화면은 이것으로 「요청됨 → 반영 중 → 완료(시각)」, 10분 넘게 시작 안 되면 「늦어짐」을 보여 준다. 한 사람 1분 1회, 처리 전 요청이 있으면 새 요청을 만들지 않는다. 보기 전용은 버튼이 막힌다.
- 웹 화면이 작업 PC를 직접 깨울 수 없으므로 「누르면 즉시」가 아니라 「요청 확인 간격 안에 시작」이다.

