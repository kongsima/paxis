// P.AXIS 도구 모듈 「cmd/deploy」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { CLIENT_LATER, EXIT, LIB, STAGE_ORDER, STALE_HOURS_DEFAULT, currentConfirmed, fail, info, isStageKind, list, listBundles, listHandoffs, listVersions, now, readConfirmations, readTeam, readVersion, readYaml, seqOf, stageState, tagged, teamOperatorDrift, teamPeople, uiTokensCss, versionIntact, versionsDir, writeYamlList } from '../lib/core.mjs';
import { CONFIDENTIAL_NAMES, currentRound, runPath, walkFiles } from '../lib/shared.mjs';
import { latestHandoff } from '../lib/core.mjs';
export { DESK_STAGE, DESK_TEMPLATE_IDS, DOC_KINDS, desk, deskDocs, deskTemplates, deskWork } from '../lib/shared.mjs';
export { CONFIDENTIAL_NAMES, walkFiles };


// ---------- deploy: 고객 공유 링크(Surge 무료) ----------
// 기획안 13장: 점검을 통과해야 고객 링크가 생기고, 주소는 고객사-단계-v번호, 이전 버전은 남기고 승인 버전은 따로 보관.
// Surge 링크는 주소를 아는 누구나 연다 — 게시는 매번 사람이 확인(--yes)하고, 공개 금지 프로젝트는 막는다.
export const DEPLOY_STAGE = { '02-planning': 'planning', '03-design': 'design', '04-proposal': 'proposal', '05-dev': 'dev', '06-ops': 'ops' };
export const DEPLOY_SECRET_EXTRA = CONFIDENTIAL_NAMES.length ? new RegExp(CONFIDENTIAL_NAMES.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i') : null;
export const DEPLOY_SECRET = /대외비|영업비밀|CONFIDENTIAL|(?:password|passwd|api[_-]?key|secret)\s*[:=]\s*['"]?[^\s'"<]{4,}|sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}/i;
export const DEPLOY_TEXT = /\.(html?|css|js|mjs|json|txt|md|svg|xml|csv|ya?ml)$/i;
export const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
// 2026-12-02 설계 docs/paxis-flow-first-delivery.md 2차: 서지 게시는 프로젝트 팀원 누구나 자기 PC에서 — 개발 확정본(--stage-version)에서 올릴 파일을 바로 꺼낸다(--dir 없이).
//  기록 파일(prompt·assets·applied.yaml, checks.json, .md)은 올리지 않고, 화면 HTML이 있는 가장 얕은 폴더를 뿌리로. index.html이 없으면 메인 화면으로 넘기는 시작 페이지를 만든다
export function devDeploySource(dir, sv) {
  const m = readVersion(dir, sv); if (!m) return { err: `버전이 없습니다: ${sv}` };
  const skip = (p) => /(^|\/)(prompt|assets|applied)\.ya?ml$|(^|\/)checks\.json$|\.md$/i.test(p);
  const out = path.join(dir, 'deploys', '.src', m.id); fs.rmSync(out, { recursive: true, force: true }); const base = path.join(versionsDir(dir), m.id, 'files');
  for (const x of m.files || []) { if (skip(x.path)) continue; const to = path.join(out, x.path); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(base, x.stored), to); }
  const htmls = (m.files || []).map((x) => String(x.path).replace(/\\/g, '/')).filter((p) => /\.html?$/i.test(p) && !skip(p)).sort((p, q) => p.split('/').length - q.split('/').length || p.localeCompare(q));
  if (!htmls.length) return { err: `개발본 ${m.id}에 화면 HTML이 없습니다.` };
  const idx = htmls.find((p) => /(^|\/)index\.html?$/i.test(p)); const rel = path.posix.dirname(idx || htmls[0]); const root = rel === '.' ? out : path.join(out, rel);
  let gen = false; if (!fs.existsSync(path.join(root, 'index.html'))) { const first = fs.readdirSync(root).filter((x) => /\.html?$/i.test(x)).sort()[0];
    fs.writeFileSync(path.join(root, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0; url=${first}"><title>${first}</title></head><body><a href="${first}">${first}</a></body></html>\n`); gen = true; }
  return { root, m, gen };
}
export function deployCmd(dir, sub, arg, a) {
  const recP = path.join(dir, 'deployments.yaml');
  const D = readYaml(recP, { deployments: [] }) || { deployments: [] }; const items = D.deployments || [];
  const save = () => writeYamlList(recP, 'deployments', items, '# 고객 공유 링크 기록 — paxis deploy가 씁니다(한 줄 한 항목). 지우지 않습니다.');
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  if (sub === 'plan' || sub === 'publish') {
    const svArg = a['stage-version'] && a['stage-version'] !== true ? String(a['stage-version']) : null;
    let src = a.dir ? path.resolve(dir, String(a.dir)) : null; let genIndex = false; let svm = null;
    if (!src && svArg) { const ds = devDeploySource(dir, svArg); if (ds.err) fail(ds.err); src = ds.root; genIndex = ds.gen; svm = ds.m; }
    if (!src || !fs.existsSync(path.join(src, 'index.html'))) fail('사용법: deploy plan|publish (--stage-version <개발 확정본> | --dir <index.html이 있는 폴더> --run <RUN>) [--stage 04-proposal] [--slug 고객사] [--public-ok] [--yes]', EXIT.usage);
    const stage = String(a.stage || (svArg ? '05-dev' : '04-proposal')); if (!DEPLOY_STAGE[stage]) fail(`단계는 ${Object.keys(DEPLOY_STAGE).join(', ')} 중 하나입니다.`, EXIT.usage);
    const slug = slugify(a.slug || P.publish?.slug || P.client_slug || P.id);
    if (!slug) fail('주소에 쓸 고객사 이름이 없습니다 — --slug <영문> 또는 project.yaml publish.slug', EXIT.usage);
    const pend = items.find((x) => x.status === 'publishing' && x.stage === stage && (!svArg || x.stage_version === svArg));
    const version = a.version ? Number(a.version) : pend ? pend.version : items.filter((x) => x.stage === stage && x.domain.startsWith(`${slug}-`)).reduce((m, x) => Math.max(m, x.version), 0) + 1;
    const domain = pend && !a.version ? pend.domain : `${slug}-${DEPLOY_STAGE[stage]}-v${version}.surge.sh`;
    const errs = [], warns = [];
    if (items.some((x) => x.domain === domain && x.status !== 'retired' && x.status !== 'publishing')) errs.push(`${domain}: 이미 게시한 주소입니다 — 같은 버전을 덮어쓰지 않습니다(새 버전으로 올리세요).`);
    // 점검 통과(실행 기록의 검사)
    // 2026-11-25 팀데스크 개편: 기본 모드는 실행 기록 대신 **개발 확정본**(--stage-version stage_dev-vN — 지금 확정이고 기준 바뀜이 아니어야)으로 게시
    if (a['stage-version'] && a['stage-version'] !== true) {
      const sv = String(a['stage-version']); const c = currentConfirmed(dir, 'stage_dev'); const st = stageState(dir).stage_dev;
      if (!readVersion(dir, sv)) errs.push(`버전이 없습니다: ${sv}`);
      else if (!c || c.version !== sv) errs.push(`${sv}은(는) 지금 개발 확정본이 아닙니다${c ? `(지금 확정본 ${c.version})` : ''} — 확정한 개발본만 게시합니다.`);
      else if (st.confirmed && st.confirmed.stale) errs.push(`${sv}: 디자인 확정이 바뀌어 기준 바뀜입니다 — 다시 만들어 확정한 뒤 게시합니다.`);
    } else if (!a.run) errs.push('어떤 실행의 결과물인지 --run <RUN>으로 지정하세요(점검을 통과한 실행만 게시) — 기본 모드 프로젝트는 --stage-version <개발 확정본>.');
    else {
      const rp = runPath(dir, String(a.run));
      if (!fs.existsSync(rp)) errs.push(`실행 기록이 없습니다: ${a.run}`);
      else { const r = readYaml(rp, {}) || {}; const ch = r.checks || [];
        if (!ch.length) errs.push(`${a.run}: 검사 기록이 없습니다 — 화면(PC·모바일)·기능 흐름·토큰 이탈 검사를 run check로 남긴 뒤 게시합니다.`);
        if (ch.some((c) => c.result === 'fail')) errs.push(`${a.run}: 실패한 검사가 있습니다(${ch.filter((c) => c.result === 'fail').map((c) => c.name).join(', ')}).`);
        if (ch.some((c) => c.result === 'conditional')) warns.push(`${a.run}: 조건부 검사가 있습니다 — 고객에게 조건을 함께 알리세요.`); }
    }
    // 공개 범위
    const pol = P.publish?.public || 'ask';
    if (pol === 'forbidden') errs.push('이 프로젝트는 공개 링크 금지(project.yaml publish.public: forbidden)입니다 — 접근 제한이 있는 방식(비공개 Claude 아티팩트 공유 등)으로 보여 주세요.');
    // 파일 검사: 비밀·대외비·설정 파일
    const files = walkFiles(src); let bytes = 0; const h = crypto.createHash('sha256');
    for (const f of files.sort()) {
      const rel = path.relative(src, f).replace(/\\/g, '/'); const st = fs.statSync(f); bytes += st.size; h.update(rel); h.update(fs.readFileSync(f));
      if (/(^|\/)(\.env[^/]*|\.git|\.npmrc|id_rsa[^/]*|.*\.pem|.*\.key)$|(^|\/)\.git\//i.test(rel)) errs.push(`올리면 안 되는 파일: ${rel}`);
      if (/\.map$/i.test(rel)) warns.push(`소스 맵(${rel})이 함께 올라갑니다 — 원본 코드가 보입니다.`);
      if (DEPLOY_TEXT.test(rel) && st.size < 4 * 1024 * 1024) { const txt = fs.readFileSync(f, 'utf8'); const m = txt.match(DEPLOY_SECRET) || (DEPLOY_SECRET_EXTRA && txt.match(DEPLOY_SECRET_EXTRA)); if (m) errs.push(`${rel}: 공개하면 안 되는 내용이 보입니다(“${m[0].slice(0, 24)}…”) — 지우고 다시 점검하세요.`); }
    }
    const hash = h.digest('hex').slice(0, 16);
    // Codex F5(REV-flow-first-delivery): 같은 개발본·같은 내용을 다시 올리지 않음(이어 쓰기 중인 publishing은 제외)
    if (svArg) { const dryNow = !!a['dry-run'] || process.env.PAXIS_DEPLOY_DRY === '1'; const same = items.find((x) => x.stage_version === svArg && x.hash === hash && ['published', 'approved', ...(dryNow ? ['dry-run'] : [])].includes(x.status)); /* 시험 게시끼리도 같은 내용이면 거부 */ if (same && !a.again) errs.push(`${svArg}은(는) 이미 ${same.id}로 게시했습니다(${same.url}) — 같은 내용을 다시 올리려면 --again.`); }
    const lh = svArg ? latestHandoff(dir) : null; const rd = svArg ? currentRound(dir) : null;
    const planP = path.join(dir, 'deploys', 'plans', `${domain}.yaml`); const planBody = { domain, stage, version, hash, files: files.length, bytes, public: pol, stage_version: svArg, dev_sha256: svm ? svm.sha256 : null, handoff: lh ? { id: lh.id, sha256: lh.sha256 || null } : null, round: rd ? rd.n : null, generated_index: genIndex };
    info(`게시 계획: https://${domain}`);
    info(`  폴더 ${path.relative(dir, src).replace(/\\/g, '/') || '.'} · 파일 ${files.length}개 · ${Math.round(bytes / 1024)}KB · 지문 ${hash} · 단계 ${stage} v${version}`);
    info('  △ Surge 링크는 주소를 아는 누구나 열 수 있습니다. 이전 버전 주소도 그대로 남습니다.');
    for (const w of warns) console.log(`△ ${w}`);
    if (errs.length) { for (const e of errs) console.error(`✖ ${e}`); process.exit(EXIT.invalid); }
    if (genIndex) info('  시작 페이지(index.html)가 없어 메인 화면으로 넘기는 페이지를 만들었습니다.');
    // Codex F4: 계획을 저장하고, publish는 다시 계산한 값이 이 계획과 같을 때만 올림(점검 뒤 파일이 바뀌면 다시 plan)
    if (sub === 'plan') { fs.mkdirSync(path.dirname(planP), { recursive: true }); writeYamlList(planP, 'plan', [{ ...planBody, by: String(a.by || '') || null, at: now() }], '# 서지 게시 계획 — paxis deploy plan이 씀. publish는 이 계획과 같은 내용만 올림'); info(`✔ 게시할 수 있습니다 — 계획 저장 ${path.relative(dir, planP).replace(/\\/g, '/')}. 주소·공개 범위를 확인한 뒤 deploy publish … --yes`); return; }
    { let pl = null; try { pl = (readYaml(planP, null) || {}).plan; pl = Array.isArray(pl) ? pl[0] : pl; } catch { pl = null; }
      if (!pl) fail(`게시 계획이 없습니다 — 먼저 deploy plan으로 점검해 주세요(${domain}).`, EXIT.needMode);
      const diff = ['hash', 'stage_version', 'public', 'stage'].filter((k) => String(pl[k] ?? '') !== String(planBody[k] ?? '')); if (diff.length) fail(`점검한 계획과 지금 내용이 다릅니다(${diff.join(', ')}) — deploy plan부터 다시 해 주세요.`, EXIT.needMode); }
    if (!a.yes) fail('외부 공개 게시입니다. 실행자(사람)의 확인을 받은 뒤 --yes를 붙이세요.', EXIT.needMode);
    if (pol !== 'allowed' && !a['public-ok']) fail('이 프로젝트는 공개 링크 허용이 정해지지 않았습니다(project.yaml publish.public). 담당자 확인 후 --public-ok를 붙이세요.', EXIT.needMode);
    // Codex F5: 프로젝트별 게시 잠금(20분) — 두 사람이 동시에 올리지 않게
    const lockP = path.join(dir, 'deploys', '.publish.lock'); fs.mkdirSync(path.join(dir, 'deploys'), { recursive: true });
    try { const lk = JSON.parse(fs.readFileSync(lockP, 'utf8')); if (Date.now() - Date.parse(lk.at) < 20 * 60 * 1000) fail(`다른 게시가 진행 중입니다(${lk.by || '누군가'} · ${lk.at}) — 끝난 뒤 다시 해 주세요.`, EXIT.needMode); } catch (e) { if (e && e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e; }
    fs.writeFileSync(lockP, JSON.stringify({ pid: process.pid, by: String(a.by || ''), at: now() })); process.once('exit', () => { try { fs.rmSync(lockP, { force: true }); } catch { /* 무시 */ } });
    const snap = path.join('deploys', domain); fs.rmSync(path.join(dir, snap), { recursive: true, force: true }); fs.cpSync(src, path.join(dir, snap), { recursive: true });
    const dry = !!a['dry-run'] || process.env.PAXIS_DEPLOY_DRY === '1';
    // 올리기 전에 publishing으로 먼저 적음 — Surge 성공 뒤 기록 전에 끊겨도 다음 publish가 같은 주소로 이어 씀(새 번호를 만들지 않음)
    let rec = pend && pend.domain === domain ? pend : null; const isNew = !rec;
    if (!rec) { rec = { id: tagged(`DEP-${String(items.reduce((m, x) => Math.max(m, seqOf(x.id)), 0) + 1).padStart(3, '0')}`), stage, version, domain, url: `https://${domain}` }; items.push(rec); }
    Object.assign(rec, { ...(a.run ? { run: String(a.run) } : {}), ...(svArg ? { stage_version: svArg, dev_sha256: planBody.dev_sha256, handoff: planBody.handoff, round: planBody.round } : {}), dir: path.relative(dir, src).replace(/\\/g, '/') || '.', snapshot: snap.replace(/\\/g, '/'), files: files.length, bytes, hash, at: now(), ...(a.by ? { by: String(a.by) } : {}), status: 'publishing' }); save();
    if (!dry) {
      const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['--yes', 'surge', path.join(dir, snap), domain], { stdio: 'inherit', shell: process.platform === 'win32', timeout: 10 * 60 * 1000 });
      if (r.status !== 0) { if (isNew) { items.splice(items.indexOf(rec), 1); save(); } fs.rmSync(path.join(dir, snap), { recursive: true, force: true }); fail('Surge 게시에 실패했습니다. 처음이면 무료 계정으로 로그인(npx surge login)하거나 SURGE_TOKEN 환경 변수를 설정하세요.'); }
    }
    rec.status = dry ? 'dry-run' : 'published'; const id = rec.id; save();
    info(`✔ ${id} ${dry ? '(시험 — 실제로 올리지 않음)' : '게시'}: https://${domain} — 보관 ${snap.replace(/\\/g, '/')}`);
    info(svArg ? '  다음: 다음 동기화가 팀데스크 개발 칸에 이 주소를 보입니다. 고객 컨펌은 P.AXIS 밖에서 받고, 고칠 것은 팀데스크 「2차 작업 시작」에 붙여 넣습니다.' : `  다음: run output ${a.run} --kind deploy --locator https://${domain} 로 결과물에 등록하고, 고객 확인 뒤 deploy approve ${id} --by <승인자>`);
    return;
  }
  const find = () => { const x = items.find((i) => i.id === arg || i.domain === arg); if (!x) fail(`게시 기록이 없습니다: ${arg}`); return x; };
  if (sub === 'approve') {
    if (!arg || !a.by) fail('사용법: deploy approve <DEP-번호> --by <승인자>', EXIT.usage);
    const x = find(); if (x.status === 'retired') fail(`${x.id}: 내린 링크입니다.`);
    const copy = path.join('deploys', 'approved', x.domain);
    if (x.snapshot && fs.existsSync(path.join(dir, x.snapshot))) fs.cpSync(path.join(dir, x.snapshot), path.join(dir, copy), { recursive: true });
    Object.assign(x, { status: 'approved', approved_by: String(a.by), approved_at: now(), approved_copy: copy.replace(/\\/g, '/') }); save();
    info(`✔ ${x.id} 승인 버전으로 표시: ${x.url} — 따로 보관 ${copy.replace(/\\/g, '/')}`); return;
  }
  if (sub === 'retire') {
    if (!arg) fail('사용법: deploy retire <DEP-번호> --yes', EXIT.usage);
    const x = find(); if (!a.yes) fail(`${x.url}을(를) 내립니다. 확인 후 --yes를 붙이세요.`, EXIT.needMode);
    if (x.status === 'approved' && !a.force) fail(`${x.id}: 승인된 버전입니다(내리려면 --force).`);
    if (x.status !== 'dry-run' && !(a['dry-run'] || process.env.PAXIS_DEPLOY_DRY === '1')) { const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['--yes', 'surge', 'teardown', x.domain], { stdio: 'inherit', shell: process.platform === 'win32' }); if (r.status !== 0) fail('Surge에서 내리지 못했습니다.'); }
    Object.assign(x, { status: 'retired', retired_at: now() }); save(); info(`✔ ${x.id} 내림: ${x.domain} (기록과 보관본은 남김)`); return;
  }
  if (sub === 'list' || !sub) {
    if (!items.length) { info('게시 기록이 없습니다.'); return; }
    const KO = { published: '게시', 'dry-run': '시험', approved: '승인 버전', retired: '내림', publishing: '올리는 중(끊김 — publish로 이어 씀)' };
    for (const x of items) info(`${x.id}  ${KO[x.status]}  ${x.url}  (${x.stage} v${x.version} · ${x.stage_version || x.run || '-'} · ${String(x.at || '').slice(0, 10)})`);
    return;
  }
  fail('사용법: deploy plan|publish|approve|retire|list', EXIT.usage);
}
