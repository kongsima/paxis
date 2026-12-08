#!/usr/bin/env node
// P.AXIS 자가 시험 실행기(2026-11-27 효율화 1단계 — docs/paxis-efficiency-plan.md).
//   node tools/test.mjs                 바뀐 파일에 맞는 영역만(영향 지도 tools/tests/map.yaml — 모르면 전체)
//   node tools/test.mjs --all --final   전체(정합성, 약 50분) — 담당자가 요청할 때만(2026-12-02, CLAUDE.md 5번). 합치기·게시마다 의무가 아님.
//                                       --final 없이 --all은 돌지 않음 · 커밋 안 된 변경·다른 시험 실행이 있으면 시작 안 함 · 결과는 git 공용 폴더 paxis-final-tests.json(paxis release ready가 확인)
//                                       --all은 영역마다 PAXIS_REQUIRE_BROWSER=1 — 브라우저(크롬·WebSocket)가 없어 못 도는 시험은 실패. 그 밖에는 「건너뜀 n」으로 따로 셈(통과 아님, tests/tally.mjs)
//   node tools/test.mjs basic-mode ...  고른 영역만
//   node tools/test.mjs make-together --only 289   영역 안 시험 번호만(쉼표로 여럿) — 앞 시험에 기대는 장은 그 장까지 처음부터 돎(시험 파일 머리 설명). 합치기·게시 전에는 --all
//   옵션: -j <n> 동시 실행 수(기본 6, 브라우저 영역은 heavy 상한 따로), --verbose 통과 줄도 출력, --list 영역 목록, --why 고른 이유만,
//         --files a,b 이 파일들이 바뀌었다고 치고 고름(지도 확인용)
//         --why --json 고른 결과를 JSON 한 줄로만 {"all":전체 여부,"areas":[영역…],"jobs":[{name,area,only}…],"why":[이유…]} — GitHub CI가 jobs마다 작업을 나눠 동시에 돌림(2026-12-08)
// 영역 파일은 tools/tests/<영역>.test.mjs — 서로의 상태에 기대지 않고 단독으로도 돈다(각자 임시 폴더를 만들고 끝나면 지움).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { toolImpact, rangesFromDiff } from './tests/impact.mjs';
import { tally } from './tests/tally.mjs';
import { dirtyOf, headOf, liveRuns, writeFinal } from './lib/final-test.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.resolve(TOOLS, '..');
const TDIR = path.join(TOOLS, 'tests');
const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const optv = (f, d) => { const i = argv.indexOf(f); return i > -1 && argv[i + 1] ? argv[i + 1] : d; };
const AREAS = fs.readdirSync(TDIR).filter((f) => f.endsWith('.test.mjs')).map((f) => f.replace(/\.test\.mjs$/, '')).sort();
const MAP = YAML.parse(fs.readFileSync(path.join(TDIR, 'map.yaml'), 'utf8')) || {};
const HEAVY = new Set(MAP.heavy || []);
// CI 묶음(2026-12-08): 오래 걸리는 영역을 장(章) 단위 --only 묶음으로 나눠 CI에서 동시에 돌림 — make-together 한 영역이 혼자서도 43분(PR 15 측정).
//  --only는 장 단위로 돈다(그 장의 대표 번호 하나면 장 전체, 1A~4단계는 앞 장 상태를 이어 쓰므로 한 묶음). 장이 늘면 여기에 더한다(runner 시험이 빠진 장을 찾음).
const CI_SHARDS = { 'make-together': [
  { name: '1A~4단계', only: '279' }, { name: '6단계', only: '280' }, { name: '7단계 리허설 수정', only: '300' }, { name: '클베 전 구축', only: '320' }, { name: '클베 수정·두 번 확정', only: '340,350' },
] };
const ciJobs = (areas) => areas.flatMap((a) => (CI_SHARDS[a] ? CI_SHARDS[a].map((x) => ({ name: `${a} · ${x.name}`, area: a, only: x.only })) : [{ name: a, area: a, only: '' }]));

