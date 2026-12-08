# P.AXIS 공용 라이브러리 (agency-library)

P.AXIS 팀이 함께 쓰는 공용 명령(스킬), 검사·기록 도구, 프로젝트 템플릿을 담은 저장소입니다. Claude Code와 Cowork에서 같은 플러그인(`paxis`)으로 설치해 씁니다.

## 들어 있는 것

| 경로 | 내용 |
| --- | --- |
| `.claude-plugin/plugin.json` | 플러그인 정보 (이름 `paxis`) |
| `skills/change-request/` | 단계 공통 `/change-request` — 고객 수정 요청 접수(원문) → 분류(결함·범위 내 수정·추가 요청)·영향 범위 → PM 결정 → 반영 실행 연결 → 고객 확인 |
| `skills/planning/` | 2단계 `/planning` — IA·화면 목록(screens.yaml)·기능정의·아키텍처 검토 |
| `skills/design/` | 3단계 `/design` — 디자인 입력(승인된 기획 버전 기준), 방향 후보 2~3개 비교, 승인 방향, DTCG 토큰, 컴포넌트 3구분, 시안, **DESIGN.md·디자인 스타일 가이드**(HTML·Figma), 검수(기본 품질·일관성·완성도), **디렉팅 보조**(후보 추천·적합도, 팀데스크 디렉팅 보드, 선택·조절값·제작 요청 묶음 `design choose|params|tune|handoff`, 참고 자료 지도 `references/sources.md`), **해석 보조**(감성어 되짚기·확인, 참고 자료를 사이트·이미지·Figma·아티팩트 어느 길로든 `design ref`, 역할별 참고, 표현 비교 `design variant`, 인상→규칙 연결, 묶음에 기준 화면·다음 작업 요청, 해석 평가 사례 `evals/design/interpretation.md`), **참고 원리**(`library/principles` — 라이선스 없는 참고 사이트는 화면·코드 없이 원리만 우리 말로, `principle add|list|check`, 브리프에서 `design ref PRN-001`) |
| `skills/teamdesk/` | `/teamdesk` 팀데스크 동기화(담당자 PC) — 새 프로젝트 요청 → 프로젝트 생성, 참여 창구·디렉팅 의견 → 지시 기록, 처리 결과·현황·보드 다시 올리기(`paxis desk sync`, 설정 `C:/P.AXIS/teamdesk/sync.yaml` — 적은 프로젝트만 올림). 내부 테스트 시나리오 `evals/internal-test/` |
| `skills/proposal-deck/` | 4단계 정식 `/proposal-deck`(기획안) — 리뷰 묶음·공유 링크·**고객 제안 발표**(`pt --audience client --focus proposal` → `04-proposal/deck-NN/`)·피드백 → 수정 요청·고객 승인. 옛 이름 `/proposal`도 같은 명령 |
| `skills/proposal/` | 4단계 `/proposal` — 고객 리뷰 묶음(보인 판의 지문), 피드백 → 수정 요청, 피드백 분류표, 고객 승인 근거 |
| `skills/dev/` | 5단계 `/dev` — 구현 방식 결정, 요구사항별 검증 근거(verification.yaml), 검증 리포트 |
| `skills/handover/` | 6단계 `/handover` — 운영가이드·인수인계서·교육 기록·검수확인서 양식, 납품 묶음, 유지보수 요청 |
| `skills/deploy/` | 단계 공통 `/deploy` — 고객 공유 링크(Surge 무료): 점검 통과 실행만, `고객사-단계-v번호.surge.sh`, 게시 때마다 실행자 확인, 이전 버전 유지·승인 버전 따로 보관 |
| `skills/pt/` | 단계 공통 `/pt` — 발표 자료 `paxis pt --audience client|internal|sales`: PULIP 레드 발표 템플릿(`templates/pt/`, HTML+글꼴 묶음, 근거 목록 따로; `--pdf` 정적 PDF·`--pptx` 이미지형+발표자 노트 — HTML이 원본) · client(결론→결과물→결정→확인 요청) · internal(현황→문제·원인→개선) · sales(과제→방식→승인된 근거→제안, 익명/동의 시 실명) |
| `skills/report/` | 단계 공통 `/report` — 종합 보고서(내부용·고객용), 발표 자료(슬라이드 아티팩트, 승인된 정보만) |
| `skills/rfp-analysis/` | 1단계 공용 명령 `/rfp-analysis` — 제안요청서·과업지시서·요청 메일, 또는 문서 없이 받은 요청(메모)으로 요구사항 정리 |
| `tools/paxis.mjs` | 검사·실행 기록·결과물 목록·승인 기록·설계 노트 도구 |
| `tools/test.mjs` · `tools/tests/` | 자가 시험 — 영역 19개(샘플 제안요청서·문서 없는 의뢰·기본 모드·동기화 …). 기본은 바뀐 파일에 맞는 영역만(고친 시험은 `--only`), 전체는 `--all --final` — 더 고칠 것이 없을 때 main 합치기·게시 직전 맨 마지막에 한 번만(`tools/selftest.mjs`와 같음, 기록을 `paxis release ready`가 확인) |
| `schemas/` | 프로젝트 파일 형식 (JSON Schema) |
| `templates/styleguide/` · `templates/report/` | 스타일 가이드·종합 보고서 화면 틀 |
| `templates/teamdesk/` | 팀데스크 화면 틀(`paxis desk`가 데이터를 넣어 만듦) |
| `templates/project/` | 새 프로젝트 틀. `_github/`(CODEOWNERS·검토 요청 양식·GitHub 검사)는 `paxis new`가 `.github/`로 바꿔 넣습니다 |
| `profiles/krds/` | KRDS 적용 프로필 |
| `profiles/common/checks.yaml` | 공통 검수표(기본 품질·한국어 콘텐츠·일관성·완성도) |
| `references/design-directions/` | 디자인 방향 카드 양식(선택 — 기본은 브리프 references에 참고 자료를 바로 적음) |
| `integrations/webdir/` | WEB-DIR 스킬 연결 규칙 |
| `evals/` | 공용 명령 시험 문제와 정답 목록 |
| `learning/` | 팀 프롬프트·반영 기록 모음(학습용) — 모으는 방법과 고객 정보 확인 규칙 |

