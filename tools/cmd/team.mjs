// P.AXIS 도구 모듈 「cmd/team」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { CONFIRMERS_DEFAULT, EXIT, LIB, SECRET_RULES, STAGE_KINDS, TEAM_ROLES, VERSION_ID_SRC, VERSION_KINDS, actorGithub, actorRole, confirmerOfTeam, currentConfirmed, fail, fileHash, gitInitProject, gx, info, insideDir, isStageKind, listVersions, load, normName, now, objHash, operatorsSha, promptCheck, readBundle, readConfirmations, readTeam, readVersion, readYaml, teamCommitPush, teamOperators, upstreamOf, versionIntact, versionManifestPath, versionsDir, writeTeam, writeYaml } from '../lib/core.mjs';
import { ORIGINAL_RE, clientDataOf, history, pushCheck, pushRangeFor } from '../lib/shared.mjs';
export { CLAIM_HOURS, INBOX_HEAD, claimWork, clearClaim, confirmerOf, inboxFile, readClaims, readInbox, repoVisibility, syncInboxFromVersions, versionBoard, versionCollect, versionConfirm, versionCut, versionOrder, versionPublish, writeInboxItem } from '../lib/shared.mjs';
export { ORIGINAL_RE, clientDataOf, pushCheck, pushRangeFor };

