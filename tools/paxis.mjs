#!/usr/bin/env node
// P.AXIS 공용 도구 — 프로젝트 파일 검사, 실행 기록, 결과물 목록, 승인 기록, 설계 노트 생성
// 사용법: node paxis.mjs <명령> [옵션]   (자세한 내용: node paxis.mjs help)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { EXIT, fail, gitInitCmd, info, load, parseArgs, sameHash, teamCmd } from './lib/core.mjs';
// 2026-11-27 효율화 3단계: 명령마다 필요한 모듈만 그때 불러옴(예전에는 6천 줄 전부를 매번 읽음). 모듈 목록은 아래 switch의 case를 분석해 만든 것.
const CMD_MODULES = {"validate":["precise"],"verify-quotes":["precise"],"pr-check":["precise"],"brain":["precise"],"history":["desk"],"cr":["precise"],"styleguide":["design"],"verify":["precise"],"qa":["design"],"design":["browser-checks","design","prompt"],"report":["docs"],"pt":["docs"],"doc":["docs"],"example":["docs"],"deliver":["precise"],"review":["precise"],"tokens":["design"],"desk":["browser-checks","deploy","desk","deskwatch"],"expression":["design"],"principle":["design"],"deploy":["deploy"],"exemplar":["precise"],"krds":["precise"],"inbox":["desk"],"motion":["browser-checks"],"prompts":["desk"],"instruction":["precise"],"decision":["desk"],"new":["precise"],"version":["browser-checks"],"release":["desk"],"team":[],"repo":["team"],"push":["team"],"push-check":["team"],"join":["team"],"invite":["team"],"revoke":["team"],"mode":["browser-checks"],"work":["desk"],"queue":["desk"],"proposal":["desk"],"submit":["submit"],"prompt":["prompt"],"revise":["revise"],"gate":["gate"],"app-skill":["app-skill"],"process":["precise"],"preview":["desk"],"git-init":[],"brief":["precise"],"dev":["browser-checks"],"capture":["browser-checks"],"browser-check":["browser-checks"],"extract":["precise"],"run":["precise"],"outputs":[],"approval":["precise"],"project":["desk"]};
const DEFAULT_MODULES = [];

