#!/usr/bin/env node
// P.AXIS 상태 점검(paxis doctor) — 외부 패키지 없이 Node 기본 기능만으로 돈다(패키지가 빠져 paxis.mjs가 안 뜰 때도 점검·복구할 수 있게).
//   node tools/doctor.mjs          점검만
//   node tools/doctor.mjs --fix    고칠 수 있는 것을 고침(도구 패키지 설치)
// 팀 작업 설계안 3판 “가. 공개와 설치”(Codex F10): 플러그인이 보이는 것만으로 동작한다고 보지 않고, 도구·작업 기록 훅을 실제로 돌려 본다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = path.join(LIB, 'tools');
const FIX = process.argv.includes('--fix');
// --public: 공개 플러그인(kongsima/paxis)으로 설치한 팀원 PC — 프로젝트 작업만 하므로 GitHub CLI·로그인·git 작성자는 실패가 아니라 참고(2026-12-09 설치 보완 — Codex F1)
const PUB = process.argv.includes('--public');
const need0 = (name, detail, how) => (PUB ? mid(name, `${detail} — 공개 설치에서는 필요 없음(시스템을 고치거나 팀 저장소를 받을 때: ${how})`) : no(name, detail, how));
const isWin = process.platform === 'win32';
const run = (cmd, args, opt = {}) => { const r = spawnSync(cmd, args, { encoding: 'utf8', shell: isWin, timeout: 60000, ...opt }); return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim(), status: r.status }; };
const rows = []; let bad = 0; let warn = 0;
const ok = (name, detail = '') => rows.push(`✔ ${name}${detail ? ` — ${detail}` : ''}`);
const no = (name, detail, how) => { bad++; rows.push(`✖ ${name} — ${detail}${how ? `\n    고치는 법: ${how}` : ''}`); };
const mid = (name, detail) => { warn++; rows.push(`△ ${name} — ${detail}`); };

// 1) Node
const major = Number(process.versions.node.split('.')[0]);
major >= 18 ? ok('Node.js', process.versions.node) : no('Node.js', `${process.versions.node}(18 이상 필요)`, 'https://nodejs.org 에서 LTS 설치');
{ const n = run('npm', ['--version']); n.ok ? ok('npm', n.out.split('\n').pop()) : no('npm', '없음 — 도구 패키지를 설치할 수 없음', 'Node.js LTS를 다시 설치(npm이 함께 들어 있음)'); }

// 2) Git과 작성자 이름
const git = run('git', ['--version']);
if (!git.ok) no('Git', '없음', 'winget install --id Git.Git -e');
else {
  ok('Git', git.out.replace('git version ', ''));
  const name = run('git', ['config', '--global', 'user.name']).out; const mail = run('git', ['config', '--global', 'user.email']).out;
  name && mail ? ok('git 작성자', `${name} <${mail.replace(/(.).*@/, '$1…@')}>`) : need0('git 작성자', '이름·메일이 설정되지 않음', 'git config --global user.name "이름" 과 git config --global user.email "메일"');
}

// 3) GitHub CLI 로그인
const gh = run('gh', ['--version']);
if (!gh.ok) need0('GitHub CLI(gh)', '없음', 'winget install --id GitHub.cli -e');
else {
  const st = run('gh', ['auth', 'status']);
  st.ok ? ok('GitHub 로그인', (st.out.match(/account ([^\s(]+)/) || [])[1] || '로그인됨') : need0('GitHub 로그인', '로그인 안 됨', 'gh auth login --web');
}

// 4) 플러그인 설치 위치·버전
const myVer = (() => { try { return JSON.parse(fs.readFileSync(path.join(LIB, '.claude-plugin', 'plugin.json'), 'utf8')).version; } catch { return null; } })();
const inst = (() => { try { return JSON.parse(fs.readFileSync(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'plugins', 'installed_plugins.json'), 'utf8')); } catch { return null; } })();
const entries = inst ? Object.entries(inst.plugins || inst).filter(([k]) => /^paxis@/.test(k)).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => ({ id: k, ...x }))) : [];
if (!entries.length) mid('P.AXIS 플러그인', `설치 기록이 없음 — 이 도구는 ${LIB}에서 돌고 있음(담당자 PC처럼 폴더에서 직접 쓰는 경우는 괜찮음)`);
else {
  const vs = entries.map((e) => `${e.id} ${e.version || '?'}`).join(', ');
  const behind = myVer && entries.some((e) => e.version && e.version !== myVer);
  behind ? mid('P.AXIS 플러그인', `설치 기록 ${vs} · 지금 도구 ${myVer} — 다르면 Claude 앱에서 “/plugin update paxis@paxis” 뒤 다시 시작(폴더에서 바로 쓰는 담당자 PC는 기록만 옛 값일 수 있음)`) : ok('P.AXIS 플러그인', `${vs}`);
}

