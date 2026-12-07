# 내 PC에서 만든 디자인 제출 — `paxis submit` (make-together 1A·1B, 2026-11-30)

팀원이 **자기 PC의 Claude Code + P.AXIS 도구**로 만든 디자인 결과를 팀데스크에 올리는 방법이다. 설계: `C:/P.AXIS/docs/paxis-make-together.md` 3·4절, 계약 `paxis-design-system-v3-contracts.md` C9·C10.
「내 작업」 모드 전체(해석·질문·참고 조사·시안 3종·디자인파트장을 대기열 없이 그 자리에서 — `references/mine.md`, make-together 5)의 순서는 mine.md가 정하고, **이 문서는 제출 방법**(작업 폴더·`prompt.yaml`·`paxis submit`·「만든 것 올리기」(양식 「내 작업 제출」))만 정한다.

## 언제

- 팀원이 이 프로젝트의 디자인 결과(시안 HTML·캡처·검사 결과)를 자기 PC에서 만들었고, 팀데스크에 버전으로 올리고 싶을 때. 「제출해 줘」, 「팀데스크에 올려 줘」, 「paxis submit」.
- 작업 PC 대기열 작업(`stage_design*`)의 결과는 지금처럼 `version cut … --candidate`·`queue done`으로 올린다 — 이 문서를 쓰지 않는다.

## 1. 작업 폴더 갖추기(제출 필수만 — make-together 3, 설계 7절 표)

작업 폴더(프로젝트 안 `work/<이름>/` 권장) 한 곳에. **제출 때 필수**는 아래 첫 표뿐이다 — 이것만 있으면 제출되고 팀데스크에 바로 보인다.

| 제출 필수 | 내용 |
|---|---|
| `<화면>.html` | 화면마다 원본(파일 이름 = 화면 번호, 예 `SCR-01.html` — 인계 manifest가 이 이름으로 찾음). **작업 폴더 뿌리에** 둔다 — 시안 3종 폴더(`design/A`·`B`·`C` 안의 HTML)와 비교 자료(`compare.html`)는 묶음에 함께 들어가도 화면·lint 대상이 아니다(도구가 뺌, 같은 이름이 하위 폴더에 있어도 화면 원본은 뿌리 것) |
| `design/shots.yaml` + `design/shots/<화면>-1440.png`·`-390.png` | PC·휴대폰 두 폭 캡처(팀데스크에 보이려면 필요). `node PAXIS capture <화면>.html --screen <화면> --out design/shots`(작업 폴더에서)가 이 이름으로 찍고 `shots.yaml`에 화면 HTML 지문을 적는다 — **화면을 고치면 다시 찍는다**(지문이 다르거나 원래 버전 캡처 그대로면 제출이 막힘) |
| `design/assets.yaml` | 쓴 사진·글꼴마다 `{ kind, file, source, license, checked }`. **AI 생성 이미지는 쓰지 않는다**(표시·이름이 있으면 제출 거부). 화면이 쓰는 로컬 사진은 모두 적는다. 외부 주소 사진은 안 됨 |
| `design/run.json` | 실행 조건(모델·스킬 버전) |
| `prompt.yaml` | **제작 프롬프트** — 아래 2절(`files.yaml`은 도구가 씀) |

**기준 시안 지정 때 보는 것**(있으면 함께 내고, 없거나 모자라도 제출은 된다 — 버전 카드에 「기준 시안이 되려면 남은 것」과 「검사 남음 n」이 보인다):

| 기준 시안 관문 | 내용 |
|---|---|
| `design/refs.yaml` + 레퍼런스 캡처 3장 | 같은 카테고리·전혀 새로운 카테고리·레이아웃·컨셉 비슷 각 1, **한 곳 이상 국내**(항목에 `region: 국내`)(`references/research.md`) |
| `design/lint.json` | `design lint` 결과 — **pass**여야 기준 시안(미해결은 디자인 확정 권한자가 운영자·관리자 PC에서 `node PAXIS gate accept`로 받아들인 것만 — 팀 작업에서 저장소에 직접 넣은 `checks/<버전>.accept.yaml`은 넣은 커밋 주체가 운영자·관리자가 아니면 관문이 읽지 않음). 실패가 남아도 제출은 됨 |
| `design/assets.yaml` | 화면이 쓰는 사진 주소는 `?v=1`·`#x`가 붙어도, `srcset` 후보마다·CSS `url()`도 검사(외부 주소 사진 거부·로컬 사진은 모두 목록에) — 제출과 관문이 같은 검사 |
| `design/critique.md` | 자기 비평(`references/critique.md`) — 화면을 바꿨으면 다시 |
| `design/design-criteria.md`·`order.md`·`decision.md` | 디자인파트장 산출물(`paxis:design-lead`) |
| `design/distinct.*`·`borrow.md`·`skeleton.json` | 시안 3종·참고 질서·무드 보드로 만들었을 때만 |