## 처음 설치

> 시스템을 함께 고치는 팀원은 **[INSTALL.md](INSTALL.md)**(설치)와 [CONTRIBUTING.md](CONTRIBUTING.md)(고치는 순서)를 따릅니다. 아래는 담당자 PC의 예전 안내입니다.

```bash
cd agency-library/tools
npm install
node test.mjs --all --final   # 결과: 실패 0 이면 준비 완료(전체 — node selftest.mjs와 같음, 커밋 안 된 변경이 없을 때)
```

필요한 것: Node.js 18 이상, Git.

## 새 프로젝트

```bash
node agency-library/tools/paxis.mjs new projects/<고객사-프로젝트> --id <영문id> --name "<이름>" --client "<고객사>" [--profile krds] [--stage 03-design]
cd projects/<고객사-프로젝트> && git init
```

제안요청서가 없어도 시작할 수 있습니다.

| 받은 것 | 시작 방법 |
| --- | --- |
| 제안요청서 | `sources/`에 PDF → `/rfp-analysis` (`source_kind: rfp`) |
| 과업지시서·요청 메일·회의록 | `sources/`에 PDF 또는 본문을 그대로 붙인 `.txt` → `/rfp-analysis` (`source_kind: document`) |
| 문서 없음(전화·회의로 받은 요청) | `/rfp-analysis`가 요청 내용을 묻고 `sources/request-notes.md`로 받아 적어 확인받은 뒤 진행 (`source_kind: none`) |
| 제품설명서·회사소개서 같은 참고 자료 | 요청 양식 `reference_files`에 적음. 요구사항 근거가 아니라 내용 정리·질문용(추출본 `reference.txt`). 참고 자료만 있으면 무엇을 만들지 물어 요청 메모로 시작 |
| 요구사항 정리가 필요 없는 일(디자인만, 운영만) | `new --stage 03-design`처럼 1단계 없이 그 단계부터 시작 |

## 플러그인으로 쓰기

- **Claude Code**: 이 저장소가 마켓플레이스(`.claude-plugin/marketplace.json`, 이름 `paxis`)를 겸합니다. 터미널에서 한 번만 설치합니다.

  ```bash
  claude plugin marketplace add C:/P.AXIS/agency-library
  claude plugin install paxis@paxis
  ```

  새 세션부터 프로젝트 폴더를 열고 `/rfp-analysis`를 실행합니다. 설치본은 `~/.claude/plugins/cache/paxis/`에 복사되므로, 라이브러리를 고친 뒤에는 `plugin.json`·`marketplace.json`의 `version`을 올리고 `claude plugin update paxis@paxis`로 갱신합니다.
- **Cowork**: 같은 폴더를 플러그인으로 올리고, 프로젝트 폴더를 연결한 뒤 `/rfp-analysis`를 실행합니다.