export function pushCmd(dir, a = {}) {
  if (!gx(dir, ['remote', 'get-url', 'origin']).ok) fail('원격 저장소(origin)가 없습니다 — 처음이면 paxis repo create.');
  gx(dir, ['fetch', '--quiet', 'origin']);
  const { br, range } = pushRangeFor(dir);
  const c = pushCheck(dir, range);
  if (c.errs.length) { for (const e of c.errs) info(`✖ ${e}`); fail('올리지 않았습니다.'); }
  let r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } });
  if (!r.ok && /rejected|non-fast-forward|fetch first/i.test(r.err)) { // 다른 사람이 먼저 올림 — 받아서 합친 뒤 한 번 더(강제 덮어쓰기 없음)
    const pl = gx(dir, ['pull', '--rebase', '--quiet', 'origin', br]);
    if (!pl.ok) { gx(dir, ['rebase', '--abort']); fail(`다른 사람이 먼저 올린 내용과 자동으로 합치지 못했습니다 — 같은 파일의 같은 부분이 부딪쳤을 수 있습니다. Claude가 두 내용을 보여 드리고 고르게 합니다.\n  ${pl.err.split('\n').slice(-2).join(' ')}`); }
    const c2 = pushCheck(dir, pushRangeFor(dir).range); if (c2.errs.length) { for (const e of c2.errs) info(`✖ ${e}`); fail('올리지 않았습니다.'); }
    r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } });
  }
  if (!r.ok) fail(`올리기 실패: ${r.err.split('\n').slice(-2).join(' ')}`);
  if (!a.quiet) info(`✔ 올림 — 커밋 ${c.commits}개 검사 통과 · ${br}`);
  return true;
}
// git push로 직접 올릴 때도(Claude 없이) 같은 검사 — join이 .git/hooks/pre-push로 설치. 표준 입력: “<로컬 ref> <로컬 sha> <원격 ref> <원격 sha>”
export function pushCheckHook(dir) {
  if (process.env.PAXIS_PUSH_CHECKED) return 0; // paxis push가 이미 검사함
  let raw = ''; try { raw = fs.readFileSync(0, 'utf8'); } catch { raw = ''; }
  const Z = /^0+$/;
  for (const line of raw.split('\n').filter(Boolean)) {
    const [, lsha, , rsha] = line.trim().split(/\s+/); if (!lsha || Z.test(lsha)) continue;
    if (rsha && !Z.test(rsha)) { const anc = spawnSync('git', ['-C', dir, 'merge-base', '--is-ancestor', rsha, lsha]); if (anc.status !== 0) { console.error('✖ P.AXIS: 원격의 내용을 덮어쓰는 올리기(강제 push)는 하지 않습니다 — 먼저 받아서 합치세요(paxis push).'); return 1; } }
    const c = pushCheck(dir, rsha && !Z.test(rsha) ? `${rsha}..${lsha}` : lsha);
    if (c.errs.length) { for (const e of c.errs) console.error(`✖ P.AXIS: ${e}`); return 1; }
  }
  return 0;
}
export function installPrePush(dir) {
  const hd = gx(dir, ['rev-parse', '--git-path', 'hooks']).out; if (!hd) return false;
  const hooks = path.resolve(dir, hd); fs.mkdirSync(hooks, { recursive: true });
  fs.writeFileSync(path.join(hooks, 'paxis-pre-push.mjs'), `// P.AXIS 올리기 전 검사(paxis join이 설치) — 도구 위치를 찾아 push-check --hook 실행\nimport fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';\nconst c = [${JSON.stringify(LIB)}, process.env.PAXIS_LIB, 'C:/P.AXIS/agency-library'];\ntry { const j = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'plugins', 'installed_plugins.json'), 'utf8')); for (const [k, v] of Object.entries(j.plugins || j)) if (/^paxis@/.test(k)) for (const x of [].concat(v)) if (x.installPath) c.push(x.installPath); } catch {}\nconst lib = c.filter(Boolean).find((d) => fs.existsSync(path.join(d, 'tools', 'paxis.mjs')) && fs.existsSync(path.join(d, 'tools', 'node_modules', 'yaml')));\nif (!lib) { console.error('✖ P.AXIS 도구를 찾지 못해 올리기 전 검사를 할 수 없습니다 — Claude에게 “P.AXIS 상태 점검”을 요청하세요.'); process.exit(1); }\nconst r = spawnSync(process.execPath, [path.join(lib, 'tools', 'paxis.mjs'), 'push-check', '--hook', '--project', process.cwd()], { input: fs.readFileSync(0), stdio: ['pipe', 'inherit', 'inherit'] });\nprocess.exit(r.status ?? 1);\n`);
  fs.writeFileSync(path.join(hooks, 'pre-push'), '#!/bin/sh\n# P.AXIS 올리기 전 검사(paxis join이 설치)\nexec node "$(git rev-parse --git-path hooks)/paxis-pre-push.mjs"\n');
  try { fs.chmodSync(path.join(hooks, 'pre-push'), 0o755); } catch { /* Windows */ }
  return true;
}
// ── make-together 7 나.1(2026-12-01): 저장소 보호 설정 — 기본은 보여 주기만(--dry-run). 관리자가 --apply로 실제 gh API를 부른다.
//  ① 보호 브랜치(강제 올리기·지우기 막기, 관리자도 같은 규칙) ② 서명 커밋 요구(required_signatures — GitHub가 Verified로 보는 커밋만)
//  ③ 운영자 기록 경로 제한 ruleset(push 규칙 file_path_restriction — 관문 예외·판정 사본·lint 다시 검사 checks/**, 인계 handoffs/**, 확정 기록 confirmations/**, 기준 시안 기록 work/design-base.yaml):
//     저장소 역할 maintain·admin만 우회 — 운영자는 저장소 maintain 이상, 팀원은 write로 둔다(팀원은 제출 묶음 submissions/**만 올림).
//  확인 못함: push ruleset의 파일 경로 제한은 GitHub 요금제(조직 Team·Enterprise)에서만 열릴 수 있음 — 안 되면 ③은 실패로 알리고 ①②만 남는다(오픈베타 전 실제 저장소에서 확인).
export const PROTECT_PATHS = ['checks/**', 'handoffs/**', 'confirmations/**', 'work/design-base.yaml'];
export function repoProtect(dir, a) {
  const url = gx(dir, ['remote', 'get-url', 'origin']).out || ''; const gm = url.match(/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  const repo = a.repo && a.repo !== true ? String(a.repo) : gm ? `${gm[1]}/${gm[2]}` : null;
  if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) fail('저장소를 알 수 없습니다 — GitHub 원격(origin)이 있는 프로젝트 폴더에서 하거나 --repo 조직/저장소를 주세요. 사용법: repo protect [--repo 조직/저장소] [--branch main] [--dry-run | --apply]', EXIT.usage);
  const br = a.branch && a.branch !== true ? String(a.branch) : 'main';
  const calls = [
    { what: '보호 브랜치(강제 올리기·지우기 막기)', args: ['api', '-X', 'PUT', `repos/${repo}/branches/${br}/protection`, '--input', '-'], body: { required_status_checks: null, enforce_admins: true, required_pull_request_reviews: null, restrictions: null, allow_force_pushes: false, allow_deletions: false } },
    { what: '서명 커밋 요구(required_signatures)', args: ['api', '-X', 'POST', `repos/${repo}/branches/${br}/protection/required_signatures`] },
    { what: '운영자 기록 경로 제한(ruleset file_path_restriction — maintain·admin만 우회)', args: ['api', '-X', 'POST', `repos/${repo}/rulesets`, '--input', '-'], body: { name: 'paxis-operator-records', target: 'push', enforcement: 'active', bypass_actors: [{ actor_id: 2, actor_type: 'RepositoryRole', bypass_mode: 'always' }, { actor_id: 5, actor_type: 'RepositoryRole', bypass_mode: 'always' }], rules: [{ type: 'file_path_restriction', parameters: { restricted_file_paths: PROTECT_PATHS } }] } },
  ];
  const T = readTeam(dir); const unsigned = T ? [{ ...(T.data.admin || {}), role: 'admin' }, ...(T.data.people || []).filter((p) => p && p.status !== 'revoked' && p.role === 'operator')].filter((p) => p && p.name && !p.signing_key).map((p) => p.name) : [];
  if (a.apply) {
    if (!T) fail('팀 설정이 없어 관리자를 확인할 수 없습니다.'); const me = actorRole(T); if (me.role !== 'admin') fail(`저장소 보호 적용은 관리자만 합니다(지금 GitHub ${me.gh || '로그인 없음'}) — 운영자는 --dry-run으로 내용만 봅니다.`);
    if (unsigned.length) info(`△ 서명 키가 없는 운영자·관리자: ${unsigned.join(', ')} — 서명 커밋 요구를 켜면 이분들의 커밋이 올라가지 않습니다(paxis team signing-key 먼저).`);
    let bad = 0; for (const c of calls) { const r = spawnSync('gh', c.args, { encoding: 'utf8', input: c.body ? JSON.stringify(c.body) : undefined, timeout: 30000 }); if (r.status === 0) info(`✔ ${c.what}`); else { bad++; info(`✖ ${c.what} — ${String(r.stderr || r.stdout || '').trim().split('\n').pop()}`); } }
    if (bad) fail(`저장소 보호 ${bad}건을 적용하지 못했습니다(위 오류 — 요금제·권한 확인).`); info(`✔ ${repo} 보호 설정 적용`); return;
  }
  info(`저장소 보호 — ${repo} · 브랜치 ${br} (보여 주기만 — 바꾸지 않았습니다. 관리자가 확인한 뒤 --apply)`);
  for (const c of calls) { info(`\n# ${c.what}`); info(`gh ${c.args.join(' ')}${c.body ? ` <<'JSON'\n${JSON.stringify(c.body, null, 2)}\nJSON` : ''}`); }
  info(`\n운영자 기록 경로: ${PROTECT_PATHS.join(' · ')} — 팀원(저장소 write)은 제출 묶음(submissions/**)만 올립니다. 운영자는 저장소 역할 maintain 이상으로 초대하세요.`);
  if (unsigned.length) info(`△ 서명 키가 없는 운영자·관리자: ${unsigned.join(', ')} — 서명 커밋 요구 전에 paxis team signing-key로 등록하세요.`);
  info('확인 못함: 파일 경로 제한 ruleset은 GitHub 요금제에 따라 열리지 않을 수 있습니다(적용 때 오류로 알림).');
}
export function repoCmd(dir, sub, arg, a) {
  if (sub === 'protect') return repoProtect(dir, a); // make-together 7 나.1: 보호 브랜치·서명 커밋·운영자 기록 경로 제한(실제 적용은 관리자가 --apply)
  if (sub === 'approve') { // 운영자: 이 프로젝트의 고객 자료를 작업 조직에 둬도 되는지 확인(원본 포함 여부)
    const id = arg; const orig = a.originals === 'yes' || a.originals === true;
    if (!id || (a.originals && !['yes', 'no', true].includes(a.originals))) fail('사용법: repo approve <프로젝트 id> [--originals yes|no] [--note "…"]', EXIT.usage);
    const T = readTeam(dir);
    if (T) {
      const me = actorRole(T); if (!['admin', 'operator'].includes(me.role)) fail('고객 자료 확인은 운영자·관리자만 합니다.');
      const ps = T.data.projects || (T.data.projects = []); let p = ps.find((x) => x && x.id === id); if (!p) { p = { id }; ps.push(p); }
      p.client_data_ok = { by: me.name, at: now(), originals: orig, ...(a.note && a.note !== true ? { note: String(a.note) } : {}) }; writeTeam(T);
      teamCommitPush(T, `고객 자료 확인: ${id}${orig ? '(원본 포함)' : ''} — ${me.name}`);
      info(`✔ ${id} 고객 자료 확인 — ${me.name}${orig ? ' · 원본 파일 포함' : ' · 원본 파일 제외'}(팀 설정에 기록)`); return;
    }
    const pf = path.join(dir, 'project.yaml'); const by = a.by && a.by !== true ? String(a.by) : null; if (!by) fail('팀 설정이 없는 PC에서는 --by 이름(확인한 사람)이 필요합니다.', EXIT.usage);
    const doc = YAML.parseDocument(fs.readFileSync(pf, 'utf8')); doc.set('client_data_ok', { by, at: now(), originals: orig }); fs.writeFileSync(pf, doc.toString(), 'utf8');
    info(`✔ 고객 자료 확인 — ${by}(project.yaml, 팀 설정 없음)`); return;
  }
  if (sub === 'create') {
    const P = readYaml(path.join(dir, 'project.yaml'), null); if (!P) fail('프로젝트 폴더(project.yaml)에서 실행하세요.');
    if (P.confidential === true) fail('대외비 프로젝트(confidential: true)는 GitHub에 올리지 않습니다.');
    if (gx(dir, ['remote', 'get-url', 'origin']).ok) fail('이미 원격 저장소가 연결돼 있습니다 — 올리기는 paxis push.');
    if (!gx(dir, ['rev-parse', '--show-toplevel']).ok) gitInitProject(dir);
    const T = readTeam(dir); const org = a.org && a.org !== true ? String(a.org) : T?.data?.github_org; const name = a.name && a.name !== true ? String(a.name) : P.id;
    if (!org && !a['remote-url']) fail('작업 조직(--org 또는 팀 설정 github_org)이 없습니다.');
    const cd = clientDataOf(dir, P);
    const reqF = path.join(dir, '.paxis', 'register-post.json'); fs.mkdirSync(path.dirname(reqF), { recursive: true });
    if (!fs.existsSync(path.join(dir, '.paxis', '.gitignore'))) fs.writeFileSync(path.join(dir, '.paxis', '.gitignore'), '*\n');
    const post = { kind: 'project-register', project: P.id, repo: org ? `${org}/${name}` : null, name: P.name || P.id, client_data: cd.has, text: cd.has && !cd.rec ? `프로젝트 등록 요청 — 고객 자료 ${cd.files.length}개, 운영자 확인 필요(paxis repo approve ${P.id})` : `프로젝트 등록 — ${P.name || P.id}` };
    fs.writeFileSync(reqF, JSON.stringify(post, null, 2));
    if (cd.has && !cd.rec) { info(`✖ 고객 자료(sources/ ${cd.files.length}개 파일)가 있어 운영자 확인이 먼저입니다 — 저장소를 만들지 않았습니다.\n  운영자에게: paxis repo approve ${P.id} --originals yes|no\n  팀데스크 등록 글 내용: ${reqF} (Claude가 팀데스크에 남김)`); process.exitCode = EXIT.invalid; return; }
    if (a.fresh) { // 원본 파일을 뺀 새 이력 — 지금까지의 로컬 이력은 local-history 가지로 보관
      const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main';
      gx(dir, ['branch', '-f', 'local-history', br]);
      const origs = gx(dir, ['ls-files']).out.split('\n').filter((f) => ORIGINAL_RE.test(f));
      gx(dir, ['checkout', '-q', '--orphan', 'paxis-fresh']);
      for (const f of origs) gx(dir, ['rm', '-q', '--cached', '--', f]);
      const gi = path.join(dir, '.gitignore'); const add = '\n# GitHub에 올리지 않는 원본 파일(paxis repo create --fresh)\nsources/**/*.pdf\nsources/**/*.doc*\nsources/**/*.hwp*\nsources/**/*.ppt*\nsources/**/*.xls*\nsources/**/*.zip\n';
      fs.appendFileSync(gi, add); gx(dir, ['add', '.gitignore']);
      const cm = gx(dir, ['commit', '-q', '-m', 'GitHub 첫 업로드(원본 파일 제외, 지난 이력은 local-history 가지에 보관)']); if (!cm.ok) fail(`새 이력을 만들지 못했습니다: ${cm.err}`);
      gx(dir, ['branch', '-M', br]);
      info(`ℹ 원본 파일 ${origs.length}개를 뺀 새 이력으로 시작합니다(파일은 PC에 그대로, 지난 이력은 local-history 가지).`);
    }
    // 저장소를 만들기 전에 먼저 검사 — 거부될 것을 GitHub에 빈 저장소부터 만들고 원격을 붙여 두지 않게
    const pre = pushCheck(dir, 'HEAD'); if (pre.errs.length) { for (const e of pre.errs) info(`✖ ${e}`); fail('저장소를 만들지 않았습니다.'); }
    let url = a['remote-url'] && a['remote-url'] !== true ? String(a['remote-url']) : null;
    if (!url) {
      /* 셸을 거치지 않는다 — Windows 셸은 설명의 띄어쓰기에서 인자를 쪼갬(2026-11-24 실제 GitHub에서 발견). gh.exe는 셸 없이 찾아짐 */
      const r = spawnSync('gh', ['repo', 'create', `${org}/${name}`, '--private', '--description', `P.AXIS 프로젝트 — ${P.name || P.id}`], { encoding: 'utf8', timeout: 60000 });
      if (r.status !== 0) fail(`GitHub 저장소를 만들지 못했습니다: ${(r.stderr || r.stdout || '').trim().slice(0, 200)}`);
      url = `https://github.com/${org}/${name}.git`;
    }
    gx(dir, ['remote', 'add', 'origin', url]);
    installPrePush(dir);
    pushCmd(dir, { quiet: true });
    info(`✔ 저장소 연결·첫 업로드 — ${org ? `${org}/${name}` : url}\n  팀데스크 등록 글 내용: ${reqF} — Claude가 팀데스크에 남기면 다음 운영자 동기화가 팀 설정에 등록합니다.`); return;
  }
  fail('사용법: repo approve <프로젝트> [--originals yes|no] | repo protect [--repo 조직/저장소] [--dry-run|--apply] | repo create [--org 조직] [--name 이름] [--fresh] [--remote-url 주소(시험)]', EXIT.usage);
}
// 팀원: 프로젝트·팀 설정 받기 + 올리기 전 검사 훅 설치
export function joinCmd(target, a) {
  const root = a['projects-dir'] && a['projects-dir'] !== true ? path.resolve(String(a['projects-dir'])) : path.join(LIB, '..', 'projects');
  const clone = (src, dest) => {
    if (fs.existsSync(path.join(dest, '.git'))) { gx(dest, ['pull', '--ff-only', '--quiet']); return 'pulled'; }
    const local = a.url && a.url !== true ? String(a.url) : null;
    const r = local ? spawnSync('git', ['clone', '-q', local, dest], { encoding: 'utf8' }) : spawnSync('gh', ['repo', 'clone', src, dest, '--', '-q'], { encoding: 'utf8', timeout: 300000 });
    if (r.status !== 0) fail(`받지 못했습니다(${src}): ${(r.stderr || r.stdout || '').trim().slice(0, 200)} — GitHub 초대를 수락했는지, gh auth login을 했는지 확인하세요.`);
    return 'cloned';
  };
  if (a.team) {
    const src = a.team === true ? null : String(a.team); if (!src) fail('사용법: join --team 조직/paxis-team [--dir 폴더]', EXIT.usage);
    const dest = a.dir && a.dir !== true ? path.resolve(String(a.dir)) : path.join(LIB, '..', 'paxis-team');
    const how = clone(src, dest); info(`✔ 팀 설정 ${how === 'cloned' ? '받음' : '최신으로'} → ${dest}`); return;
  }
  if (!target) fail('사용법: join <조직/저장소> [--projects-dir 폴더] | join --team <조직/paxis-team>', EXIT.usage);
  const name = target.split('/').pop().replace(/\.git$/, '');
  const dest = a.dir && a.dir !== true ? path.resolve(String(a.dir)) : path.join(root, name);
  const how = clone(target, dest);
  const P = readYaml(path.join(dest, 'project.yaml'), null); if (!P) fail(`받은 폴더에 project.yaml이 없습니다 — P.AXIS 프로젝트가 아닌 것 같습니다: ${dest}`);
  installPrePush(dest);
  info(`✔ ${P.name || name} ${how === 'cloned' ? '받음' : '최신으로'} → ${dest}\n  올리기 전 검사 설치됨 · 이 폴더에서 Claude에게 말하면 됩니다(/plan, /design …)`);
}
// 팀원 초대·회수 — 운영자는 팀원만, 운영자 지정·해제는 관리자만. GitHub 작업 조직 초대·제거는 gh로(--dry-run이면 명령만 보여 줌)
export function ghOrg(T, args, a) {
  const org = T.data.github_org; if (!org) return { ok: false, note: '작업 조직(github_org)이 팀 설정에 없어 GitHub는 건드리지 않음' };
  const cmd = ['api', ...args.map((x) => x.replace('{org}', org))];
  if (a['dry-run'] || process.env.PAXIS_GH_DRY) return { ok: true, note: `(시험) gh ${cmd.join(' ')}` };
  const r = spawnSync('gh', cmd, { encoding: 'utf8', timeout: 30000 });
  return { ok: r.status === 0, note: r.status === 0 ? 'GitHub 반영' : `GitHub 실패: ${(r.stderr || r.stdout || '').trim().slice(0, 160)}` };
}
export function inviteCmd(name, a) {
  const T = readTeam(a.team && a.team !== true ? path.resolve(String(a.team)) : process.cwd()); if (!T) fail('팀 설정(team.yaml)이 없습니다.');
  const gh = a.github && a.github !== true ? String(a.github) : null; const role = a.role && a.role !== true ? String(a.role) : 'member';
  if (!name || !gh || !TEAM_ROLES[role]) fail('사용법: invite <이름> --github 아이디 [--role member|operator] [--teamdesk u_…] [--jobs 기획,디자이너,총괄] [--dry-run]', EXIT.usage);
  const me = actorRole(T);
  if (!['admin', 'operator'].includes(me.role)) fail(`팀원 초대는 운영자·관리자만 합니다(지금 GitHub ${me.gh || '로그인 없음'}).`);
  if (role === 'operator' && me.role !== 'admin') fail('운영자 지정은 관리자만 합니다(2026-11-24 결정) — 팀원으로 초대한 뒤 관리자에게 운영자 지정을 요청하세요.');
  const ppl = T.data.people || (T.data.people = []); const cur = ppl.find((p) => normName(p.name) === normName(name) || normName(p.github || '') === normName(gh));
  if (cur && cur.role === 'operator' && me.role !== 'admin') fail('운영자의 정보는 관리자만 바꿉니다.');
  const rec = { name, role, github: gh, ...(a.teamdesk && a.teamdesk !== true ? { teamdesk: String(a.teamdesk) } : (cur?.teamdesk ? { teamdesk: cur.teamdesk } : {})), ...(a.jobs && a.jobs !== true ? { jobs: String(a.jobs).split(',').map((x) => x.trim()).filter(Boolean) } : (cur?.jobs ? { jobs: cur.jobs } : {})), status: 'active', invited_by: me.name, invited_at: now() };
  if (cur) Object.assign(cur, rec); else ppl.push(rec);
  const g = ghOrg(T, ['-X', 'PUT', `orgs/{org}/memberships/${gh}`, '-f', `role=${role === 'operator' ? 'admin' : 'member'}`], a);
  if (role === 'operator' && me.role === 'admin') T.data.operators_confirmed = { by: me.name, at: now(), list: teamOperators(T), sha: operatorsSha(T) }; // 관리자가 직접 지정했으면 확인도 함께
  if (a['dry-run']) info('  (시험) 팀 설정(team.yaml)은 바꾸지 않았습니다 — --dry-run 없이 다시 실행하면 반영'); else writeTeam(T); // 모의 실행은 기록도 바꾸지 않는다(2026-12-07 yooha14 초대 때 발견)
  info(`✔ ${cur ? '갱신' : '초대'}: ${name} — ${TEAM_ROLES[role]} · ${g.note}`);
  info(`  팀원에게 전할 것: ① GitHub 초대 메일 수락 ② PowerShell 한 줄 설치(paxis release export가 만든 install/setup.ps1) ③ 팀데스크 공유는 ${role === 'operator' ? '관리자가 편집자로' : '운영자가 참여자로'} 공유 ④ 팀데스크 계정 연결이 안 됐으면 첫 글을 남긴 뒤 운영자가 --teamdesk로 연결`);
}
export function revokeCmd(name, a) {
  const T = readTeam(a.team && a.team !== true ? path.resolve(String(a.team)) : process.cwd()); if (!T) fail('팀 설정(team.yaml)이 없습니다.');
  if (!name) fail('사용법: revoke <이름> [--dry-run]', EXIT.usage);
  const me = actorRole(T); if (!['admin', 'operator'].includes(me.role)) fail('권한 회수는 운영자·관리자만 합니다.');
  const p = (T.data.people || []).find((x) => normName(x.name) === normName(name)); if (!p || p.status === 'revoked') fail(`팀 설정에 없거나 이미 회수된 사람입니다: ${name}`);
  if (p.role === 'operator' && me.role !== 'admin') fail('운영자 해제는 관리자만 합니다.');
  p.status = 'revoked'; p.revoked_by = me.name; p.revoked_at = now();
  for (const k of Object.keys(T.data.confirmers || {})) T.data.confirmers[k] = (T.data.confirmers[k] || []).filter((x) => normName(x) !== normName(p.name));
  for (const pr of T.data.projects || []) for (const k of Object.keys(pr.confirmers || {})) pr.confirmers[k] = (pr.confirmers[k] || []).filter((x) => normName(x) !== normName(p.name));
  const g = p.github ? ghOrg(T, ['-X', 'DELETE', `orgs/{org}/memberships/${p.github}`], a) : { note: 'GitHub 계정 없음' };
  if (p.role === 'operator' && me.role === 'admin') T.data.operators_confirmed = { by: me.name, at: now(), list: teamOperators(T), sha: operatorsSha(T) };
  if (a['dry-run']) info('  (시험) 팀 설정(team.yaml)은 바꾸지 않았습니다 — --dry-run 없이 다시 실행하면 반영'); else writeTeam(T); // 모의 실행은 기록도 바꾸지 않는다(2026-12-07 yooha14 초대 때 발견)
  info(`✔ ${p.name} 권한 회수 — 팀 설정(확정 권한에서도 뺌) · ${g.note}`);
  info('  남은 일: 팀데스크 공유에서 이 사람을 빼기(공유 메뉴 — 편집자는 관리자, 참여자는 운영자), 이 사람 PC의 프로젝트 사본은 GitHub 권한이 없어져 더 올릴 수 없음');
}