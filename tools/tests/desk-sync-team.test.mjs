#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「desk-sync-team」 — 옛 tools/selftest.mjs 시험76~81(팀 작업)과 그 도우미 정의 줄을 그대로 옮김 — desk-sync에서 나눔(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs desk-sync-team (단독: node tools/tests/desk-sync-team.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-desk-sync-'));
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
  const tS = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-sync-'));
  const SX = (f) => path.join(tS, f);
  const pulled = SX('pulled'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const W = (f) => (fs.existsSync(SX(f)) ? fs.readFileSync(SX(f), 'utf8') : '');
  const res = (u) => JSON.parse(W(`work/push/results/u_a~${u}.json`) || '{}'); // 처리 키 = <작성자>~<uuid>(F8)
  {
    const ok = (cond, name, more = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} 시험68 ${name}${cond ? '' : `\n${more}`}`); };
    const PX = (...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { encoding: 'utf8' });
    const { createRequire: cr68 } = await import('node:module'); const YAML = cr68(TOOLS_URL)('yaml');
    const gitOk = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;
    // 팀 작업(라): 확정·작업 목록·작업 기록은 한 건 한 파일 — 시험은 예전 파일 + 한 건 파일을 함께 읽음
    const readEach = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith('.yaml')).map((x) => YAML.parse(fs.readFileSync(path.join(d, x), 'utf8'))) : []);
    const legacyItems = (p) => (fs.existsSync(p) ? YAML.parse(fs.readFileSync(p, 'utf8'))?.items || [] : []);
    const CFS = (PB) => [...legacyItems(path.join(PB, 'confirmations.yaml')), ...readEach(path.join(PB, 'confirmations'))].sort((x, y) => String(x.req_at || x.at).localeCompare(String(y.req_at || y.at)));
    const IBS = (PB) => { const m = new Map(); for (const x of [...legacyItems(path.join(PB, 'versions/inbox.yaml')), ...readEach(path.join(PB, 'versions/inbox'))]) m.set(x.key, x); return [...m.values()].sort((x, y) => String(x.at).localeCompare(String(y.at))); };
    const WLS = (PB) => [...legacyItems(path.join(PB, 'work-log.yaml')), ...readEach(path.join(PB, 'work-log')).flatMap((x) => x.items || [])].sort((x, y) => String(x.started_at).localeCompare(String(y.started_at)));
    // 시험77 팀 작업 “나. 팀 설정과 역할”: 관리자·운영자·팀원 권한 · 운영자 목록 변경 감지(동기화 경고·현황) · 확정 권한은 팀 설정에서만 · 회수
    {
      const TD = SX('team77/paxis-team');
      const TX = (actor, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', ...(actor ? { PAXIS_ACTOR_GITHUB: actor } : {}) } });
      const i0 = TX('boss', 'team', 'init', '--admin-name', '관리자', '--org', 'work-org', '--team', TD);
      const i1 = TX('boss', 'invite', '김기획', '--github', 'kim', '--role', 'operator', '--jobs', '기획,총괄', '--teamdesk', 'u_kim');
      const i2 = TX('kim', 'invite', '이디자', '--github', 'lee', '--jobs', '디자인리드', '--teamdesk', 'u_lee');
      const n1 = TX('kim', 'invite', '박팀원', '--github', 'park', '--role', 'operator'); // 운영자는 운영자 지정 못 함
      const n2 = TX('lee', 'invite', '최팀원', '--github', 'choi'); // 팀원은 초대 못 함
      const n3 = TX('kim', 'team', 'operators', 'confirm'); // 관리자 확인은 관리자만
      const s1 = TX(null, 'team', 'show');
      // 확정 권한은 팀 설정에서만 — 프로젝트 파일에 위조 계정을 적어도 무효
      const PB = SX('team77/projects/t77'); TX('boss', 'new', PB, '--id', 't77', '--name', '팀 시험', '--client', '가상', '--no-git');
      const pd = YAML.parseDocument(fs.readFileSync(path.join(PB, 'project.yaml'), 'utf8')); pd.set('people', { 총괄: ['위조'] }); pd.set('accounts', { 위조: 'u_forged' }); fs.writeFileSync(path.join(PB, 'project.yaml'), pd.toString());
      fs.mkdirSync(path.join(PB, 'work'), { recursive: true }); fs.writeFileSync(path.join(PB, 'work/plan.md'), '# 계획');
      TX(null, 'version', 'cut', '--kind', 'plan', '--files', 'work/plan.md', '--project', PB);
      const f1 = TX(null, 'version', 'confirm', 'plan-v1', '--account', 'u_forged', '--project', PB);
      const f2 = TX('kim', 'version', 'confirm', 'plan-v1', '--by', '이디자', '--project', PB); // 팀 모드 이름 확정은 운영자 PC에서만 — 운영자로 실행해 권한자 검사를 봄 // 디자인리드는 제작 계획 권한 없음
      const f3 = TX(null, 'version', 'confirm', 'plan-v1', '--account', 'u_kim', '--project', PB);
      // 회수: 운영자가 팀원을 회수 → 확정 권한에서도 빠짐
      fs.writeFileSync(path.join(PB, 'work/brief.md'), '# 개요'); TX(null, 'version', 'cut', '--kind', 'brief', '--files', 'work/brief.md', '--project', PB);
      const r1 = TX('kim', 'revoke', '이디자');
      const f4 = TX(null, 'version', 'confirm', 'brief-v1', '--account', 'u_lee', '--project', PB);
      // 운영자가 팀 설정 파일을 직접 고쳐 운영자를 늘림 → 관리자 확인 전 경고, 동기화 경고·현황
      const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.people.push({ name: '몰래', role: 'operator', github: 'sneak', status: 'active' }); fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty));
      const s2 = TX(null, 'team', 'show');
      const sy77 = SX('team77/sync.yaml'); fs.writeFileSync(sy77, YAML.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: './projects', share: ['projects/t77'], team: './paxis-team' }));
      const p77 = SX('team77/pulled'); for (const c of ['posts', 'results', 'members']) fs.mkdirSync(path.join(p77, c), { recursive: true });
      const ds = TX('kim', 'desk', 'sync', '--config', sy77, '--pulled', p77, '--work', SX('team77/work'));
      const meta = (() => { try { return JSON.parse(fs.readFileSync(path.join(SX('team77/work'), 'push', 'desk', '_meta.json'), 'utf8')); } catch { return {}; } })();
      const ok77 = i0.status === 0 && i1.status === 0 && i2.status === 0 && n1.status !== 0 && /운영자 지정은 관리자만/.test(n1.stderr) && n2.status !== 0 && n3.status !== 0 && /✔ 운영자 김기획 — 관리자 확인됨/.test(s1.stdout)
        && f1.status !== 0 && f2.status !== 0 && /확정 권한자가 아닙니다/.test(f2.stderr) && f3.status === 0 && r1.status === 0 && f4.status !== 0
        && /관리자 확인 전/.test(s2.stdout) && /추가: 몰래/.test(s2.stdout) && ds.status === 0 && /팀 설정: 운영자 목록/.test(ds.stdout) && meta.team?.confirmed === false && /몰래/.test(meta.team?.alert || '');
      ok77 ? pass++ : failN++; console.log(`${ok77 ? '✔' : '✖'} 시험77 팀 설정: 운영자 지정·확인은 관리자만, 팀원은 초대 못 함 · 확정 권한은 팀 설정에서만(프로젝트 파일 위조 계정·권한 없는 이름 거부) · 회수하면 확정 권한에서도 빠짐 · 운영자 목록 몰래 변경은 관리자 확인 전 경고·동기화 현황에${ok77 ? '' : `\n${[i0, i1, i2, n1, n2, n3, s1, f1, f2, f3, r1, f4, s2, ds].map((x) => (x.stdout + x.stderr).slice(-300)).join('\n---\n')}\n${JSON.stringify(meta)}`}`);
    }
    // 시험78 팀 작업 “다. 저장소 연결”(가짜 원격): 고객 자료는 운영자 확인 먼저 · 원본 파일은 기본 제외(--fresh) · 거부되면 원격을 붙이지 않음 · join + 직접 git push도 검사 · 대외비 거부 · 늦게 올리는 쪽은 받아 합쳐서(강제 없음)
    {
      const R = SX('repo78'); const TD = path.join(R, 'paxis-team');
      const RX = (actor, cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', ...(actor ? { PAXIS_ACTOR_GITHUB: actor } : {}) } });
      const G = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', timeout: 180000, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASK_YESNO: 'false' } });
      fs.mkdirSync(R, { recursive: true });
      RX('boss', R, 'team', 'init', '--admin-name', '관리자', '--org', 'work', '--team', TD); RX('boss', R, 'invite', '김운영', '--github', 'kim', '--role', 'operator'); RX('kim', R, 'invite', '이팀원', '--github', 'lee');
      const bare = path.join(R, 'remote', 'p1.git'); fs.mkdirSync(bare, { recursive: true }); G(bare, 'init', '-q', '--bare', '-b', 'main');
      const p1 = path.join(R, 'projects', 'p1'); RX(null, R, 'new', p1, '--id', 'p1', '--name', '시험1', '--client', '가상');
      fs.writeFileSync(path.join(p1, 'sources', 'mail.txt'), '가상 요청 메일'); fs.writeFileSync(path.join(p1, 'sources', 'rfp.pdf'), '%PDF-1.4 fake'); G(p1, 'add', '-A'); G(p1, 'commit', '-qm', '자료');
      const c1 = RX('lee', p1, 'repo', 'create', '--remote-url', bare); const noRemote1 = !G(p1, 'remote', 'get-url', 'origin').stdout.trim();
      const ap = RX('kim', p1, 'repo', 'approve', 'p1', '--originals', 'no');
      const c2 = RX('lee', p1, 'repo', 'create', '--remote-url', bare); const noRemote2 = !G(p1, 'remote', 'get-url', 'origin').stdout.trim();
      const c3 = RX('lee', p1, 'repo', 'create', '--fresh', '--remote-url', bare);
      const remoteFiles = G(bare, 'ls-tree', '-r', '--name-only', 'HEAD').stdout; const keptLocal = fs.existsSync(path.join(p1, 'sources', 'rfp.pdf')) && G(p1, 'branch', '--list', 'local-history').stdout.includes('local-history');
      // 다른 팀원: join(훅 설치) → 가짜 토큰을 git push로 직접 → 막힘
      const j = RX(null, R, 'join', 'work/p1', '--url', bare, '--projects-dir', path.join(R, 'other')); const p1b = path.join(R, 'other', 'p1');
      fs.writeFileSync(path.join(p1b, 'work.txt'), `token ${['gh', 'p_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('')}`); G(p1b, 'add', '-A'); G(p1b, 'commit', '-qm', '토큰');
      const gp = G(p1b, 'push', 'origin', 'HEAD');
      G(p1b, 'reset', '-q', '--hard', 'HEAD~1');
      // 두 사람이 따로 커밋 → 늦게 올리는 쪽(paxis push)이 받아 합쳐서 올림
      fs.writeFileSync(path.join(p1b, 'b.md'), 'B'); G(p1b, 'add', '-A'); G(p1b, 'commit', '-qm', 'B'); const pb = RX(null, p1b, 'push');
      fs.writeFileSync(path.join(p1, 'a.md'), 'A'); G(p1, 'add', '-A'); G(p1, 'commit', '-qm', 'A'); const pa = RX(null, p1, 'push');
      const rf2 = G(bare, 'ls-tree', '-r', '--name-only', 'HEAD').stdout;
      // 대외비
      const p2 = path.join(R, 'projects', 'p2'); RX(null, R, 'new', p2, '--id', 'p2', '--name', '시험2', '--client', '가상'); fs.appendFileSync(path.join(p2, 'project.yaml'), '\nconfidential: true\n'); G(p2, 'commit', '-qam', '대외비');
      const cx = RX(null, p2, 'repo', 'create', '--remote-url', bare);
      const ok78 = c1.status !== 0 && /운영자 확인이 먼저/.test(c1.stdout) && noRemote1 && fs.existsSync(path.join(p1, '.paxis', 'register-post.json')) && ap.status === 0
        && c2.status !== 0 && /원본 파일 1개/.test(c2.stdout) && noRemote2 && c3.status === 0 && remoteFiles.includes('sources/mail.txt') && !remoteFiles.includes('rfp.pdf') && keptLocal
        && j.status === 0 && gp.status !== 0 && /P\.AXIS: 비밀/.test(gp.stderr) && pb.status === 0 && pa.status === 0 && rf2.includes('a.md') && rf2.includes('b.md') && cx.status !== 0 && /대외비/.test(cx.stderr + cx.stdout);
      ok78 ? pass++ : failN++; console.log(`${ok78 ? '✔' : '✖'} 시험78 저장소 연결: 고객 자료는 운영자 확인 먼저·원본 파일은 기본 제외(--fresh로 새 이력, 로컬 보관)·거부되면 원격을 붙이지 않음·join 뒤 git push 직접도 검사·늦게 올리는 쪽은 받아 합쳐 올림·대외비 거부${ok78 ? '' : `\n${[c1, ap, c2, c3, j, pb, pa, cx].map((x) => (x.stdout + x.stderr).slice(-250)).join('\n---\n')}\n[git push] ${gp.stderr.slice(-250)}\n${remoteFiles}\n${rf2}`}`);
    }
    // 시험79 팀 작업 “라. 충돌 없는 기록”(가짜 원격, 두 사람): 판은 만들고 바로 올림 · 같은 번호가 먼저 올라오면 합쳐서 다음 번호로 다시(collided_with) · 작업 중 표시 알림
    //   · 두 PC의 확정 기록은 한 건 한 파일로 합쳐짐 · 유효한 확정은 가장 큰 판 번호(늦게 처리된 옛 판 확정이 이기지 않음) · 작업 목록 한 건 한 파일
    {
      const R = SX('rec79'); fs.mkdirSync(R, { recursive: true });
      const G = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', timeout: 180000, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASK_YESNO: 'false' } });
      const QX = (cwd, who, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: who, GIT_COMMITTER_NAME: who } });
      const bare = path.join(R, 'remote.git'); fs.mkdirSync(bare); G(bare, 'init', '-q', '--bare', '-b', 'main');
      const A = path.join(R, 'A'); QX(R, '가', 'new', A, '--id', 'r79', '--name', '기록 시험', '--client', '가상'); // 시험은 new에 --no-git이 붙음 — repo create가 저장소를 만든 뒤 이름 설정
      const cr = QX(A, '가기획', 'repo', 'create', '--remote-url', bare); G(A, 'config', 'user.name', '가기획');
      G(R, 'clone', '-q', bare, 'B'); const B = path.join(R, 'B'); G(B, 'config', 'user.name', '나디자'); G(B, 'config', 'user.email', 'b@example.com');
      // 작업 중 표시: 가기획이 계획을 잡음 → 나디자가 잡으면 알림
      const c1 = QX(A, '가기획', 'work', 'claim', '--kind', 'plan'); const c2 = QX(B, '나디자', 'work', 'claim', '--kind', 'plan');
      // 같은 번호: 가기획이 plan-v1을 먼저 올림, 나디자는 받지 않고 만들어 부딪침 → 합쳐서 plan-v2로
      fs.mkdirSync(path.join(A, 'work'), { recursive: true }); fs.writeFileSync(path.join(A, 'work/plan.md'), '# 가 계획');
      const va = QX(A, '가기획', 'version', 'cut', '--kind', 'plan', '--files', 'work/plan.md', '--note', '가');
      fs.mkdirSync(path.join(B, 'work'), { recursive: true }); fs.writeFileSync(path.join(B, 'work/plan-b.md'), '# 나 계획');
      const vb = QX(B, '나디자', 'version', 'cut', '--kind', 'plan', '--files', 'work/plan-b.md', '--note', '나', '--no-pull');
      G(A, 'pull', '-q', '--rebase', 'origin'); G(B, 'pull', '-q', '--rebase', 'origin');
      const mB = fs.existsSync(path.join(B, 'versions/plan-v2/manifest.yaml')) ? YAML.parse(fs.readFileSync(path.join(B, 'versions/plan-v2/manifest.yaml'), 'utf8')) : {};
      const remote = G(bare, 'ls-tree', '-r', '--name-only', 'HEAD').stdout;
      // 두 PC가 각자 확정(담당자 PC 직접) → 한 건 한 파일이라 합칠 때 충돌 없음. 옛 판(v1) 확정이 나중에 처리돼도 유효한 확정은 v2
      const k2 = QX(B, '나디자', 'version', 'confirm', 'plan-v2', '--by', '총괄'); G(B, 'add', '-A'); G(B, 'commit', '-qm', 'v2 확정'); const pB = QX(B, '나디자', 'push');
      const k1 = QX(A, '가기획', 'version', 'confirm', 'plan-v1', '--by', '총괄'); G(A, 'add', '-A'); G(A, 'commit', '-qm', 'v1 확정'); const pA = QX(A, '가기획', 'push');
      const cfs = CFS(A); const vl = QX(A, '가기획', 'version', 'list');
      const ok79 = cr.status === 0 && c1.status === 0 && /가기획님이 제작 계획/.test(c2.stdout) && va.status === 0 && /올림/.test(va.stdout) && vb.status === 0 && /먼저 올렸습니다/.test(vb.stdout)
        && mB.collided_with === 'plan-v1' && mB.based_on === 'plan-v1' && fs.readFileSync(path.join(B, 'versions/plan-v2/files/work__plan-b.md'), 'utf8').includes('나 계획') && remote.includes('versions/plan-v1/manifest.yaml') && remote.includes('versions/plan-v2/manifest.yaml') && remote.includes('work/plan.md') && remote.includes('work/plan-b.md')
        && !remote.includes('working/plan.yaml') && k2.status === 0 && k1.status === 0 && pB.status === 0 && pA.status === 0 && cfs.filter((x) => x.status === 'confirmed').length === 2 && fs.readdirSync(path.join(A, 'confirmations')).length === 2 && /plan-v2.*✔ 확정/.test(vl.stdout) && !/plan-v1.*✔ 확정/.test(vl.stdout);
      ok79 ? pass++ : failN++; console.log(`${ok79 ? '✔' : '✖'} 시험79 두 사람: 판은 만들고 바로 올림 · 같은 번호가 먼저 올라오면 합쳐서 다음 번호로(collided_with·based_on) · 작업 중 표시 알림·판 만들면 지움 · 두 PC 확정 기록이 충돌 없이 합쳐짐 · 유효한 확정은 가장 큰 판${ok79 ? '' : `\n${[cr, c1, c2, va, vb, k2, pB, k1, pA, vl].map((x) => (x.stdout + x.stderr).slice(-260)).join('\n---\n')}\n${JSON.stringify(mB)}\n${remote}\n${JSON.stringify(cfs)}`}`);
    }
    // 시험80 팀 작업 “마. 동기화 둘로”(가짜 원격): 팀원 동기화는 팀데스크에 쓰지 않고 의견을 저장소 작업 목록에(올림) · 팀원은 운영자 동기화 못 함
    //   · 운영자 동기화: 최신 받기 → 확정 → 등록 글로 팀 설정 등록 → 결과 쓰기 · 저장소에 직접 넣은 확정은 무효 처리 · 팀 모드 이름 확정은 운영자만 · --only는 지우지 않음 · 화면 변조 감지
    {
      const R = SX('sync80'); const TD = path.join(R, 'paxis-team');
      const Z = (actor, cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_TRANSCRIPTS: path.join(R, 'no-transcripts'), ...(actor ? { PAXIS_ACTOR_GITHUB: actor } : {}) } });
      const G = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', timeout: 180000, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASK_YESNO: 'false' } });
      fs.mkdirSync(path.join(R, 'pcA'), { recursive: true }); fs.mkdirSync(path.join(R, 'pcB'), { recursive: true });
      Z('boss', R, 'team', 'init', '--admin-name', '관리자', '--org', 'work', '--team', TD);
      Z('boss', R, 'invite', '김운영', '--github', 'kim', '--role', 'operator', '--jobs', '총괄,디자인리드', '--teamdesk', 'u_kim');
      Z('kim', R, 'invite', '이팀원', '--github', 'lee', '--teamdesk', 'u_lee');
      const bare = path.join(R, 'p80.git'); fs.mkdirSync(bare); G(bare, 'init', '-q', '--bare', '-b', 'main');
      const A = path.join(R, 'pcA', 'p80'); Z(null, R, 'new', A, '--id', 'p80', '--name', '동기화 시험', '--client', '가상'); Z('kim', A, 'repo', 'create', '--remote-url', bare); G(A, 'config', 'user.name', '김운영');
      const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.projects = [{ id: 'p80', repo: 'work/p80' }]; fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty)); // 운영자가 등록해 둔 프로젝트
      fs.mkdirSync(path.join(A, 'work')); fs.writeFileSync(path.join(A, 'work/plan.md'), '# 계획'); Z('kim', A, 'version', 'cut', '--kind', 'plan', '--files', 'work/plan.md');
      fs.writeFileSync(path.join(A, 'work/brief.md'), '# 개요'); Z('kim', A, 'version', 'cut', '--kind', 'brief', '--files', 'work/brief.md');
      G(path.join(R, 'pcB'), 'clone', '-q', bare, 'p80'); const B = path.join(R, 'pcB', 'p80'); G(B, 'config', 'user.name', '이팀원'); G(B, 'config', 'user.email', 'lee@example.com');
      const psha = YAML.parse(fs.readFileSync(path.join(A, 'versions/plan-v1/manifest.yaml'), 'utf8')).sha256.slice(0, 16);
      const pulled = path.join(R, 'pulled'); for (const c of ['posts', 'results', 'members', 'desk']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
      fs.writeFileSync(path.join(pulled, 'desk', 'old-proj.json'), '{}'); // 팀데스크에 남아 있는 다른 프로젝트 현황(--only면 지우지 않아야 함)
      fs.writeFileSync(path.join(pulled, 'posts', 'u_lee.json'), JSON.stringify({ items: {
        'o-1': { uuid: 'o-1', kind: 'opinion', project: 'p80', target: '제작 계획 plan-v1', text: '가격도 넣어 주세요', createdAt: '2026-11-24T01:00:00Z' },
        'r-1': { uuid: 'r-1', kind: 'project-register', project: 'p81', repo: 'work/p81', text: '프로젝트 등록', createdAt: '2026-11-24T01:01:00Z' },
        'k-9': { uuid: 'k-9', kind: 'confirm-request', project: 'p80', version: 'plan-v1', sha: psha, createdAt: '2026-11-24T01:02:00Z' } } }));
      fs.writeFileSync(path.join(pulled, 'posts', 'u_kim.json'), JSON.stringify({ items: { 'k-1': { uuid: 'k-1', kind: 'confirm-request', project: 'p80', version: 'plan-v1', sha: psha, text: '확정', createdAt: '2026-11-24T01:03:00Z' } } }));
      for (const [pc, who] of [['pcA', 'kim'], ['pcB', 'lee']]) fs.writeFileSync(path.join(R, pc, 'sync.yaml'), YAML.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: '.', share: [] }));
      // 팀원 PC 동기화(lee): 의견만 작업 목록에, 팀데스크 쓰기 없음, 확정 안 함 / 운영자 동기화는 거부
      const sb = Z('lee', B, 'desk', 'sync', '--config', path.join(R, 'pcB', 'sync.yaml'), '--pulled', pulled, '--work', path.join(R, 'workB'));
      const wb = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, 'workB', '_writes.json'), 'utf8')); } catch { return { writes: ['없음'] }; } })();
      const sbo = Z('lee', B, 'desk', 'sync', '--config', path.join(R, 'pcB', 'sync.yaml'), '--pulled', pulled, '--work', path.join(R, 'workB2'), '--role', 'operator');
      const byLee = Z('lee', B, 'version', 'confirm', 'brief-v1', '--by', '김운영'); // 팀 모드 이름 확정은 운영자만
      // 팀원이 저장소에 확정 기록을 직접 넣음(위조) → 운영자 동기화가 무효 처리
      G(B, 'pull', '-q', '--rebase', 'origin'); fs.mkdirSync(path.join(B, 'confirmations'), { recursive: true });
      const bsha = YAML.parse(fs.readFileSync(path.join(B, 'versions/brief-v1/manifest.yaml'), 'utf8')).sha256;
      fs.writeFileSync(path.join(B, 'confirmations', 'CF-20261124-f0f0f0.yaml'), YAML.stringify({ id: 'CF-20261124-f0f0f0', version: 'brief-v1', kind: 'brief', sha256: bsha, status: 'confirmed', by: '김운영', source: 'teamdesk', account: 'u_kim', request: 'u_kim~fake', at: '2026-11-24T01:00:00Z' }));
      G(B, 'add', '-A'); G(B, 'commit', '-qm', '확정(직접)'); G(B, 'push', '-q', 'origin', 'HEAD');
      // 운영자 PC 동기화(kim): --only + 화면 파일(게시본과 다름)
      const page = path.join(R, 'page.html'); fs.writeFileSync(page, '<html>게시본</html>'); Z('boss', R, 'team', 'page', '--file', page); fs.writeFileSync(page, '<html>누가 고친 화면</html>');
      const sa = Z('kim', A, 'desk', 'sync', '--config', path.join(R, 'pcA', 'sync.yaml'), '--pulled', pulled, '--work', path.join(R, 'workA'), '--only', 'p80', '--page', page);
      const wa = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, 'workA', '_writes.json'), 'utf8')).writes || []; } catch { return [{ op: 'delete', note: '없음' }]; } })();
      const res = (k) => { try { return JSON.parse(fs.readFileSync(path.join(R, 'workA', 'push', 'results', `${k}.json`), 'utf8')); } catch { return {}; } };
      const meta = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, 'workA', 'push', 'desk', '_meta.json'), 'utf8')); } catch { return {}; } })();
      const tyA = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8'));
      const vl = Z('kim', A, 'version', 'list').stdout; const remote = G(bare, 'ls-tree', '-r', '--name-only', 'HEAD').stdout;
      // 새 설정 틀(prune: false)로 만든 다른 PC 설정은 --only 없이 돌려도 팀데스크 문서를 지우지 않음 — 다른 PC의 프로젝트 현황 보호
      fs.writeFileSync(path.join(R, 'pcA', 'sync-np.yaml'), YAML.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: '.', share: [], prune: false }));
      const snp = Z('kim', A, 'desk', 'sync', '--config', path.join(R, 'pcA', 'sync-np.yaml'), '--pulled', pulled, '--work', path.join(R, 'workA2'));
      const wnp = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, 'workA2', '_writes.json'), 'utf8')).writes || []; } catch { return [{ op: 'delete' }]; } })();
      const ok80 = snp.status === 0 && !wnp.some((w) => w.op === 'delete') && sb.status === 0 && /팀원 동기화/.test(sb.stdout) && wb.writes.length === 0 && IBS(B).some((x) => x.key === 'u_lee~o-1') && !fs.existsSync(path.join(B, 'confirmations', 'k')) && remote.includes('versions/inbox/u_lee~o-1.yaml')
        && sbo.status !== 0 && /운영자 동기화/.test(sbo.stderr) && byLee.status !== 0 && /운영자·관리자 PC에서만/.test(byLee.stderr)
        && sa.status === 0 && res('u_kim~k-1').status === 'confirmed' && res('u_lee~k-9').status === 'held' && res('u_lee~r-1').status === 'answered' && (tyA.projects || []).some((p) => p.id === 'p81' && p.repo === 'work/p81')
        && /맞지 않는 확정 기록 CF-20261124-f0f0f0/.test(sa.stdout) && /plan-v1.*✔ 확정/.test(vl) && !/brief-v1.*✔ 확정/.test(vl) && !wa.some((w) => w.op === 'delete') && /팀데스크 화면이 관리자 게시본과 다릅니다/.test(sa.stdout) && meta.team?.page_ok === false;
      ok80 ? pass++ : failN++; console.log(`${ok80 ? '✔' : '✖'} 시험80 동기화 둘로: 팀원은 팀데스크에 안 쓰고 의견만 작업 목록에(올림)·운영자 동기화·이름 확정 거부 · 운영자는 확정·등록 글로 팀 설정 등록·직접 넣은 확정 무효·--only는 지우지 않음·화면 변조 감지${ok80 ? '' : `\n${[sb, sbo, byLee, sa].map((x) => (x.stdout + x.stderr).slice(-400)).join('\n---\n')}\n${JSON.stringify(wa.filter((w) => w.op === 'delete'))}\n${vl}\n${JSON.stringify(meta.team)}\n${remote}`}`);
    }
    // 시험81 팀 작업 “바. 팀데스크”: 현황에 저장소·열기 문장·작업 중 표시·판 만든 사람·합친 판·짝 없는 확정 알림·팀 확정 계정·팀 현황, 화면 틀에 팀 카드·저장소 카드
    {
      const R = SX('ui81'); const TD = path.join(R, 'paxis-team'); fs.mkdirSync(R, { recursive: true });
      const U = (actor, cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', ...(actor ? { PAXIS_ACTOR_GITHUB: actor } : {}) } });
      U('boss', R, 'team', 'init', '--admin-name', '관리자', '--org', 'work', '--team', TD); U('boss', R, 'invite', '김기획', '--github', 'kim', '--role', 'operator', '--jobs', '총괄', '--teamdesk', 'u_kim');
      const P81 = path.join(R, 'p81'); U(null, R, 'new', P81, '--id', 'p81', '--name', '화면 시험', '--client', '가상');
      spawnSync('git', ['init', '-q'], { cwd: P81 }); spawnSync('git', ['config', 'user.name', '김기획'], { cwd: P81 }); spawnSync('git', ['remote', 'add', 'origin', 'https://github.com/work/p81.git'], { cwd: P81 });
      fs.mkdirSync(path.join(P81, 'work')); fs.writeFileSync(path.join(P81, 'work/plan.md'), '# 계획'); U(null, P81, 'version', 'cut', '--kind', 'plan', '--files', 'work/plan.md', '--no-sync');
      fs.mkdirSync(path.join(P81, 'working')); fs.writeFileSync(path.join(P81, 'working/design.yaml'), YAML.stringify({ kind: 'design', by: '이디자', at: new Date().toISOString() }));
      fs.mkdirSync(path.join(P81, 'confirmations')); fs.writeFileSync(path.join(P81, 'confirmations/CF-1.yaml'), YAML.stringify({ id: 'CF-1', version: 'plan-v1', kind: 'plan', status: 'cancelled', source: 'sync', invalidates: 'CF-0', at: new Date().toISOString() }));
      const out = path.join(R, 'desk.html'); const d81 = U(null, R, 'desk', '--root', P81, '--out', out);
      const data = JSON.parse((fs.readFileSync(out, 'utf8').match(/<script type="application\/json" id="desk-data">([\s\S]*?)<\/script>/) || [])[1] || 'null') || {};
      const p = (data.projects || [])[0] || {}; const tpl = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
      const ok81 = d81.status === 0 && p.repo === 'work/p81' && /p81\)$|work\/p81\)/.test(p.join_text || '') && p.claims?.[0]?.by === '이디자' && p.versions?.[0]?.by === '김기획' && p.alerts?.length === 1 && JSON.stringify(p.confirm_accounts?.plan) === '["u_kim"]' && data.team?.admin === '관리자' && data.team?.people?.some((x) => x.name === '김기획' && x.role === 'operator')
        && /function teamCard\(\)/.test(tpl) && /function repoCard\(p\)/.test(tpl) && /p\.confirm_accounts/.test(tpl);
      { /* 시험83 공개 저장소 거부: 원격이 GitHub 공개 저장소면·공개 여부를 모르면 올리지 않음, 비공개면 이 이유로는 막지 않음 */
        const V = (vis) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'push-check'], { cwd: P81, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_REPO_VISIBILITY: vis } });
        const vp = V('public'); const vu = V('unknown'); const vv = V('private'); const o = (x) => x.stdout + x.stderr;
        const ok83 = vp.status !== 0 && /work\/p81.*공개\(public\)/.test(o(vp)) && vu.status !== 0 && /공개 여부를 확인하지 못했습니다/.test(o(vu)) && !/공개\(public\)|공개 여부/.test(o(vv));
        ok83 ? pass++ : failN++; console.log(`${ok83 ? '✔' : '✖'} 시험83 공개 저장소로는 올리지 않음(공개·확인 못함 → 거부, 비공개 → 이 이유로 막지 않음)${ok83 ? '' : `\n${o(vp)}\n---\n${o(vu)}\n---\n${o(vv)}`}`);
      }
      ok81 ? pass++ : failN++; console.log(`${ok81 ? '✔' : '✖'} 시험81 팀데스크 현황: 저장소·열기 문장·작업 중·판 만든 사람·짝 없는 확정 알림·팀 확정 계정·팀 현황, 화면에 팀 카드·저장소 카드·팀 기준 확정 버튼${ok81 ? '' : `\n${d81.stdout}${d81.stderr}\n${JSON.stringify({ repo: p.repo, join: p.join_text, claims: p.claims, v: p.versions, alerts: p.alerts, ca: p.confirm_accounts, team: data.team })}`}`);
    }
  }
  fs.rmSync(tS, { recursive: true, force: true });
}

