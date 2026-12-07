#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「gap-fill」 — 옛 tools/selftest.mjs 1860~1978줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs gap-fill (단독: node tools/tests/gap-fill.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-gap-fill-'));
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
  const tG = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-gap-'));
  const G = (...f) => path.join(tG, ...f);
  const raw = (...args) => rawSpawn(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args], { encoding: 'utf8' }); // 감싸지 않은 호출(실제 동작)
  const ok = (name, cond, more = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${more}`}`); };
  const gitOk = rawSpawn('git', ['--version'], { encoding: 'utf8' }).status === 0;
  const gx = (cwd, ...a) => rawSpawn('git', ['-c', 'user.name=시험', '-c', 'user.email=t@example.invalid', ...a], { cwd, encoding: 'utf8' });
  // 시험39 새 프로젝트 = git 저장소 + 첫 커밋, git 아닌 폴더에서 run start는 멈춤(--no-git-check는 기록에 남김), git-init
  if (gitOk) {
    const rN = raw('new', G('g1'), '--id', 'g-one', '--name', '깃 시험', '--client', '가상');
    const log = gx(G('g1'), 'log', '--format=%s').stdout.trim();
    const lockW = (fs.readFileSync(G('g1', 'library.lock'), 'utf8').match(/^webdir_commit: (\S+)/m) || [])[1];
    const pyG = fs.readFileSync(G('g1', 'project.yaml'), 'utf8');
    if (/저장소는 만들었지만 첫 커밋/.test(rN.stdout)) ok('시험39 새 프로젝트 → git 저장소(이 PC는 git 사용자 설정이 없어 첫 커밋 실패를 분명히 알림)', fs.existsSync(G('g1', '.git')), rN.stdout);
    else ok('시험39 새 프로젝트 → git 저장소 + 첫 커밋 “프로젝트 생성”, webdir_commit = library.lock', rN.status === 0 && log === '프로젝트 생성' && /git 저장소 생성/.test(rN.stdout) && pyG.includes(`webdir_commit: ${lockW}`), rN.stdout + rN.stderr + log);
    expect('시험39 이미 저장소면 git-init은 아무것도 안 함', raw('git-init', '--project', G('g1')), 0, '이미 git 저장소');
    raw('new', G('g2'), '--id', 'g-two', '--name', '깃 없음', '--client', '가상', '--no-git');
    const RS = ['run', 'start', '--stage', '01-rfp', '--target', 'notes', '--skill', 'rfp-analysis@0.5.2', '--executor', '실행자A', '--project', G('g2')];
    expect('시험39 git 아닌 폴더에서 run start → “커밋 확인 불가”로 멈춤(종료 6)', raw(...RS), 6, '커밋 확인 불가 — git 저장소가 아닙니다(paxis git-init)');
    const rNo = raw(...RS, '--no-git-check'); const idNo = rNo.stdout.trim().split('\n').pop();
    ok('시험39 --no-git-check → 진행, 실행 기록에 “커밋 확인 안 함”', rNo.status === 0 && /event: no-git-check/.test(fs.readFileSync(G('g2', 'runs', `${idNo}.yaml`), 'utf8')), rNo.stdout + rNo.stderr);
    raw('run', 'finish', idNo, '--status', 'cancelled', '--reason', '시험', '--project', G('g2'));
    const rI = rawSpawn(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'git-init', '--project', G('g2')], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: '시험', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: '시험', GIT_COMMITTER_EMAIL: 't@example.invalid' } });
    ok('시험39 기존 프로젝트를 git-init → 저장소·첫 커밋, 그 뒤 run start 통과', rI.status === 0 && fs.existsSync(G('g2', '.git')) && raw(...RS.map((x) => (x === 'notes' ? 'notes2' : x))).status === 0, rI.stdout + rI.stderr);
  } else { pass++; console.log('✔ 시험39 git 저장소 — git이 없어 건너뜀'); }
  // 준비: 승인·디자인·반복 지시 시험용 프로젝트(git 없이 — 감싼 호출)
  const T = G('p'); const pp = (...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a, '--project', T], { encoding: 'utf8' });
  const last = (r) => r.stdout.trim().split('\n').pop();
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', T, '--id', 'gap-test', '--name', '빈칸 채우기 시험', '--client', '가상고객사'], { encoding: 'utf8' });
  // 시험41 4~6단계 요청 양식: 없으면 run start가 복사·알림, brief 명령은 새 칸만 더함
  fs.rmSync(path.join(T, 'briefs', '06-ops.yaml'));
  const r41 = pp('run', 'start', '--stage', '06-ops', '--target', 'guide', '--skill', 'handover@0.1.0', '--executor', '실행자A');
  ok('시험41 예전 프로젝트에 06-ops 양식이 없으면 run start가 라이브러리에서 복사하고 알림', r41.status === 0 && /06-ops 요청 양식이 없어 라이브러리에서 복사/.test(r41.stdout) && fs.existsSync(path.join(T, 'briefs', '06-ops.yaml')), r41.stdout + r41.stderr);
  pp('run', 'finish', last(r41), '--status', 'cancelled', '--reason', '시험');
  const b5 = path.join(T, 'briefs', '05-dev.yaml'); const b5t = fs.readFileSync(b5, 'utf8');
  const firstKey = (b5t.match(/^([a-z_]+):/m) || [])[1];
  fs.writeFileSync(b5, '# 팀이 단 주석 — 지우지 않음\n' + b5t.split('\n').filter((l, i, arr) => { const k = (l.match(/^([a-z_]+):/) || [])[1]; if (k) arr._skip = k === firstKey; return !arr._skip; }).join('\n'));
  const r41b = pp('brief', '05');
  const b5n = fs.readFileSync(b5, 'utf8');
  ok('시험41 brief 05 → 빠진 칸만 더하고 주석은 그대로', r41b.status === 0 && r41b.stdout.includes(`새 칸을 더했습니다: ${firstKey}`) && b5n.startsWith('# 팀이 단 주석') && new RegExp(`^${firstKey}:`, 'm').test(b5n), r41b.stdout + r41b.stderr);
  expect('시험41 없는 단계 이름 → 사용법', pp('brief', '09'), 2, '사용법');
  // 시험42 승인자 확인: 역할→사람 연결이 없으면 역할 이름 + 경고, 있으면 사람 이름만·기록은 이름(역할), --note
  fs.mkdirSync(path.join(T, '01-rfp'), { recursive: true });
  const mk = (tgt) => { const r = last(pp('run', 'start', '--stage', '01-rfp', '--target', tgt, '--skill', 'rfp-analysis@0.5.2', '--executor', '실행자A', '--instruction', '정리해 줘')); fs.writeFileSync(path.join(T, '01-rfp', `${tgt}.md`), `# ${tgt}\n`); pp('run', 'output', r, '--locator', `01-rfp/${tgt}.md`); pp('run', 'check', r, '--name', 'schema', '--result', 'pass'); pp('run', 'finish', r, '--status', 'review'); return r; };
  const ra = mk('notes'); const aa = last(pp('approval', 'draft', '--run', ra));
  expect('시험42 사람 연결이 없으면 역할 이름으로 승인 + 경고', pp('approval', 'approve', aa, '--approver', 'PM'), 0, '사람이 연결되어 있지 않아');
  fs.appendFileSync(path.join(T, 'project.yaml'), 'people:\n  PM: [심디렉터]\n');
  const rb = mk('memo'); const ab = last(pp('approval', 'draft', '--run', rb));
  expect('시험42 연결이 있으면 역할 이름(PM)으로는 승인 거부', pp('approval', 'approve', ab, '--approver', 'PM'), 1, '역할 이름입니다');
  expect('시험42 연결되지 않은 사람 → 거부', pp('approval', 'approve', ab, '--approver', '김아무개'), 1, '지정 검토자가 아닙니다');
  const r42 = pp('approval', 'approve', ab, '--approver', '심디렉터', '--note', '질문 3건은 다음 회의에서 확인');
  const apY = fs.readFileSync(path.join(T, 'approvals', `${ab}.yaml`), 'utf8');
  ok('시험42 사람 이름으로 승인 → 기록은 “심디렉터(PM)”, 승인 메모, 최종 관문(git 승인) 안내', r42.status === 0 && /approver: 심디렉터\(PM\)/.test(apY) && /note: 질문 3건은 다음 회의에서 확인/.test(apY) && r42.stdout.includes('최종 관문은 git 승인') && pp('validate').status === 0, r42.stdout + r42.stderr + apY);
  // 시험47 품질 지표: 반려 1·승인 2 → 반려율 1/3, 갱신 실행 수
  const rc = mk('extra');
  expect('시험47 반려도 사람 이름으로(연결된 역할)', pp('run', 'finish', rc, '--status', 'changes_requested', '--by', '심디렉터', '--reason', '근거 쪽 번호 빠짐'), 0);
  pp('run', 'note', rc, '--kind', 'revise', '--text', '근거 쪽 번호 넣어 주세요');
  const rv = last(pp('run', 'start', '--stage', '01-rfp', '--target', 'extra', '--mode', 'revise', '--skill', 'rfp-analysis@0.5.2', '--executor', '실행자A', '--instruction', '쪽 번호 넣어서 다시'));
  pp('desk', '--root', T, '--share-dir', G('share'));
  const q = (JSON.parse(fs.existsSync(G('share', 'desk', 'gap-test.json')) ? fs.readFileSync(G('share', 'desk', 'gap-test.json'), 'utf8') : '{}').quality) || {};
  ok('시험47 현황 자료 quality: 승인 결정 3(승인 2·반려 1)·반려율 0.333·다시 작업한 실행 1', q.approval_decisions === 3 && q.approved === 2 && q.rejected === 1 && q.reject_rate === 0.333 && q.revise_runs === 1, JSON.stringify(q));
  // 시험45 단계 표시: 마지막 승인 단계 / 진행 중 단계
  pp('run', 'start', '--stage', '02-planning', '--target', 'ia', '--skill', 'planning@0.1.2', '--executor', '실행자A', '--instruction', '기획');
  pp('brain'); const brainMd = fs.readFileSync(path.join(T, 'BRAIN.md'), 'utf8');
  ok('시험45 BRAIN.md에 “마지막 승인 단계 / 진행 중 단계”를 나눠 표시', /마지막 승인 단계: 01-rfp\(요청 분석\)/.test(brainMd) && /진행 중 단계: 0[12]-(rfp|planning)/.test(brainMd) && !/현재 단계:/.test(brainMd), brainMd.split('\n').slice(0, 6).join('\n'));
  // 시험46 반복 지시: 같은 낱말 묶음이 여러 지시에 나오면 모음, 고객 이름은 (고객), 출력은 프로젝트 id·지시 번호
  for (const t of ['버튼 색을 더 진하게 해 주세요', '가상고객사 로고 옆 버튼 색이 흐립니다', '목록 간격 좁히고 버튼 색 진하게']) pp('run', 'note', rv, '--kind', 'feedback', '--text', t);
  const r46 = pp('prompts', '--repeats', '--min', '2');
  ok('시험46 prompts --repeats: “버튼 색” 3번, 프로젝트 id만(고객 이름·지시 원문 없음)', r46.status === 0 && /“버튼 색” 3번 · gap-test: INS-/.test(r46.stdout) && !r46.stdout.includes('가상고객사') && !r46.stdout.includes('흐립니다'), r46.stdout + r46.stderr);
  // 시험43 원본 서식 보존: design choose·params가 directions.yaml의 주석·여러 줄 서식을, design ref가 브리프 주석을 지킴
  fs.mkdirSync(path.join(T, '03-design'), { recursive: true });
  fs.writeFileSync(path.join(T, '03-design', 'directions.yaml'), '# 팀 주석: 후보 설명\ndirections:\n  # A안 주석\n  - id: DIR-A\n    name: 사진 먼저\n    leads_with: 사진\n    structure: |\n      한 줄 흐름\n      아래로 이어짐\n    status: candidate\n  - {"id":"DIR-B","name":"목록 먼저","leads_with":"목록","structure":"격자","status":"candidate"}\nrecommendation:\n  pick: DIR-A # 추천 주석\n  why: [기준]\n');
  const r43 = pp('design', 'choose', 'DIR-A', '--reason', '사진이 기준에 맞음', '--by', '박AD', '--reject-others');
  pp('design', 'params', 'DIR-A', '--values', 'speed=0.6,blur=12px', '--by', '박AD');
  const dY = fs.readFileSync(path.join(T, '03-design', 'directions.yaml'), 'utf8');
  const { default: YAML } = await import(new URL('./node_modules/yaml/dist/index.js', TOOLS_URL).href);
  const dJ = YAML.parse(dY); const dA = dJ.directions.find((x) => x.id === 'DIR-A'); const dB = dJ.directions.find((x) => x.id === 'DIR-B');
  ok('시험43 design choose·params: 주석·여러 줄(|)·한 줄 형식 유지, 상태·결정·조절값(숫자) 반영', r43.status === 0 && dY.includes('# 팀 주석: 후보 설명') && dY.includes('# A안 주석') && dY.includes('# 추천 주석') && /structure: \|\n\s+한 줄 흐름/.test(dY) && /^\s+- \{.*"id": ?"DIR-B".*"status": ?"rejected".*\}$/m.test(dY) && dA.status === 'chosen' && /^DEC-/.test(dA.decision) && dB.decision === dA.decision && dA.params.speed === 0.6 && dA.params.blur === '12px', r43.stdout + r43.stderr + '\n' + dY);
  const bp = path.join(T, 'briefs', '03-design.yaml'); const tplC = (fs.readFileSync(bp, 'utf8').match(/^#.*$/m) || [''])[0];
  const r43b = pp('design', 'ref', 'https://example.com/a', '--label', '예시 사이트');
  const png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  fs.writeFileSync(G('ref.png'), png1); pp('design', 'ref', G('ref.png'));
  const bJ = YAML.parse(fs.readFileSync(bp, 'utf8')); const u = (bJ.references || []).find((x) => x.kind === 'url'); const im = (bJ.references || []).find((x) => x.kind === 'image');
  ok('시험43 design ref: 브리프 주석 유지 · 주소만 넣은 참고는 확인일 없음(added_at, url-only), 이미지는 확인일', r43b.status === 0 && !!tplC && fs.readFileSync(bp, 'utf8').includes(tplC) && u && u.seen === 'url-only' && !u.checked_at && !!u.added_at && im && im.seen === 'viewed' && !!im.checked_at, r43b.stdout + r43b.stderr + JSON.stringify(bJ.references));
  // 시험44 디자인 점검 문구: 피할 인상은 avoid:로 이으면 경고 없음(want:를 요구하지 않음)
  const dec = dA.decision;
  { const bd = YAML.parseDocument(fs.readFileSync(bp, 'utf8')); bd.set('brand', { want: [{ word: '따뜻함', observable: '둥근 모서리와 넉넉한 여백', status: 'confirmed', decision: dec }], avoid: [{ word: '차가움', observable: '회색 큰 면', status: 'confirmed', decision: dec }] }); fs.writeFileSync(bp, bd.toString()); }
  const dirY = (avoidLink) => `chosen: DIR-A\nhierarchy:\n  - { rule: 사진을 먼저, level: required, want: 따뜻함, reason: 기준 }\ndont:\n  - { rule: 회색 큰 면 금지, level: required, scope: 배경, reason: 브랜드${avoidLink ? ', avoid: 차가움' : ''} }\n`;
  fs.writeFileSync(path.join(T, '03-design', 'direction.yaml'), dirY(true));
  const c1 = pp('design', 'check'); const o1 = c1.stdout + c1.stderr;
  fs.writeFileSync(path.join(T, '03-design', 'direction.yaml'), dirY(false));
  const c2 = pp('design', 'check'); const o2 = c2.stdout + c2.stderr;
  ok('시험44 피할 인상은 avoid:로 연결 — want: 요구 경고 없음, 연결이 없으면 “막는 규칙” 안내', !/어디에도 연결되지/.test(o1) && !/막는 규칙이 없습니다/.test(o1) && /“차가움”을\(를\) 막는 규칙이 없습니다/.test(o2) && !/“차가움”이\(가\) 승인 방향 규칙 어디에도/.test(o2), o1 + '\n---\n' + o2);
  // 시험48 화면 캡처·브라우저 점검(크롬이 있을 때만): 모바일 390px·PC 1440px 정확히, 점검 항목, 실행 기록
  const { findChrome } = await import(new URL('./ptdeck.mjs', TOOLS_URL).href);
  if (findChrome() && typeof WebSocket !== 'undefined') {
    const head = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>시험</title><style>body{margin:0;font:16px sans-serif}</style></head><body>';
    fs.writeFileSync(path.join(T, 'good.html'), `${head}<main><h1>시험 화면</h1><img src="${'data:image/png;base64,' + png1.toString('base64')}" alt="점" width="10" height="10"><button type="button">저장</button><a href="#top">위로</a><p style="height:1400px">긴 내용</p></main></body></html>`);
    fs.writeFileSync(path.join(T, 'bad.html'), `${head}<h1>문제 화면</h1><img src="${'data:image/png;base64,' + png1.toString('base64')}" width="10" height="10"><button type="button"><svg width="10" height="10" aria-hidden="true"></svg></button><a href="#x">이동</a><div style="width:600px;height:10px">넓은 상자</div><script>console.error('일부러 낸 오류')</script></body></html>`);
    const rC = pp('capture', 'good.html', '--screen', 'SCR-001');
    const sz = (f) => { const b = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0); return b.length > 24 ? [b.readUInt32BE(16), b.readUInt32BE(20)] : [0, 0]; };
    const [mw, mh] = sz(path.join(T, 'captures', 'SCR-001-mobile.png')); const [pw] = sz(path.join(T, 'captures', 'SCR-001-desktop.png'));
    ok('시험48 capture → captures/SCR-001-mobile.png 폭 390px(전체 페이지)·SCR-001-desktop.png 폭 1440px(3단계 shots와 같은 이름)', rC.status === 0 && mw === 390 && mh >= 1400 && pw === 1440, rC.stdout + rC.stderr + ` mobile ${mw}×${mh} pc ${pw}`);
    fs.writeFileSync(path.join(T, 'briefs', '06-ops.yaml'), fs.readFileSync(path.join(T, 'briefs', '06-ops.yaml'), 'utf8').replace(/^capture_sizes: .*$/m, 'capture_sizes: [mobile]'));
    const rC2 = pp('capture', 'good.html', '--screen', 'SCR-002');
    ok('시험48 capture는 06-ops.yaml capture_sizes를 읽음(mobile만)', rC2.status === 0 && fs.existsSync(path.join(T, 'captures', 'SCR-002-mobile.png')) && !fs.existsSync(path.join(T, 'captures', 'SCR-002-desktop.png')), rC2.stdout + rC2.stderr);
    const rC3 = pp('capture', 'bad.html', '--screen', 'SCR-003', '--sizes', 'mobile'); const [bw] = sz(path.join(T, 'captures', 'SCR-003-mobile.png'));
    ok('시험48 가로로 넘치는 화면도 모바일 캡처는 390px 폭(휴대폰처럼 줄어 보이는 모습)·넘침 안내', rC3.status === 0 && bw === 390 && /가로 넘침: 페이지 폭 \d+px/.test(rC3.stdout), rC3.stdout + rC3.stderr + ` ${bw}`);
    const rBad = pp('browser-check', 'bad.html', '--out', 'bc.json');
    const bj = fs.existsSync(path.join(T, 'bc.json')) ? JSON.parse(fs.readFileSync(path.join(T, 'bc.json'), 'utf8')) : {};
    ok('시험48 browser-check 문제 화면: 콘솔 오류·모바일 가로 넘침(PC는 없음)·대체 텍스트 누락·이름 없는 버튼, 탭 이동 수 → 실패(1)', rBad.status === 1 && bj.console_errors?.length === 1 && bj.mobile?.width === 390 && bj.pc?.width === 1440 && bj.mobile.overflow > 0 && bj.pc.overflow === 0 && bj.pc.noAlt.length === 1 && bj.pc.unnamed.length === 1 && bj.pc.tabbable === 2 && /qa add bad\.html --result fail/.test(rBad.stdout), rBad.stdout + rBad.stderr);
    const rGood = pp('browser-check', 'good.html', '--run', rv);
    ok('시험48 browser-check 깨끗한 화면 → 통과, --run이면 실행에 browser-check 검사로 기록', rGood.status === 0 && /name: browser-check\n\s+result: pass/.test(fs.readFileSync(path.join(T, 'runs', `${rv}.yaml`), 'utf8')), rGood.stdout + rGood.stderr);
  } else { pass++; console.log('✔ 시험48 화면 캡처·브라우저 점검 — 크롬·엣지(또는 node 내장 WebSocket)가 없어 건너뜀'); }
  fs.rmSync(tG, { recursive: true, force: true });
}

// 시험49~61 — 4~6단계 자동 리허설에서 찾은 문제(2026-11-21, 0.19.0): 빈 화면 캡처·막힌 생성물·고객용 내부 번호·결정 이유·[object Object]·pr-check 부속 파일·덱 회차·
// 변경 전후 그림·탈락안·발표자 노트·완료 보고서 상태·납품 묶음·cr 결정·승인 메모·사소한 것(이월 조건·help·리뷰 지문·tokens CSS)

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 gap-fill, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'gap-fill', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
