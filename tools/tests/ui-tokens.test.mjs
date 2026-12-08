#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「ui-tokens」 — 옛 tools/selftest.mjs 857~900줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs ui-tokens (단독: node tools/tests/ui-tokens.test.mjs [--keep <폴더>])
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawnSync as rawSpawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS_URL = pathToFileURL(path.join(TOOLS, 'selftest.mjs')).href; // 옛 한 파일 위치 기준 상대 경로(./ptdeck.mjs 등)를 그대로 쓰기 위함
// 기존 시험(1~38)은 git 없이 도는 임시 프로젝트를 쓴다. 새 프로젝트는 git 저장소로 만들어지고(paxis new),
// run start는 git 저장소가 아니면 멈추므로 — 시험용 호출에만 명시적 옵션을 붙인다:
//   new → --no-git(저장소를 만들지 않음) · run start → --no-git-check(저장소가 아닐 때만 효과, 실행 기록에 “커밋 확인 안 함”으로 남음)
// 실제 동작(저장소 생성·멈춤)은 시험39가 이 옵션 없이(rawSpawn) 확인한다.
function spawnSync(cmd, args, opts) {
  if (cmd === process.execPath && Array.isArray(args) && args[0] === path.join(TOOLS, 'paxis.mjs')) {
    if (args[1] === 'new' && !args.includes('--no-git')) args = [...args, '--no-git'];
    if (args[1] === 'run' && args[2] === 'start' && !args.includes('--no-git-check')) args = [...args, '--no-git-check'];
  }
  return rawSpawn(cmd, args, opts);
}
const LIB = path.resolve(TOOLS, '..');
const FIX = path.join(LIB, 'evals', 'rfp-analysis', 'sample-hanbit');
const keepIdx = process.argv.indexOf('--keep');
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-ui-tokens-'));
process.env.PAXIS_TEAM_DIR = path.join(os.tmpdir(), 'paxis-selftest-no-team'); // 이 PC의 실제 팀 설정을 읽지 않게(시험 77번은 자기 팀 설정을 씀)
process.env.PAXIS_TRANSCRIPTS = fs.mkdtempSync(path.join(os.tmpdir(), "paxis-selftest-transcripts-")); // 2차: 동기화가 실제 대화 기록을 읽지 않게(시험 75번이 가짜 기록을 넣음)
if (fs.existsSync(target) && fs.readdirSync(target).length) { console.error(`비어 있지 않은 폴더입니다: ${target}`); process.exit(2); }

let pass = 0, failN = 0;
const px = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', target], { encoding: 'utf8' });
const expect = (name, res, code, contains) => {
  const ok = res.status === code && (!contains || (res.stdout + res.stderr).includes(contains));
  ok ? pass++ : failN++;
  console.log(`${ok ? '✔' : '✖'} ${name}${ok ? '' : `  (기대 ${code}, 실제 ${res.status})\n${res.stdout}${res.stderr}`}`);
  return res.stdout.trim().split('\n').pop();
};
const P = (f) => path.join(target, f);
const RUN = ['--skill', 'rfp-analysis@0.5.1'];