// 시험369 올리기 전 검사(.githooks/pre-push, 2026-12-07 팀원도 시스템을 고침): main 바로 올리기는 막고(담당자 PC만 git config paxis.mainpush allow), 브랜치는 통과
{
  const tH = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-hook-'));
  const g = (...a) => rawSpawn('git', ['-C', tH, ...a], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
  g('init', '-q');
  const hook = path.join(LIB, '.githooks', 'pre-push');
  const sh = (line) => rawSpawn('sh', [hook], { cwd: tH, input: line + '\n', encoding: 'utf8', timeout: 60000 });
  const m1 = sh('refs/heads/x 1 refs/heads/main 2');
  if (m1.error && m1.error.code === 'ENOENT') { pass++; console.log('✔ 시험369 올리기 전 검사 — sh가 없어 건너뜀'); }
  else {
    const b1 = sh('refs/heads/fix/a 1 refs/heads/fix/a 2');
    g('config', 'paxis.mainpush', 'allow'); const m2 = sh('refs/heads/x 1 refs/heads/main 2');
    const ok369 = m1.status === 1 && /main에 바로 올리지 않습니다/.test(m1.stderr) && b1.status === 0 && m2.status === 0;
    ok369 ? pass++ : failN++; console.log(`${ok369 ? '✔' : '✖'} 시험369 올리기 전 검사: main 바로 올리기 막음 · 브랜치 통과 · 담당자 PC(paxis.mainpush allow)만 main 허용${ok369 ? '' : `\n${m1.status} ${m1.stderr} / ${b1.status} ${b1.stderr} / ${m2.status} ${m2.stderr}`}`);
  }
  fs.rmSync(tH, { recursive: true, force: true });
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 desk-sync-team, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'desk-sync-team', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