if (flag('--list')) { for (const a of AREAS) console.log(`${a}${HEAVY.has(a) ? '  (브라우저·무거움)' : ''}`); process.exit(0); }

// ---------- 고를 영역 ----------
function git(args) { const r = spawnSync('git', ['-C', LIB, ...args], { encoding: 'utf8' }); return r.status === 0 ? r.stdout : null; }
let BASE = null; // changedFiles가 찾은 기준(main과 갈라진 지점)
function changedLines(file) {
  if (!BASE) return 'all';
  const tracked = git(['ls-files', '--error-unmatch', file]); if (tracked == null) return 'all'; // 새 파일
  const d = git(['diff', '-U0', '--no-color', BASE, '--', file]); if (d == null) return 'all';
  return rangesFromDiff(d);
}
function changedFiles() {
  // 바뀐 것 = (main과 갈라진 지점부터 지금까지의 커밋 + 작업 중 변경) ∪ 새 파일. 이름 바꾸기는 옛·새 경로 모두.
  const base = (git(['merge-base', 'HEAD', 'main']) || '').trim(); if (!base) return null; BASE = base; // main이 없거나 공통 조상을 못 찾으면 → 전체(Codex 1단계 검토 F2)
  const diff = git(['diff', '--name-status', '-M', base]); const untracked = git(['ls-files', '--others', '--exclude-standard']);
  if (diff == null || untracked == null) return null;
  const out = new Set();
  for (const line of diff.split('\n').filter(Boolean)) for (const p of line.split('\t').slice(1)) out.add(p.replace(/\\/g, '/'));
  for (const p of untracked.split('\n').filter(Boolean)) out.add(p.replace(/\\/g, '/'));
  return [...out];
}
const globRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
function pickChanged() {
  const given = optv('--files', null); // 지도 확인용: 이 파일들이 바뀌었다고 치고 고름(쉼표로 구분)
  const files = given ? given.split(',').map((x) => x.trim().replace(/\\/g, '/')).filter(Boolean) : changedFiles(); if (!files) return { areas: AREAS, why: ['git 변경 목록을 읽지 못함 → 전체'] };
  if (!files.length) return { areas: [], why: ['바뀐 파일 없음'] };
  const rules = (MAP.rules || []).map((r) => ({ ...r, re: globRe(r.path) }));
  const pick = new Set(); const why = []; const impact = new Map();
  for (const f of files) {
    const r = rules.find((x) => x.re.test(f));
    if (!r) { why.push(`${f} — 지도에 없음 → 전체`); return { areas: AREAS, why }; }
    if (r.areas === 'all') { why.push(`${f} — ${r.note || '공통'} → 전체`); return { areas: AREAS, why }; }
    if (r.areas === 'none') { why.push(`${f} — ${r.note || '시험 대상 아님'}`); continue; }
    if (r.areas === 'impact') { impact.set(f, given ? 'all' : changedLines(f)); continue; } // 도구 모듈 — 함수 단위 영향(tests/impact.mjs)
    for (const a of [].concat(r.areas)) { if (!AREAS.includes(a)) { why.push(`${f} — 지도의 영역 ${a}가 없음 → 전체`); return { areas: AREAS, why }; } pick.add(a); }
    why.push(`${f} → ${[].concat(r.areas).join(', ')}`);
  }
  if (impact.size) {
    let res = null; try { res = toolImpact(LIB, impact, AREAS); } catch (e) { res = { areas: null, why: [`영향 계산 오류: ${e.message}`] }; }
    if (!res || !res.areas) { why.push(...(res ? res.why : []), '도구 영향을 정하지 못함 → 전체'); return { areas: AREAS, why }; }
    why.push(...res.why); for (const a of res.areas) pick.add(a);
  }
  for (const a of [].concat(MAP.always_if_changed || [])) { if (!AREAS.includes(a)) { why.push(`always_if_changed의 영역 ${a}가 없음 → 전체`); return { areas: AREAS, why }; } if (!pick.has(a)) { pick.add(a); why.push(`${a} — 바뀐 파일이 있으면 항상(${a === 'release' ? '공개 검사는 저장소 파일 전체를 훑음' : 'map.yaml always_if_changed'})`); } }
  return { areas: AREAS.filter((a) => pick.has(a)), why };
}
const VALUED = new Set(['-j', '--files', '--only']); // 값을 받는 옵션 — 그 값은 영역 이름이 아님
const words = argv.filter((a, i) => !a.startsWith('-') && !VALUED.has(argv[i - 1]));
const named = words.filter((a) => AREAS.includes(a));
const unknown = words.filter((a) => !AREAS.includes(a));
if (unknown.length) { console.error(`✖ 없는 영역: ${unknown.join(', ')} (목록: node tools/test.mjs --list)`); process.exit(2); }
// --only <번호,…>: 영역 안에서 시험 번호를 골라 돌림(2026-12-01) — 지금은 make-together만(시험 파일이 PAXIS_ONLY를 읽음). --all과 함께 쓰지 않음
const ONLY = flag('--only') ? optv('--only', '') : '';
if (flag('--only') && (!/^\d{3}(,\d{3})*$/.test(ONLY) || flag('--all') || named.length !== 1 || named[0] !== 'make-together')) { console.error('✖ --only는 make-together 영역 하나와 함께, 시험 번호를 쉼표로 줍니다 — 예: node tools/test.mjs make-together --only 289  (또는 --only 220,289)'); process.exit(2); }
// 2026-12-01 담당자 지시 「전체 시험은 맨 마지막 한 번만 — 체계로」: --all은 --final과 함께만, --final은 커밋 안 된 변경·다른 시험 실행이 있으면 거부
if (flag('--all') && !flag('--final')) { console.error('✖ 전체(정합성) 시험은 담당자가 요청할 때만 돌립니다(약 50분, CLAUDE.md 5번) — 평소에는 고친 기능의 짧은 시험만(node tools/test.mjs <영역> --only <번호>). 요청받았다면 node tools/test.mjs --all --final'); process.exit(2); }
if (flag('--final') && !flag('--all')) { console.error('✖ --final은 --all과 함께만 씁니다: node tools/test.mjs --all --final'); process.exit(2); }
if (flag('--final')) { const d = dirtyOf(LIB); if (d === null) { console.error('✖ git 저장소에서만 --final을 돌립니다(결과를 커밋에 묶어 기록).'); process.exit(2); } if (d.length) { console.error(`✖ 커밋하지 않은 변경 ${d.length}개가 있어 전체 시험을 시작하지 않습니다 — 커밋한 뒤 돌립니다(기록은 커밋에 묶임):\n  ${d.slice(0, 10).join('\n  ')}`); process.exit(2); } }
const sel = flag('--all') ? { areas: AREAS, why: ['--all'] } : named.length ? { areas: named, why: [ONLY ? `고른 영역 · 고른 시험 ${ONLY}` : '고른 영역'] } : pickChanged();
if (flag('--why') && flag('--json')) { console.log(JSON.stringify({ all: sel.areas.length === AREAS.length, areas: sel.areas, jobs: ciJobs(sel.areas), why: sel.why })); process.exit(0); }
console.log(`자가 시험 — ${sel.areas.length === AREAS.length ? '전체' : sel.areas.join(', ') || '없음'} (${sel.areas.length}/${AREAS.length}개 영역)`);
for (const w of sel.why.slice(0, 30)) console.log(`  · ${w}`);
if (flag('--why') || !sel.areas.length) process.exit(0);