- 확인: 버전이 된 뒤 `node PAXIS gate <버전> --for base`가 남은 것을 보여 준다. 판정은 **그 버전 지문 기준** — 수정(`revise prompt`)으로 되살린 원래 `lint.json`·`critique.md`·캡처는 화면을 바꾸면 이 버전의 검사로 보지 않는다(다시 검사·비평·캡처).
- 같은 화면을 다시 검사만 할 때는 버전을 바꾸지 않는다: `node PAXIS design lint <버전> --check`(결과는 버전 밖 `checks/<버전>.lint.json` — 검사한 화면 목록 `targets`가 이 버전 모든 화면을 같은 지문으로 덮고 결과에 화면마다 한 줄 이상 있어야 통과, 기준 묶음 기준 버전은 `--mode post`).

## 2. 제작 프롬프트 `prompt.yaml` 쓰기(계약 C9)

다음 사람이 **같은 결로 이어 고칠 수 있게** 정제한 지시다. 대화 원문·고객 원문·내부 자료를 옮기지 않는다.

```yaml
prompt: 1
stage: design
based_on:            # ① 내 PC 통로만: plan을 비워 두면 도구가 지금 확정 기획으로 채움. Claude 앱 통로는 해당 없음(채우는 단계가 없음 — 6절 예시대로 시작 프롬프트의 plan을 그대로). 수정이면 from에 원래 「정식 버전」(제출 번호는 아직 안 됨)
  plan: null
  bundle: null
  from: null
intent:
  concept: "숫자를 믿게 하는 차분한 증권 메인"     # 무엇을 노렸나(필수)
  audience: "40~60대 개인 투자자"                  # 선택
  avoid: ["대시보드처럼 보이는 숫자 밀도"]          # 선택
keep:                # 수정할 때 지킬 것(필수 1개 이상) — 일관성의 핵심. 구체적인 값·규칙으로
  - "강조색은 한 화면 한 곳"
  - "제목·숫자·본문 모두 Pretendard, 위계는 크기·굵기로"
text: |              # 정제된 지시문(필수) — 이것만으로 같은 결로 다시 만들 수 있게
  확정 기획의 메인(SCR-01)을 …
```

- 초안은 도구가 만든다(make-together 5): `node PAXIS prompt draft <작업 폴더>` — 그 작업에서 사람이 답한 것(`s1-answers.yaml`)·고른 시안·디자인파트장 기준(`design-criteria.md`·`order.md`)·브랜드 필수·참고 조사(`refs.yaml`)에서 **의도(concept)·지킬 것(keep)·지시문(text)**을 뽑아 쓰고 첫 줄에 「# paxis: 초안」 표시를 단다. 만든 사람에게 보여 주고 고치게 한 뒤 그 줄을 지운다 — 표시가 남아 있으면 `paxis submit`이 받지 않는다(사람이 고를 것은 대신 고르지 않음).
- 쓰지 않는 것: 비밀번호·키, 명령 실행·권한·공개 변경 같은 지시, 다른 프로젝트 자료, 내 PC 경로, 고객 원문을 그대로 옮긴 문장(40자 넘게 같으면 도구가 막음), 대외비 이름.

## 3. 제출

<!-- pc-only: 묶기·제출 번호·저장소에 올리기(paxis submit·paxis push·제출 코드) | app: 앱에는 이 단계가 없습니다 — 4절 「만든 것 올리기」에 파일을 직접 올리면 작업 PC가 지문 확인·격리 캡처·묶기를 합니다 -->
```powershell
node PAXIS submit <작업 폴더> --project <프로젝트 폴더>          # 먼저 --dry-run으로 검사만 해 봐도 됨
```