## 도구 명령 요약

```text
node tools/paxis.mjs help
```

| 명령 | 하는 일 |
| --- | --- |
| `extract <원문> [원문2 …] [--out sources/source.txt]` | PDF·텍스트(.txt .md) 원문을 쪽 번호가 붙은 텍스트 하나로 추출 (HWP·Word는 PDF로 변환 후) |
| `validate` | 형식·참조·근거 유형 검사 |
| `verify-quotes` | 요구사항 인용이 원문의 그 쪽에 실제로 있는지 검사 |
| `run start / step / output / check / finish` | 실행 기록 |
| `run stale` | 멈춘 실행(중단 의심) 찾기 |
| `outputs show <작업이름표>` | 현재 결과물과 직접 수정 흔적 확인 |
| `approval draft / approve / recheck` | 승인 묶음 작성·승인·재검토 판정 |
| `brain` | 설계 노트(BRAIN.md)·작업 이력(HISTORY.md)·프롬프트·반영 기록(PROMPTS.md) 생성 |
| `run start --instruction` · `run note` | 팀원의 지시·수정 지시·답변을 원문 그대로 실행 기록에 남김(INS-번호) |
| `instruction result <INS>` | 지시가 실제로 어떻게 반영됐는지(반영·일부·안 함 + 내용) |
| `decision add` | 결정 기록(DEC-번호, 이유·다른 안·관련 REQ) |
| `cr add / classify / decide / apply / confirm / close / verify-text / list` | 고객 수정 요청 원본(`change-requests.yaml`)과 원문(`sources/cr/`) 기록. `run start --cr`로 반영 실행 연결 |
| `design brief` · `design check` | 승인된 기획 버전으로 디자인 입력 채우기 · 방향 후보·선택·승인 방향 검사 |
| `qa add / report` | 검수 기록·보고(공통 검수표, 확인 못함은 통과와 분리) |
| `tokens check --files … [--dims]` · `styleguide [--check]` | 토큰 이탈 검사 · 디자인 스타일 가이드(토큰·컴포넌트·명도 대비·CSS 변수) 생성 |
| `review pack` · `cr report` | 고객 리뷰 묶음(04-proposal/review-NN) · 피드백 분류표 |
| `verify add / report` | 요구사항별 검증 근거 · 검증 리포트(모든 요구사항에 유형별 근거) |
| `deliver pack` | 납품 묶음(06-ops/delivery-NN, 최신 승인 결과물·인계 문서·지문) |
| `report [--audience internal|client]` | 프로젝트 종합 보고서(고객용은 승인된 정보만) |
| `desk [--root 폴더] [--out 파일]` | 팀데스크(조회용 HTML 한 장): 여러 프로젝트의 실행·검토 대기·중단 의심·질문·승인·지시 반영 현황 |
| `history` · `prompts [--jsonl]` | 작업 이력 문서 · 프롬프트·반영 기록 문서(산출물), 학습용 내보내기 |
| `pr-check` | 검토 요청 전 전체 검사 |

## 실행 규칙 (모든 공용 명령 공통)

1. 시작: `run start --stage <단계> --target <대상> [--variant main] --skill <이름@버전> --executor <이름> --inputs <입력 파일>`
   - 같은 작업 이름표에 작업 중인 실행이 있으면 막힙니다.
   - 같은 이름표의 결과물이 이미 있는데 방식을 안 정하면 멈추고 묻습니다: `resume`(실패한 작업 이어서) / `revise`(갱신) / `new_variant`(새 안, 다른 변형 이름).
   - 기록 이후 누군가 직접 고친 결과물이 있으면 덮어쓰지 않습니다.
   - 입력 파일이 커밋되지 않은 상태면 막힙니다(종료 코드 6). 먼저 커밋하거나 `--allow-uncommitted`(그 파일의 커밋은 null로 기록).
2. 결과물을 만들자마자 `run output`으로 등록합니다(끊겨도 다음 실행이 찾을 수 있게).
3. 자동 검사 결과를 `run check`로 남기고, 실패가 없을 때만 `run finish --status review`.
4. `approval draft`로 승인 묶음을 만들어 검토 요청(PR)에 함께 올립니다.
5. 지정 검토자가 PR을 승인하면 `approval approve`로 확정합니다. 이전 승인은 자동으로 대체됩니다.
6. 승인 후 연결된 요구사항이나 결과물이 바뀌면 `approval recheck`가 ‘재검토 필요’로 바꿉니다.