// 5) 도구 패키지(yaml·ajv 등) — 없으면 paxis.mjs가 시작하지 못함
const need = ['yaml', 'ajv', 'ajv-formats'];
const missing = need.filter((m) => !fs.existsSync(path.join(TOOLS, 'node_modules', m, 'package.json')));
if (missing.length) {
  if (FIX) {
    const r = run('npm', [fs.existsSync(path.join(TOOLS, 'package-lock.json')) ? 'ci' : 'install', '--omit=dev', '--no-audit', '--no-fund'], { cwd: TOOLS, timeout: 600000 });
    const still = need.filter((m) => !fs.existsSync(path.join(TOOLS, 'node_modules', m, 'package.json')));
    still.length ? no('도구 패키지', `설치 실패(${still.join(', ')})`, `${TOOLS}에서 npm ci 실행 — 출력: ${r.out.slice(-200)}`) : ok('도구 패키지', '설치함(--fix)');
  } else no('도구 패키지', `없음(${missing.join(', ')}) — paxis 도구와 작업 기록이 동작하지 않음`, 'node tools/doctor.mjs --fix');
} else ok('도구 패키지', 'yaml·ajv 있음');

// 6) paxis 도구가 실제로 뜨는지
const px = run(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'help'], { shell: false });
px.ok ? ok('paxis 도구', '실행됨') : no('paxis 도구', `실행 실패: ${(px.out.split('\n').find((l) => /Error|Cannot|오류/.test(l)) || px.out.split('\n').slice(-1)[0]).slice(0, 160)}`, '위 “도구 패키지”부터 고친 뒤 다시 점검');

// 7) 작업 기록 훅을 임시 기본 모드 프로젝트에서 실제로 돌려 봄
const hookJson = path.join(LIB, 'hooks', 'hooks.json'); const hook = path.join(LIB, 'hooks', 'work-hook.mjs');
if (!fs.existsSync(hookJson) || !fs.existsSync(hook)) no('작업 기록 훅', '훅 파일이 없음', '플러그인을 최신으로 업데이트');
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-doctor-'));
  try {
    fs.writeFileSync(path.join(tmp, 'project.yaml'), `id: doctor-check\nname: 점검\nmode: basic\nlibrary_version: ${myVer || '0'}\n`);
    const input = (p) => JSON.stringify({ session_id: 'doctor', cwd: tmp, ...(p ? { prompt: p } : {}) });
    const h1 = spawnSync(process.execPath, [hook, 'prompt'], { input: input('점검 요청'), encoding: 'utf8', env: { ...process.env, PAXIS_HOOK_STRICT: '1' } });
    fs.writeFileSync(path.join(tmp, 'note.md'), '점검');
    spawnSync(process.execPath, [hook, 'stop'], { input: input(), encoding: 'utf8', env: { ...process.env, PAXIS_HOOK_STRICT: '1' } });
    /* 작업 기록은 사람별 파일(work-log/<git 사용자>.yaml)에 남는다 — 예전 한 파일(work-log.yaml)도 함께 본다 */
    const wl = path.join(tmp, 'work-log');
    const log = [path.join(tmp, 'work-log.yaml'), ...(fs.existsSync(wl) ? fs.readdirSync(wl).filter((f) => f.endsWith('.yaml')).map((f) => path.join(wl, f)) : [])]
      .filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    if (h1.stdout) no('작업 기록 훅', '훅이 화면에 글을 출력함(요청에 섞임)', '플러그인 업데이트');
    else if (/status: done/.test(log) && /note\.md/.test(log)) ok('작업 기록 훅', '요청·바뀐 파일 기록 확인');
    else no('작업 기록 훅', '기록이 남지 않음(도구 패키지가 없으면 훅은 조용히 꺼짐)', '“도구 패키지”를 고친 뒤 다시 점검, 그래도 안 되면 Claude 앱을 다시 시작(/reload-plugins)');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// 8) Claude Code 명령줄(설치·업데이트에 씀 — 없으면 앱에서 /plugin 명령으로)
const cl = run('claude', ['--version']);
cl.ok ? ok('Claude Code 명령줄', cl.out.split('\n')[0]) : mid('Claude Code 명령줄', '없음 — 플러그인 설치·업데이트는 Claude 앱에서 /plugin 명령으로 하면 됨');

// 9) 팀 설정(team.yaml — paxis-team 저장소 사본): 있으면 paxis team show로 운영자 확인 상태까지
const teamCands = [process.env.PAXIS_TEAM_DIR, path.join(LIB, '..', 'paxis-team'), 'C:/P.AXIS/paxis-team'].filter(Boolean);
const teamDir = teamCands.find((d) => fs.existsSync(path.join(d, 'team.yaml')));
if (!teamDir) mid('팀 설정(team.yaml)', '이 PC에 없음 — 팀 프로젝트를 하려면 운영자가 준 paxis-team 저장소를 받아야 함(팀 작업 구축 “다” 단계의 paxis join이 함께 받음). 혼자 쓰는 PC면 괜찮음');
else if (!px.ok) mid('팀 설정(team.yaml)', `${teamDir}에 있음 — paxis 도구가 안 떠 내용은 확인 못함`);
else {
  const ts = run(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'team', 'show', '--team', teamDir], { shell: false });
  const last = ts.out.split('\n').filter(Boolean).pop() || '';
  /^✔/.test(last) ? ok('팀 설정(team.yaml)', `${teamDir} · ${last.replace(/^✔\s*/, '')}`) : mid('팀 설정(team.yaml)', `${teamDir} · ${last.replace(/^△\s*/, '')}`);
}