- 도구가 검사(제작 프롬프트·지금 제출 조건·비밀)를 하고, 통과하면 **제출 번호**(`SUB-…`)와 **묶음 지문**을 고정해 `submissions/<제출 번호>/`에 묶고 그 폴더만 커밋해 저장소에 올린다(`paxis push` 규칙 — 강제 없음). 버전 번호는 정하지 않는다.
- 막히면 출력의 ✖ 줄을 그대로 보여 주고 고칠 것을 안내한다(검사를 건너뛰는 방법은 없다).
- 파일 이름: 쉼표·공백·한글은 된다. 제어 문자·`< > : " | ? * \`·끝이 공백이나 점·Windows 예약 이름(CON·NUL 등)은 받지 않으니 이름을 바꿔 다시 낸다. 숨김 파일·`node_modules`·링크는 묶음에 넣지 않는다(저장된 묶음에 끼어 있으면 운영자 동기화가 보류).
- 올리기가 실패하면(인터넷·충돌) 묶음은 PC에 남는다 — `node PAXIS push`로 다시. 팀데스크에는 「올라오길 기다리는 중」으로 보이고 올라오면 이어진다.
- 출력의 **제출 코드**(`PAXIS-SUBMIT:…`)를 알려 준다.
<!-- /pc-only -->

## 4. 팀데스크에서 「만든 것 올리기」(본인 계정)

팀데스크 → 그 프로젝트 → 디자인 단계 → **「만든 것 올리기」** → 목록에서 내 제출을 고르거나(동기화가 한 번 돈 뒤 보임) 제출 코드를 붙여 넣고 → 확인. 누르는 즉시 그 단계에 **「제출됨 · 이름」**이 보인다(캡처는 동기화 전이면 「캡처 올리는 중」). 그 상태에서도 의견을 달 수 있고, 버전이 되면 그 버전의 의견으로 함께 모인다.

- **본인 제출만** 받는다: 팀데스크 글의 계정·팀 설정의 GitHub 연결·묶음을 올린 GitHub 계정이 같은 사람이어야 한다(다르면 「보류 — 계정이 맞지 않습니다」). 다른 사람 대신 제출하지 않는다.
- 운영자 동기화가 다음 번호로 `stage_design-vN`을 만들어 저장소에 올리면 결과가 「버전으로 이었습니다 — vN」으로 바뀐다(만들었지만 아직 못 올렸으면 「저장소에 올리는 중」 — 다음 동기화가 다시 올린 뒤 완료). 그 뒤 흐름(의견 → 「이 의견으로 수정」(내가 고치기 — 5절, 또는 P.AXIS에 맡기기) → 기준 시안 → 다음 화면 → 디자인 확정)은 작업 PC가 만든 버전과 같다.

## 5. 의견으로 고친 결과 제출 — `--revise-of` (make-together 2)

팀데스크 「이 의견으로 수정」 → 「내 PC에서 고치기」(옛 이름 「나도 고칠게요」)로 받은 **본인 수정 작업**을 고쳐 낼 때(절차 전체는 `references/basic-revise.md` S4-2):

<!-- pc-only: 고친 결과 제출 명령(revise prompt → 고치기 → submit --revise-of) | app: Claude 앱에서 고치면 팀데스크 「Claude 앱에서 고치기」의 수정 프롬프트(prompt.yaml·applied.yaml 틀 포함)로 고치고 「Claude 앱에서 만든 것 올리기」에서 「고치는 중인 작업」을 골라 올립니다(6절) -->
```powershell
node PAXIS revise prompt <수정 작업 키> --out work/<이름>      # 원래 버전 파일 + 수정 프롬프트(prompt.yaml) + 반영 보고 초안(applied.yaml)
# … 고치고 캡처·design lint·자기 비평을 다시 하고 applied.yaml을 채운 뒤 …
node PAXIS submit work/<이름> --revise-of <수정 작업 키>
```
<!-- /pc-only -->

- `applied.yaml`(반영 보고)이 **반드시** 있어야 한다: 고른 의견마다 `status: applied | kept | declined`(비어 있으면 거부)와 `note`. 합본이면 가져온 갈래 줄에 `from: <갈래 버전>`.
- 도구가 동기화와 같은 확인을 먼저 한다: 본인 작업인가(작업 키의 계정 = 내 팀데스크 계정), 상태가 고치는 중(또는 보류)인가, `based_on.from`이 작업의 기반 버전·지문과 같은가, 합본 갈래가 같은가, 고른 의견이 반영 보고에 다 있는가, 반영 보고의 의견 키가 실제 의견인가. 하나라도 어긋나면 묶지 않는다.
- 묶음(`submission.yaml`·`files.yaml`)에 `revise_of`가 들어가고 제출 코드 끝에 작업 키가 붙는다(`PAXIS-SUBMIT:…:<기획 버전>:<작업 키>`) — 팀데스크 「만든 것 올리기」 글이 같은 `revise_of`를 갖는다(목록에서 고르든 코드로 붙이든). 글과 묶음의 작업 키가 다르면 동기화가 보류한다.
- 버전이 되면 원래 버전에서 **갈라진 갈래**(「<이름> 수정」)로 보이고, 그 작업의 「고치는 중」 표시만 지워진다(다른 사람의 작업은 그대로).
- `revise_of` 없이 `based_on.from`만 적은 제출(1A)도 그대로 받는다 — 그때는 원래 갈래를 이어받고 반영 보고는 있으면 싣는다.

## 6. Claude 앱 통로 — 「Claude 앱에서 만든 것 올리기」(make-together 4b)

Claude 앱(claude.ai, 조직 스킬 『P.AXIS 앱』 paxis-app)으로 만든 팀원은 `paxis submit` 없이 팀데스크에서 바로 낸다. 같은 지침은 앱 스킬 쪽 문서가 맡고, 이 절은 제출 받는 쪽 규칙만 적는다.

1. **시작**: 팀데스크 디자인 단계 「Claude 앱에서 만들기」 → 확인 팝업의 시작 프롬프트(확정 기획 버전·지문·화면 요약 — 고객 원문 없음, 먼저 정할 것, 참고 찾는 곳, 제출 방법, `prompt.yaml` 틀)를 복사해 Claude 앱 새 대화에 붙여 넣는다.
2. **제출 파일**: 정적 HTML(화면마다 `<화면 번호>.html`, **스크립트로 그리지 않음**) + `prompt.yaml`(1절·2절과 같은 칸, `based_on.plan`은 시작 프롬프트 그대로) + `assets.yaml`(쓴 사진·글꼴마다 출처·라이선스 — AI 생성 이미지 없음, **없으면 보류**) + 쓴 로컬 사진·글꼴. 받는 종류: html·css·png·jpg·webp·gif·avif·svg·woff·woff2·ttf·otf와 `prompt.yaml`·`assets.yaml`·`applied.yaml`, 40개·한 파일 20MB·모두 30MB까지, 폴더 경로 없이 이름만. **대화 원문은 올리지 않는다.**
3. **올리기**: 「만든 것 올리기」 → 「Claude 앱에서 만든 것 올리기」에서 파일을 고르면 브라우저가 파일마다 지문(sha256)을 계산하고 `prompt.yaml` 필수 칸을 먼저 본다 → 확인 → 자산으로 올리는 동안 「제출됨 · 이름 · 올리는 중 k/n」 → 본인 글 `submit`(channel `app`, 제출 번호 `SUB-…-app-…`, 원본 manifest와 지문).
4. **작업 PC가 하는 것**: 원본을 받아 지문을 다시 계산(다르면 보류) → **격리 브라우저**(네트워크 차단·스크립트 끔·인증 정보 없는 임시 프로필·manifest 파일만 읽음)로 1440·390 캡처와 design lint → 원본 + 캡처·검사로 파생 묶음 → 내 PC 제출과 **같은 제출 필수·관문**. HTML이 manifest 밖 파일(다른 폴더·`file://`·외부 사진)을 쓰면 보류, 캡처가 비면(스크립트로 그리는 화면) 「정적 HTML로 다시 내 주세요」.
5. **버전이 된 뒤**: 버전 카드에 「제출 · 이름 · Claude 앱」, 「검사 남음 n」, 「기준 시안이 되려면 남은 것」(참고 세 갈래·자기 비평·디자인파트장 산출물 등 앱에서 못 한 것). 채우기는 「P.AXIS에 맡겨 채우기」(작업 PC) 또는 「내 PC로 이어받기」(내 PC의 P.AXIS 도구로 `revise prompt` → 5절).
6. **보류되는 경우**(올리기 전 화면이 먼저 막는 것 포함): 화면 HTML의 확장자를 뺀 이름이 겹침(`SCR-01.html`·`SCR-01.htm`·`scr-01.html` — 화면마다 한 파일), 다른 사람이 올린 파일(자산)을 가져다 쓴 제출(본인이 직접 올린 파일만), 받은 파일의 실제 크기가 올린 기록과 다르거나 한 파일 20MB·모두 30MB를 넘음, `prompt.yaml`의 `based_on.plan`이 비었거나 지금 확정 기획과 다름.