// ---------- main ----------
const HELP = `P.AXIS 도구 (node paxis.mjs <명령>)
  new <폴더> --id ID --name 이름 --client 고객사 [--profile krds] [--stage 03-design] [--no-git]   새 프로젝트(--stage: 1단계 없이 시작할 단계) — git 저장소 생성·첫 커밋 “프로젝트 생성”까지(--no-git: 만들지 않음)
  git-init                         기존 프로젝트 폴더를 git 저장소로(첫 커밋 “프로젝트 생성”) — 이미 저장소면 아무것도 안 함
  brief <단계>                     단계 요청 양식(briefs/<단계>.yaml)이 없으면 라이브러리에서 복사, 있으면 새로 생긴 칸만 더함(승인된 양식은 그대로) — 4~6단계는 run start도 없으면 복사
  capture <html|URL#구획> --screen <화면id> [--sizes desktop,mobile] [--first-screen] [--out captures] [--names width|size]   화면 캡처 → captures/<화면id>-<desktop|mobile>.png(모바일 390px·데스크톱 1440px, 옛 이름 pc도 인정, #구획이면 그 요소부터, 빈 화면이면 저장 안 하고 7) · --out <작업 폴더>/design/shots면 디자인 규칙 <화면id>-1440.png·-390.png와 design/shots.yaml(화면 HTML 지문)
  doctor [--fix] [--project 프로젝트]   상태 점검(= node tools/doctor.mjs — 도구 패키지가 없어 이 도구가 안 뜰 때는 그 명령으로) · 프로젝트 폴더면 커밋 안 된 기록 수도
  browser-check <html|URL> [--run RUN] [--out 결과.json]   브라우저 점검: 콘솔 오류·모바일 390/PC 1440 가로 넘침·대체 텍스트 누락·이름 없는 버튼·링크·탭 이동 요소 수(--run: 실행에 browser-check 검사로 기록)
  validate                         프로젝트 파일 형식·참조 검사
  extract <원문> [원문2 …] [--out sources/source.txt]   PDF·텍스트(.txt .md) 원문을 쪽 번호가 붙은 텍스트 하나로 추출
  verify-quotes                    요구사항 원문 인용이 원문에 실제로 있는지 검사
  pr-check                         검토 요청 전 전체 검사(형식·인용·기록 누락·작업 중 실행·재검토)
  brain                            설계 노트(BRAIN.md)·작업 이력(HISTORY.md)·프롬프트 기록(PROMPTS.md) 자동 생성
  cr add --from 요청자 --channel 경로 --by 접수자 (--text 원문 | --file 파일) [--stage 단계] [--confirmed-by 확인]   고객 수정 요청 접수(원문 보관)
  cr verify-text <CR> --confirmed-by "요청자 확인 방법" --by 이름   말로 받은 요청의 원문을 요청자가 확인한 기록
  cr classify <CR> --category defect|in_scope|addition --reason 근거 --by 이름 [--reqs REQ-…] [--screens SCR-…] [--questions Q-…]   분류·영향 범위
  cr decide <CR> --decision accept|defer|quote|reject --by PM --note 판단 [--due 날짜]   PM 결정
  cr apply <CR> --note 반영내용 --by 이름 · cr confirm <CR> --evidence 근거 --by 이름 · cr close <CR> --reason 이유 --by 이름 · cr list
  cr report [--stage 04-proposal] [--out 경로]   피드백 분류표(수정 요청 원본에서 생성)
  run start … --cr <CR>            반영 실행을 수정 요청에 연결(반영 결정이 난 요청만)
  run start … --order-file 요청.yaml [--cause input|direction|method|generation|scope] [--allow-exploration-input DEC]   작업 요청 양식(mode·keep·change·free·targets·done_when, 기준 버전 자동 기록)
  verify add <REQ> --type 근거유형 --locator 위치 --result pass|fail|na --by 이름 [--note 조건]   요구사항별 검증 근거 기록(verification.yaml)
  verify report [--out 05-dev/verification-report.md]   검증 리포트 + 모든 요구사항에 유형별 근거가 있는지 검사
  report [--audience internal|client] [--out 경로]   프로젝트 종합 보고서(HTML). client = 승인된 정보만(지시 원문·결정·사람 이름 제외)
  example --out <새 폴더> [--build [--pdf] [--pptx]]   예시 프로젝트(가상, 모든 결과물에 예시 표시)를 꺼내고 --build면 네 가지 자료를 한 번에 생성
  doc completion [--out 폴더] [--pdf] [--example 표시]   완료 보고서(읽는 문서 — 플립 레드 보고서 템플릿, reports/doc-completion/): 수행 범위·요구사항별 결과(완료/진행/계획/제외)·검증·산출물·인수인계·남은 사항
  pt --audience overview|process [--client]   발표 자료(프로젝트 설명) · 디자인 도출 과정(결정별 비교·추적, 내부용은 03-design/lineage.yaml도) · --draft-plan: 편집 계획 초안(reports/plans/)
  pt --audience client --focus proposal [--deck <번호>|review]   고객 시안 제안 발표(4단계 /proposal-deck — 04-proposal/deck-NN/). 같은 입력이면 마지막 덱 폴더에 판(PDF·PPTX)을 더함, --deck review는 최신 리뷰 묶음 회차와 같은 번호
  pt --audience client|internal|sales [--out 폴더] [--brand 이름] [--example 표시] [--pdf] [--pptx]   발표 자료(PULIP 발표 템플릿 HTML, reports/pt-<대상>/ + 글꼴; --pdf 정적 PDF·--pptx 이미지형+발표자 노트, 크롬 헤드리스) — 보고서와 같은 기록, 근거 목록 reports/pt-<대상>.sources.json
  deliver pack [--files 운영가이드,인수인계서,…]   납품 묶음(06-ops/delivery-NN/: 최신 승인 결과물·인계 문서·지문 목록)
  review pack --title 제목 --files 파일,파일 [--asks "확인1|확인2"] [--due 날짜] [--contact 담당]   고객 리뷰 묶음(04-proposal/review-NN/: 시안 사본·지문·안내 페이지)
  review pack --proposal [P-번호] [--asks …] [--due …] [--contact …]   기본 모드: 제안 확정(P-…) 버전에서 그 화면을 되살려 리뷰 묶음(manifest에 제안 번호·지문·화면 범위)
  proposal status [--json]   디자인 두 번 확정 — 확정 칸 단계(메인·대표 서브 → 제안 확정 → 고객 컨펌 → 나머지 화면 → 최종 확정)·나머지 화면 허용·일괄 진행(읽기만)
  tokens check --files 파일,파일 [--dims] [--bundle B-001]   토큰 이탈 검사: 시안·코드의 색(·길이)이 tokens/*.tokens.json(DTCG)에 있는지(기본 모드는 기준 묶음의 토큰), 예외는 같은 폴더 exceptions.yaml
  styleguide [--out 03-design/styleguide.html] [--css 03-design/tokens.css] [--check]   스타일 가이드·CSS 변수·DESIGN.md 생성(--check: DESIGN.md가 원본과 같은지)
  design prior [--json]            이 프로젝트에서 앞서 받은 디자인 답(③ 대기열 답·제출된 s1-answers.yaml) — S1 질문 전에 먼저 보여 주고 확인만, 답이 없는 질문만 묻기(클베 B2)
  design distinct <폴더> [--origins flow,reference,scene] [--no-shoot]   시안 3종 비교 자료: A·B·C를 PC 1440·휴대폰 390으로 같은 크기 캡처 → compare.html(실제/흑백 덩어리)·distinct.json·겹친 사진 경고(판정은 사람)
  design brief                     승인된 기획 버전(승인·실행·화면 지문)으로 디자인 입력(briefs/03-design.yaml) 채우기
  design check                     방향 후보(2안 이상·다른 구조·미리보기)·선택 결정·승인 방향·기준 기획 검사
  design choose DIR-A --reason 이유 --by AD [--reject-others]   AD가 고른 방향을 결정(DEC)으로 남기고 후보 상태 바꾸기(추천과 달라도 됨)
  design params DIR-A --values "speed=0.6,blur=12px" --by 이름  조절해 보고 고른 값 저장(directions.yaml params)
  design tune <미리보기.html> --direction DIR-A   data-paxis-param이 있는 미리보기에 조절 패널을 붙인 사본(<이름>.tune.html)
  design ref <사이트 주소|이미지|Figma 주소|아티팩트 주소> [--label] [--node 1:23] [--capture a.png,…] [--seen] [--license]   참고 자료 넣기(어느 길로 와도 브리프 references 한 형식, 캡처는 03-design/refs/)
  design variant V1 --pick b --reason "…" --by AD   표현 비교(고른 방향 안에서 구조 고정·표현 하나만)에서 고른 보기를 결정으로
  design handoff [--out 03-design/handoff.md]   제작 요청 묶음: 기준 화면·고른 표현·인상→규칙·참고(본 화면)·실제 콘텐츠·조절값(반영 여부)·모션 확인·열린 영역·팀 반응·다음 작업 요청 초안
  qa add <대상> --result pass|fail|deviation|unverified|na|suggestion --by 이름 [--check 항목] [--evidence-kind …] [--next 확인 방법] [--basis 어긋난 기준] [--impact 영향] [--fix 해결] [--keep 유지할 매력] [--changes 바뀌는 것] [--decision DEC]   검수 기록(deviation=승인 의도 이탈)
  qa report [--out 03-design/qa-report.md]   검수 보고(기본 품질·일관성·완성도, 확인 못함 분리)
  motion check <영상> [--spec 출력 사양.yaml] [--ref 기준 영상] [--out 폴더]   모션 결과물 검사(공통: 포스터·이음매·깜빡임 / 사양: 길이·fps·해상도·형식·용량, 사양 없으면 확인 못함) + 장면표
  inbox import (--file 의견.json | --dir 내려받은_폴더) [--pid 참여창구_프로젝트ID] [--run RUN] [--out 결과.json]   참여 창구(팀데스크 아티팩트)의 의견·답변을 지시 기록으로 — 원본 의견 ID로 중복 방지
  desk [--root 폴더,폴더] [--out teamdesk.html] [--hours 2]   팀데스크(조회용 HTML): 프로젝트들의 실행·승인·질문·지시 현황 + 디자인 디렉팅 보드
  desk attach --project <프로젝트 폴더> --file <내려받은 파일> --post <글 번호> [--asset <자산 id>] [--name 원래 이름]   팀데스크에서 올린 파일(담당자 PC로 내려받은 것)을 sources/teamdesk/에 넣고 sources/attachments.yaml에 기록(열기만, 실행 안 함)
  mode [basic|precise]   진행 모드 보기·바꾸기 — 기본(확정 세 곳 + 판 반복, 새 프로젝트 기본값) / 정밀(단계 승인·요구사항 번호·검수 전부, 칸 없는 예전 프로젝트)
  version cut --kind plan|brief|design --files a,b [--note …] [--applied 반영.json] | version board <판> --url <보드> | version collect <판> --elements <보드 요소 폴더> [--comments c.json] [--regions r.json] | version confirm <판> --by 이름 [--cancel] | version list   판(스냅샷) 만들기·검토 보드 잇기·위치 의견 취합·확정(팀데스크 확정 요청은 desk sync가 계정으로 확인)
  desk sync [--config C:/P.AXIS/teamdesk/sync.yaml] [--pulled 내려받은_폴더] [--work 폴더]   팀데스크 동기화 준비: 새 프로젝트 요청 → 프로젝트 생성, 의견·고쳐 주세요·질문 → 지시 기록, 승인 요청 → 처리할 승인 요청 목록(approval-requests.json, 자동 승인 없음 — git 승인 뒤 approval approve), 작업 요청 → 처리할 작업 요청 목록(work-requests.json, 자동 시작 없음), 현황·보드·처리 결과 → 쓰기 목록(_writes.json, 문서마다 if_version) — 스킬 /teamdesk가 이어서 올림. 동시 실행은 잠금으로 막음(--lock-minutes 기본 30)
  desk sync … [--role operator|member] [--only 프로젝트] [--page 게시된 화면.html]   팀 작업: 팀원은 팀데스크에 쓰지 않고 의견만 작업 목록에, 운영자는 확정·등록·정리 · --only는 지우지 않음 · 화면 변조 감지
  team page --file 게시한 화면.html   관리자: 팀데스크 게시본 지문 기록(동기화가 대조)
  desk versions --pulled 폴더       내려받은 팀데스크 문서의 version을 이 PC의 내려받기 결과(대화 기록)에서 읽어 _versions.json으로(desk sync가 자동으로 함)
  desk pending --pulled 폴더 [--meta desk/_meta.json] [--config sync.yaml] [--json]   요청 확인 예약용 가벼운 판단(아무것도 쓰지 않음): 처리할 작업 글·의견·대기열, 「즉시 처리 요청」 요청(sync_requested — desk/_meta.sync.handled_until보다 새 요청)
  project archive <프로젝트 id> --reason mistake|duplicate|test|done|other [--note] --by 이름 · project restore <AR-번호|id> --by 이름 · project list   프로젝트 정리(보관 — projects/_archive로 옮기고 공유·팀 설정에서 빼고 GitHub 보관, 지우지 않음)·되살리기·목록 (--config sync.yaml)
  desk watch start|stop|status [--config sync.yaml] [--anytime] [--json]   「파시스 시작 / 종료」: 담당자 PC 감시 켜기·끄기·상태 — 켜져 있는 동안 60초마다 팀데스크 확인(가벼운 Claude 실행), 「즉시 처리 요청」은 바로·작업 글·의견은 10분마다 모아 동기화, 대기열은 따로, 확인 시간대(sync.yaml schedule)가 끝나면 스스로 꺼짐(설정 watch)
  desk runlock take|touch|drop|status [--name sync|queue] [--token 토큰] [--who 이름]   담당자 PC 작업 잠금(원자적, 잡을 때 받은 토큰으로만 풀기·갱신, 40분 넘게 갱신 없으면 끊긴 것으로 넘겨받음)
  desk syncstate running --pulled 폴더 --work 폴더 [--by 요청한 사람]   팀데스크에 「반영 중」 알림 — desk/_meta에 sync.state=running만 합친 쓰기 한 건(_writes-syncstate.json, ArtifactData로 올림)
  work list [--last 20]            기본 모드 작업 기록(work-log.yaml — 플러그인 훅이 요청·바뀐 파일·판·외부 편집·중단을 자동으로 남김, 비밀 격리)
  work claim --kind plan|brief|design | work claims   작업 중 표시(4시간 지나면 풀림, 판을 만들면 지워짐) · 지금 표시 보기
  version cut --kind stage_plan|stage_design|stage_dev --files … [--base 버전] [--line 갈래] [--sources 합본.json] [--run 실행기록.json] [--origin 팀데스크 글]   단계 버전(2026-11-24 팀데스크 개편 — 기획·디자인·개발): 실제 기반·갈래·합본 출처·실행 기록을 남김, 같은 팀데스크 결과는 한 번만
  queue list [--config sync.yaml] [--json] [--all] | queue take <id> | queue done <id> --version <버전> | queue fail <id> --reason "…"   작업 PC 대기열(디자인 시안·개발본·과정 문서·발표) — take는 저장소에 올려 잠금, 한 프로젝트에 만드는 중은 하나
  submit <작업 폴더> [--project 프로젝트] [--revise-of <수정 작업 키>] [--dry-run] [--no-push] [--model 모델]   내 PC에서 만든 디자인 제출(make-together 1A): 결과물·캡처·제작 프롬프트(prompt.yaml)·검사 결과를 묶어 제출 번호(SUB-…)·묶음 지문을 고정하고 저장소 submissions/<제출 번호>/에 올림 — 팀데스크 「내 작업 제출」(본인 계정 글)을 운영자 동기화가 계정 셋·지문 대조 뒤 버전으로 이음
  prompt draft <작업 폴더> [--queue <대기열 키>] [--force]   제작 프롬프트 prompt.yaml 초안(make-together 5): 작업 기록(질문 답·디자인 기준·제작 지시서·브랜드 필수·참고 조사·고른 시안)에서 씀 — 내 PC 「내 작업」 모드는 첫 줄 「초안」 표시(만든 사람이 확인하고 지워야 submit이 받음), --queue는 ③ 대기열 절차(접수 때 고정한 기획·정리본 keep, 표시 없음)
  revise prompt <수정 작업 키> [--out 작업 폴더] · revise list [--all] [--json]   본인 수정(make-together 2): 팀데스크 「나도 고칠게요」로 받은 작업의 원래 버전 파일을 되살리고 수정 프롬프트(prompt.yaml — 원래 제작 프롬프트 + 고른 의견·위치 + 지킬 것)·반영 보고 초안(applied.yaml)을 씀 → 고친 뒤 submit --revise-of
  gate <디자인 버전> [--for base|confirm] [--record] [--json] · gate accept <버전> --rule 규칙 [--file 화면.html] --reason "…" --by 이름   품질 관문(make-together 3): 기준 시안·디자인 확정이 되려면 남은 것(판정 함수 하나 — 기준 시안 지정·확정이 같이 씀), lint 미해결을 사람이 받아들인 기록
  app-skill build [--out 폴더] [--lib 라이브러리] [--zip [파일.zip]] · app-skill check [앱 스킬 폴더] [--json]   「P.AXIS 앱」(make-together 4a): 원본 스킬에서 PC 전용 실행 단계를 뺀 지침 전체를 claude.ai 조직 스킬(SKILL.md + references/ + app-skill.lock.yaml)로 뽑음(기본 dist/app-skill — 저장소 밖), --zip은 올릴 zip(파일 항목만)·같은 내용 .skill도 만듦, check는 원본이 바뀌었는데 앱 스킬이 그대로면 「다시 뽑기」(종료 8) — 게시는 담당자
  process [--audience internal|client] [--out process/…html]   과정 문서: 단계마다 원문 → 프롬프트 정리 → 버전 → 반영 → 확정(고객용은 역할·정리본만)
  team init|show|operators confirm|confirmers <종류> --set …   팀 설정(team.yaml — 사람·역할·계정·확정 권한). 운영자 목록 확인·운영자 지정은 관리자만
  invite <이름> --github 아이디 [--role member|operator] [--teamdesk u_…] [--jobs 직무,…]   팀원 초대(운영자·관리자, 운영자 지정은 관리자만) — 작업 조직 초대 포함
  revoke <이름>                    권한 회수(팀원은 운영자·관리자, 운영자는 관리자만) — 확정 권한·작업 조직에서도 뺌
  release ready | check | export --out 폴더 [--repo 소유자/이름]   main 합치기 직전 확인(지금 커밋의 전체 시험 통과 기록)·라이브러리 공개 전 검사·이력 없는 공개 묶음(전체 시험 기록 필요)
  repo approve <프로젝트> [--originals yes|no] | repo create [--fresh] [--org 조직]   고객 자료 확인(운영자) · GitHub 작업 조직에 올리기(대외비 거부·검사 먼저)
  push | push-check                안전하게 올리기(올릴 커밋 전체 검사·받아 합침·강제 없음) · 검사만
  join <조직/저장소> | join --team <조직/paxis-team>   프로젝트·팀 설정 받기 + 올리기 전 검사 훅 설치
  desk request <처리 키> --status started|held [--reason 이유] [--run RUN] [--config sync.yaml]   작업 요청을 담당자가 고른 결과(시작함·보류)로 기록 — 다음 동기화가 팀데스크에 「시작됨」·「보류」로 올림
  desk --share-dir 폴더 [--share-detail] [--share-design [--asset-map 지도.json]] | desk --artifact --font-url /_blob/…   팀데스크 아티팩트용 자료·화면(--share-design: 방향 후보·추천·캡처를 디렉팅 보드에)
  krds init | krds check [--files a.html,…] [--delivery]   KRDS 적용·검증표(compliance.yaml)와 HTML 자동 점검(언어·확대·제목·대체 텍스트·레이블·건너뛰기·공식 배너)
  run score <RUN> --scores 항목=점수,…   스킬 채점표(references/rubric.yaml)로 채점: 미달이면 다시 생성(최대 2회), 그 뒤엔 사람에게
  exemplar promote --approval APV --locator 파일 --why "좋은 점" --checked | exemplar list   승인·채점 통과 결과물을 스킬 모범 답안(최대 3개)으로
  deploy plan --dir 폴더 --run RUN [--stage 04-proposal] [--slug 고객사]   고객 공유 링크(Surge) 게시 전 점검: 검사 통과·비밀 내용·주소(고객사-단계-v번호)
  deploy publish … --yes [--public-ok] [--by 이름] [--dry-run]   게시(외부 공개 — 사람 확인 필수), 보관본 deploys/<주소>
  deploy approve <DEP> --by 승인자 | retire <DEP> --yes | list   승인 버전 따로 보관 · 내리기 · 목록
  expression check|list [--library] [--kind 종류] [--tag 태그]   표현 기록(선택): 다시 쓸 표현의 자료·권리 검사·목록
  expression promote <EXP-번호> --checked [--force]   표현을 공용 라이브러리(library/expressions)로 옮김 — 재사용 권리·고객 정보 확인 필수
  principle add --title … --role 역할 --principle "우리 말로 쓴 원리" --seen-url https://… [--situation] [--take a;b] [--leave a;b] [--avoid-when a;b] --by 이름   참고 원리 추가(library/principles — 라이선스 없는 사이트는 화면·코드·이미지 없이 원리만)
  principle list [--role 역할] [--tag 태그] | principle check   참고 원리 보기·검사(브리프에서는 design ref PRN-001)
  history                          작업 이력(HISTORY.md)만 생성 — 실행·지시 원문·결정·승인을 시간순으로
  prompts [--jsonl 경로]           프롬프트·반영 기록(PROMPTS.md) 생성 — 산출물로 제출 가능, --jsonl은 학습용 내보내기
  prompts --repeats [--min 2] [--root 폴더,폴더] [--out 결과.json]   반복 지시 찾기: 수정 지시·의견에서 여러 번 나온 낱말 묶음(출력은 프로젝트 id·지시 번호만, 고객 이름은 (고객))
  instruction result <INS> --result applied|partial|rejected|deferred --outcome "무엇을 어떻게(안 했으면 이유)" [--owner 담당 --when 시점(미룸)] [--outputs 파일,REQ-001,Q-002] [--by 반영한 사람(기본: 실행자)]
  decision add --decision "결정" --reason "이유" --by 이름 [--stage 단계] [--alternatives a,b] [--run RUN] [--about REQ-001]
  decision share <DEC> --public "고객에게 보일 정제된 이유" --by 이름 | --private   고객용 자료의 “고른 이유”는 이 공개 표기만 씀(없으면 그 칸을 뺌)
  run start --stage S --target T [--variant main] [--mode resume|revise|new_variant]
            --skill 이름@버전 --executor 이름 [--inputs a,b] [--brief 경로] [--model 이름] [--allow-uncommitted] [--no-git-check]
            (git 저장소가 아니면 “커밋 확인 불가”로 멈춤 — paxis git-init, 저장소 없이 진행하려면 --no-git-check(실행 기록에 남음))
            [--instruction "시작 지시 원문" | --instruction-file 경로] [--by 지시한 사람(기본: 실행자)]
  run step <RUN> <단계이름>
  run note <RUN> --text "지시 원문" | --file 경로 [--kind start|revise|feedback|answer] [--by 말한 사람] [--question "우리가 물은 말"(answer일 때)] [--received-at 받은 시각] [--channel 회의|메신저|메일|전화] [--source-file 원문 경로] [--cause input|direction|method|generation|scope]   팀원이 한 말을 그대로 기록(실행이 끝난 뒤 받은 의견은 다음 수정 회차로 표시)
  run output <RUN> --locator 경로 [--kind file|figma|artifact|deploy|other] [--external-id ID]
  run check <RUN> --name 이름 --result pass|fail|skip|conditional [--detail 설명]   (conditional·skip은 --detail 필수, conditional이면 승인 때 --condition 필수)
  run finish <RUN> --status checking|review|failed|cancelled|changes_requested [--reason 사유] [--by 지정 검토자(반려일 때)]
  run stale [--hours 2]            멈춘 실행(중단 의심) 찾기
  run list
  outputs show <작업이름표>
  approval draft --run <RUN> [--invalidate REQ-001,REQ-002] [--archive 보관본경로] [--tokens]   (--invalidate: 바뀌면 이 승인을 재검토할 요구사항 · --tokens: 토큰이 바뀌면 재검토)
  approval approve <APV> --approver 이름 [--note "승인 메모"(HISTORY.md·BRAIN.md에도 보임)] [--client-evidence 링크] [--condition 조건 (여러 번 가능, 따옴표 안 쉼표는 한 조건)]
            (project.yaml people: { PM: [이름] }처럼 역할에 사람을 연결하면 승인자는 그 사람 이름이어야 하고 “이름(역할)”으로 기록, 연결이 없으면 역할 이름 + 경고)
            최종 관문은 git 승인(PR 리뷰 · CODEOWNERS 지정 검토자) — 이 명령은 그 전의 확인 기록입니다
  approval recheck                 승인 후 바뀐 요구사항·결과물이 있으면 재검토 필요로 전환
공통 옵션: --project <프로젝트 폴더> (기본값: 현재 폴더)
팀 협업: 번호 끝에 무작위 6글자가 붙어 여러 사람·PC의 기록이 겹치지 않습니다(예: DEC-005-k3x9qa). 원격 저장소가 있으면 실행 시작·승인·결정 기록 전에 최신 기록인지 확인합니다(--allow-behind로 건너뜀).`;