// ---------- 실행(동시에, 무거운 영역은 상한 따로) ----------
const J = Math.max(1, Math.min(8, Number(optv('-j', 6)) || 6)); // 기본 6 — 8코어 PC에서 6과 8이 거의 같음(2026-11-27 측정: 205초·200초)
const HJ = Math.max(1, Number(MAP.heavy_concurrency || 1));
const queue = [...sel.areas].sort((a, b) => (HEAVY.has(b) - HEAVY.has(a)) || ((MAP.order || []).indexOf(a) - (MAP.order || []).indexOf(b)));
const results = []; let running = 0; let heavyRunning = 0; const t0 = Date.now();
// 영역마다 전용 임시 폴더를 운영체제 임시 폴더로 지정(TEMP·TMP·TMPDIR) — 시험이 중간에 멈춰도, 브라우저 프로필·캡처가 남아도 끝에 통째로 지움
// 강제로 끝나 정리하지 못한 예전 실행의 임시 폴더(1시간 넘은 것)는 시작할 때 쓸어 담음(Windows는 Ctrl+C를 받지 못하고 끝나는 경우가 있음)
// 2026-12-01: 실행 중인 다른 실행의 폴더를 지우지 않음 — 폴더의 .owner(주인 프로세스 번호)가 살아 있으면 건너뜀, 주인이 죽었으면 10분 뒤, 표시 없는 옛 폴더는 12시간 뒤(1시간 규칙이 1시간 넘게 도는 make-together 실행의 가짜 저장소를 지운 일)
const ownerAlive = (p) => { let pid; try { pid = Number(fs.readFileSync(path.join(p, '.owner'), 'utf8').split('\n')[0]); } catch { return null; } if (!pid) return null; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
// 2026-12-02 백그라운드 지킴(고아 정리): 주인이 죽은 실행의 폴더를 지우기 전에, 그 폴더를 쓰던 남은 프로세스(시험·git·브라우저)를 먼저 끈다 —
//  주인만 죽고 git·시험이 남아 몇 시간 매달린 일(12-02). 명령줄에 그 폴더 이름이 든 프로세스만, 파시스 감시(desk watch)는 절대 끄지 않음.
function orphanPids(dirName) {
  if (process.platform !== 'win32' || !/^paxis-test-run-[A-Za-z0-9]+$/.test(dirName)) return [];
  const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${dirName}*' -and $_.CommandLine -notmatch 'desk watch' } | ForEach-Object { $_.ProcessId }`], { encoding: 'utf8', timeout: 30e3, windowsHide: true });
  return String(r.stdout || '').split(/\s+/).map(Number).filter((n) => n > 0 && n !== process.pid);
}
for (const d of fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith('paxis-test-run-'))) { try { const p = path.join(os.tmpdir(), d); const alive = ownerAlive(p); if (alive === true) continue; const age = Date.now() - fs.statSync(p).mtimeMs; if ((alive === false && age > 600e3) || (alive === null && age > 12 * 3600e3)) { const orph = orphanPids(d); for (const pid of orph) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); if (orph.length) console.log(`ℹ 주인이 끝난 예전 시험 실행(${d})에 남아 있던 프로세스 ${orph.length}개를 껐습니다.`); fs.rmSync(p, { recursive: true, force: true }); } } catch { /* 쓰는 중이면 건너뜀 */ } }
const RUNROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-test-run-'));
// 다른 시험 실행 — --final은 시작하지 않음, 그 밖에는 같은 영역이 겹치면 알림(같은 영역 동시 실행은 서로 느려짐)
{ const live = liveRuns(); if (live.length && flag('--final')) { console.error(`✖ 다른 시험 실행이 돌고 있어 전체 시험을 시작하지 않습니다(프로세스 ${live.map((x) => x.pid).join(', ')}) — 끝난 뒤 돌립니다.`); fs.rmSync(RUNROOT, { recursive: true, force: true }); process.exit(2); }
  const clash = live.filter((x) => (x.areas || []).some((a) => sel.areas.includes(a))); if (clash.length) console.log(`△ 같은 영역을 다른 시험 실행이 돌리고 있습니다(${[...new Set(clash.flatMap((x) => (x.areas || []).filter((a) => sel.areas.includes(a))))].join(', ')} — 프로세스 ${clash.map((x) => x.pid).join(', ')}) — 서로 느려집니다. 끝난 뒤 돌리는 것이 빠릅니다.`); }