7. **Claude 앱에서 고치기**(본인 수정 — make-together 5): 팀데스크 「이 의견으로 수정」 → 「내 PC에서 고치기」 뒤 동기화가 돌면 「고치는 중」 줄에 **「Claude 앱에서 고치기」**가 생긴다 — 앱용 수정 프롬프트(원래 제작 프롬프트 요약 — 참고만·고른 의견과 위치·지킬 것 + `prompt.yaml` 고치는 법 + `applied.yaml` 틀)와 **「원래 파일 받기」**(원래 HTML·사진·글꼴과 **원래 `prompt.yaml`**). **원래 `prompt.yaml`을 그대로 두고 `based_on`(`from` = 원래 버전·지문, 필요하면 `plan`·`bundle`)만 수정 프롬프트의 값으로 바꾸고, `keep`은 원래 줄을 그대로 둔 채 보태고, `text` 끝에 이번 수정을 덧붙인다** — `intent`(concept·audience·avoid)·`look`·`references`와 `text` 앞 내용은 지우거나 줄이지 않는다(팀데스크 화면 요약은 앞부분만이라 그것으로 다시 쓰지 않음 — REV-build-5). 원래 HTML이나 원래 `prompt.yaml`이 팀데스크에 없으면 「Claude 앱에서 고치기」는 열리지 않는다. 원래 파일은 그 버전의 제작 계정이 올린 제출 글(버전에 기록된 원본 지문과 같은 글)에서만 받는다. 고친 뒤 「Claude 앱에서 만든 것 올리기」에서 「고치는 중인 작업」을 그 작업으로 고르면 글에 `revise_of`가 붙고, 작업 PC가 5절과 같은 확인을 한다. **Claude 앱에서 만든 버전만** 된다 — 원래 HTML이 팀데스크에 없는 버전(내 PC·작업 PC에서 만든 버전)과 합본은 「내 PC로 이어받기」(`references/basic-revise.md` S4-2).