// 10) P.AXIS 앱(claude.ai 조직 스킬 — make-together 4a·5): 담당자 PC가 뽑아 둔 앱 스킬이 지금 원본과 같은가(다르면 「다시 뽑기」). 팀원 PC는 앱 스킬을 뽑지 않으므로 「없음」은 참고만
try {
  const { appSkillStatus, appSkillDefaultOut } = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const out = process.env.PAXIS_APP_SKILL_DIR || appSkillDefaultOut(LIB); const s = appSkillStatus({ out });
  if (s.state === 'fresh') ok('P.AXIS 앱', `최신 — 플러그인 ${s.plugin_version} · 원본 지문 ${String(s.source_sha256 || '').slice(0, 12)}`);
  else if (s.state === 'stale') mid('P.AXIS 앱', `다시 뽑기 필요(앱 스킬 ${s.plugin_version} · 지금 ${s.current_version}) — 담당자: node tools/paxis.mjs app-skill build --zip 뒤 조직 스킬 다시 올리기`);
  else if (s.state === 'missing') mid('P.AXIS 앱', '이 PC에 뽑아 둔 앱 스킬 없음 — 담당자 PC에서만 필요(app-skill build)');
  else mid('P.AXIS 앱', `앱 스킬 파일이 기록과 다름(손댐·빠짐) — 담당자: app-skill build로 다시 뽑기 · ${(s.reasons || [])[0] || ''}`);
} catch (e) { mid('P.AXIS 앱', `확인 못함(${String(e && e.message || e).split('\n')[0].slice(0, 120)}) — 도구 패키지부터 확인`); }

// 11) 프로젝트 기록 커밋(make-together 7 — 리허설 R9): 프로젝트 폴더(--project 또는 지금 폴더)에서 돌리면, 원격 없는 혼자 쓰기 저장소의 커밋 안 된 기록 수를 알림.
//  혼자 쓰기는 버전·대기열·확정 기록을 커밋하지 않는 것이 설계(versionCut) — 팀 작업(GitHub)으로 옮기기 전에 한 번에 커밋해야 기록 신뢰(커밋 주체)가 선다. 폴더 목록은 lib/shared.mjs RECORD_DIRS와 같음
{
  const pi = process.argv.indexOf('--project'); const pdir = path.resolve(pi > -1 && process.argv[pi + 1] ? process.argv[pi + 1] : process.cwd());
  const g = (args) => run('git', ['-C', pdir, ...args], { shell: false });
  if (fs.existsSync(path.join(pdir, 'project.yaml')) && g(['rev-parse', '--git-dir']).ok) {
    const DIRS = ['versions', 'queue', 'confirmations', 'bundles', 'handoffs', 'checks', 'revise', 'submissions', 'work/design-base.yaml'];
    const st = g(['status', '--porcelain', '--untracked-files=all', '--', ...DIRS]); const n = st.ok ? st.out.split('\n').filter(Boolean).length : 0; const remote = g(['remote', 'get-url', 'origin']).ok;
    if (!n) ok('프로젝트 기록 커밋', `${path.basename(pdir)} — 커밋 안 된 기록 없음${remote ? '' : '(혼자 쓰기 — 원격 없음)'}`);
    else if (remote) mid('프로젝트 기록 커밋', `${path.basename(pdir)} — 커밋 안 된 기록 ${n}개(원격 있음 — 동기화·제출이 올리는 중이면 괜찮음, 오래 남아 있으면 paxis push)`);
    else mid('프로젝트 기록 커밋', `${path.basename(pdir)} — 커밋 안 된 기록 ${n}개 — 혼자 쓰기(원격 없음)는 버전·대기열·확정 기록을 커밋하지 않습니다. 팀 작업 전환 전에 커밋: git add ${DIRS.join(' ')} → git commit → paxis repo approve·repo create → 팀 설정 projects에 등록`);
  }
}