const argv = parseArgs(process.argv.slice(2));
const [cmd, sub, arg] = argv._;
const dir = path.resolve(argv.project || process.cwd());
const LOADED = Object.assign({}, ...(await Promise.all(((Object.hasOwn(CMD_MODULES, cmd) && CMD_MODULES[cmd]) || DEFAULT_MODULES).map((m) => import(`./cmd/${m}.mjs`)))));
const { approvalApprove, approvalDraft, reviseCmd, promptCmd, designNone, gateCmd, appSkillCmd, approvalRecheck, autoVersions, brain, briefCmd, browserCheck, captureCmd, crCmd, decisionAdd, decisionShare, deliverPack, deployCmd, designBrief, designBundleCmd, designCheck, designChoose, designDistinct, designHandoff, designHandoffCmd, designLint, designParams, designRef, designTune, designVariant, desk, deskAttach, deskPending, deskRequest, deskRunlock, deskWatch, projectCmd,deskSync, deskSyncState, submitCmd, devFidelity, devChangedCmd, docCmd, exampleCmd, exemplarCmd, expressionCmd, extractSources, history, inboxImport, instructionResult, instructionShare, inviteCmd, joinCmd, krdsCmd, modeCmd, motionCheck, newProject, prCheck, previewCmd, principleCmd, processCmd, prompts, ptCmd, pushCheck, pushCheckHook, pushCmd, pushRangeFor, qaCmd, queueCmd, releaseCmd, repoCmd, reportCmd, reviewPack, proposalCmd, revokeCmd, runCheck, runFinish, runList, runNote, runOutput, runScore, runStale, runStart, runStep, styleguide, tokensCheck, validate, verifyCmd, verifyQuotes, versionCmd, workCmd } = LOADED;