앱 통로 `prompt.yaml` 예시 — 2절과 같은 칸이되 **`based_on.plan`은 비우지 않고 시작 프롬프트의 값을 그대로** 넣는다(앱 통로에는 비운 칸을 채워 주는 단계가 없어 비우면 보류):

```yaml
prompt: 1
stage: design
based_on:
  plan: { version: <시작 프롬프트의 기획 버전>, sha256: <시작 프롬프트의 지문> }
  bundle: null
  from: null
intent:
  concept: "숫자를 믿게 하는 차분한 증권 메인"
keep:
  - "강조색은 한 화면 한 곳"
text: |
  확정 기획의 메인(SCR-01)을 차분한 톤으로 만든다 …
```
## 자체 점검

- [ ] 작업 폴더에 1절의 파일이 다 있고, 화면 HTML 이름이 화면 번호와 같다
- [ ] `prompt.yaml`의 concept·keep·text가 만든 사람이 확인한 내용이다(Claude가 지어낸 의도 아님)
<!-- pc-only: 제출 도구가 ✔로 끝나고 저장소에 올라갔는지 확인 -->
- [ ] `paxis submit`이 ✔로 끝났고 「저장소에 올림」이다(아니면 `paxis push`)
<!-- /pc-only -->
- [ ] 제출 코드·「만든 것 올리기」 안내를 사람에게 전했다 — 제출 글은 본인이 팀데스크에서 누른다(Claude가 대신 쓰지 않음)