// 12) 시스템 원본 올리기 전 검사(2026-12-07 — 팀원도 시스템을 고침): .githooks(main 바로 올리기 막기·도구 구문 검사) 연결을 본다.
//  doctor가 플러그인 설치본(git 저장소 아님)에서 돌아도, 받아 둔 원본(기본 C:/P.AXIS/agency-library, 다른 곳이면 PAXIS_LIB_CLONE)을 함께 본다
//  — yooha14 첫 설치(12-07)에서 플러그인 위치의 doctor만 돌아 이 점검이 빠진 채 「이상 없음」이 나왔음
{
  const isRepo = (d) => fs.existsSync(path.join(d, '.githooks', 'pre-push')) && run('git', ['-C', d, 'rev-parse', '--git-dir'], { shell: false }).ok;
  const CLONE = process.env.PAXIS_LIB_CLONE || (isWin ? 'C:/P.AXIS/agency-library' : '');
  const common = (d) => path.resolve(d, run('git', ['-C', d, 'rev-parse', '--git-common-dir'], { shell: false }).out.trim()); // 같은 저장소의 작업 폴더 둘(워크트리)은 한 번만
  const seen = new Set(); const targets = [...new Set([LIB, CLONE].filter(Boolean).map((d) => path.resolve(d)))].filter(isRepo).filter((d) => { const k = common(d).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  if (!targets.length && !run('git', ['-C', LIB, 'rev-parse', '--git-dir'], { shell: false }).ok) mid('올리기 전 검사', `받아 둔 시스템 원본이 없음 — 시스템을 고치는 팀원만 필요(INSTALL.md). 지금 도구 위치 ${LIB}는 플러그인 설치본`);
  for (const d of targets) {
    const g = (args) => run('git', ['-C', d, ...args], { shell: false });
    const where = d === path.resolve(LIB) ? '' : ` · 원본 ${d}`;
    const hp = g(['config', '--get', 'core.hooksPath']).out.trim();
    if (hp === '.githooks') ok('올리기 전 검사', `연결됨${g(['config', '--get', 'paxis.mainpush']).out.trim() === 'allow' ? ' · 이 PC는 합친 main 올리기 허용(담당자)' : ' · main 바로 올리기는 막힘(브랜치 → 수정 제안)'}${where}`);
    else if (FIX) { const r = g(['config', 'core.hooksPath', '.githooks']); r.ok ? ok('올리기 전 검사', `연결함(core.hooksPath = .githooks)${where}`) : no('올리기 전 검사', `연결 실패${where} — ${r.out.slice(-160)}`, `git -C "${d}" config core.hooksPath .githooks`); }
    else no('올리기 전 검사', `연결 안 됨${where} — main에 바로 올리거나 구문이 깨진 도구를 올릴 수 있음`, `node "${path.join(d, 'tools', 'doctor.mjs')}" --fix`);
  }
}

console.log(`P.AXIS 상태 점검 —${new Date().toLocaleString('sv-SE').slice(0, 16)} · 도구 위치 ${LIB}`);
for (const r of rows) console.log(r);
console.log(bad ? `\n✖ 고칠 것 ${bad}개${FIX ? '' : ' — 고칠 수 있는 것은 node tools/doctor.mjs --fix'}` : `\n✔ 이상 없음${warn ? `(참고 ${warn}개)` : ''}`);
process.exit(bad ? 1 : 0);
