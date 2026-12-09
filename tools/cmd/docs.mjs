// P.AXIS 도구 모듈 「cmd/docs」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { EXIT, LIB, REF_ROLE_KO, STAGES, WANT_STATUS_KO, fail, fileHash, info, load, now, readYaml, sha256, uiTokensCss, wantOf } from '../lib/core.mjs';
import { DIGEST_HEAD, digestFile, digestSkeleton, digestTargets, loadDigests, digestStyleNotes } from '../lib/process-digest.mjs';
import { CONFIDENTIAL_NAMES, clientScrubber, internalNamesOf } from '../lib/shared.mjs';
import { INTERNAL_MARK, makeTrail, allInstructions, history, prompts, publishing, report, reqVerifyState, scrubIds } from '../lib/shared.mjs';
export { DELIVER_TEXT, ID_RE_SRC, ID_WORD, deliveryLeaks, escRe, personNames, scrubFileText } from '../lib/shared.mjs';
export { INTERNAL_MARK, publishing, scrubIds };


// ---------- 프로젝트 종합 보고서 ----------
// 기록(실행·승인·검증·수정 요청·지시·결정)으로 보고서 HTML을 만든다. --audience client는 승인된 정보만(지시 원문·결정·사람 이름 제외).
// ---------- 발표 자료(/pt) ----------
// 기록 요약(reportData — 보고서와 같은 숫자)으로 PULIP 발표 템플릿(templates/pt)을 채운다. 대상마다 내용·순서가 다르고 디자인 체계는 같다.
// 근거 목록(<out>.sources.json)은 발표 묶음 바깥에 둔다 — 고객에게 보내는 묶음에 내부 기록 번호가 섞이지 않게.
export const PT_ART = [
  [/^requirements\.yaml$/, '요구사항 목록'], [/^01-rfp\/analysis\.md$/, '요청 분석 문서'], [/^screens\.yaml$/, '화면 목록(IA)'],
  [/^02-planning\/functional-spec\.md$/, '기능 정의서'], [/^02-planning\/architecture\.md$/, '구조 검토서'], [/^02-planning\/.+\.md$/, '기획 문서'],
  [/^03-design\/(SCR-\d+)[^/]*\.html$/, (m) => `화면 시안 ${m[1]}`], [/^tokens\/[^/]+\.tokens\.json$/, '디자인 기준값'], [/^03-design\/components\.yaml$/, '컴포넌트 목록'],
  [/^03-design\/styleguide\.html$/, '디자인 스타일 가이드'], [/^03-design\/exports\/.+\.(png|jpe?g|pdf)$/, '시안 내보내기본'], [/^04-proposal\/review-(\d+)\/index\.html$/, (m) => `고객 리뷰 묶음 ${Number(m[1])}차`],
  [/^04-proposal\/review-\d+\/feedback\.md$/, '고객 의견 정리'], [/^05-dev\/site\/index\.html$/, '구현 화면'], [/^05-dev\/evidence\/.+\.(png|jpe?g)$/, '화면 확인 캡처'],
  [/^05-dev\/evidence\/.+\.txt$/, '자동 검사 결과'], [/^05-dev\/verification-report\.md$/, '검증 리포트'], [/^06-ops\/operation-guide\.md$/, '운영 가이드'],
  [/^06-ops\/handover\.md$/, '인수인계서'], [/^06-ops\/training-record\.md$/, '교육 기록'], [/^06-ops\/delivery-(\d+)\/manifest\.yaml$/, (m) => `납품 묶음 ${Number(m[1])}차`],
];
export const PT_SKIP = /^(project\.yaml|verification\.yaml|tokens\/exceptions\.yaml)$|\.css$|\/manifest\.yaml$|^04-proposal\/review-\d+\/(?!index\.html|feedback\.md)|^06-ops\/delivery-\d+\/(?!manifest\.yaml)|^05-dev\/tests\//;
export function ptArtName(loc) {
  const l = String(loc).replace(/\\/g, '/');
  if (/^06-ops\/delivery-\d+\/manifest\.yaml$/.test(l)) { const m = l.match(/delivery-(\d+)/); return `납품 묶음 ${Number(m[1])}차`; }
  if (PT_SKIP.test(l)) return null;
  for (const [re, name] of PT_ART) { const m = l.match(re); if (m) return typeof name === 'function' ? name(m) : name; }
  return path.basename(l);
}
export const PT_TYPE = { feature: '기능', content: '콘텐츠', design: '디자인', delivery: '납품', operation: '운영', nonfunctional: '비기능', security: '보안', accessibility: '접근성', integration: '연동', data: '데이터' };
export const ptCut = (s, n = 90) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// 읽는 보고서 — 완료 보고서(doc completion). 발표와 같은 기록·토큰·회사 표기, 정보 밀도는 보고서용.
// 예시 프로젝트 꺼내기(초기 상태에서 네 가지 자료를 확인) — 가상 프로젝트, 모든 결과물에 "예시" 표시(project.yaml publishing.example)
export async function exampleCmd(a) {
  const out = a.out && a.out !== true ? path.resolve(String(a.out)) : null;
  if (!out) fail('사용법: example --out <새 폴더> [--build [--pdf] [--pptx]]', EXIT.usage);
  if (fs.existsSync(out) && fs.readdirSync(out).length) fail(`비어 있지 않은 폴더입니다: ${out}`);
  const src = path.join(LIB, 'examples', 'sample-project'); if (!fs.existsSync(src)) fail('라이브러리에 예시 프로젝트가 없습니다(examples/sample-project).');
  fs.cpSync(src, out, { recursive: true });
  info(`✔ 예시 프로젝트(가상) → ${out}`);
  if (!a.build) { info('  다음: --project 로 이 폴더를 지정해 pt --audience overview | doc completion | pt --audience process [--client] | pt --audience client --focus proposal'); return; }
  const ex = { pdf: a.pdf, pptx: a.pptx };
  await ptCmd(out, { ...ex, audience: 'overview' });
  await docCmd(out, 'completion', { pdf: a.pdf });
  await ptCmd(out, { ...ex, audience: 'process' });
  await ptCmd(out, { ...ex, audience: 'process', client: true });
  await ptCmd(out, { ...ex, audience: 'client', focus: 'proposal' });
  info(`✔ 네 가지 자료(발표 자료·완료 보고서·디자인 도출 과정 내부/고객·고객 제안 발표) → ${path.join(out, 'reports')} · ${path.join(out, '04-proposal')}`);
}
// 기획 문서 도구(2026-12-04 설계안 2차 4장): doc plan make|asset|templates|screens|list — 제안서·IA·와이어프레임·화면설계서·스토리보드·착수보고서
const PLAN_USAGE = '사용법: doc plan make --kind proposal|ia|wire|spec|story|kickoff --content content.json [--template basic] [--queue <대기열 id>] [--plan stage_plan-vN] [--screens-draft 화면목록.json] [--by 이름]\n  | doc plan asset <doc_종류-vN> --asset <자산 id> | doc plan templates | doc plan screens [--plan stage_plan-vN] | doc plan list';
// 밖에서 가져온 기획 문서(2026-12-09 REV-extdocs-20261209): doc ext read <doc_종류-vN> --file 후보.json [--snapshot 사본] | --fail "이유" · doc ext asset <doc_종류-vN> --asset <id>(Figma 사본) · doc ext retry <doc_종류-vN> · doc ext list
const EXT_USAGE = '사용법: doc ext read <doc_종류-vN> --file 반영후보.json [--snapshot Figma사본.png|pdf] | doc ext read <doc_종류-vN> --fail "읽지 못한 이유" | doc ext asset <doc_종류-vN> --asset <자산 id> | doc ext retry <doc_종류-vN> | doc ext list';
async function extDocCmd(dir, op, id, a) {
  const xd = await import(pathToFileURL(path.join(LIB, 'tools', 'lib', 'extdocs.mjs')).href); const pd = await import(pathToFileURL(path.join(LIB, 'tools', 'lib', 'plandocs.mjs')).href);
  const opt = (k) => (a[k] && a[k] !== true ? String(a[k]) : null);
  if (op === 'list') { const ds = pd.listPlanDocs(dir).filter(xd.isExt); if (a.json) { console.log(JSON.stringify(ds, null, 2)); return; } if (!ds.length) { info('밖에서 가져온 기획 문서가 없습니다.'); return; } for (const d of ds) info(`${d.id}  ${d.title}  ${d.source.type === 'figma' ? 'Figma' : d.source.name}  읽기 ${d.read?.status || '-'}${(d.adopted || []).length ? `  채택 → ${d.adopted.map((x) => x.version).join(', ')}` : ''}`); return; }
  if (!id) fail(EXT_USAGE, EXIT.usage);
  try {
    if (op === 'read') { if (!opt('fail') && !opt('file')) fail(EXT_USAGE, EXIT.usage); const r = xd.setExtRead(dir, id, { file: opt('file') ? path.resolve(opt('file')) : null, fail: opt('fail'), snapshot: opt('snapshot') ? path.resolve(opt('snapshot')) : null, by: opt('by') || '담당자 PC' });
      if (r.read.status === 'failed') { info(`✔ ${r.id} 읽기 실패로 남김 — 등록만 두고 반영은 보류합니다(${r.read.reason})`); return; }
      info(`✔ ${r.id} 반영 후보 — 글 칸 ${r.read.fields} · 화면 ${r.read.screens} · 장면 ${r.read.scenes}${r.read.issues ? ` · 확인 필요 ${r.read.issues}건` : ''}${r.snapshot ? ` · Figma 사본 고정(${r.snapshot.sha256.slice(0, 12)})` : ''}`);
      for (const x of r.readData.issues) info(`  확인 필요: ${x}`); return; }
    if (op === 'asset') { const r = xd.setExtSnapshotAsset(dir, id, opt('asset')); info(`✔ ${r.id} Figma 사본 자산 기록 — ${r.snapshot.asset}`); return; }
    if (op === 'retry') { const r = xd.retryExtRead(dir, id); info(r.unchanged ? `${r.id}은(는) 읽기 실패 상태가 아닙니다.` : `✔ ${r.id} 다시 읽기 — 다음 동기화의 읽기 목록에 나옵니다.`); return; }
  } catch (e) { fail(e.message); }
  fail(EXT_USAGE, EXIT.usage);
}
async function planDocCmd(dir, op, id, a) {
  const pd = await import(pathToFileURL(path.join(LIB, 'tools', 'lib', 'plandocs.mjs')).href);
  const opt = (k) => (a[k] && a[k] !== true ? String(a[k]) : null);
  if (op === 'templates') { const ts = pd.listDocTemplates(); if (a.json) { console.log(JSON.stringify(ts.map(({ dir: _d, ...t }) => t), null, 2)); return; } for (const t of ts) info(`${t.errors.length ? '✖' : '✔'} ${t.id} ${t.version || '-'} — ${t.name} (${t.kinds.join(', ')})${t.errors.length ? `\n    ${t.errors.join('\n    ')}` : ''}`); return; }
  if (op === 'screens') { const s = pd.sharedScreens(dir, { plan: opt('plan') }); if (a.json) { console.log(JSON.stringify(s, null, 2)); return; } if (!s) { info('같은 화면 목록이 없습니다 — 기획 버전도, 화면 목록 초안(work/docs/screens-draft-v<n>.json)도 없습니다.'); return; } info(`같은 화면 목록: ${s.from === 'plan' ? `기획 ${s.plan.version}` : s.draft} — ${s.screens.length}개`); for (const x of s.screens) info(`  ${x.id}  ${x.name}`); return; }
  if (op === 'list') { const ds = pd.listPlanDocs(dir); if (a.json) { console.log(JSON.stringify(ds, null, 2)); return; } if (!ds.length) { info('만든 기획 문서가 없습니다.'); return; } for (const d of ds) info(`${d.id}  ${d.title}  템플릿 ${d.template.id} ${d.template.version}  ${d.basis.plan?.version || d.basis.screens_from}${d.asset ? '  올림' : '  올리기 전'}`); return; }
  if (op === 'asset') { let mf; try { mf = pd.setDocAsset(dir, id, opt('asset')); } catch (e) { fail(e.message); } info(`✔ ${mf.id} 자산 기록 — ${mf.asset}`); return; }
  if (op !== 'make') fail(PLAN_USAGE, EXIT.usage);
  const kind = opt('kind'); const content = opt('content'); if (!kind || !content) fail(PLAN_USAGE, EXIT.usage);
  // 대기열 요청이면 접수 때 동기화가 매긴 번호·템플릿·기준 기획을 그대로 씀(다른 값으로 만들지 않음)
  let qd = null; const qid = opt('queue');
  if (qid) { const qf = path.join(dir, 'queue', `${qid.replace(/[^A-Za-z0-9_~-]/g, '_').slice(0, 140)}.yaml`); const q = readYaml(qf, null); if (!q) fail(`대기열에 없습니다: ${qid}`);
    if (pd.kindOfJob(q.job) !== kind) fail(`대기열 요청은 ${pd.DOC_JOBS[q.job] || q.job}입니다 — --kind ${pd.kindOfJob(q.job) || '?'}로 만드세요.`); if (q.status !== 'running') fail(`만드는 중인 요청이 아닙니다(${q.status}) — 먼저 queue take ${qid}`); qd = q.doc || {};
    if (opt('template') && qd.template && opt('template') !== qd.template) fail(`요청 때 고른 템플릿은 ${qd.template}입니다.`);
    // 이 번호 문서가 이미 있으면 새로 만들지 않음 — 이 요청 것이거나 다시 시도가 이어받은 원래 요청 것이면 올리기·완료를 이어 감(Codex 검토 F2)
    const ex = qd.no ? pd.readPlanDoc(dir, `doc_${kind}-v${qd.no}`) : null;
    if (ex) { let mf; try { const own = ex.queue === qid ? { ids: [] } : pd.retryOwners(dir, q); if (own.why) throw new Error(own.why); mf = pd.adoptPlanDoc(dir, ex.id, qid, own.ids); } catch (e) { fail(e.message); }
      info(`✔ ${mf.id}은(는) 이미 만들어져 있습니다${mf.retry_from ? `(원래 요청 ${mf.retry_from}에서 이어받음)` : ''} — 새로 만들지 않습니다.`);
      info(mf.asset ? `  다음: queue done ${qid} --version ${mf.id}` : `  다음: 팀데스크 자산 보관함에 ${mf.kind}.html을(를) .html.txt로 올리고 → doc plan asset ${mf.id} --asset <id> → queue done ${qid} --version ${mf.id}`); return; } }
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {}; const PUB = publishing(dir);
  let r; try { r = pd.makePlanDoc(dir, { kind, content: path.resolve(content), template: opt('template') || qd?.template || 'basic', templateVersion: qd?.template_version || null, no: qd?.no || null, plan: opt('plan') || (qd?.plan && qd.plan !== 'none' ? qd.plan : null), lockPlan: qd?.plan || null, screensDraft: opt('screens-draft') ? path.resolve(opt('screens-draft')) : null, queue: qid, by: opt('by') || qd?.by || null, brand: PUB.brand, client: P.client && P.client !== '미정' ? P.client : '', scrub: scrubIds }); } catch (e) { fail(e.message); }
  info(`✔ ${r.id} — ${r.title} (${r.sections}절, 템플릿 ${r.template.id} ${r.template.version}, ${r.basis.screens_from === 'plan' ? `기획 ${r.basis.plan.version}` : r.basis.screens_from})`);
  info(`  HTML: ${r.html}`);
  info(`  다음: 팀데스크 자산 보관함에 ${path.basename(r.html)}을(를) .html.txt로 올리고 → doc plan asset ${r.id} --asset <id>${qid ? ` → queue done ${qid} --version ${r.id}` : ''}`);
}
// 과정 문서·발표 보고서(2026-12-04): doc report add|asset|list — 작업 PC가 만든 HTML을 팀데스크에서 보이게(자산 기록)
const REPORT_USAGE = '사용법: doc report add --file <html> --kind process|deck [--audience internal|client] [--title 제목] [--queue <대기열 id>] [--by 이름]\n  | doc report asset <rpt_종류-대상-vN> --asset <자산 id> | doc report list [--json]';
async function rptDocCmd(dir, op, id, a) {
  const pd = await import(pathToFileURL(path.join(LIB, 'tools', 'lib', 'plandocs.mjs')).href);
  const opt = (k) => (a[k] && a[k] !== true ? String(a[k]) : null);
  if (op === 'list') { const rs = pd.listReports(dir); if (a.json) { console.log(JSON.stringify(rs, null, 2)); return; } if (!rs.length) { info('기록한 보고서가 없습니다.'); return; } for (const r of rs) info(`${r.id}  ${r.title}  ${r.asset ? '올림' : '올리기 전'}`); return; }
  if (op === 'asset') { let mf; try { mf = pd.setReportAsset(dir, id, opt('asset')); } catch (e) { fail(e.message); } info(`✔ ${mf.id} 자산 기록 — ${mf.asset} (다음 동기화부터 팀데스크 산출물·기록에 보임)`); return; }
  if (op !== 'add' || !opt('file') || !opt('kind')) fail(REPORT_USAGE, EXIT.usage);
  let mf; try { mf = pd.addReport(dir, { file: path.resolve(opt('file')), kind: opt('kind'), audience: opt('audience') || 'internal', title: opt('title'), queue: opt('queue'), by: opt('by') }); } catch (e) { fail(e.message); }
  const h = path.join(dir, 'work', 'reports', mf.id.replace(/^rpt_/, ''), 'report.html');
  info(mf.existed ? `✔ 같은 내용이 이미 ${mf.id}로 기록돼 있습니다 — 새 번호를 만들지 않습니다.` : `✔ ${mf.id} — ${mf.title}`);
  info(mf.asset ? '  이미 올렸습니다.' : `  다음: ${h}을(를) .html.txt로 복사해 팀데스크 자산 보관함에 올리고 → doc report asset ${mf.id} --asset <id>`);
}
export async function docCmd(dir, sub, a) {
  if (sub === 'plan') return planDocCmd(dir, a._[2], a._[3], a);
  if (sub === 'ext') return extDocCmd(dir, a._[2], a._[3], a);
  if (sub === 'report') return rptDocCmd(dir, a._[2], a._[3], a);
  if (sub !== 'completion') fail('사용법: doc completion [--out 폴더] [--pdf] [--example 표시] | doc plan …(기획 문서 — doc plan 으로 도움말)', EXIT.usage);
  const { data: D, S, P, approved, reqs, verifiedIds, ins } = reportData(dir, 'client');
  const pub = await import(pathToFileURL(path.join(LIB, 'tools', 'publish.mjs')).href);
  const dp = await import(pathToFileURL(path.join(LIB, 'tools', 'docpage.mjs')).href);
  const PUB = publishing(dir); const today = new Date().toLocaleDateString('sv-SE');
  const exampleTag = a.example ? (a.example === true ? '검증용 예시' : String(a.example)) : PUB.example ? String(PUB.example) : null;
  const ctx = { dir, S, P, D, approved, reqs, verifiedIds, ins, V: (readYaml(path.join(dir, 'verification.yaml'), { evidence: [] }) || {}).evidence || [], readYaml, today, claims: PUB.plans?.claims_need_evidence || [], reports: PUB.reports || {}, wantOf };
  let builtDoc; try { builtDoc = pub.buildCompletion(ctx); } catch (e) { fail(e.message); }
  const { doc, sources } = builtDoc; for (const w of builtDoc.warnings || []) info(`⚠ ${w}`);
  if (a['draft-plan']) writePlanDraft(dir, 'completion', builtDoc.planDraft());
  const outDir = path.resolve(dir, a.out && a.out !== true ? String(a.out) : 'reports/doc-completion');
  // 임시 폴더(같은 이름)에 만들고 검사 → 통과할 때만 옮긴다(막히면 파일을 남기지 않음). 자유 문장 속 내부 번호는 먼저 걷어낸다
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-doc-')); const tmpDir = path.join(tmpRoot, path.basename(outDir));
  const bail = (msg) => { fs.rmSync(tmpRoot, { recursive: true, force: true }); fail(msg); };
  let r; try { r = dp.writeDoc(LIB, tmpDir, scrubDeep({ ...doc, brand: PUB.brand, headerSmall: `${D.project.client}\n완료 보고서`, scope: '고객 제출용', exampleTag, foot: `${doc.foot}${exampleTag ? ` · ${exampleTag}` : ''}` })); } catch (e) { bail(`완료 보고서를 만들지 못했습니다: ${e.message}`); }
  const html = fs.readFileSync(r.file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const nameLeak = (builtDoc.names || []).filter((n) => html.includes(n)); if (nameLeak.length) bail(`완료 보고서에 사람 이름(${nameLeak.join(', ')})이 남았습니다 — 고객 제출용에서는 역할로 씁니다. 파일은 남기지 않았습니다.`);
  const bad = html.match(INTERNAL_MARK); if (bad) bail(`완료 보고서에 내부 표기(${bad[0]})가 남았습니다(자동 정리 뒤에도) — 고객 제출용에서 빼야 합니다. 파일은 남기지 않았습니다.\n  위치: …${markContext(html, bad.index)}…`);
  let pdf = null; if (a.pdf) { try { pdf = dp.exportDocPdf(tmpDir); } catch (e) { bail(`PDF 실패: ${e.message}`); } }
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(path.dirname(outDir), { recursive: true }); fs.cpSync(tmpDir, outDir, { recursive: true }); fs.rmSync(tmpRoot, { recursive: true, force: true });
  const at = (p) => path.join(outDir, path.relative(tmpDir, p)); r = { ...r, file: at(r.file) }; if (pdf) pdf = at(pdf);
  const out = { generated_at: now(), kind: 'completion', project: { id: P.id || null, name: P.name, client: P.client }, sections: r.sections, ...sources, doc: path.relative(dir, r.file).replace(/\\/g, '/'), doc_sha256: sha256(fs.readFileSync(r.file)), exports: pdf ? [{ kind: 'pdf', file: path.relative(dir, pdf).replace(/\\/g, '/'), sha256: sha256(fs.readFileSync(pdf)) }] : [] };
  fs.writeFileSync(`${outDir}.sources.json`, JSON.stringify(out, null, 2), 'utf8');
  info(`✔ 완료 보고서: ${r.sections}절 → ${path.relative(dir, r.file)}${pdf ? ` · PDF ${path.relative(dir, pdf)}` : ''} · 근거 목록 ${path.relative(dir, outDir)}.sources.json`);
}
// 과정 발표 정리본(2026-12-04): pt digest init — 단계마다 뼈대(기준 버전·지문·쓸 수 있는 출처)를 만들고, Claude가 정제해 채운 뒤 pt digest check
function ptDigest(dir, a) {
  const op = a._[2]; const ts = digestTargets(dir);
  if (!ts.length) fail('단계 버전(기획·디자인·개발)이 없습니다 — 정리할 과정이 없습니다.');
  if (op === 'init') {
    // 보고서 요청에 실려 온 보드 카드(2026-12-07 보고서 정리 설계안 2차 — Codex F2): --queue <id>, 없으면 가장 최근 보고서 요청의 카드
    const qd = path.join(dir, 'queue'); const qs = fs.existsSync(qd) ? fs.readdirSync(qd).filter((x) => x.endsWith('.yaml')).map((x) => readYaml(path.join(qd, x), null)).filter((q) => q && q.id) : [];
    const want = a.queue && a.queue !== true ? qs.find((q) => q.id === String(a.queue)) : qs.filter((q) => ['process_doc', 'process_deck'].includes(q.job) && Array.isArray(q.cards) && q.cards.length).sort((x, y) => String(y.at || '').localeCompare(String(x.at || '')))[0];
    if (a.queue && a.queue !== true && !want) fail(`대기열 요청 ${a.queue}을(를) 찾지 못했습니다.`);
    const cards = (want && Array.isArray(want.cards)) ? want.cards : [];
    if (cards.length) info(`ℹ 보드 카드 ${cards.length}개를 출처로 씁니다(${want.id}, ${String(want.cards_at || want.at || '').slice(0, 16)}) — 글에서는 card:<id>로 가리킵니다.`);
    for (const t of ts) { const f = digestFile(dir, t.stage);
      if (fs.existsSync(f) && !a.force) { info(`  - ${t.label}: 이미 있음(process/digest-${t.stage}.yaml) — 덮으려면 --force`); continue; }
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${DIGEST_HEAD}\n${YAML.stringify(digestSkeleton(dir, t, cards), { lineWidth: 0 })}`, 'utf8');
      info(`✔ ${t.label} 정리본 뼈대 → process/digest-${t.stage}.yaml (기준 ${t.version.id}${t.confirm ? ' · 확정' : ' · 확정 전 마지막'})`); }
    info('  다음: sources를 읽고 칸(결과·결정·제작·규칙·남은 일·프롬프트)을 쉬운 표준어로 정제해 채움(templates/doc/writing-style.md) → node PAXIS pt digest check'); return;
  }
  if (op !== 'check') fail('사용법: pt digest init [--force] | pt digest check', EXIT.usage);
  const scrub = clientScrubber(internalNamesOf(dir), CONFIDENTIAL_NAMES); let bad = 0;
  for (const [who, sc] of [['내부용', null], ['고객용', scrub]]) for (const r of loadDigests(dir, { scrub: sc })) {
    if (who === '고객용' && !r.d) continue;
    if (r.errors.length) { bad += r.errors.length; console.error(`✖ ${r.t.label}(${who}) — ${r.errors.length}건`); for (const e of r.errors) console.error(`   · ${e}`); }
    else info(`✔ ${r.t.label}(${who}) 정리본 통과 — 기준 ${r.t.version.id}`);
    if (who === '내부용' && r.d) { const notes = digestStyleNotes(r.d); if (notes.length) { info(`  ℹ 문체 알림 ${notes.length}건(막지 않음 — 고치면 더 읽기 쉬움):`); for (const n of notes.slice(0, 12)) info(`    · ${n}`); } }
  }
  if (bad) process.exitCode = 1;
}
export async function ptCmd(dir, a) {
  if (a._ && a._[1] === 'digest') return ptDigest(dir, a);
  const audience = String(a.audience || '');
  if (!['client', 'internal', 'sales', 'overview', 'process'].includes(audience)) fail('사용법: pt --audience client|internal|sales|overview|process [--focus proposal|progress(client)] [--client(process 고객 공유용)] [--out 폴더] [--brand 이름] [--example 표시] [--pdf] [--pptx]', EXIT.usage);
  const proposal = audience === 'client' && a.focus === 'proposal'; const processClient = audience === 'process' && !!a.client;
  const clientSafe = !(audience === 'internal' || (audience === 'process' && !processClient)); // 고객·외부에 보이는 발표
  const { data: D, S, P, CS, sales, named, approved, reqs, verifiedIds, ins } = reportData(dir, audience === 'overview' || processClient ? 'client' : audience === 'process' ? 'internal' : audience);
  const { writeDeck, exportDeck, chunk, STAGE_ICON } = await import(pathToFileURL(path.join(LIB, 'tools', 'ptdeck.mjs')).href);
  const PUB = publishing(dir); const brandCfg = a.brand && a.brand !== true ? { wordmark: String(a.brand) } : PUB.brand; // 회사 표기: P.AXIS │ by PULIP(팍스지오 사이트 방식)
  const brand = `${brandCfg.wordmark || 'P.AXIS'}${brandCfg.by ? ` by ${brandCfg.by}` : ''}`;
  const exampleTag = a.example ? (a.example === true ? '검증용 예시' : String(a.example)) : PUB.example ? String(PUB.example) : null; // 예시 자료로 만든 발표 표시(상단 띠·모든 장 꼬리말)
  const today = new Date().toLocaleDateString('sv-SE');
  const projName = D.project.name; const client = D.project.client;
  const sources = { generated_at: now(), audience, project: sales && !named ? D.project : { id: P.id || null, name: P.name, client: P.client }, report_generated: D.generated, approvals: [], requirements: { file: 'requirements.yaml', sha256: fs.existsSync(path.join(dir, 'requirements.yaml')) ? sha256(fs.readFileSync(path.join(dir, 'requirements.yaml'))) : null, count: reqs.length }, slides: [] };
  // 단계별 승인 산출물(가장 최근 승인) — 고객용 이름표, 근거는 sources에
  const stageArts = {};
  for (const st of D.stages) {
    const ap = approved.filter((x) => x.stage === st.stage).sort((x, y) => String(y.approved_at).localeCompare(String(x.approved_at)))[0];
    if (!ap) { stageArts[st.stage] = []; continue; }
    sources.approvals.push({ id: ap.approval_id, stage: ap.stage, approved_at: ap.approved_at, artifacts: (ap.artifacts || []).map((x) => ({ locator: x.locator, sha256: x.sha256 || null })) });
    const names = []; for (const x of ap.artifacts || []) { const n = ptArtName(x.locator); if (n && !names.includes(n)) names.push(n); }
    stageArts[st.stage] = names;
  }
  const slides = []; const add = (s, src) => { slides.push(s); sources.slides.push({ n: slides.length, type: s.type, label: s.label, sources: src || [] }); };
  const stageName = (st) => st.label.replace(/^\d+\s*/, '');
  const nApproved = D.stages.filter((x) => x.approval).length;
  const nextStage = D.stages.find((x) => !x.approval);
  const crDecided = (D.cr.items || []).filter((c) => c.decision && c.decision !== '결정 전');
  const openQs = (S.requirements.questions || []).filter((q) => !q.answer);
  const conds = D.stages.filter((x) => x.approval && ((x.approval.conditions || []).length || (x.approval.open_checks || []).length));
  const internal = audience === 'internal';
  const stepOf = (st, who) => ({ icon: STAGE_ICON[st.stage], small: st.approval ? `승인 ${st.approval.approved_at}${who && st.approval.approver ? ` · ${st.approval.approver}` : ''}` : nextStage && nextStage.stage === st.stage ? '진행 중' : '진행 전', title: stageName(st), text: (stageArts[st.stage] || []).slice(0, 3).join(' · ') || (st.approval ? '' : '승인 기록 없음'), wait: !st.approval });
  const sectionTitles = [];
  const section = (title, sub) => { sectionTitles.push({ title, sub }); return { type: 'section', num: String(sectionTitles.length).padStart(2, '0'), title, sub, label: title }; };
  // 네 가지 자료 중 발표 셋(일반 발표·디자인 도출 과정·고객 제안)은 tools/publish.mjs가 같은 기록으로 구성
  let built = null;
  if (['overview', 'process'].includes(audience) || proposal) {
    const pub = await import(pathToFileURL(path.join(LIB, 'tools', 'publish.mjs')).href);
    const ctx = { dir, S, P, D, approved, reqs, verifiedIds, ins, V: (readYaml(path.join(dir, 'verification.yaml'), { evidence: [] }) || {}).evidence || [], readYaml, chunk, STAGE_ICON, wantOf, WANT_STATUS_KO, REF_ROLE_KO, client: audience === 'process' ? processClient : true, brandName: brand, today, now: now(), claims: PUB.plans?.claims_need_evidence || [], sectionMin: PUB.plans?.section_min_slides || 3, reports: PUB.reports || {}, makeTrail: (client) => makeTrail(dir, { client }), digests: (client) => loadDigests(dir, { scrub: client ? clientScrubber(internalNamesOf(dir), CONFIDENTIAL_NAMES) : null }) }; // make-together 6 · 과정 발표 정리본(12-04): 단계 버전 제작 프롬프트 흐름
    if (proposal) ctx.reviewShots = await prepReviewShots(pub.reviewShotKeys(ctx)); // 변경 전후: 바뀐 곳(cr의 where) 또는 전체 페이지
    try { built = audience === 'overview' ? pub.buildOverview(ctx) : audience === 'process' ? pub.buildProcess(ctx) : pub.buildProposal(ctx); } catch (e) { fail(e.message); }
    for (const x of built.slides) slides.push(x); sources.slides.push(...built.slideSources);
    for (const w of built.warnings || []) info(`⚠ ${w}`); sources.plan = built.plan || null; sources.review = built.review || null; sources.question = built.question || null; sources.appendix = (built.appendix || []).map((x) => x.title); // 편집 계획(reports/plans/) — 경고·지문
    if (a['draft-plan']) writePlanDraft(dir, audience === 'process' ? (processClient ? 'process-client' : 'process') : audience === 'overview' ? 'overview' : 'proposal', built.planDraft());
  }
  if (built) { /* 위에서 구성함 */ } else if (audience === 'client') {
    const parts = [['핵심 결론', '어디까지 왔는지'], ['단계별 결과물', '승인된 결과물과 검증'], ...(crDecided.length ? [['주요 결정', '요청하신 내용의 처리']] : []), ...(openQs.length || nextStage || conds.length ? [['다음 작업과 확인 요청', '이어서 할 일과 회신이 필요한 것']] : [])];
    add({ type: 'cover', kicker: 'REPORT.', title: projName, pill: `${client}\n고객 보고`, sub: `${D.current_stage}\n기준일 ${today}`, label: '표지', headerSmall: `${client}\n고객 보고`, foot: `기간 ${D.period.from || '-'} ~ ${D.period.to || '-'}`, note: '표지 — 프로젝트 이름·고객사·현재 단계(승인 기록 기준).' }, ['project.yaml', 'approvals']);
    add({ type: 'toc', title: '오늘 보고드릴 내용', items: parts.map(([t, s]) => ({ title: t, sub: s })), label: '목차' });
    add(section('핵심 결론', '승인 기록과 검증 근거로 정리한 현재 상태입니다.'));
    const figs = [{ value: `${nApproved}/6`, name: '단계 승인', how: '담당자가 확인·승인한 단계' }];
    if (reqs.length) figs.push({ value: `${D.kpis.verified}/${D.kpis.reqs}`, name: '요구사항 검증', how: '화면·시험 등 근거가 붙은 요구사항' });
    if (D.kpis.crs) figs.push({ value: String(crDecided.length), name: '수정 요청 처리', how: '결정이 난 요청 수' });
    add({ type: 'message', title: nApproved === 6 ? '여섯 단계를 모두\n승인받아 마무리했습니다.' : `${nApproved}단계까지 승인받았고,\n다음은 ${stageName(nextStage)} 단계입니다.`, sub: reqs.length && D.kpis.verified < D.kpis.reqs ? `요구사항 ${D.kpis.reqs}건 중 ${D.kpis.reqs - D.kpis.verified}건은 아직 검증 근거가 없습니다. 다음 작업에서 이어 확인합니다.` : '', figures: figs, label: '핵심 결론', note: '근거: 단계 승인 기록, 요구사항 검증 근거, 수정 요청 결정.' }, ['approvals', 'verification.yaml', 'change-requests.yaml']);
    add(section('단계별 결과물', '각 단계에서 승인된 결과물입니다.'));
    add({ type: 'process', title: '단계마다 승인된 결과물', sub: '앞 단계의 결과물이 다음 단계의 시작이 됩니다.', steps: D.stages.map((st) => stepOf(st, false)), label: '단계별 결과물', note: '단계별 가장 최근 승인 묶음의 결과물 이름입니다.' }, sources.approvals.map((x) => x.id));
    const rows = D.stages.filter((st) => st.approval).flatMap((st) => (stageArts[st.stage] || []).map((n) => ({ name: n, meta: `${st.label} · 승인 ${st.approval.approved_at}`, state: '승인됨', done: true })));
    chunk(rows, 6).forEach((rs, i, all) => add({ type: 'evidence', title: all.length > 1 ? `승인된 결과물 (${i + 1}/${all.length})` : '승인된 결과물', sub: '단계별 승인 묶음에 들어간 결과물입니다.', rows: rs, label: '결과물 목록' }, sources.approvals.map((x) => x.id)));
    if (D.req_types.length) add({ type: 'evidence', title: '요구사항과 검증', sub: '유형별로 검증 근거가 붙은 요구사항 수입니다.', rows: D.req_types.map((t) => ({ name: `${PT_TYPE[t.type] || t.type} 요구사항`, meta: `${t.n}건 · 필수 ${t.must}건`, state: `검증 ${t.verified}/${t.n}`, done: t.verified === t.n })), label: '검증 근거' }, ['requirements.yaml', 'verification.yaml']);
    if (crDecided.length) {
      add(section('주요 결정', '보내 주신 요청을 어떻게 처리했는지입니다.'));
      chunk(crDecided, 3).forEach((cs, i, all) => add({ type: 'decision', title: all.length > 1 ? `요청 처리 (${i + 1}/${all.length})` : '요청하신 내용의 처리', sub: '분류와 결정, 현재 상태입니다.', items: cs.map((c) => ({ title: ptCut(c.text, 60), text: `${c.category} → ${c.decision} · ${c.status}` })), label: '주요 결정' }, cs.map((c) => c.id)));
    }
    const asks = [
      ...(nextStage ? [{ title: `다음 작업: ${stageName(nextStage)}`, text: '이어서 진행하고, 끝나면 확인을 요청드립니다.' }] : []),
      ...conds.map((x) => ({ title: `${stageName(x)} 단계 — 남은 확인 사항`, text: '조건부로 승인되어 확인할 내용이 남아 있습니다.' })),
      ...openQs.map((q) => ({ title: '확인 요청', text: ptCut(q.question, 110), who: '회신 부탁드립니다' })),
    ];
    if (asks.length) { add(section('다음 작업과 확인 요청', '이어서 할 일과 회신이 필요한 것입니다.')); chunk(asks, 3).forEach((xs, i, all) => add({ type: 'decision', title: all.length > 1 ? `다음 작업과 확인 요청 (${i + 1}/${all.length})` : '다음 작업과 확인 요청', items: xs, label: '확인 요청' }, ['requirements.yaml#questions', 'approvals'])); }
    add({ type: 'closing', title: '확인하실 내용은\n회신 부탁드립니다.', pill: client, sub: `${projName} · ${today}`, label: '마무리' });
  } else if (internal) {
    const pr = D.prompts || { total: 0, applied: 0, partial: 0, rejected: 0, open: 0, items: [] };
    const q = Object.fromEntries((D.quality || []).map((x) => [x.name, x]));
    add({ type: 'cover', tone: 'red', title: `${projName}\n팀 내부 공유`, pill: `${D.period.from || '-'} ~ ${D.period.to || '-'}${D.period.days ? ` · ${D.period.days}일` : ''}`, sub: `${D.current_stage} · 기준일 ${today}`, label: '표지', headerSmall: '팀 내부 공유\n외부로 보내지 않음', note: '내부용 — 고객·외부에 보내지 않습니다.' }, ['project.yaml']);
    add({ type: 'toc', title: '순서', items: [{ title: '진행 현황', sub: '승인·검증·지시 반영' }, { title: '문제와 원인', sub: '남은 조건과 반영이 덜 된 지시' }, { title: '개선 행동', sub: '다음에 바꿀 것(후보)' }], label: '목차' });
    add(section('진행 현황', '보고서와 같은 기록에서 계산한 숫자입니다.'));
    add({ type: 'message', title: `단계 ${nApproved}/6 승인 · 요구사항 ${D.kpis.verified}/${D.kpis.reqs} 검증`, sub: `총 ${q['총 소요 기간']?.value || '-'} · 줄어든 기간 ${q['줄어든 기간']?.value || '-'}`, figures: [{ value: `${nApproved}/6`, name: '단계 승인', how: '지정 검토자 승인 묶음' }, { value: `${D.kpis.verified}/${D.kpis.reqs}`, name: '요구사항 검증', how: '근거가 붙은 요구사항' }, { value: D.kpis.instr_rate === null ? '-' : `${D.kpis.instr_rate}%`, name: '지시 반영률', how: `지시 ${pr.total}건 중 반영 ${pr.applied}건` }, { value: q['검수 반려율']?.value || '-', name: '검수 반려율', how: q['검수 반려율']?.how || '' }], label: '진행 현황', note: '근거: 보고서 kpis·quality(같은 기록).' }, ['report:kpis', 'report:quality']);
    add({ type: 'process', title: '단계별 승인과 실행', sub: '단계마다 승인일·승인자와 승인 결과물입니다.', steps: D.stages.map((st) => ({ ...stepOf(st, true), text: `${(stageArts[st.stage] || []).slice(0, 2).join(' · ')}${st.runs ? ` · 실행 ${st.runs}회` : ''}` })), label: '단계별 진행' }, sources.approvals.map((x) => x.id));
    add(section('문제와 원인', '조건부 승인으로 남은 것, 반영이 덜 된 지시입니다.'));
    const probs = [
      ...conds.flatMap((x) => [...((x.approval.conditions || []).length ? [{ name: `${x.label} — 승인 조건`, meta: ptCut((x.approval.conditions || []).join(', '), 130), state: '조건 남음' }] : []), ...(x.approval.open_checks || []).map((c) => ({ name: `${x.label} — 남은 검사`, meta: ptCut(c, 130), state: '확인 필요' }))]),
      ...pr.items.filter((i) => ['일부 반영', '반영 안 함'].includes(i.result)).map((i) => ({ name: `${i.id} ${i.kind}`, meta: ptCut(i.outcome || i.text, 120), state: i.result })),
      ...(q['수정 회차(원인별)'] ? [{ name: '수정 회차(원인별)', meta: q['수정 회차(원인별)'].how, state: q['수정 회차(원인별)'].value }] : []),
    ];
    if (probs.length) chunk(probs, 5).forEach((rs, i, all) => add({ type: 'evidence', title: all.length > 1 ? `문제와 원인 (${i + 1}/${all.length})` : '문제와 원인', sub: '기록에 남은 것만 적었습니다.', rows: rs, label: '문제와 원인' }, ['approvals:conditions', 'runs:instructions', 'report:quality']));
    else add({ type: 'message', title: '남은 조건과 반영이\n덜 된 지시가 없습니다.', label: '문제와 원인' }, ['approvals', 'runs']);
    const acts = [
      ...conds.map((x) => ({ title: `${stageName(x)} 조건 해소`, text: ptCut((x.approval.conditions || []).length ? x.approval.conditions.join(', ') : (x.approval.open_checks || [])[0], 110), who: x.approval.approver ? `확인: ${x.approval.approver}` : '' })),
      ...(openQs.length ? [{ title: `고객 답 받기 — 질문 ${openQs.length}건`, text: ptCut(openQs.map((x) => x.id).join(' · '), 110), who: '담당: PM' }] : []),
      ...(pr.partial + pr.rejected + pr.open ? [{ title: `지시 결과 보완 — ${pr.partial + pr.rejected + pr.open}건`, text: `일부 반영 ${pr.partial} · 반영 안 함 ${pr.rejected} · 미기록 ${pr.open}` }] : []),
      ...(!P.baseline ? [{ title: '예전 방식 기간 기록', text: '착수 때 project.yaml baseline을 적어야 줄어든 기간을 계산할 수 있습니다.' }] : []),
    ];
    add(section('개선 행동', '기록에서 나온 후보입니다. 할지는 담당자가 정합니다.'));
    if (acts.length) chunk(acts, 3).forEach((xs, i, all) => add({ type: 'decision', title: all.length > 1 ? `개선 행동 후보 (${i + 1}/${all.length})` : '개선 행동 후보', sub: '결정이 아니라 후보입니다.', items: xs, label: '개선 행동' }, ['approvals:conditions', 'requirements.yaml#questions', 'runs:instructions', 'project.yaml']));
    add({ type: 'closing', title: `개선 후보 ${acts.length}건,\n담당자 확인 뒤 진행합니다.`, pill: projName, sub: `내부용 · ${today}`, label: '마무리' });
  } else {
    const top = [...D.req_types].sort((x, y) => y.n - x.n).slice(0, 3);
    add({ type: 'cover', kicker: 'CASE STUDY.', title: projName, pill: `${client}\n사례 소개`, sub: `승인된 내용만으로 만든 사례입니다.\n${named ? '고객 동의를 받아 이름을 밝힙니다.' : '고객사 이름은 밝히지 않습니다.'}`, label: '표지', headerSmall: '사례 소개\n승인된 내용만', note: `사용 조건: ${named ? '실명(고객 동의)' : '익명'} — project.yaml case_study.` }, ['project.yaml#case_study']);
    add({ type: 'toc', title: '순서', items: [{ title: '고객 과제', sub: '어떤 요청이었나' }, { title: '접근 방식', sub: '단계와 승인' }, { title: '승인된 사례와 근거', sub: '기록으로 계산한 결과' }, { title: '제안', sub: '함께할 수 있는 것' }], label: '목차' });
    add(section('고객 과제', '요구사항 유형별로 정리한 과제입니다.'));
    if (top.length) add({ type: 'message', title: `요구사항 ${D.kpis.reqs}건,\n${top.map((t) => PT_TYPE[t.type] || t.type).join('·')} 중심의 과제`, figures: top.map((t) => ({ value: `${t.n}건`, name: `${PT_TYPE[t.type] || t.type} 요구사항`, how: `필수 ${t.must}건` })), label: '고객 과제' }, ['requirements.yaml']);
    add(section('접근 방식', '단계마다 결과물을 만들고, 담당자 승인을 받아 다음으로 넘어갑니다.'));
    add({ type: 'process', title: '단계마다 확인하고 승인받았습니다', steps: D.stages.map((st) => stepOf(st, false)), label: '접근 방식' }, sources.approvals.map((x) => x.id));
    add(section('승인된 사례와 근거', '모두 기록에서 계산했습니다. 계산 기준을 함께 적습니다.'));
    add({ type: 'message', title: '기록으로 남은 결과', figures: (D.highlights || []).filter((h) => h.value !== '-').slice(0, 4), label: '사례 근거', note: '근거: 보고서 highlights(같은 기록), 계산 기준은 각 숫자 아래.' }, ['report:highlights']);
    if (D.screens.length) chunk(D.screens, 3).forEach((ims, i, all) => add({ type: 'shots', title: all.length > 1 ? `승인된 화면 (${i + 1}/${all.length})` : '승인된 화면', sub: '고객 동의를 받은 승인 화면입니다.', images: ims.map((im, j) => ({ src: `assets/shots/${i * 3 + j + 1}-${im.name}`, alt: `승인된 화면 ${im.name}`, caption: im.name })), label: '승인된 화면' }, ['approvals:screens']));
    add(section('제안', '함께할 수 있는 것입니다.'));
    const offer = Array.isArray(CS?.offer) ? CS.offer : [];
    add({ type: 'decision', title: '제안', sub: offer.length ? '담당자가 정한 제안입니다.' : '[제안 내용 — 담당자 작성: project.yaml case_study.offer]', items: offer.length ? offer.map((x) => (typeof x === 'string' ? { title: x } : { title: x.title, text: x.text || '' })) : [{ title: '[담당자 작성]', text: '근거 없는 성과 문구를 넣지 않도록 제안 내용은 사람이 적습니다.' }], label: '제안' }, ['project.yaml#case_study.offer']);
    add({ type: 'closing', title: '같은 방식으로\n함께 진행합니다.', pill: brand, sub: today, label: '마무리' });
  }

  // 고객·외부용: 자유 문장 속 내부 기록 번호(INS·DEC·CR·EV·REF·APV·RUN)를 괄호째 걷어낸다 — 걷어낸 뒤에도 남으면 아래 검사가 막는다
  const deckSlides = clientSafe ? scrubDeep(slides) : slides;
  const images = built ? built.images : sales ? D.screens.map((im, i) => ({ from: path.resolve(dir, 'reports', im.src), to: `assets/shots/${i + 1}-${im.name}` })) : [];
  // 같은 입력이면 같은 지문 — 같은 회차에 판(PDF·PPTX)만 더할 때 덱 폴더를 재사용한다
  const inputSha = sha256(Buffer.from(JSON.stringify({ audience, processClient, proposal, slides: deckSlides, appendix: built?.appendix || [], images: images.map((x) => [x.to, fs.existsSync(x.from) ? fs.statSync(x.from).size : 0]), exampleTag })));
  const outRel = a.out && a.out !== true ? String(a.out) : proposal ? proposalDeckDir(dir, a.deck, inputSha) : `reports/pt-${audience}${processClient ? '-client' : ''}`;
  const outDir = path.resolve(dir, outRel);
  const AUD = { client: proposal ? '시안 제안' : '고객 보고', internal: '팀 내부 공유', sales: '사례 소개', overview: '프로젝트 설명', process: processClient ? '디자인 도출 과정(고객 공유)' : '디자인 도출 과정' };
  // 임시 폴더(같은 이름)에 만들고 검사 → 통과할 때만 제자리로 옮긴다. 막히면 아무 파일도 남기지 않는다
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-pt-')); const tmpDir = path.join(tmpRoot, path.basename(outDir));
  const bail = (msg) => { fs.rmSync(tmpRoot, { recursive: true, force: true }); fail(msg); };
  let file; try { file = writeDeck(LIB, tmpDir, { title: `${projName} — ${AUD[audience]}`, toolbarTitle: brand, toolbarSub: `${exampleTag ? `[${exampleTag}] ` : ''}${AUD[audience]} · ${deckSlides.length}장 · 기준일 ${today}`, slides: exampleTag ? deckSlides.map((x) => ({ ...x, foot: `${x.foot || projName} · ${exampleTag}` })) : deckSlides, brand, headerSmall: `${client}\n${AUD[audience]}`, foot: projName, images, brandCfg, appendix: built?.appendix || [] }); } catch (e) { bail(`발표 파일을 만들지 못했습니다: ${e.message}`); }
  const html = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, ''); // 화면에 보이는 내용만 검사(템플릿 주석 제외)
  // 고객·외부용에 내부 명령·기록 번호가 섞이지 않았는지, 익명 사례에 이름이 새지 않았는지
  if (clientSafe && built) { const nameLeak = (built.names || []).filter((n) => html.includes(n)); if (nameLeak.length) bail(`${AUD[audience]} 발표에 사람 이름(${nameLeak.join(', ')})이 남았습니다 — 고객용에서는 역할로 씁니다. 파일은 남기지 않았습니다.`); }
  if (clientSafe) { const bad = html.match(INTERNAL_MARK); if (bad) bail(`${AUD[audience]} 발표에 내부 표기(${bad[0]})가 남았습니다(자동 정리 뒤에도) — 발표에서 빼야 합니다. 파일은 남기지 않았습니다.\n  위치: …${markContext(html, bad.index)}…`); }
  if (sales && !named) { const leaks = [P.client, P.name].filter((s) => s && String(s).length >= 2 && html.includes(String(s))); if (leaks.length) bail(`익명 사례 발표에 이름이 남았습니다: ${leaks.join(', ')} — 파일은 남기지 않았습니다.`); }
  // 내보내기: HTML(효과)이 원본, PDF(정적)·pptx(이미지형 + 발표자 노트)는 검사를 통과한 그 HTML에서(임시 폴더에서 만든 뒤 함께 옮김)
  let ex = {};
  if (a.pdf || a.pptx) { try { ex = await exportDeck(tmpDir, { pdf: !!a.pdf, pptx: !!a.pptx, title: `${projName} — ${AUD[audience]}`, author: brand }); } catch (e) { bail(`내보내기 실패: ${e.message}`); } }
  // 제자리로: 같은 입력(지문)이면 이번에 다시 만들지 않은 판(PDF·PPTX)은 그대로 두고, 입력이 바뀌었으면 옛 판을 지운다(다른 내용의 판이 섞이지 않게)
  const prevSrc = (() => { try { return JSON.parse(fs.readFileSync(`${outDir}.sources.json`, 'utf8')); } catch { return null; } })();
  const same = prevSrc?.input_sha256 === inputSha;
  const kept = same ? (prevSrc.exports || []).filter((x) => !ex[x.kind] && fs.existsSync(path.join(dir, x.file))).map((x) => ({ ...x, buf: fs.readFileSync(path.join(dir, x.file)) })) : [];
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(path.dirname(outDir), { recursive: true }); fs.cpSync(tmpDir, outDir, { recursive: true }); fs.rmSync(tmpRoot, { recursive: true, force: true });
  for (const k of kept) { fs.mkdirSync(path.dirname(path.join(dir, k.file)), { recursive: true }); fs.writeFileSync(path.join(dir, k.file), k.buf); }
  const at = (p) => path.join(outDir, path.relative(tmpDir, p)); file = at(file);
  if (audience === 'process' && !processClient && built?.lineage) { const lp = path.join(dir, '03-design', 'lineage.yaml'); fs.mkdirSync(path.dirname(lp), { recursive: true }); fs.writeFileSync(lp, '# 디자인 도출 기록 — paxis pt --audience process가 만듦(손으로 고치지 않음). 다음 /design 실행이 입력으로 읽는다: 확정된 해석·열린 영역·남은 가정·버린 대안.\n# 실행 결과물이 아니라 파생 기록 — 근거 목록(reports/pt-process.sources.json)의 lineage 지문과 같으면 pr-check가 인정한다.\n' + YAML.stringify(built.lineage, { lineWidth: 0 }), 'utf8'); sources.lineage = { file: '03-design/lineage.yaml', sha256: fileHash(lp), derived: true }; info('ℹ 이어 쓸 기록(파생 기록) → 03-design/lineage.yaml'); }
  sources.input_sha256 = inputSha; if (proposal) sources.review_round = latestReviewRound(dir);
  sources.slides_total = deckSlides.length; sources.deck = path.relative(dir, file).replace(/\\/g, '/'); sources.deck_sha256 = sha256(fs.readFileSync(file));
  sources.exports = [...['pdf', 'pptx'].filter((k) => ex[k]).map((k) => ({ kind: k, file: path.relative(dir, at(ex[k])).replace(/\\/g, '/'), sha256: sha256(fs.readFileSync(at(ex[k]))), from: 'deck' })), ...kept.map(({ buf, ...x }) => x)];
  const srcFile = `${outDir}.sources.json`; fs.writeFileSync(srcFile, JSON.stringify(sources, null, 2), 'utf8');
  info(`✔ 발표 자료(${AUD[audience]}): ${deckSlides.length}장 → ${path.relative(dir, file)}${sources.exports.map((x) => ` · ${x.kind.toUpperCase()} ${x.file}`).join('')} · 근거 목록 ${path.relative(dir, srcFile)}${same && prevSrc ? ' · 같은 입력 — 같은 폴더에 버전을 더함' : ''}`);
}
// 리뷰 묶음 화면을 바뀐 곳(#id)으로 스크롤해 찍거나 전체 페이지(데스크톱 1440) — 같은 파일·위치는 임시 폴더에 한 번만. 크롬이 없으면 빈 지도(첫 화면 그림으로 대체하지 않음)
export async function prepReviewShots(keys) {
  const map = new Map(); if (!keys.length) return map;
  let B0; let B; try { B0 = await import('../browser.mjs'); B = await B0.openBrowser(); } catch { return map; }
  try {
    const pg = await B.newPage();
    for (const k of keys) {
      if (!fs.existsSync(k.file)) continue;
      const out = path.join(os.tmpdir(), `review-shot-${sha256(Buffer.concat([fs.readFileSync(k.file), Buffer.from(k.where)])).slice(0, 16)}.png`);
      if (!fs.existsSync(out)) {
        await pg.load(pathToFileURL(k.file).href, B0.SIZES.desktop);
        let section = null; if (k.where !== 'full') { section = await pg.scrollToSection(String(k.where).replace(/^#/, '')); if (!section) continue; }
        const shot = await pg.screenshot({ full: k.where === 'full', width: B0.SIZES.desktop.width, section: section ? { top: Math.max(0, section.top - 120), height: section.height + 240 } : null });
        const br = B0.blankRatio(shot.png); if (br !== null && br >= B0.BLANK_LIMIT) continue;
        fs.writeFileSync(out, shot.png);
      }
      map.set(k.key, out);
    }
  } catch { /* 찍지 못한 것은 빠짐 */ } finally { await B.close(); }
  return map;
}
// 고객 제안 발표 폴더(04-proposal/deck-NN): --deck <번호>면 그 번호, --deck review면 최신 리뷰 묶음 회차와 같은 번호,
// 아니면 마지막 덱의 입력 지문이 같을 때 그 폴더를 재사용(HTML → --pdf → --pptx를 따로 돌려도 한 회차), 다르면 마지막 번호 + 1
export function proposalDeckDir(dir, deck, inputSha) {
  const d4 = path.join(dir, '04-proposal'); const fmt = (n) => `04-proposal/deck-${String(n).padStart(2, '0')}`;
  if (deck && deck !== true) {
    if (String(deck) === 'review') { const r = latestReviewRound(dir); if (!r) fail('리뷰 묶음(04-proposal/review-NN)이 없어 회차를 맞출 수 없습니다 — --deck <번호>로 정하세요.', EXIT.usage); return fmt(r); }
    if (!/^\d{1,3}$/.test(String(deck))) fail('--deck은 번호(예: 2) 또는 review(최신 리뷰 묶음 회차)입니다.', EXIT.usage);
    return fmt(Number(deck));
  }
  const nums = fs.existsSync(d4) ? fs.readdirSync(d4).filter((x) => /^deck-\d+$/.test(x)).map((x) => Number(x.slice(5))) : [];
  if (!nums.length) return fmt(1);
  const last = Math.max(...nums); let prev = null; try { prev = JSON.parse(fs.readFileSync(path.join(d4, `deck-${String(last).padStart(2, '0')}.sources.json`), 'utf8')); } catch { /* 없음 */ }
  return prev?.input_sha256 && prev.input_sha256 === inputSha ? fmt(last) : fmt(last + 1);
}
export function latestReviewRound(dir) { const d4 = path.join(dir, '04-proposal'); const n = fs.existsSync(d4) ? fs.readdirSync(d4).filter((x) => /^review-\d+$/.test(x)).map((x) => Number(x.slice(7))) : []; return n.length ? Math.max(...n) : null; }
export const markContext = (html, i) => html.slice(Math.max(0, i - 60), i + 40).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
// 슬라이드·문서 객체 전체(그림 경로 칸은 제외)
export const SCRUB_SKIP = new Set(['from', 'to', 'file', 'image_file', 'href', 'id', 'kind', 'type', 'st']);
export const isPathLike = (s) => /[\\/]|\.(png|jpe?g|webp|svg|gif|woff2?|pdf|pptx|html)$/i.test(s) && !/\s/.test(s);
export function scrubDeep(v, key = '') {
  if (typeof v === 'string') return SCRUB_SKIP.has(key) || (key === 'src' && isPathLike(v)) ? v : scrubIds(v);
  if (Array.isArray(v)) return v.map((x) => scrubDeep(x, key));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrubDeep(x, k)]));
  return v;
}

// 편집 계획 초안 쓰기(reports/plans/<자료>.yaml — 이미 있으면 <자료>.draft.yaml로, 덮어쓰지 않음)
export function writePlanDraft(dir, kind, plan) {
  const d = path.join(dir, 'reports', 'plans'); fs.mkdirSync(d, { recursive: true });
  let f = path.join(d, `${kind}.yaml`); if (fs.existsSync(f)) f = path.join(d, `${kind}.draft.yaml`);
  const head = `# 편집 계획(${kind}) — 파생 기록(사실 원본 아님). 도구 초안 → Claude가 say·body·marks·focus를 기록에 근거해 고쳐 씀 → 사람이 확인(reviewed_by).\n# 숫자·상태·원문은 적지 않는다(그릴 때마다 기록에서 읽음). say·body의 숫자는 그 장의 기록·refs에 있어야 하고, 고객용에는 사람 이름·기록 번호를 쓰지 않는다(도구가 검사).\n`;
  fs.writeFileSync(f, head + YAML.stringify(plan, { lineWidth: 0 }), 'utf8');
  info(`ℹ 편집 계획 초안 → ${path.relative(dir, f)} (Claude가 결론·설명·표시를 기록에 근거해 고쳐 쓰고, 다시 만들면 반영)`);
}
export function reportData(dir, audience) {
  const S = load(dir); const P = S.project || {};
  // 영업·제안용 사례 소개(/pt sales): 사용 조건(project.yaml case_study)이 기록돼 있어야 만든다. 익명이면 이름을 가린다.
  const CS = P.case_study || null;
  if (audience === 'sales') {
    if (!CS || !CS.consent || !CS.basis) fail('영업·제안용 사례에 쓸 수 있는지 정해지지 않았습니다 — project.yaml에 case_study: { consent: anonymous | named, basis: "<근거: 계약 조항·고객 회신·PM 판단>" }를 적으세요(고객 이름은 named + 고객 동의 근거가 있을 때만).', EXIT.needMode);
    if (!S.approvals.some((x) => x.data.status === 'approved')) fail('승인된 단계가 없습니다 — 사례는 승인된 내용으로만 만듭니다.');
  }
  const sales = audience === 'sales'; const named = sales && CS.consent === 'named';
  const day = (t) => (t ? new Date(t).toLocaleDateString('sv-SE') : null);
  const STAGE_KO = { '01-rfp': '1 요청 분석', '02-planning': '2 기획', '03-design': '3 디자인', '04-proposal': '4 고객 시안', '05-dev': '5 개발', '06-ops': '6 납품·운영' };
  const approved = S.approvals.map((x) => x.data).filter((d) => d.status === 'approved');
  const stages = STAGES.map((st) => {
    const ap = approved.filter((d) => d.stage === st).sort((x, y) => String(y.approved_at).localeCompare(String(x.approved_at)))[0];
    return { stage: st, label: STAGE_KO[st], runs: S.runs.filter((r) => r.data.task_key.startsWith(st + ':')).length, approval: ap ? { id: ap.approval_id, approver: sales ? null : ap.approver, approved_at: day(ap.approved_at), client_evidence: !!ap.client_evidence, conditions: audience !== 'internal' ? ((ap.conditions || []).some((c) => !/대체됨/.test(c)) ? ['남은 확인 사항이 있어 조건부로 승인했습니다.'] : []) : (ap.conditions || []).filter((c) => !/대체됨/.test(c)), open_checks: audience !== 'internal' ? [] : (ap.checks || []).filter((c) => ['conditional', 'skip'].includes(c.result)).map((c) => `${c.name}: ${c.detail || c.result}`) } : null };
  });
  const reqs = (S.requirements.requirements || []).filter((r) => r.status !== 'dropped');
  const V = (readYaml(path.join(dir, 'verification.yaml'), { evidence: [] }) || {}).evidence || [];
  const verifiedIds = new Set(reqs.filter((r) => reqVerifyState(dir, r, V).ok).map((r) => r.id));
  const types = [...new Set(reqs.map((r) => r.type))];
  const crs = S.changeRequests?.change_requests || [];
  const crShown = audience !== 'internal' ? crs.filter((c) => c.decision) : crs;
  const doneDays = crs.filter((c) => c.status === 'confirmed').map((c) => { const h = (c.history || []).find((x) => x.event === 'confirmed'); return h ? (new Date(h.at) - new Date(c.received_at)) / 864e5 : null; }).filter((x) => x !== null);
  const ins = allInstructions(S);
  const times = [...S.runs.map((r) => r.data.started_at), ...approved.map((d) => d.approved_at)].filter(Boolean).sort();
  const days = times.length ? Math.max(1, Math.round((new Date(times[times.length - 1]) - new Date(times[0])) / 864e5) + 1) : null;
  const revoked = S.approvals.filter((x) => ['revoked', 'needs_review'].includes(x.data.status)).length;
  const reject = S.runs.filter((r) => (r.data.events || []).some((e) => e.event === 'needs_review' || e.event === 'finish:changes_requested')).length;
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : null);
  const crCount = (k, v) => crs.filter((c) => c[k] === v).length;
  const CAT = { defect: '결함', in_scope: '범위 내 수정', addition: '추가 요청' }; const DEC = { accept: '반영', defer: '보류', quote: '별도 견적', reject: '반영 안 함' };
  const ST = { received: '접수', classified: '분류됨', decided: '결정됨', in_progress: '반영 중', applied: '반영 완료', confirmed: '고객 확인', closed: '종료' };
  const KIND = { start: '시작 지시', revise: '수정 지시', feedback: '의견', answer: '답변' }; const RES = { applied: '반영', partial: '일부 반영', rejected: '반영 안 함' };
  const deliveries = fs.existsSync(path.join(dir, '06-ops')) ? fs.readdirSync(path.join(dir, '06-ops')).filter((x) => /^delivery-\d+$/.test(x)).sort() : [];
  const lastDel = deliveries.length ? readYaml(path.join(dir, '06-ops', deliveries[deliveries.length - 1], 'manifest.yaml'), null) : null;
  // 승인된 시안 화면(사례 소개용 — 고객 동의(case_study.screens)가 있을 때만)
  const screens = sales && CS.screens ? [...new Set(approved.filter((d) => ['03-design', '04-proposal'].includes(d.stage)).flatMap((d) => (d.artifacts || []).map((x) => x.locator)).filter((l) => /\.(png|jpe?g|webp|gif|svg)$/i.test(l)))].slice(0, 12) : [];
  const data = {
    audience, generated: new Date().toLocaleString('sv-SE').slice(0, 16),
    project: sales && !named ? { name: CS.alias || '익명 프로젝트', client: CS.client_label || '고객사 비공개' } : { name: P.name || '프로젝트', client: P.client || '-' },
    case_study: sales ? { consent: named ? '고객사 이름 사용(동의)' : '익명', screens: !!CS.screens } : null,
    screens: screens.map((l) => ({ src: path.relative(path.join(dir, 'reports'), path.join(dir, l)).replace(/\\/g, '/'), name: path.basename(l) })),
    current_stage: STAGE_KO[[...stages].reverse().find((x) => x.approval)?.stage] ? `${STAGE_KO[[...stages].reverse().find((x) => x.approval).stage]} 승인 완료` : '1단계 진행 중',
    period: { from: day(times[0]), to: day(times[times.length - 1]), days },
    kpis: { reqs: reqs.length, verified: verifiedIds.size, stages_approved: stages.filter((x) => x.approval).length, crs: crShown.length, crs_confirmed: crs.filter((c) => c.status === 'confirmed').length, reject_rate: pct(revoked + reject, S.approvals.length), instr_rate: pct(ins.filter((i) => i.result === 'applied').length, ins.length) },
    stages,
    req_types: types.map((t) => ({ type: t, n: reqs.filter((r) => r.type === t).length, must: reqs.filter((r) => r.type === t && r.priority === 'must').length, verified: reqs.filter((r) => r.type === t && verifiedIds.has(r.id)).length })),
    cr: { defect: crCount('category', 'defect'), in_scope: crCount('category', 'in_scope'), addition: crCount('category', 'addition'), accept: crCount('decision', 'accept'), defer: crCount('decision', 'defer'), quote: crCount('decision', 'quote'), reject: crCount('decision', 'reject'), avg_days: doneDays.length ? Math.round((doneDays.reduce((x, y) => x + y, 0) / doneDays.length) * 10) / 10 : null,
      items: sales ? [] : crShown.map((c) => ({ id: c.id, text: c.text, category: CAT[c.category] || '미분류', decision: DEC[c.decision] || '결정 전', status: ST[c.status] })) },
    prompts: audience !== 'internal' ? null : { total: ins.length, applied: ins.filter((i) => i.result === 'applied').length, partial: ins.filter((i) => i.result === 'partial').length, rejected: ins.filter((i) => i.result === 'rejected').length, open: ins.filter((i) => !i.result).length,
      items: ins.map((i) => ({ id: i.id, by: i.by, kind: KIND[i.kind] || i.kind, text: i.text, result: RES[i.result] || '미기록', outcome: i.outcome || null })) },
    decisions: audience !== 'internal' ? [] : (S.decisions?.decisions || []).map((d) => ({ id: d.id, date: d.date, decision: d.decision, reason: d.reason, by: d.by })),
    highlights: sales ? [
      { name: '진행 기간', value: days === null ? '-' : `${days}일`, how: '첫 실행 ~ 마지막 승인' },
      { name: '단계 승인', value: `${stages.filter((x) => x.approval).length}/6`, how: '지정 검토자 승인 기준' },
      { name: '요구사항 검증', value: reqs.length ? `${verifiedIds.size}/${reqs.length}` : '-', how: '근거(화면·시험·측정)가 붙은 요구사항' },
      { name: '고객 수정 요청 처리', value: doneDays.length ? `평균 ${Math.round((doneDays.reduce((x, y) => x + y, 0) / doneDays.length) * 10) / 10}일` : '-', how: '접수 ~ 고객 확인' },
      ...(P.baseline ? [{ name: '기간 단축', value: days === null ? '-' : `${P.baseline.days - days}일(${pct(P.baseline.days - days, P.baseline.days)}%)`, how: `기준 ${P.baseline.days}일 — ${P.baseline.basis}` }] : []),
    ] : [],
    quality: audience !== 'internal' ? [] : [
      { name: '검수 반려율', value: pct(revoked + reject, S.approvals.length) === null ? '-' : `${pct(revoked + reject, S.approvals.length)}%`, how: '재검토·대체·수정 요청된 승인 묶음 / 전체 승인 묶음' },
      { name: '요구사항 누락(결함 수정 요청)', value: String(crCount('category', 'defect')), how: '고객이 결함으로 낸 수정 요청 수' },
      { name: '추가 요청', value: String(crCount('category', 'addition')), how: '범위 밖 요청 수(견적·보류 판단 대상)' },
      { name: '사람 수정 지시', value: String(ins.filter((i) => i.kind === 'revise').length), how: '팀원의 수정 지시 수(사람 수정 시간은 기록만)' },
      (() => { const crR = new Set(crs.filter((c) => ['addition', 'in_scope'].includes(c.category)).flatMap((c) => c.runs || [])); const rv = S.runs.map((r) => r.data).filter((r) => r.mode === 'revise'); const sc = rv.filter((r) => crR.has(r.run_id) || (r.instructions || []).some((i) => i.cause === 'scope')).length; return { name: '수정 회차(원인별)', value: `범위 변경 ${sc} · 그 밖 ${rv.length - sc}`, how: '고객 범위 변경(추가·범위 내 수정 요청, cause=scope)과 입력·방향·제작 방식·생성 품질 문제를 나눔' }; })(),
      { name: '총 소요 기간', value: days === null ? '-' : `${days}일`, how: '첫 실행 시작 ~ 마지막 승인' },
      { name: '줄어든 기간', value: !P.baseline ? '기준 없음' : days === null ? '-' : `${P.baseline.days - days}일(${pct(P.baseline.days - days, P.baseline.days)}%)`, how: P.baseline ? `기준 ${P.baseline.days}일(${P.baseline.basis}) − 총 소요 기간` : 'project.yaml baseline: { days, basis }에 예전 방식 기간을 적으면 계산' },
    ],
    // make-together 6(설계 6-1절): 단계마다 제출된 버전들의 제작 프롬프트 변화(처음 → 확정·마지막) — 고객용은 지시문·이름·의견 키 없이(makeTrail client), 영업용은 넣지 않음
    make_prompts: sales ? [] : makeTrail(dir, { client: audience !== 'internal' }).stages.filter((st) => st.first).map((st) => ({ stage: st.stage, label: st.label, confirmed: st.confirmed, first: st.first, last: st.last, keep_added: st.keep_added, keep_removed: st.keep_removed, applied_total: st.applied_total, opinions_total: st.opinions_total,
      steps: st.steps.filter((x) => x.in_line).map((x) => ({ version: x.version, channel: x.channel_ko, ...(audience === 'internal' ? { by: x.by || null } : {}), concept: x.prompt ? x.prompt.concept : null, applied: x.applied_count, confirmed: x.confirmed })) })),
    delivery: lastDel ? { rel: `06-ops/${deliveries[deliveries.length - 1]}`, items: (lastDel.items || []).length, approvals: (lastDel.approvals || []).length, created_at: day(lastDel.created_at) } : null,
  };
  return { data, S, P, CS, sales, named, approved, reqs, verifiedIds, ins, crs, day };
}
export function reportCmd(dir, a) {
  const audience = ['client', 'sales'].includes(a.audience) ? a.audience : 'internal';
  const { data, P, sales, named } = reportData(dir, audience);
  const tpl = fs.readFileSync(path.join(LIB, 'templates', 'report', 'report.html'), 'utf8');
  const out = path.resolve(dir, a.out && a.out !== true ? String(a.out) : `reports/report-${audience}.html`);
  const body = JSON.stringify(data);
  if (sales && !named) { // 익명 사례에 고객사·프로젝트 이름이 새지 않았는지
    const leaks = [P.client, P.name].filter((s) => s && String(s).length >= 2 && body.includes(String(s)));
    if (leaks.length) fail(`익명 사례에 이름이 남았습니다: ${leaks.join(', ')} — alias·client_label을 확인하세요.`);
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, tpl.replace('/*__DATA__*/null', () => body.replace(/</g, '\\u003c')).replace('/*__TOKENS__*/', () => uiTokensCss()), 'utf8');
  info(`✔ ${{ client: '고객용', internal: '내부용', sales: `영업·제안용(${named ? '고객사 이름 사용' : '익명'})` }[audience]} 보고서: 단계 승인 ${data.kpis.stages_approved}/6 · 요구사항 ${data.kpis.reqs}(검증 ${data.kpis.verified}) · 수정 요청 ${data.kpis.crs} → ${path.relative(dir, out)}`);
}