try {
  switch (cmd) {
    case 'validate': process.exit(validate(dir).errs.length ? EXIT.invalid : EXIT.ok);
    case 'verify-quotes': process.exit(verifyQuotes(dir).errs.length ? EXIT.invalid : EXIT.ok);
    case 'pr-check': process.exit(prCheck(dir));
    case 'brain': brain(dir); break;
    case 'history': history(dir); break;
    case 'cr': crCmd(dir, sub, arg, argv); break;
    case 'styleguide': process.exit(styleguide(dir, argv));
    case 'verify': verifyCmd(dir, sub, argv); break;
    case 'qa': qaCmd(dir, sub, argv); break;
    case 'design': if (sub === 'brief') designBrief(dir); else if (sub === 'check') process.exit(designCheck(dir)); else if (sub === 'choose') designChoose(dir, argv); else if (sub === 'params') designParams(dir, argv); else if (sub === 'tune') designTune(dir, argv); else if (sub === 'handoff') designHandoff(dir, argv); else if (sub === 'variant') designVariant(dir, argv); else if (sub === 'ref') designRef(dir, argv); else if (sub === 'bundle') designBundleCmd(dir, arg, argv); else if (sub === 'manifest') designHandoffCmd(dir, argv); else if (sub === 'distinct') process.exit(await designDistinct(dir, arg, argv)); else if (sub === 'none') process.exit(designNone(dir, arg, argv)); else if (sub === 'lint') process.exit(await designLint(dir, arg, argv)); else if (sub === 'prior') { const { priorAnswers } = await import('./lib/shared.mjs'); const { currentConfirmed } = await import('./lib/core.mjs'); const cur = currentConfirmed(dir, 'stage_plan'); const pa = priorAnswers(dir, cur && cur.version); if (process.argv.includes('--json')) console.log(JSON.stringify({ plan: cur ? cur.version : null, answers: pa }, null, 2)); else if (!pa.length) console.log('이 프로젝트에서 앞서 받은 디자인 답이 없습니다 — S1 질문을 모두 묻습니다.'); else { console.log(`이 프로젝트에서 앞서 받은 디자인 답 ${pa.length}개(지금 확정 기획 ${cur ? cur.version : '-'}) — 질문 전에 먼저 보여 주고 확인만, 답이 없는 질문만 묻습니다:`); for (const x of pa) console.log(`- ${x.id}${x.q ? ` (${x.q.replace(/\s+/g, ' ').slice(0, 80)})` : ''}: ${String(x.a).replace(/\n+/g, ' / ')} — ${x.by || '팀원'} · ${String(x.at || '').slice(0, 10)} · ${x.from}${x.older ? ` · 앞 기획(${x.plan})` : ''}`); } } else fail('사용법: design brief | check | prior [--json] | ref <출처> | choose DIR-A | variant V1 | params DIR-A | tune <미리보기> | handoff | bundle make|list | manifest --version <버전> | lint <버전|파일> [--mode pre|post] | distinct <폴더> [--origins flow,reference,scene] [--no-shoot] | none <작업 폴더> --what distinct|moodboard|sketch | none <작업 폴더> --resume --note …', EXIT.usage); break;
    case 'report': reportCmd(dir, argv); break;
    case 'pt': await ptCmd(dir, argv); break;
    case 'doc': await docCmd(dir, sub, argv); break;
    case 'example': await exampleCmd(argv); break;
    case 'deliver': if (sub !== 'pack') fail('사용법: deliver pack [--files 인계문서,…]', EXIT.usage); deliverPack(dir, argv); break;
    case 'review': if (sub !== 'pack') fail('사용법: review pack --title 제목 --files 파일,파일 | review pack --proposal [P-번호]', EXIT.usage); reviewPack(dir, argv); break;
    case 'tokens': if (sub !== 'check') fail('사용법: tokens check --files 파일,파일 [--dims]', EXIT.usage); process.exit(tokensCheck(dir, argv));
    case 'desk': if (sub === 'sync') await deskSync(dir, argv); else if (sub === 'watch') await deskWatch(arg, argv); else if (sub === 'pending') deskPending(argv); else if (sub === 'runlock') deskRunlock(arg, argv); else if (sub === 'syncstate') deskSyncState(arg, argv); else if (sub === 'versions') { const p = argv.pulled && argv.pulled !== true ? path.resolve(String(argv.pulled)) : null; if (!p) fail('사용법: desk versions --pulled <내려받은 폴더>', EXIT.usage); const v = autoVersions(p, argv); console.log(JSON.stringify(v, null, 2)); } else if (sub === 'attach') deskAttach(dir, argv); else if (sub === 'request') deskRequest(argv, arg); else desk(dir, argv); break;
    case 'project': projectCmd(sub, arg, argv); break;
    case 'expression': expressionCmd(dir, sub, arg, argv); break;
    case 'principle': principleCmd(dir, sub, argv); break;
    case 'deploy': deployCmd(dir, sub, arg, argv); break;
    case 'exemplar': exemplarCmd(dir, sub, arg, argv); break;
    case 'krds': krdsCmd(dir, sub, argv); break;
    case 'inbox': if (sub !== 'import') fail('사용법: inbox import --file 의견.json [--run RUN] [--channel 팀데스크] [--out 결과.json]', EXIT.usage); inboxImport(dir, argv); break;
    case 'motion': if (sub !== 'check') fail('사용법: motion check <영상> [--spec 출력 사양.yaml] [--ref 기준 영상] [--out 폴더]', EXIT.usage); process.exit(motionCheck(dir, argv));
    case 'prompts': prompts(dir, argv); break;
    case 'instruction': if (sub === 'result') instructionResult(dir, arg, argv); else if (sub === 'share') instructionShare(dir, arg, argv); else fail('사용법: instruction result <INS-번호> --result applied|partial|rejected --outcome "무엇을 어떻게" [--reading "어떻게 읽었나"] | instruction share <INS-번호> --public "정제된 표기" --by 이름 | --private', EXIT.usage); break;
    case 'decision': if (sub === 'add') decisionAdd(dir, argv); else if (sub === 'share') decisionShare(dir, arg, argv); else fail('사용법: decision add --decision "결정" --reason "이유" --by 이름 | decision share <DEC-번호> --public "고객에게 보일 이유" --by 이름 | --private', EXIT.usage); break;
    case 'new': newProject(sub, argv); break;
    case 'version': { const r = await versionCmd(dir, sub, arg, argv); if (sub === 'shots' && typeof r === 'number') process.exit(r); break; }
    case 'release': process.exit(releaseCmd(sub, argv));
    case 'team': teamCmd(sub, arg, argv); break;
    case 'repo': repoCmd(dir, sub, arg, argv); break;
    case 'push': pushCmd(dir, argv); break;
    case 'push-check': process.exit(argv.hook ? pushCheckHook(dir) : (() => { const c = pushCheck(dir, pushRangeFor(dir).range); for (const e of c.errs) info('✖ ' + e); if (!c.errs.length) info('✔ 올릴 커밋 ' + (c.commits || 0) + '개 검사 통과'); return c.errs.length ? EXIT.invalid : 0; })());
    case 'join': joinCmd(sub, argv); break;
    case 'invite': inviteCmd(sub, argv); break;
    case 'revoke': revokeCmd(sub, argv); break;
    case 'mode': modeCmd(dir, sub); break;
    case 'work': await workCmd(dir, sub, argv); break;
    case 'queue': queueCmd(dir, sub, arg, argv); break;
    case 'proposal': proposalCmd(dir, sub, argv); break;
    case 'submit': submitCmd(dir, argv); break;
    case 'revise': reviseCmd(dir, sub, arg, argv); break;
    case 'prompt': promptCmd(dir, argv); break;
    case 'gate': process.exit(gateCmd(dir, sub, arg, argv));
    case 'app-skill': process.exit(appSkillCmd(sub, arg, argv));
    case 'process': processCmd(dir, argv); break;
    case 'preview': previewCmd(dir, sub, arg, argv); break;
    case 'git-init': gitInitCmd(dir); break;
    case 'brief': briefCmd(dir, sub); break;
    case 'dev': if (sub === 'fidelity') process.exit(await devFidelity(dir, argv)); else if (sub === 'changed') process.exit(devChangedCmd(dir, argv)); else fail('사용법: dev changed --version <개발 버전> [--since 앞 버전] [--json] | dev fidelity --version <개발 버전> [--since [앞 개발 버전]] [--manifest H-001] [--widths 1440,390] [--out dev/fidelity.json] | dev fidelity --design 시안.html --dev 개발.html', EXIT.usage); break;
    case 'capture': process.exit(await captureCmd(dir, argv));
    case 'browser-check': process.exit(await browserCheck(dir, argv));
    case 'extract': await extractSources(dir, argv); break;
    case 'run':
      if (sub === 'start') runStart(dir, argv);
      else if (sub === 'step') runStep(dir, arg, argv._[3]);
      else if (sub === 'note') runNote(dir, arg, argv);
      else if (sub === 'output') runOutput(dir, arg, argv);
      else if (sub === 'check') runCheck(dir, arg, argv);
      else if (sub === 'score') runScore(dir, arg, argv);
      else if (sub === 'finish') runFinish(dir, arg, argv);
      else if (sub === 'stale') runStale(dir, argv);
      else if (sub === 'list') runList(dir);
      else fail(HELP, EXIT.usage);
      break;
    case 'outputs': {
      if (sub !== 'show' || !arg) fail('사용법: outputs show <작업이름표>', EXIT.usage);
      const e = load(dir).outputs.outputs?.[arg];
      if (!e) { info(`결과물 없음: ${arg}`); break; }
      info(`${arg} (${e.run_id}${e.pending ? ', 작업 중' : ''})`);
      for (const it of e.items) { const changed = it.kind === 'file' && it.sha256 && !sameHash(dir, it.locator, it.sha256); info(`  - ${it.kind}: ${it.locator}${it.external_id ? ` [${it.external_id}]` : ''}${changed ? '  △ 기록 이후 수정됨' : ''}`); }
      break;
    }
    case 'approval':
      if (sub === 'draft') approvalDraft(dir, argv);
      else if (sub === 'approve') approvalApprove(dir, arg, argv);
      else if (sub === 'recheck') approvalRecheck(dir);
      else fail(HELP, EXIT.usage);
      break;
    // make-together 7(리허설 R11): paxis doctor = tools/doctor.mjs(외부 패키지 없이 도는 상태 점검)로 넘김 — 프로젝트 폴더(--project 또는 지금 폴더)를 함께 넘겨 커밋 안 된 기록도 봄
    case 'doctor': { const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'doctor.mjs'), ...process.argv.slice(3).filter((x, i, xs) => x !== '--project' && xs[i - 1] !== '--project'), '--project', dir], { stdio: 'inherit' }); process.exit(r.status == null ? EXIT.invalid : r.status); }
    default: // help를 물으면 정상(0)·도움말 전체, 모르는 명령이면 사용법 오류(2)와 한 줄(리허설 R11 — 도움말 전체가 오류를 가림)
      if (!cmd || ['help', '--help', '-h'].includes(cmd)) { console.log(HELP); process.exit(EXIT.ok); }
      console.error(`✖ 없는 명령: ${String(cmd).slice(0, 60)} — 명령 목록은 node paxis.mjs help`); process.exit(EXIT.usage);
  }
} catch (e) { fail(e.message); }