{
  const T = (f) => fs.readFileSync(path.join(LIB, 'templates', f), 'utf8');
  const tools = ['paxis.mjs', ...['lib', 'cmd'].flatMap((d) => fs.readdirSync(path.join(TOOLS, d)).filter((f) => f.endsWith('.mjs')).map((f) => path.join(d, f)))].map((f) => fs.readFileSync(path.join(TOOLS, f), 'utf8')).join(String.fromCharCode(10)) /* 도구 원본 전체(입구 + lib·cmd 모듈, 효율화 3단계) */;
  const hexInRoot = (s) => (s.match(/:root\s*\{[^}]*\}/g) || []).some((b) => /#[0-9a-fA-F]{3,8}\b/.test(b));
  const checks = [
    ['팀데스크 틀은 공용 토큰 자리만 둠(색 값 없음)', /\/\*__TOKENS__\*\//.test(T('teamdesk/teamdesk.html')) && !hexInRoot(T('teamdesk/teamdesk.html')) && !/--color-background:\s*#/.test(T('teamdesk/teamdesk.html'))],
    ['보고서 틀은 공용 토큰 + 별칭만(색 값 없음)', /\/\*__TOKENS__\*\//.test(T('report/report.html')) && !hexInRoot(T('report/report.html'))],
    ['스타일 가이드 틀은 --px- 공용 토큰(색 값 없음)', /\/\*__UI_TOKENS__\*\//.test(T('styleguide/styleguide.html')) && !hexInRoot(T('styleguide/styleguide.html'))],
    ['고객 리뷰 묶음·조절 패널은 uiTokensCss를 씀', /<style>\$\{uiTokensCss\(\)\}/.test(tools) && /uiTokensCss\(\{ prefix: 'px-', scope: '#paxis-tune' \}\)/.test(tools)],
    ['어두운 값 원본이 있음', fs.existsSync(path.join(LIB, 'design-system', '03-design', 'tokens-dark.css'))],
  ];
  // 대시보드 템플릿(2026-11-20 사용자 지시: 기존 + 샘플 2종을 설정에서 골라 적용) — 값은 tokens-templates.css에만, 선택지는 config/teamdesk-templates.yaml
  {
    const desk = T('teamdesk/teamdesk.html');
    const tcss = fs.readFileSync(path.join(LIB, 'design-system', '03-design', 'tokens-templates.css'), 'utf8');
    const yml = fs.readFileSync(path.join(LIB, 'config', 'teamdesk-templates.yaml'), 'utf8');
    const ids = [...yml.matchAll(/^\s*-\s*id:\s*([\w-]+)/gm)].map((m) => m[1]);
    const tplCss = (desk.split('대시보드 템플릿(config/teamdesk-templates.yaml')[1] || '').split('</style>')[0];
    const Lum = (h) => { const c = [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a, b) => { const x = Lum(a), y = Lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const low = [];
    for (const id of ids.filter((x) => x !== 'paxis')) {
      const blk = (tcss.split(`[data-template="${id}"]`)[1] || '').split('}')[0]; const v = (k) => (blk.match(new RegExp(`--${k}:\\s*(#[0-9a-fA-F]{6})`)) || [])[1];
      for (const [a, b] of [['color-text-primary', 'color-background'], ['color-text-secondary', 'color-background'], ['color-text-secondary', 'color-surface'], ['color-text-secondary', 'color-surface-subtle'], ['color-text-secondary', 'tpl-inner-strong'], ['tpl-on-primary', 'color-primary'], ['tpl-on-dark', 'tpl-dark'], ['tpl-on-dark-muted', 'tpl-dark'], ['tpl-accent-text', 'color-surface'], ...['info', 'success', 'warning', 'danger', 'ai'].map((s) => [`color-${s}`, `color-${s}-subtle`])]) {
        if (!v(a) || !v(b) || ratio(v(a), v(b)) < 4.5) low.push(`${id} ${a}/${b}${v(a) && v(b) ? ' ' + ratio(v(a), v(b)).toFixed(2) : ' 없음'}`);
      }
    }
    const more = [
      ['템플릿 선택지: 기본 Project Journey(2026-12-04) + 기존 paxis·ops·studio·glass, 5종', /^default:\s*journey/m.test(yml) && ids.length === 5 && ['paxis', 'ops', 'studio', 'glass', 'journey'].every((x) => ids.includes(x))],
      ['템플릿 값은 tokens-templates.css에 모두 있음', ids.filter((x) => x !== 'paxis').every((x) => tcss.includes(`[data-template="${x}"]`))],
      ['팀데스크 템플릿 CSS에 색 값 없음(토큰만)', tplCss.length > 1000 && !/#[0-9a-fA-F]{3,8}\b/.test(tplCss)],
      [`템플릿 글자 대비 4.5:1 이상${low.length ? ' — ' + low.join(', ') : ''}`, !low.length],
      ['도구가 템플릿 값·선택지를 팀데스크에만 넣음', /uiTokensCss\(\{ templates: true \}\)/.test(tools) && /\/\*__TEMPLATES__\*\/null/.test(desk) && /function deskTemplates\(/.test(tools)],
      ['스크립트 안에 스타일 태그 글자 없음(--artifact 추출 오염 방지)', (desk.match(/<style>/g) || []).length === 1],
      ['템플릿 선택은 적용하기로만 저장(고르기 창·취소·사람별 저장)', /id="tpl-apply" disabled/.test(desk) && /async function saveTemplate\(/.test(desk) && /members\/\$\{T\.myId\}`\)\.set\(\{ \.\.\.cur, template: id/.test(desk) && /\.\.\.\(myProfile\(\) \|\| \{\}\), name:/.test(desk)],
      ['Ambient Glass 배경은 정적 자산을 data 주소로(외부 연결 없음)·블러 대체 단색', fs.existsSync(path.join(LIB, 'design-system', '03-design', 'assets', 'ambient-room.svg')) && /data:image\/svg\+xml/.test(tools) && /prefers-reduced-transparency: reduce/.test(desk) && /@supports not \(\(backdrop-filter/.test(desk) && !/<animate|animation/.test(fs.readFileSync(path.join(LIB, 'design-system', '03-design', 'assets', 'ambient-room.svg'), 'utf8'))],
      ['스킨은 겉모습만 — 모든 스킨이 같은 화면 구조(journey), 옛 위쪽 메뉴·유리 레일 구조 규칙 없음, 설정에 layout 칸 없음(2026-12-04)', /layout: 'journey', theme:/.test(desk) && !/data-layout="(topnav|glass|sidebar)"/.test(desk) && !/^\s*layout:/m.test(yml)],
      ['여정 10단계(참고와 같은 분류) · 아래 막대 누르면 알약 이동·부드러운 넘김 · 처음 볼 때만 들어오는 움직임', ((desk.split('const JSTG = [')[1] || '').split('];')[0].match(/'stage_(plan|design|dev)'\]|'export'\]/g) || []).length === 10 && /function jGo\(i, smooth = true\)/.test(desk) && /\.wk-jbar ol::before \{[^}]*translateX\(var\(--x/.test(desk) && /function jPut\(ol, i\)/.test(desk) && /\.wk-journey\[data-anim\] \.wk-jcol/.test(desk)],
      ['여정은 처음 들어오면 1단계부터(다시 그릴 때는 보던 자리) · 마우스로 잡아 끌어 좌우로 넘김(5px 넘게 움직일 때만, 끈 뒤 클릭 막음)(2026-12-04)', /if \(anim\) WK\.jAt = \{ i: 0, x: 0 \}/.test(desk) && /setTimeout\(\(\) => jStart\(at\), 0\)/.test(desk) && !/jGo\(now, false\)/.test(desk) && /e\.pointerType !== 'mouse'/.test(desk) && /Math\.abs\(dx\) < 5/.test(desk) && /D\.j\.scrollLeft = D\.s0 - dx/.test(desk) && /\.wk-journey \{ cursor: grab; \}/.test(desk)],
      ['여정 단계 기준 위치 하나(jTargets: 1단계 왼쪽 끝·마지막 단계 오른쪽 끝, 사이는 같은 비율) — 막대 누르기와 손·마우스 넘기기가 같은 기준, 뒤 단계를 끝에 몰지 않음(2026-12-05)', /function jTargets\(j\)/.test(desk) && /const x = jTargets\(j\)\[i\]/.test(desk) && /const t = jTargets\(j\);/.test(desk) && !/t\.findIndex\(\(x\) => x >= max\)/.test(desk)],
      ['여정 넘기기는 단계 하나씩: 알약은 늘 버튼 하나에 꽉(정수 칸, 바뀔 때만 미끄러짐) · 스크롤이 멈추면 가장 가까운 단계로 맞춤 · 끌어 놓으면 끈 방향으로 한 단계 이상(2026-12-05)', /function jPill\(ol, i\)/.test(desk) && /function jSnap\(dir = 0, from = null\)/.test(desk) && /const cur = Math\.round\(pos\); jPill\(ol, cur\)/.test(desk) && /if \(moved\) jSnap\(Math\.abs\(dx\) > 40/.test(desk) && !/setProperty\('--i', pos\.toFixed/.test(desk)],
      ['여정 단계 막대는 여정 위·화면 위쪽에 붙음 · 손으로 넘기면 알약이 따라감 · 위쪽 메뉴 알약은 마우스 올린 곳만(활성은 굵은 글자) · 참고 제작자 규칙 v7 값(알약 420ms (.65,0,.35,1)·.12s 늦게·scaleY .86, 바탕 #f7f6f5·패널 #eeedeb·막대 #ebe9e6)(2026-12-04)', /<\/span><\/div>\$\{bar\}<div class="wk-journey"/.test(desk) && /\.wk-jbar \{ position: sticky;/.test(desk) && /function jFollow\(\)/.test(desk) && /function placeInk\(\)/.test(desk) && /document\.addEventListener\('pointerover'/.test(desk) && /function goo\(el, a, b, pseudo\)/.test(desk) && /const GOO = \{ d: 420, lag: 120, ease: \[0\.65, 0, 0\.35, 1\], squash: 0\.86,/.test(desk) && /goo\(ink, INKAT, to\)/.test(desk) && /pseudoElement: pseudo/.test(desk) && /\[data-template="journey"\][^}]*--color-background: #f7f6f5;[^}]*--tpl-track: #eeedeb; --tpl-jbar: #ebe9e6;/.test(fs.readFileSync(path.join(LIB, 'design-system', '03-design', 'tokens-templates.css'), 'utf8'))],
      ['단계 막대 올림(참고 .mini — 2026-12-08): 올린 칸으로 알약(글자 흰색·지금 단계 회색, 흰 배경 없음) · 막대 밖으로 나가면 지금 단계로 · 누르면 그 자리 그대로(지금 보이는 자리에서 이어 이동) · 작업 공간 막대도 앞 끝 먼저·뒤 끝 .12s 늦게·눌림',
        /function jMove\(ol, i\) \{ const from = jNow\(ol\); jStop\(ol\);/.test(desk) && /ol\.classList\.remove\('hv'\);[^\n]*jMove\(ol, WK\.jCur == null/.test(desk) && /if \(ol\.classList\.contains\('hv'\)\) ol\.classList\.remove\('is-follow'\)/.test(desk)
        && /\.wk-jbar ol\.hv button\.hov \{ color:/.test(desk) && /\.wk-jbar ol\.hv button\[aria-current\]:not\(\.hov\)/.test(desk) && /\.wk-jbar button:hover \{ background: transparent;/.test(desk)
        && /function miniTo\(nav, h\)/.test(desk) && /nav\.style\.setProperty\('--dl', fwd \? '\.12s' : '0s'\)/.test(desk) && /left \.42s cubic-bezier\(\.65, 0, \.35, 1\) var\(--dl, 0s\), right \.42s cubic-bezier\(\.65, 0, \.35, 1\) var\(--dr, 0s\)/.test(desk) && /\.wk-mini\.hv a\.hov/.test(desk)],
      ['기획 문서 쓰기 진행 상자(2026-12-08): 팝업 위 가운데(없으면 상자 제목 아래)에 퍼센트·흐르는 막대·단계 4칸·경과 · 흘려 받은 글자 수로 어림(되돌아가지 않음·끝나기 전 95% 넘지 않음) · 끝나면 100% 뒤 사라짐',
        /function docBusy\(\)/.test(desk) && /const R = WK\.docRun = \{ key: p\.key, kind, t0: Date\.now\(\)/.test(desk) && /onText: \(x\) => \{ R\.chars = /.test(desk) && /docPhase\(R, 'check'\)/.test(desk) && /docPhase\(R, 'send'\)/.test(desk) && /docPhase\(R, 'done'\)/.test(desk)
        && /Math\.min\(95, v\)/.test(desk) && /\.wk-docbusy\.is-over \{ position: fixed;/.test(desk) && /@keyframes wk-docbusy-shine/.test(desk) && !/st\(S, `내 Claude가 \$\{DOC_KO\[kind\]\}를 쓰는 중/.test(desk)],
      ['카드 저장 알림(2026-12-08): 저장하면 화면 정가운데에 체크 알림(카드 이름) — 열린 팝업 안에 붙여 가려지지 않음, 2.6초 뒤 사라짐 · 두 저장 지점 모두',
        /function toast\(msg, sub = ''\) \{ const host = document\.querySelector\('dialog\[open\]'\) \|\| document\.body;/.test(desk) && (desk.match(/'저장했습니다\.'; savedToast\(\);/g) || []).length === 2 && /\.desk-toast \{ position: fixed; left: 50%; top: 50%;/.test(desk) && /transform: translate\(-50%, -50%\); animation: desk-toast-in/.test(desk)],
      ['취소 막대(2026-12-08): 취소는 5분만 보이고 × 닫기 — 닫은 막대는 이 브라우저에 기억(저장소가 막히면 화면 동안만)',
        /s\.st === 'cancelled' && age < 5 \* 60000/.test(desk) && !/\['held', 'failed', 'cancelled'\]\.includes\(s\.st\) && age < 24/.test(desk) && /class="desk-iconbtn desk-jobbar__x" data-jobx=/.test(desk) && /function jobClose\(k\) \{ const g = jobGone\(\); g\.add\(k\); try \{ localStorage\.setItem/.test(desk) && /jobGone\(\)\.has\(keyOfPost\(x\)\)/.test(desk)],
      ['하단 단계 탭(2026-12-08): 화면 바탕과 갈라 보이게 표면색·진한 테두리', /\.wk-mini \{[^}]*border: 1px solid var\(--color-border-strong\); background: var\(--color-surface\);/.test(desk)],
      ['자료 원문 열기(2026-12-08): 자료 이름이 /_blob/ 원문 링크 · RFP 주요사항 카드에 원문 보기 줄 · 「올라오지 않아요」 문구 없음',
        /const matLink = \(m\) => m\.asset \? `<a href="\/_blob\//.test(desk) && /<li>\$\{matLink\(m\)\}/.test(desk) && /wk-orig">원문 보기/.test(desk) && !/자료 원문은 팀데스크에 올라오지 않아요/.test(desk)],
      ['화면 글 문어체(2026-12-08 담당자 「주세요도 주십시오로」): 「~세요」·「~까요」·「~게요」·「~예요/에요」·「~나요」 없음(해요체 「~어요」류는 basic-mode-3 시험111)',
        (desk.match(/[가-힣](?:세요|까요|게요|예요|에요|나요)(?![가-힣])/g) || []).length === 0
        // 「~요」로 끝나는 말은 명사(개요·주요·필요·중요·수요)와 반응 버튼 이름 「좋아요」만 — 「눌러요·바꿔요」처럼 시험111이 놓치는 해요체도 막음, 문장 속 「~ 좋아요.」도 막음
        && (desk.match(/[가-힣]{1,4}요(?![가-힣])/g) || []).every((w) => /(?:^|[^가-힣])?(개요|주요|필요|중요|수요|좋아요)$/.test(w)) && !/[가-힣] 좋아요[.'s—]/.test(desk)],
      ['RFP 주요사항 여기서 정리(2026-12-08): 담당자 PC 대기열(plan_brief) 버튼 없이 「✧ 여기서 정리」 — 내 Claude가 원문(readMaterials)을 읽어 PB_F 칸으로, 자료 없으면 막음',
        /dsAiBtn\('pl-brief', h \|\| b \? '✧ 다시 정리' : '✧ 여기서 정리'\)/.test(desk) && !/data-job="plan_brief"/.test(desk) && /if \(id === 'pl-brief'\) \{\n      if \(!materialList\(p\)\.some\(\(m\) => m\.asset\)\)/.test(desk) && /const rd = await readMaterials\(p, 120000\);/.test(desk) && /hereAt: new Date\(\)\.toISOString\(\)/.test(desk)],
      ['기획 문서 버튼(2026-12-08): 문서마다 「○○ 만들기」 버튼(data-kind) — 드롭다운으로 고르지 않음',
        /data-wkdocmine="\$\{esc\(p\.key\)\}" data-kind="\$\{k\}"/.test(desk) && !/<select id="wk-doc-kind"/.test(desk) && /dm\.dataset\.kind/.test(desk)],
      ['새 프로젝트 요청 자료 먼저(2026-12-08): ① 받은 자료(종류·붙이기 펼침·「✧ 자료로 채우기」)가 ② 프로젝트 정보보다 앞, 글귀 확인·자료 없음이면 첨부 안 보냄',
        desk.indexOf("attachHtml('np', true)") > -1 && desk.indexOf("attachHtml('np', true)") < desk.indexOf("['np-name', '프로젝트 이름'") && /data-npfill/.test(desk) && /body\.includes\(q\)/.test(desk) && /noSrc \? \{ bad: \[\], list: \[\] \}/.test(desk) && /if \(run !== npRunNo\) return;/.test(desk)],
      ['바탕화면 앱 아이콘(2026-12-08): 앱 창에서만 desktop.app.dock.setIcon, 원본 PNG가 저장소에 있음',
        /const APP_ICON = '\/_blob\/[0-9a-f]{32}'/.test(desk) && /use\('desktop'\)\.then\(\(d\) => \{ if \(!d \|\| !d\.app \|\| !d\.app\.dock\) return;/.test(desk) && /d\.app\.dock\.setIcon\(u\)/.test(desk) && fs.existsSync(path.join(LIB, 'templates/teamdesk/app-icon.png'))],
      ['모션 감소 설정 존중', /prefers-reduced-motion: reduce\) \{ \* \{ transition: none !important; \} \*, \*::before, \*::after \{ animation-duration/.test(desk) && /const reduced = \(\)/.test(desk)],
    ];
    checks.push(...more);
  }
  for (const [name, ok] of checks) { ok ? pass++ : failN++; console.log(`${ok ? '✔' : '✖'} 시험33 ${name}`); }
}

// 시험33-K06 아웃라인 글자 단속(2026-12-04 「있던 없던 저 문제가 발생하지 않게 단속해」) — 속이 빈 아웃라인은 겹친 윤곽선이 보임
{
  const G = await import(pathToFileURL(path.join(TOOLS, 'lib', 'outline-guard.mjs')).href);
  const PD = await import(pathToFileURL(path.join(TOOLS, 'lib', 'plandocs.mjs')).href);
  const bad = '<style>.n{color:transparent;-webkit-text-stroke:1px red}@media(min-width:1px){.n{-webkit-text-stroke:2px red}}</style>';
  const good = '<style>.n{color:var(--bg);paint-order:stroke fill;-webkit-text-stroke:2px red}</style>';
  const tpls = ['templates/pt/deck.html', 'templates/doc/doc.html', 'templates/doc/plan/basic/template.html'].map((f) => fs.readFileSync(path.join(LIB, f), 'utf8'));
  const src = ['ptdeck.mjs', 'docpage.mjs', 'lib/plandocs.mjs', 'cmd/browser-checks.mjs'].map((f) => fs.readFileSync(path.join(TOOLS, f), 'utf8'));
  // 보고서 사본: 위험한 발표는 거부, 안전한 것은 글꼴을 사본 안에 넣어 남김
  const rd = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-k06-')); fs.mkdirSync(path.join(rd, 'src', 'assets'), { recursive: true });
  fs.writeFileSync(path.join(rd, 'src', 'assets', 'f.woff2'), 'FONT');
  fs.writeFileSync(path.join(rd, 'src', 'bad.html'), `<title>b</title>${bad}`); fs.writeFileSync(path.join(rd, 'src', 'ok.html'), `<title>o</title>${good}<style>@font-face{src:url("assets/f.woff2")}</style>`);
  let refused = false; try { PD.addReport(rd, { file: path.join(rd, 'src', 'bad.html'), kind: 'deck' }); } catch (e) { refused = /K-06/.test(e.message); }
  const mf = PD.addReport(rd, { file: path.join(rd, 'src', 'ok.html'), kind: 'deck' }); const copy = fs.readFileSync(path.join(rd, 'work', 'reports', 'deck-internal-v1', 'report.html'), 'utf8');
  fs.rmSync(rd, { recursive: true, force: true });
  const checks = [
    ['검사기: 획 + 채움 투명 + 획 먼저 그리기 없음은 잡고(@media로 나뉘어도), 바탕 채움 + paint-order는 통과', G.outlineTextRisks(bad).join() === '.n' && !G.outlineTextRisks(good).length && G.outlineTextRisks('<b style="color:transparent;-webkit-text-stroke:1px #000">x</b>').length === 1],
    ['발표·문서 템플릿 세 개 모두 위험한 아웃라인 없음', tpls.every((t) => !G.outlineTextRisks(t).length && /paint-order:stroke fill/.test(t))],
    ['발표·문서·기획 문서 생성기와 design lint가 검사기를 부름', /assertOutlineSafe\(html/.test(src[0]) && /assertOutlineSafe\(html/.test(src[1]) && /assertOutlineSafe\(html/.test(src[2]) && /rule: 'outline-text'/.test(src[3])],
    ['보고서 사본: 위험한 발표는 거부, 옆 폴더 글꼴은 사본 안에 넣음', refused && /data:font\/woff2;base64,Rk9OVA==/.test(copy) && mf.sha256 && !mf.existed],
  ];
  for (const [name, ok] of checks) { ok ? pass++ : failN++; console.log(`${ok ? '✔' : '✖'} 시험33-K06 ${name}`); }
}

// 시험34 발표 자료(/pt) — PULIP 발표 템플릿, 대상별 구성, 근거 목록, 고객용 내부 표기 차단, 익명 이름 누설 차단, 글꼴 묶음

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 ui-tokens, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'ui-tokens', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