try { fs.writeFileSync(path.join(RUNROOT, '.owner'), `${process.pid}\n${JSON.stringify({ areas: sel.areas, final: flag('--final'), lib: LIB, at: new Date().toISOString() })}`); } catch { /* 표시 없이도 돎(12시간 규칙) */ }
const cleanRunroot = () => { for (let k = 0; k < 10; k++) { try { fs.rmSync(RUNROOT, { recursive: true, force: true }); return true; } catch { const until = Date.now() + 500; while (Date.now() < until) { /* 잠긴 파일(브라우저 종료 중) 기다림 */ } } } return false; };
const KIDS = new Set(); let stopping = false;
const killTree = (p) => { try { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else p.kill('SIGKILL'); } catch { /* 이미 끝남 */ } };
const stopAll = (sig) => { if (stopping) return; stopping = true; queue.length = 0; console.log(`\n중단(${sig}) — 실행 중인 영역 ${KIDS.size}개를 끝내고 임시 폴더를 지웁니다.`); for (const p of KIDS) killTree(p); const until = Date.now() + 3000; while (Date.now() < until && [...KIDS].some((p) => p.exitCode === null)) { /* 끝나기 기다림 */ } cleanRunroot(); process.exit(130); };
process.on('SIGINT', () => stopAll('SIGINT')); process.on('SIGTERM', () => stopAll('SIGTERM'));
await new Promise((done) => {
  const next = () => {
    if (stopping) return;
    if (!queue.length && !running) return done();
    while (running < J && queue.length) {
      const i = queue.findIndex((a) => !HEAVY.has(a) || heavyRunning < HJ); if (i < 0) break;
      const area = queue.splice(i, 1)[0]; running++; if (HEAVY.has(area)) heavyRunning++;
      const st = Date.now(); let out = '';
      const tmp = path.join(RUNROOT, area); fs.mkdirSync(tmp, { recursive: true });
      const p = spawn(process.execPath, [path.join(TDIR, `${area}.test.mjs`)], { cwd: LIB, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASK_YESNO: 'false', TEMP: tmp, TMP: tmp, TMPDIR: tmp, PAXIS_ONLY: ONLY, ...(flag('--all') ? { PAXIS_REQUIRE_BROWSER: '1' } : {}) } }); KIDS.add(p);
      // 2026-12-01: 영역 시간 제한 — 넘으면 영역을 끄고 실패로 셈(git 등이 끝없이 기다려 2시간 넘게 매달린 일). 영향 지도 area_timeout_min(영역별) · 기본 area_timeout_default_min
      // 2026-12-02: 기본 90분 → 40분, make-together 70분(평소 약 45분) — 지도에 값이 없어 모든 영역이 90분을 기다리던 것
      const limitMin = Number((MAP.area_timeout_min || {})[area] || MAP.area_timeout_default_min || 40); let timedOut = false;
      const timer = setTimeout(() => { timedOut = true; out += `\n✖ 영역 시간 초과 — ${limitMin}분이 지나 끕니다(어디서 멈췄는지는 위 출력의 마지막 줄)\n`; killTree(p); }, limitMin * 60e3);
      p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
      p.on('close', (code) => {
        KIDS.delete(p); clearTimeout(timer); if (stopping) return; running--; if (HEAVY.has(area)) heavyRunning--;
        const m = timedOut ? null : out.match(/@@RESULT (\{.*\})/); const r = m ? JSON.parse(m[1]) : { area, pass: 0, fail: 1 };
        const lines = out.split('\n'); const fails = []; for (let k = 0; k < lines.length; k++) if (lines[k].startsWith('✖')) { const blk = [lines[k]]; for (let n = k + 1; n < lines.length && !/^[✔✖]/.test(lines[n]) && !lines[n].startsWith('@@RESULT') && !lines[n].startsWith('결과:'); n++) blk.push(lines[n]); fails.push(blk.join('\n').slice(0, 2500)); }
        if (!m) fails.push(`영역이 끝맺음 없이 끝남(종료 코드 ${code}):\n${out.slice(-1500)}`);
        results.push({ ...r, code, ms: Date.now() - st, fails });
        console.log(`${r.fail || code ? '✖' : '✔'} ${area} — 통과 ${r.pass} · 실패 ${r.fail}${r.skip ? ` · 건너뜀 ${r.skip}` : ''}${m ? '' : ' (중단)'} · ${((Date.now() - st) / 1000).toFixed(0)}초`);
        if (flag('--verbose')) console.log(out.split('\n').filter((l) => /^[✔✖]/.test(l)).map((l) => '    ' + l).join('\n'));
        for (const f of fails) console.log(f.split('\n').map((l) => '    ' + l).join('\n'));
        next();
      });
    }
  };
  next();
});
const leftover = fs.existsSync(RUNROOT) ? fs.readdirSync(RUNROOT, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.readdirSync(path.join(RUNROOT, e.name)).length).map((e) => e.name) : [];
if (!cleanRunroot()) console.log(`△ 임시 폴더를 다 지우지 못했습니다(잠긴 파일): ${RUNROOT}`);
if (leftover.length) console.log(`ℹ 끝나고 남아 있던 임시 파일을 지웠습니다 — 영역: ${leftover.join(', ')}`);
const { pass, fail, skip } = tally(results); // 건너뜀(브라우저 없음 등)은 통과와 따로(Codex REV-build-4 F8)
const total = ((Date.now() - t0) / 1000).toFixed(0);
console.log(`\n결과: 통과 ${pass} · 실패 ${fail} · 건너뜀 ${skip} — ${results.length}개 영역, ${total}초(동시 ${J}, 무거운 영역 ${HJ})`);
console.log('영역별 시간: ' + [...results].sort((a, b) => b.ms - a.ms).map((r) => `${r.area} ${(r.ms / 1000).toFixed(0)}초`).join(' · '));
try { fs.mkdirSync(path.join(os.tmpdir(), 'paxis-test-runs'), { recursive: true }); fs.writeFileSync(path.join(os.tmpdir(), 'paxis-test-runs', 'last.json'), JSON.stringify({ at: new Date().toISOString(), selected: sel, seconds: Number(total), results: results.map(({ fails, ...r }) => ({ ...r, failed: fails.length })) }, null, 2)); } catch { /* 기록 실패는 무시 */ }
if (flag('--final')) { const head = headOf(LIB); const dirty = dirtyOf(LIB) || []; const rec = { head, at: new Date().toISOString(), ok: !fail && !dirty.length && results.length === AREAS.length, pass, fail, skip, areas: results.length, failed: results.filter((r) => r.fail || r.code).map((r) => r.area), seconds: Number(total), dirty_after: dirty.length };
  try { const f = writeFinal(LIB, rec); console.log(`${rec.ok ? '✔' : '✖'} 전체 시험 기록 — 커밋 ${String(head).slice(0, 7)} · ${rec.ok ? '통과' : `실패 ${fail}${dirty.length ? ` · 도는 중 바뀐 파일 ${dirty.length}` : ''}`} → ${f}`); } catch (e) { console.log(`△ 전체 시험 기록을 남기지 못했습니다: ${e.message}`); } }
// 일반 실행(바뀐 영역·--only 아님)도 커밋하지 않은 변경이 없을 때 영역별 결과를 남김 — 전체 시험 뒤 고친 영역만 다시 돌린 것을 release ready가 인정(--only는 영역 일부만이라 남기지 않음)
if (!flag('--final') && !ONLY) { try { const d = dirtyOf(LIB); if (d && !d.length) writeFinal(LIB, { kind: 'areas', head: headOf(LIB), at: new Date().toISOString(), dirty: false, areas: results.map((r) => ({ area: r.area, pass: r.pass, fail: r.fail, code: r.code })) }); } catch { /* 기록 못 해도 시험 결과는 그대로 */ } }
process.exit(fail ? 1 : 0);
