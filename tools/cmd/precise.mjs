// P.AXIS 도구 모듈 「cmd/precise」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { EVIDENCE_RULES, EXIT, ID_TAIL, LIB, PRETENDARD_CSS, SOURCE_KIND_KO, STAGES, STAGE_KINDS, STAGE_ORDER, STALE_HOURS_DEFAULT, STATUS_KO, artifactHash, condList, ensureLatest, fail, fileHash, git, gitInitProject, info, inputVersion, insideDir, isGitRepo, isUncommitted, list, load, now, objHash, readYaml, reqCore, sameHash, schemaErrors, seqOf, sha256, sourceKindOf, tagged, uiTokensCss, wantOf, writeYaml, writeYamlList } from '../lib/core.mjs';
import { BRANCH_STATE_KO, CR_STATUS_KO, DELIVER_TEXT, INTERNAL_MARK, RESULT_KO, ROUGH, allInstructions, deliveryLeaks, derivedHandoffOk, deskWork, history, loadRun, localDate, personNames, report, reqVerifyState, roleOfPerson, saveRun, scrubFileText, scrubIds, walk } from '../lib/shared.mjs';
export { TEXT_EXT, brain, deskShare, extractSources, newProject, runCheck, runPath } from '../lib/shared.mjs';
export { CR_STATUS_KO, RESULT_KO, ROUGH, allInstructions, loadRun, report, reqVerifyState, roleOfPerson, saveRun, walk };
import { activeProposal, proposalHash, readProposal, restoreVersionFiles, screenHtmlFor } from '../lib/shared.mjs'; // 디자인 두 번 확정(계약 C13) — review pack --proposal
import { plainProcessReport } from '../lib/process-report.mjs'; // 과정 문서를 정리본으로(2026-12-07 보고서 정리 설계안 2차)
import { clientScrubber, internalNamesOf, CONFIDENTIAL_NAMES } from '../lib/shared.mjs';
import { readVersion, versionIntact } from '../lib/core.mjs';


// ---------- validate ----------
export function validate(dir, { quiet = false } = {}) {
  const S = load(dir);
  const errs = []; const warns = [];
  if (!S.project) errs.push('project.yaml이 없습니다.');
  else errs.push(...schemaErrors('project', S.project, 'project.yaml'));
  const sk0 = S.project?.origin?.source_kind;
  if (sk0 && !SOURCE_KIND_KO[sk0]) warns.push(`project.yaml origin.source_kind “${sk0}”은(는) 내부 값이 아닙니다 — ${sourceKindOf(sk0) ? `${sourceKindOf(sk0)}(으)로 바꾸세요` : `${Object.keys(SOURCE_KIND_KO).join(' | ')} 중 하나로 적으세요`}(우리말은 화면 표시용).`);
  errs.push(...schemaErrors('requirements', S.requirements, 'requirements.yaml'));
  if (S.screens) errs.push(...schemaErrors('screens', S.screens, 'screens.yaml'));
  if (S.decisions) errs.push(...schemaErrors('decisions', S.decisions, 'decisions.yaml'));
  for (const [file, sc] of [['03-design/directions.yaml', 'design-directions'], ['03-design/direction.yaml', 'direction'], ['qa.yaml', 'qa']]) { const p = path.join(dir, file); if (fs.existsSync(p)) errs.push(...schemaErrors(sc, readYaml(p, {}), file)); }
  const Vf = path.join(dir, 'verification.yaml');
  if (fs.existsSync(Vf)) errs.push(...schemaErrors('verification', readYaml(Vf, { evidence: [] }), 'verification.yaml'));
  if (S.changeRequests) {
    errs.push(...schemaErrors('change-requests', S.changeRequests, 'change-requests.yaml'));
    const reqIds = new Set((S.requirements.requirements || []).map((r) => r.id));
    for (const c of S.changeRequests.change_requests || []) for (const id of c.impact?.reqs || []) if (!reqIds.has(id)) errs.push(`${c.id}: 없는 요구사항 ${id}를 가리킵니다.`);
  }
  errs.push(...schemaErrors('outputs', S.outputs, 'outputs.yaml'));
  for (const r of S.runs) errs.push(...schemaErrors('run', r.data, r.file));
  for (const a of S.approvals) errs.push(...schemaErrors('approval', a.data, a.file));

  // 요구사항 규칙
  const reqs = S.requirements.requirements || [];
  const ids = new Set();
  for (const r of reqs) {
    if (ids.has(r.id)) errs.push(`${r.id}: 번호가 중복됩니다.`);
    ids.add(r.id);
    const rules = EVIDENCE_RULES[r.type] || [];
    for (const group of rules) {
      if (!(r.evidence || []).some((e) => group.includes(e))) errs.push(`${r.id}: '${r.type}' 유형은 검증 근거로 [${group.join(' / ')}] 중 하나가 필요합니다.`);
    }
    if (S.project?.design_profile !== 'krds' && r.krds) warns.push(`${r.id}: KRDS 표시가 있지만 프로젝트 디자인 프로필이 general입니다.`);
  }
  for (const q of S.requirements.questions || []) for (const id of q.about || []) if (!ids.has(id)) errs.push(`${q.id}: 없는 요구사항 ${id}를 가리킵니다.`);
  // 화면 연결
  if (S.screens && S.screens.screens.length) {
    const scr = new Set(S.screens.screens.map((s) => s.id));
    for (const s of S.screens.screens) for (const id of s.reqs) if (!ids.has(id)) errs.push(`${s.id}: 없는 요구사항 ${id}를 가리킵니다.`);
    for (const s of S.screens.screens) if (s.parent && !scr.has(s.parent)) errs.push(`${s.id}: 없는 상위 화면 ${s.parent}를 가리킵니다.`);
    if (new Set(S.screens.screens.map((s) => s.id)).size !== S.screens.screens.length) errs.push('screens.yaml: 화면 번호가 중복됩니다.');
    for (const r of reqs) for (const sid of r.links?.screens || []) if (!scr.has(sid)) errs.push(`${r.id}: 없는 화면 ${sid}를 가리킵니다.`);
    const needScreen = reqs.filter((r) => ['feature', 'content'].includes(r.type) && r.status !== 'dropped'
      && !S.screens.screens.some((s) => s.reqs.includes(r.id)) && !(r.links?.screens || []).length);
    for (const r of needScreen) errs.push(`${r.id}: 화면·기능 요구사항인데 연결된 화면이 없습니다.`);
  }
  // 실행 기록 ↔ 결과물 목록
  const runIds = new Map(S.runs.map((r) => [r.data.run_id, r.data]));
  for (const [key, entry] of Object.entries(S.outputs.outputs || {})) {
    const run = runIds.get(entry.run_id);
    if (!run) { errs.push(`outputs.yaml ${key}: 실행 기록 ${entry.run_id}가 없습니다.`); continue; }
    if (run.task_key !== key) errs.push(`outputs.yaml ${key}: 실행 기록의 작업 이름표(${run.task_key})와 다릅니다.`);
    for (const it of entry.items) {
      if (it.kind !== 'file') continue;
      const h = fileHash(path.join(dir, it.locator));
      if (!h) errs.push(`outputs.yaml ${key}: 결과물 파일이 없습니다 — ${it.locator}`);
      else if (it.sha256 && !sameHash(dir, it.locator, it.sha256) && !entry.pending) errs.push(`outputs.yaml ${key}: ${it.locator}가 기록 이후 직접 수정되었습니다. 실행(revise)으로 갱신하거나 기록을 다시 남기세요.`);
    }
  }
  // 승인
  for (const a of S.approvals) {
    const d = a.data;
    if (d.status === 'approved') {
      if (!d.approver || !d.approved_at) errs.push(`${a.file}: 승인 상태인데 승인자·승인 시각이 없습니다.`);
      for (const art of d.artifacts || []) {
        const h = fileHash(path.join(dir, art.archive || art.locator));
        if (!h) errs.push(`${a.file}: 승인된 결과물 파일이 없습니다 — ${art.archive || art.locator}`);
        else if (!sameHash(dir, art.archive || art.locator, art.sha256)) errs.push(`${a.file}: 승인 후 결과물이 바뀌었습니다 — ${art.locator}. 'approval recheck'로 재검토 필요 상태로 바꾸세요.`);
      }
    }
    if (!runIds.has(d.run_id)) errs.push(`${a.file}: 실행 기록 ${d.run_id}가 없습니다.`);
  }
  if (!quiet) report('형식·참조 검사', errs, warns);
  return { errs, warns };
}
// ---------- verify-quotes ----------
export function verifyQuotes(dir, { quiet = false } = {}) {
  const S = load(dir);
  const errs = [];
  const src = S.requirements.source_text;
  if (!src) { errs.push('requirements.yaml에 source_text(원문 텍스트 추출본 경로)가 없습니다.'); }
  else if (/(^|[\\/])reference[^\\/]*\.txt$/i.test(src)) errs.push(`source_text가 참고 자료 추출본(${src})입니다. 참고 자료는 요구사항의 근거가 될 수 없습니다 — 원문 추출본을 가리키세요.`);
  else if (!fs.existsSync(path.join(dir, src))) errs.push(`원문 텍스트가 없습니다: ${src}`);
  else {
    const norm = (s) => s.replace(/\s+/g, '').replace(/[“”"'‘’]/g, '');
    const raw = fs.readFileSync(path.join(dir, src), 'utf8');
    const text = norm(raw);
    const pages = new Map();
    const re = /=== 페이지 (\d+) ===([\s\S]*?)(?==== 페이지 \d+ ===|$)/g; let m;
    while ((m = re.exec(raw))) pages.set(Number(m[1]), norm(m[2]));
    if (!pages.size && !quiet && (S.requirements.requirements || []).length) console.log(`△ 원문 추출본에 쪽 표시(=== 페이지 N ===)가 없어 쪽 번호는 확인하지 못했습니다 — paxis extract로 다시 만드세요.`);
    for (const r of S.requirements.requirements || []) {
      if (r.source.file && path.normalize(r.source.file) !== path.normalize(src)) { errs.push(`${r.id}: 근거 파일(${r.source.file})이 원문 추출본(${src})이 아닙니다. 요구사항은 원문에서만 인용합니다.`); continue; }
      const q = norm(r.source.quote);
      if (q.length < 4) { errs.push(`${r.id}: 원문 인용이 비었거나 너무 짧습니다 — 원문 문장을 그대로 옮기세요.`); continue; }
      if (!text.includes(q)) { errs.push(`${r.id}: 원문 인용을 원문에서 찾을 수 없습니다 — “${r.source.quote.slice(0, 40)}”`); continue; }
      if (pages.size && !(pages.get(r.source.page) || '').includes(q)) {
        const real = [...pages].filter(([, t]) => t.includes(q)).map(([n]) => n);
        errs.push(`${r.id}: 인용이 ${r.source.page}쪽이 아니라 ${real.length ? real.join(', ') + '쪽' : '여러 쪽에 걸친 위치'}에 있습니다.`);
      }
    }
  }
  if (!quiet) report('원문 인용 검사', errs);
  return { errs };
}

// ---------- run ----------
export function nextId(dir, sub, prefix) {
  const day = new Date().toLocaleDateString('sv-SE').replace(/-/g, '');
  const d = path.join(dir, sub);
  const n = fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.startsWith(`${prefix}-${day}-`)).reduce((m, f) => Math.max(m, seqOf(f)), 0) : 0;
  let id = tagged(`${prefix}-${day}-${String(n + 1).padStart(3, '0')}`);
  for (let k = 2; fs.existsSync(path.join(d, `${id}.yaml`)); k++) id = tagged(`${prefix}-${day}-${String(n + k).padStart(3, '0')}`);
  return id;
}
export function saveOutputs(dir, o) { writeYaml(path.join(dir, 'outputs.yaml'), o, '# P.AXIS 결과물 목록 — 작업 이름표별 현재 결과물 (자동 작성)'); }

export function runStart(dir, a) {
  const stage = a.stage, target = a.target, variant = a.variant || 'main';
  if (!stage || !target || !a.skill || !a.executor) fail('필수: --stage --target --skill 이름@버전 --executor 이름', EXIT.usage);
  if (!STAGES.includes(stage)) fail(`단계는 ${STAGES.join(', ')} 중 하나여야 합니다.`, EXIT.usage);
  const taskKey = `${stage}:${target}:${variant}`;
  ensureLatest(dir, a, '실행 시작');
  // git 저장소가 아니면 입력의 커밋을 확인할 수 없다 — 조용히 통과하지 않고 멈춘다(--no-git-check는 기록에 남김)
  const noGit = !isGitRepo(dir);
  if (noGit && !a['no-git-check']) {
    console.error('✖ 커밋 확인 불가 — git 저장소가 아닙니다(paxis git-init).');
    console.error('  실행 기록의 입력 버전(커밋)을 남길 수 없습니다. 프로젝트 폴더를 저장소로 만든 뒤 다시 실행하세요:');
    console.error(`   node paxis.mjs git-init --project "${dir}"`);
    console.error('  저장소 없이 진행하려면 --no-git-check 를 붙이세요(실행 기록에 “커밋 확인 안 함”으로 남습니다).');
    process.exit(EXIT.uncommitted);
  }
  const S = load(dir);
  const sameKey = S.runs.map((r) => r.data).filter((r) => r.task_key === taskKey);
  const active = sameKey.find((r) => r.status === 'running');
  if (active) fail(`같은 작업(${taskKey})이 이미 작업 중입니다: ${active.run_id} (실행자 ${active.executor}). 끝나거나 실패로 정리된 뒤 실행하세요.`, EXIT.busy);
  const existing = S.outputs.outputs?.[taskKey];
  let mode = a.mode;
  const uncommitted = list(a.inputs).filter((p) => isUncommitted(dir, p));
  if (uncommitted.length && !a['allow-uncommitted']) {
    console.error('✖ 커밋되지 않은 입력 파일이 있습니다. 실행 기록의 입력 버전(커밋)이 실제 내용과 맞지 않게 됩니다:');
    for (const p of uncommitted) console.error(`   - ${p}`);
    console.error('  입력 파일을 먼저 커밋한 뒤 다시 실행하세요.');
    console.error('  커밋 없이 진행하려면 --allow-uncommitted 를 붙이세요(이 파일들의 커밋은 null로 기록됩니다).');
    process.exit(EXIT.uncommitted);
  }
  const inputs = list(a.inputs).map((p) => inputVersion(dir, p));
  const explIn = list(a.inputs).filter((p) => /(^|[\\/])03-design[\\/](directions|drafts)[\\/]/.test(p.replace(/\\/g, '/')) || /^03-design\/(directions|drafts)\//.test(p.replace(/\\/g, '/')));
  if (['04-proposal', '05-dev', '06-ops'].includes(stage) && explIn.length) {
    const ok = a['allow-exploration-input'] && a['allow-exploration-input'] !== true && (S.decisions?.decisions || []).some((x) => x.id === String(a['allow-exploration-input']));
    if (!ok) fail(`탐색 미리보기·초안은 ${stage}의 입력이 아닙니다: ${explIn.join(', ')} — 승인된 시안·토큰을 쓰세요. 채택한 탐색 결과를 그대로 쓰려면 결정 번호와 함께 --allow-exploration-input DEC-… (검증·승인 절차는 그대로)`);
  }
  let order = null;
  if (a['order-file'] && a['order-file'] !== true) {
    const of = path.join(dir, String(a['order-file'])); if (!fs.existsSync(of)) fail(`작업 요청 파일이 없습니다: ${a['order-file']}`);
    const o = YAML.parse(fs.readFileSync(of, 'utf8')) || {};
    const bad = Object.keys(o).filter((k) => !['mode', 'keep', 'change', 'free', 'targets', 'done_when'].includes(k)); if (bad.length) fail(`작업 요청 양식에 없는 칸: ${bad.join(', ')} (mode·keep·change·free·targets·done_when)`);
    if (o.mode && !['explore', 'build'].includes(o.mode)) fail('작업 요청 mode는 explore(탐색) 또는 build(확정 방향 구현)');
    const apD = S.approvals.map((x) => x.data).filter((d) => d.stage === '03-design' && d.status === 'approved').sort((x, y) => String(y.approved_at).localeCompare(String(x.approved_at)))[0];
    const vp = path.join(dir, '03-design', 'direction.yaml');
    order = { basis: { design_approval: apD?.approval_id || null, direction_sha256: fs.existsSync(vp) ? fileHash(vp) : null }, ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'mode' ? v : [].concat(v || []).map(String)])) };
    if (!order.done_when?.length) info('△ 작업 요청에 완료 근거(done_when)가 없습니다 — 무엇을 보면 끝났다고 판단할지 적으세요.');
  }
  const cause = a.cause && a.cause !== true ? String(a.cause) : null;
  if (cause && !['input', 'direction', 'method', 'generation', 'scope'].includes(cause)) fail('--cause 는 input|direction|method|generation|scope 중 하나(수정 원인)', EXIT.usage);
  const XB = (readYaml(path.join(dir, 'briefs', '03-design.yaml'), {}) || {}).exploration || {};
  if (stage === '03-design' && XB.rounds_max && ['revise', 'new_variant'].includes(a.mode) && sameKey.filter((r) => ['revise', 'new_variant'].includes(r.mode)).length >= Number(XB.rounds_max)) info(`△ 디자인 수정·새 안이 정한 한도(${XB.rounds_max}회)에 닿았습니다 — 같은 방식으로 다시 만들기보다 입력·방향·제작 방식 중 무엇을 바꿀지 먼저 보고하세요.`);
  const startText = readText(dir, a, 'instruction', 'instruction-file');
  const crId = a.cr && a.cr !== true ? String(a.cr) : null;
  if (crId) { const c = (load(dir).changeRequests?.change_requests || []).find((x) => x.id === crId); if (!c) fail(`수정 요청이 없습니다: ${crId}`); if (c.decision !== 'accept') fail(`${crId}는 반영 결정(accept)이 나지 않았습니다(현재 ${c.decision || '결정 전'}). PM 결정 뒤 실행하세요.`); }
  let parent = null;
  if (existing) {
    if (!mode) {
      console.error(`✖ 같은 작업 이름표의 결과물이 이미 있습니다: ${taskKey}`);
      for (const it of existing.items) console.error(`   - ${it.kind}: ${it.locator}`);
      console.error('  실행 방식을 정해 다시 실행하세요:');
      console.error('   --mode resume       같은 입력으로 실패한 작업을 이어서');
      console.error('   --mode revise       입력이 바뀌어 같은 결과물을 갱신');
      console.error(`   --mode new_variant --variant ${nextVariant(S, stage, target)}   다른 안을 새로 만들기`);
      process.exit(EXIT.needMode);
    }
    if (mode === 'new_variant') fail(`이 이름표(${taskKey})에는 이미 결과물이 있습니다. 새 안은 다른 변형 이름으로: --variant ${nextVariant(S, stage, target)}`, EXIT.usage);
    // 직접 수정 흔적
    const edited = existing.items.filter((it) => it.kind === 'file' && it.sha256 && fileHash(path.join(dir, it.locator)) && !sameHash(dir, it.locator, it.sha256));
    if (edited.length && !existing.pending && !a['accept-manual-edits']) {
      console.error('✖ 기록 이후 누군가 직접 고친 결과물이 있어 덮어쓰지 않습니다:');
      for (const it of edited) console.error(`   - ${it.locator}`);
      console.error('  수정 내용을 확인한 뒤 유지하려면 --accept-manual-edits 를 붙여 다시 실행하세요.');
      process.exit(EXIT.manualEdit);
    }
    const last = sameKey[sameKey.length - 1];
    parent = existing.run_id;
    if (mode === 'resume') {
      if (last && !['failed', 'cancelled'].includes(last.status)) fail(`resume은 실패·취소된 작업을 이어갈 때만 씁니다. 마지막 실행(${last.run_id})은 '${STATUS_KO[last.status]}' 상태입니다. 입력이 바뀌었다면 --mode revise.`, EXIT.usage);
      const changed = inputs.filter((i) => { const prev = (last?.inputs || []).find((p) => p.path === i.path); return prev && prev.sha256 !== i.sha256; });
      if (changed.length) fail(`입력이 바뀌었습니다(${changed.map((c) => c.path).join(', ')}). 이어서가 아니라 --mode revise로 실행하세요.`, EXIT.usage);
    }
  } else {
    const lastFailed = [...sameKey].reverse().find((r) => ['failed', 'cancelled'].includes(r.status));
    if (mode === 'resume' && lastFailed) parent = lastFailed.run_id;
    else if (mode === 'resume' || mode === 'revise') fail(`이어가거나 갱신할 이전 결과물이 없습니다(${taskKey}). 방식 없이 처음 실행하세요.`, EXIT.usage);
    mode = mode || (variant === 'main' ? 'first' : 'new_variant');
  }
  if (['04-proposal', '05-dev', '06-ops'].includes(stage)) stageBrief(dir, stage); // 예전 프로젝트에 4~6단계 요청 양식이 없으면 라이브러리에서 복사
  const run = {
    run_id: nextId(dir, 'runs', 'RUN'), task_key: taskKey, mode, skill: a.skill, model: a.model || null,
    executor: a.executor, brief: a.brief || null, started_at: now(), updated_at: now(), ended_at: null,
    status: 'running', last_step: null, parent_run: parent, inputs, outputs: [], checks: [], failure: null,
    instructions: startText ? [{ id: nextInsId(dir), at: now(), by: String(a.by || a.executor), kind: mode === 'revise' ? 'revise' : 'start', text: startText, ...(order ? { order } : {}), ...(cause ? { cause } : {}) }] : [],
    events: [{ at: now(), event: 'start', detail: `mode=${mode}` }, ...(noGit ? [{ at: now(), event: 'no-git-check', detail: 'git 저장소가 아님 — 입력 커밋을 확인하지 않고 진행(--no-git-check)' }] : [])],
    ...(stage === '03-design' ? designContext(dir) : {}),
  };
  saveRun(dir, run);
  if (noGit) info('△ git 저장소가 아니라 입력 커밋을 확인하지 않았습니다(--no-git-check — 실행 기록에 남김). paxis git-init으로 저장소를 만드세요.');
  if (run.instructions.length) info(`ℹ 시작 지시 기록: ${run.instructions[0].id}`);
  if (crId) crUpdate(dir, crId, (c) => { c.runs = [...new Set([...(c.runs || []), run.run_id])]; if (['decided', 'classified'].includes(c.status)) c.status = 'in_progress'; return { by: run.executor, event: 'run', detail: `${run.run_id} ${run.task_key}` }; });
  if (existing && mode !== 'new_variant') {
    info(`ℹ 기존 결과물을 이어서 처리합니다 (${existing.run_id} 기준):`);
    for (const it of existing.items) info(`   - ${it.kind}: ${it.locator}${it.external_id ? ` [${it.external_id}]` : ''}`);
  }
  info(run.run_id);
}
export function nextVariant(S, stage, target) {
  const used = new Set(Object.keys(S.outputs.outputs || {}).filter((k) => k.startsWith(`${stage}:${target}:`)).map((k) => k.split(':')[2]));
  for (const c of 'BCDEFGHIJK') if (!used.has(c)) return c;
  return 'Z';
}
export function runStep(dir, id, name) {
  const run = loadRun(dir, id);
  if (run.status !== 'running') fail(`작업 중인 실행이 아닙니다 (${STATUS_KO[run.status]}).`);
  run.last_step = name; run.events.push({ at: now(), event: 'step', detail: name }); saveRun(dir, run); info(`✔ ${id} 단계 기록: ${name}`);
}
export function runOutput(dir, id, a) {
  const run = loadRun(dir, id);
  if (run.status !== 'running') fail(`작업 중인 실행에만 결과물을 등록할 수 있습니다 (${STATUS_KO[run.status]}).`);
  const kind = a.kind || 'file'; const locator = a.locator;
  if (!locator) fail('필수: --locator (파일 경로, Figma 노드 주소, 배포 주소)', EXIT.usage);
  if (kind === 'file' && !fs.existsSync(path.join(dir, locator))) fail(`파일이 없습니다: ${locator}`);
  const item = { kind, locator, external_id: a['external-id'] || null, sha256: kind === 'file' ? artifactHash(dir, locator) : null };
  run.outputs = run.outputs.filter((o) => o.locator !== locator).concat(item);
  run.events.push({ at: now(), event: 'output', detail: locator }); saveRun(dir, run);
  const O = readYaml(path.join(dir, 'outputs.yaml'), { outputs: {} }); O.outputs ||= {};
  const cur = O.outputs[run.task_key] || { items: [] };
  cur.items = cur.items.filter((o) => o.locator !== locator).concat(item);
  cur.run_id = run.run_id; cur.updated_at = now(); cur.pending = true;
  O.outputs[run.task_key] = cur; saveOutputs(dir, O);
  info(`✔ 결과물 등록: ${locator}`);
}
// 채점표 채점(기획안 10장 06): 규칙 검사 + AI 채점, 미달이면 다시 생성(최대 retries회) 뒤에도 미달이면 사람에게.
// 채점표는 실행 스킬의 references/rubric.yaml. 시도는 실행 이벤트(rubric:pass|fail|escalated)로 남는다.
export function rubricOf(skillRef) {
  const name = String(skillRef || '').split('@')[0];
  const p = path.join(LIB, 'skills', name, 'references', 'rubric.yaml');
  return fs.existsSync(p) ? { ...(readYaml(p, {}) || {}), file: path.relative(LIB, p).replace(/\\/g, '/') } : null;
}
export function runScore(dir, id, a) {
  const run = loadRun(dir, id);
  const R = rubricOf(a.rubric || run.skill);
  if (!R || !(R.items || []).length) fail(`채점표가 없습니다: ${String(a.rubric || run.skill).split('@')[0]} (skills/<스킬>/references/rubric.yaml)`, EXIT.usage);
  const given = Object.fromEntries(list(a.scores).map((kv) => kv.split('=').map((x) => x.trim())).filter((x) => x.length === 2));
  const keys = R.items.map((x) => x.key);
  const missing = keys.filter((k) => !(k in given)); const extra = Object.keys(given).filter((k) => !keys.includes(k));
  if (!a.scores || missing.length || extra.length) fail(`--scores에 모든 항목을 0~3으로 적으세요: ${R.items.map((x) => `${x.key}(${x.name})`).join(', ')}${missing.length ? ` — 빠짐: ${missing.join(', ')}` : ''}${extra.length ? ` — 없는 항목: ${extra.join(', ')}` : ''}`, EXIT.usage);
  const sc = Object.fromEntries(keys.map((k) => [k, Number(given[k])]));
  if (Object.values(sc).some((n) => !Number.isInteger(n) || n < 0 || n > 3)) fail('점수는 0~3 정수입니다.', EXIT.usage);
  const min = Number(R.pass?.min_each ?? 2); const retries = Number(R.retries ?? 2);
  const low = R.items.filter((x) => sc[x.key] < min);
  const detail = R.items.map((x) => `${x.name}${sc[x.key]}`).join(' ');
  const fails = (run.events || []).filter((e) => e.event === 'rubric:fail').length;
  if (!low.length) {
    run.checks = run.checks.filter((c) => c.name !== 'rubric').concat({ name: 'rubric', result: 'pass', detail: `${detail}${fails ? ` (다시 생성 ${fails}회 뒤 통과)` : ''}` });
    run.events.push({ at: now(), event: 'rubric:pass', detail }); saveRun(dir, run);
    info(`✔ 채점 통과: ${detail} — ${R.file}`); return;
  }
  const lowTxt = low.map((x) => `${x.name}(${sc[x.key]}점: 2점 기준 “${x['2'] || '-'}”)`).join(' / ');
  if (fails < retries) {
    run.checks = run.checks.filter((c) => c.name !== 'rubric').concat({ name: 'rubric', result: 'fail', detail: `${detail} — 미달: ${low.map((x) => x.name).join(', ')} (다시 생성 ${fails + 1}/${retries})` });
    run.events.push({ at: now(), event: 'rubric:fail', detail }); saveRun(dir, run);
    console.error(`✖ 채점 미달 — ${lowTxt}`);
    console.error(`  미달 항목만 다시 만들고(나머지는 그대로) 다시 채점하세요. 다시 생성 ${fails + 1}/${retries}회.`);
    process.exit(EXIT.invalid);
  }
  // 다시 생성 retries회 뒤에도 미달 → 사람에게
  run.checks = run.checks.filter((c) => c.name !== 'rubric').concat({ name: 'rubric', result: 'conditional', detail: `${detail} — 다시 생성 ${retries}회 뒤에도 미달: ${low.map((x) => x.name).join(', ')} → 사람 판단 필요` });
  run.events.push({ at: now(), event: 'rubric:escalated', detail }); saveRun(dir, run);
  console.error(`△ 다시 생성 ${retries}회 뒤에도 미달 — ${lowTxt}`);
  console.error('  더 만들지 말고 사람(지정 검토자)에게 넘깁니다: 보고서 “확인이 필요한 것”에 미달 항목과 시도한 것을 적고 run finish --status review.');
  process.exit(EXIT.needMode);
}
// 모범 답안(기획안 10장 04): 승인되고 채점을 통과한 결과물을 스킬의 모범 답안(최대 3개)으로 올린다.
export const EXEMPLAR_MAX = 3;
export const exemplarRoot = (skill) => (process.env.PAXIS_EXEMPLAR_LIB ? path.join(path.resolve(process.env.PAXIS_EXEMPLAR_LIB), skill) : path.join(LIB, 'skills', skill, 'references', 'exemplars'));
export function exemplarCmd(dir, sub, arg, a) {
  if (sub === 'list') {
    const skills = a.skill ? [String(a.skill)] : fs.readdirSync(path.join(LIB, 'skills'));
    let n = 0;
    for (const s of skills) { const idx = readYaml(path.join(exemplarRoot(s), 'exemplars.yaml'), { exemplars: [] }) || { exemplars: [] }; for (const x of idx.exemplars || []) { n++; info(`${s}  ${x.file}  — ${x.why || ''} (${x.from} · ${x.approval} · 채점 ${x.rubric})`); } }
    if (!n) info('모범 답안이 없습니다.'); return;
  }
  if (sub !== 'promote') fail('사용법: exemplar promote --approval <APV> --locator <파일> --why "왜 좋은지" --checked | exemplar list [--skill 스킬]', EXIT.usage);
  if (!a.approval || !a.locator || !a.why || a.why === true) fail('필수: --approval <승인 묶음> --locator <파일> --why "무엇이 좋은지(다음 실행이 배울 점)"', EXIT.usage);
  const S = load(dir); const P = S.project || {};
  const ap = S.approvals.map((x) => x.data).find((d) => d.approval_id === a.approval);
  if (!ap) fail(`승인 묶음이 없습니다: ${a.approval}`);
  if (ap.status !== 'approved') fail(`${ap.approval_id}: 승인된 묶음만 모범 답안이 됩니다(지금 ${ap.status}).`);
  const art = (ap.artifacts || []).find((x) => x.locator === a.locator);
  if (!art) fail(`${ap.approval_id}에 ${a.locator}가 없습니다 — 승인된 결과물만 올립니다.`);
  if (!sameHash(dir, art.archive || art.locator, art.sha256)) fail(`${a.locator}: 승인 뒤 파일이 바뀌었습니다 — 승인된 판만 올립니다.`);
  const run = loadRun(dir, ap.run_id); const skill = String(run.skill || '').split('@')[0];
  const rb = (run.checks || []).find((c) => c.name === 'rubric');
  if (!rb || rb.result !== 'pass') fail(`${ap.run_id}: 채점(run score)을 통과한 실행의 결과물만 모범 답안이 됩니다.`);
  if (!a.checked) fail('모범 답안은 공용 라이브러리(팀 전체·모든 프로젝트)에 들어갑니다. 고객사 이름·대외비·개인정보를 지웠거나 없음을 확인했으면 --checked를 붙이세요.', EXIT.needMode);
  const src = path.join(dir, art.archive || art.locator); const text = /\.(md|ya?ml|json|html?|txt|csv)$/i.test(src) ? fs.readFileSync(src, 'utf8') : '';
  // 시험 문제 정답 노출 방지(evals와 같은 사업이면 점수가 부풀음)
  const evalDir = path.join(LIB, 'evals', skill);
  if (text && fs.existsSync(evalDir)) {
    const quotes = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/expected.*\.ya?ml$/i.test(e.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/quote:\s*["']?([^"'\n]{12,})/g)) quotes.push(m[1].trim()); } }; walk(evalDir);
    const hit = quotes.find((q) => text.includes(q)); if (hit) fail(`시험 문제(evals/${skill})의 정답 문장이 들어 있습니다 — 모범 답안은 시험과 다른 사업으로 둡니다(“${hit.slice(0, 30)}…”).`);
  }
  if (text) { const leaks = [P.client, P.name].filter((s) => s && String(s).length >= 2 && text.includes(String(s))); if (leaks.length) fail(`고객사·프로젝트 이름이 남아 있습니다: ${leaks.join(', ')} — 지우거나 바꾼 판을 승인받아 올리세요.`); }
  const root = exemplarRoot(skill); fs.mkdirSync(root, { recursive: true });
  const idxP = path.join(root, 'exemplars.yaml'); const idx = readYaml(idxP, { exemplars: [] }) || { exemplars: [] }; const items = idx.exemplars || [];
  const name = `${String(P.id || 'project').replace(/[^a-z0-9-]/gi, '-')}-${path.basename(a.locator)}`;
  if (items.some((x) => x.file === name) && !a.force) fail(`이미 모범 답안입니다: ${name}`, EXIT.busy);
  fs.copyFileSync(src, path.join(root, name));
  const rest = items.filter((x) => x.file !== name);
  rest.push({ file: name, why: String(a.why), from: String(P.id || '-'), approval: ap.approval_id, run: ap.run_id, rubric: rb.detail || 'pass', at: now() });
  while (rest.length > EXEMPLAR_MAX) { const old = rest.shift(); const op = path.join(root, old.file); if (fs.existsSync(op)) fs.rmSync(op); info(`  가장 오래된 모범 답안을 뺐습니다: ${old.file}`); }
  writeYamlList(idxP, 'exemplars', rest, `# ${skill} 모범 답안 — 승인·채점 통과 결과물(최대 ${EXEMPLAR_MAX}개). paxis exemplar promote가 씁니다. 스킬은 형식·수준의 기준으로만 보고, 내용을 베끼지 않습니다.`);
  info(`✔ 모범 답안: ${skill}/${name} (${rest.length}/${EXEMPLAR_MAX}) — PR로 올리고, 스킬 version을 올린 뒤 evals 재시험.`);
}
export function runFinish(dir, id, a) {
  const run = loadRun(dir, id);
  const to = a.status;
  const allowed = ['checking', 'review', 'failed', 'cancelled', 'changes_requested'];
  if (!allowed.includes(to)) fail(`--status 는 ${allowed.join(', ')} 중 하나`, EXIT.usage);
  if (to === 'changes_requested') {
    if (run.status !== 'review') fail(`수정 요청(반려)은 검토 대기인 실행에만 남깁니다 (${STATUS_KO[run.status]}).`);
    const stg = run.task_key.split(':')[0]; const who = reviewerOf(readYaml(path.join(dir, 'project.yaml'), {}) || {}, stg, a.by && a.by !== true ? String(a.by) : '');
    if (!who.ok) fail(`반려는 ${stg} 단계의 지정 검토자만 남깁니다(--by). ${who.why}`);
    if (who.warn) info(`△ ${who.warn}`);
    a = { ...a, by: who.label };
    if (!a.reason || a.reason === true) fail('반려에는 --reason(무엇이 어떤 기준과 어긋나는지)이 필요합니다.');
  }
  if (to === 'review') {
    if (!run.outputs.length) fail('등록된 결과물이 없어 검토로 넘길 수 없습니다.');
    if (!run.checks.length) fail('자동 검사 기록이 없어 검토로 넘길 수 없습니다. run check로 결과를 남기세요.');
    if (run.checks.some((c) => c.result === 'fail')) fail('실패한 검사가 있어 검토로 넘길 수 없습니다.');
  }
  run.status = to; run.ended_at = ['review', 'failed', 'cancelled', 'changes_requested'].includes(to) ? now() : null;
  if (to === 'failed' || to === 'cancelled') run.failure = a.reason ? String(a.reason) : (to === 'failed' ? '사유 미기재' : null);
  run.events.push({ at: now(), event: `finish:${to}`, ...(a.reason ? { detail: to === 'changes_requested' ? `${a.by}: ${a.reason}` : String(a.reason) } : {}) });
  saveRun(dir, run);
  const O = readYaml(path.join(dir, 'outputs.yaml'), { outputs: {} });
  const cur = O.outputs?.[run.task_key];
  if (cur && cur.run_id === run.run_id && (to === 'review' || to === 'checking')) {
    cur.items = cur.items.map((it) => (it.kind === 'file' ? { ...it, sha256: artifactHash(dir, it.locator) } : it));
    cur.pending = false; cur.updated_at = now(); saveOutputs(dir, O);
    run.outputs = cur.items.filter((it) => run.outputs.some((o) => o.locator === it.locator)); saveRun(dir, run);
  }
  info(`✔ ${id} → ${STATUS_KO[to]}`);
}
export function runStale(dir, a) {
  const hours = Number(a.hours || STALE_HOURS_DEFAULT);
  const S = load(dir); let n = 0;
  for (const { data: r } of S.runs) {
    if (r.status === 'running' && (Date.now() - Date.parse(r.updated_at)) / 36e5 >= hours) {
      n++; info(`△ 중단 의심: ${r.run_id} (${r.task_key}, 실행자 ${r.executor}, 마지막 갱신 ${r.updated_at}, 마지막 단계 ${r.last_step ?? '없음'})`);
    }
  }
  if (!n) info(`✔ ${hours}시간 넘게 멈춘 실행이 없습니다.`);
}
export function runList(dir) {
  const S = load(dir);
  for (const { data: r } of S.runs) info(`${r.run_id}  ${STATUS_KO[r.status].padEnd(6)}  ${r.task_key}  ${r.mode}  ${r.executor}  ${r.skill}`);
}

// ---------- approval ----------
export const apvPath = (dir, id) => path.join(dir, 'approvals', `${id}.yaml`);
export function approvalDraft(dir, a) {
  const run = loadRun(dir, a.run);
  if (run.status !== 'review') fail(`검토 대기 상태의 실행만 승인 묶음을 만들 수 있습니다 (${STATUS_KO[run.status]}).`);
  const S = load(dir);
  const watch = list(a.invalidate);
  const reqs = S.requirements.requirements || [];
  const reqIds = watch.length ? watch : (run.task_key.startsWith('01-rfp:requirements') ? reqs.map((r) => r.id) : []);
  const req_hashes = Object.fromEntries(reqIds.map((id) => { const r = reqs.find((x) => x.id === id); if (!r) fail(`없는 요구사항: ${id}`); return [id, objHash(reqCore(r))]; }));
  const d = {
    approval_id: nextId(dir, 'approvals', 'APV'), task_key: run.task_key, run_id: run.run_id, stage: run.task_key.split(':')[0],
    inputs: run.inputs.length ? run.inputs.map((i) => inputVersion(dir, i.path)) : [inputVersion(dir, 'requirements.yaml')],
    source_commit: git(dir, ['rev-parse', 'HEAD']),
    artifacts: (() => { const cur = S.outputs.outputs?.[run.task_key]?.run_id === run.run_id ? S.outputs.outputs[run.task_key].items : []; const all = [...run.outputs, ...cur.filter((c) => !run.outputs.some((o) => o.locator === c.locator))]; return all; })().filter((o) => o.kind === 'file' || a.archive).map((o) => ({
      locator: o.locator, archive: o.kind === 'file' ? null : (a.archive || null),
      sha256: artifactHash(dir, o.kind === 'file' ? o.locator : a.archive), deploy_url: o.kind === 'deploy' ? o.locator : null,
    })),
    checks: run.checks, approver: null, approved_at: null, conditions: [], client_evidence: null, status: 'draft',
    invalidated_by: { requirements: reqIds, req_hashes, tokens: Boolean(a.tokens) },
  };
  if (!d.artifacts.length) fail('보관할 결과물이 없습니다. 배포 결과물은 --archive 보관본경로 를 함께 주세요.');
  const noHash = d.artifacts.filter((x) => !x.sha256);
  if (noHash.length) fail(`결과물 파일이 없어 지문을 만들 수 없습니다: ${noHash.map((x) => x.archive || x.locator).join(', ')} — 파일·보관본(--archive) 경로를 확인하세요.`);
  writeYaml(apvPath(dir, d.approval_id), d, '# P.AXIS 승인 묶음 — 검토 요청(PR)에 함께 올립니다. 승인자·시각은 approval approve가 채웁니다.');
  info(d.approval_id);
}
export function approvalApprove(dir, id, a) {
  const p = apvPath(dir, id); if (!fs.existsSync(p)) fail(`승인 묶음이 없습니다: ${id}`);
  const d = readYaml(p);
  if (!a.approver) fail('필수: --approver 이름', EXIT.usage);
  ensureLatest(dir, a, '승인');
  const S = load(dir);
  const who = reviewerOf(S.project, d.stage, a.approver);
  if (!who.ok) fail(who.why);
  const note = a.note && a.note !== true ? String(a.note) : null;
  if (d.stage === '04-proposal' && !a['client-evidence'] && !d.client_evidence) fail('고객 시안 단계는 고객 승인 근거(--client-evidence)가 필요합니다.');
  if (d.stage === '06-ops' && !a['client-evidence'] && !d.client_evidence) fail('납품 단계는 고객 검수확인서(--client-evidence)가 필요합니다.');
  const cond = (d.checks || []).filter((c) => c.result === 'conditional');
  if (cond.length && !condList(a.condition).length) fail(`조건부 검사가 있습니다(${cond.map((c) => `${c.name}: ${c.detail}`).join(' / ')}). 승인하려면 --condition "조건"을 적으세요.`);
  // 앞 단계 순서: 앞 단계에 재검토 필요 승인이 있거나, 실행만 있고 승인이 없으면 막는다.
  for (const st of STAGES.slice(0, STAGES.indexOf(d.stage))) {
    const aps = S.approvals.map((x) => x.data).filter((x) => x.stage === st);
    if (aps.some((x) => x.status === 'needs_review')) fail(`앞 단계(${st})에 재검토 필요 승인이 있습니다. 그 단계를 먼저 다시 승인받으세요.`);
    const ran = S.runs.some((r) => r.data.task_key.startsWith(st + ':') && !r.data.task_key.split(':')[1].startsWith('report') && ['review', 'approved', 'needs_review'].includes(r.data.status));
    if (ran && !aps.some((x) => x.status === 'approved')) fail(`앞 단계(${st})에 승인되지 않은 결과물이 있습니다. 그 단계를 먼저 승인받으세요.`);
  }
  for (const art of d.artifacts) { if (!sameHash(dir, art.archive || art.locator, art.sha256)) fail(`승인 묶음을 만든 뒤 결과물이 바뀌었습니다: ${art.locator}. 묶음을 다시 만드세요.`); }
  d.approver = who.label; d.approved_at = now(); d.status = 'approved';
  if (note) d.note = note;
  if (who.warn) info(`△ ${who.warn}`);
  if (a['client-evidence']) d.client_evidence = String(a['client-evidence']);
  d.conditions = condList(a.condition);
  // 앞 단계 승인과, 이번 승인으로 대체될 같은 작업의 이전 승인에 남은 조건을 이어받는다.
  // 같은 작업의 이전 승인(이번 승인으로 대체됨)의 조건은 이 승인 자신의 조건으로 잇고(대체된 번호로 이월하지 않음), 다른 단계 승인의 조건은 “이월(그 승인)”.
  // 예전에 대체된 승인 번호로 붙은 이월 표시는 그 승인을 대체한 승인 번호로 고쳐 단다.
  const replacedBy = new Map(S.approvals.map((x) => x.data).filter((x) => x.status === 'revoked').map((x) => [x.approval_id, ((x.conditions || []).map((c) => c.match(/^(APV-[\w-]+)로 대체됨$/)).find(Boolean) || [])[1]]).filter(([, v]) => v));
  const taskOf = new Map(S.approvals.map((x) => [x.data.approval_id, x.data.task_key]));
  const live = (aid) => { let cur = aid; for (let i = 0; i < 10 && replacedBy.has(cur); i++) cur = replacedBy.get(cur); return taskOf.get(cur) === d.task_key ? id : cur; }; // 이번 승인으로 대체될 같은 작업 승인이면 이 승인
  const relabel = (c, owner) => { const m = c.match(/^이월\((APV-[\w-]+)\):\s*([\s\S]*)$/); if (!m) return owner === id ? c : `이월(${owner}): ${c}`; const to = live(m[1]); return to === id ? m[2] : `이월(${to}): ${m[2]}`; };
  const carried = [...new Set(S.approvals.map((x) => x.data).filter((x) => x.status === 'approved' && x.approval_id !== id && (STAGES.indexOf(x.stage) < STAGES.indexOf(d.stage) || x.task_key === d.task_key)).flatMap((x) => (x.conditions || []).filter((c) => !/대체됨/.test(c)).map((c) => relabel(c, x.task_key === d.task_key ? id : x.approval_id))))];
  for (const c of carried) if (!d.conditions.includes(c)) d.conditions.push(c);
  if (carried.length) info(`△ 앞 승인의 조건이 아직 남아 이 승인에 이어집니다: ${carried.join(' / ')}`);
  writeYaml(p, d, '# P.AXIS 승인 묶음');
  for (const { file, data: o } of S.approvals) {
    if (o.approval_id !== id && o.task_key === d.task_key && ['approved', 'needs_review'].includes(o.status)) {
      o.status = 'revoked'; o.conditions = [...(o.conditions || []), `${id}로 대체됨`];
      writeYaml(path.join(dir, file), o, '# P.AXIS 승인 묶음'); info(`ℹ 이전 승인 ${o.approval_id}은(는) ${id}로 대체되었습니다.`);
    }
  }
  const run = loadRun(dir, d.run_id); run.status = 'approved'; run.events.push({ at: now(), event: 'approved', detail: `${id} by ${who.label}${note ? ` — 메모: ${note}` : ''}` }); saveRun(dir, run);
  // 단계 표시: 승인된 가장 늦은 단계(project.yaml 지문은 식별 항목만이라 승인을 깨지 않음)
  const pf = path.join(dir, 'project.yaml');
  if (fs.existsSync(pf)) { const doc = YAML.parseDocument(fs.readFileSync(pf, 'utf8')); if (STAGES.indexOf(d.stage) > STAGES.indexOf(String(doc.get('stage')))) { doc.set('stage', d.stage); fs.writeFileSync(pf, doc.toString(), 'utf8'); } }
  // 1단계 요구사항 승인: 묶음에 든 요구사항의 status를 approved로(지문은 status 제외라 승인 유지)
  const ids = Object.keys(d.invalidated_by?.req_hashes || {});
  if (d.task_key.startsWith('01-rfp:requirements') && ids.length) {
    const rf = path.join(dir, 'requirements.yaml'); const doc = YAML.parseDocument(fs.readFileSync(rf, 'utf8'));
    const items = doc.get('requirements'); let n = 0;
    for (const it of items?.items || []) if (ids.includes(String(it.get('id'))) && it.get('status') === 'draft') { it.set('status', 'approved'); n++; }
    if (n) { fs.writeFileSync(rf, doc.toString(), 'utf8'); info(`ℹ 요구사항 ${n}건을 승인 상태로 바꿨습니다.`); }
  }
  info(`✔ ${id} 승인 (${who.label})${d.conditions.length ? ` — 조건: ${d.conditions.join(' / ')}` : ''}${note ? ` — 메모: ${note}` : ''}`);
  info('ℹ 이 기록은 검토 요청 전의 확인 기록입니다. 최종 관문은 git 승인(PR 리뷰 · CODEOWNERS 지정 검토자)입니다.');
}
// 지정 검토자 확인 — reviewers는 역할(또는 사람) 이름, project.yaml people은 역할 → 사람 연결.
// 연결이 있는 역할은 그 사람 이름이어야 하고 기록은 “이름(역할)”. 연결이 없으면 예전처럼 역할 이름으로 받되 경고(누가 했는지 확인 못함).
export function reviewerOf(project, stage, name) {
  const roles = project?.reviewers?.[stage] || []; const people = project?.people || {};
  const n = String(name ?? '').trim();
  const linked = roles.filter((r) => Array.isArray(people[r]) && people[r].length);
  for (const r of linked) if (people[r].includes(n)) return { ok: true, label: `${n}(${r})`, role: r };
  if (linked.includes(n)) return { ok: false, why: `“${n}”은(는) 역할 이름입니다 — 이 역할에 연결된 사람 이름으로 승인하세요: ${linked.map((r) => `${r} → ${people[r].join(', ')}`).join(' / ')}` };
  if (roles.includes(n)) return { ok: true, label: n, role: n, warn: `${n} 역할에 사람이 연결되어 있지 않아 누가 했는지 확인하지 못했습니다 — project.yaml에 people: { ${n}: [이름] }을 적으면 사람 이름으로 확인하고 “이름(${n})”으로 남깁니다.` };
  return { ok: false, why: `${n || '(빈 이름)'}은(는) ${stage} 단계의 지정 검토자가 아닙니다. 지정 검토자: ${roles.map((r) => (linked.includes(r) ? `${r}(${people[r].join(', ')})` : r)).join(', ') || '없음'}` };
}
export function approvalRecheck(dir) {
  const S = load(dir); const reqs = S.requirements.requirements || []; let n = 0;
  for (const { file, data: d } of S.approvals) {
    if (d.status !== 'approved') continue;
    const why = [];
    for (const [rid, h] of Object.entries(d.invalidated_by?.req_hashes || {})) {
      const r = reqs.find((x) => x.id === rid);
      if (!r) why.push(`${rid} 삭제`); else if (objHash(reqCore(r)) !== h && objHash(r) !== h) why.push(`${rid} 변경`);
    }
    for (const art of d.artifacts) { if (!sameHash(dir, art.archive || art.locator, art.sha256)) why.push(`${art.locator} 변경`); }
    if (why.length) {
      n++; d.status = 'needs_review'; writeYaml(path.join(dir, file), d, '# P.AXIS 승인 묶음');
      const run = S.runs.find((r) => r.data.run_id === d.run_id)?.data;
      if (run) { run.status = 'needs_review'; run.events.push({ at: now(), event: 'needs_review', detail: why.join(', ') }); saveRun(dir, run); }
      info(`△ ${d.approval_id} → 재검토 필요: ${why.join(', ')}`);
    }
  }
  if (!n) info('✔ 승인된 결과물 중 다시 검토할 것이 없습니다.');
}

// ---------- pr-check ----------
export function prCheck(dir) {
  const v = validate(dir, { quiet: true });
  const q = fs.existsSync(path.join(dir, 'requirements.yaml')) && (load(dir).requirements.requirements || []).length ? verifyQuotes(dir, { quiet: true }) : { errs: [] };
  const errs = [...v.errs, ...q.errs];
  const S = load(dir);
  // 기록 없는 결과물 막기: 단계 폴더 안 파일은 모두 결과물 목록에 있어야 함
  const registered = new Set(Object.values(S.outputs.outputs || {}).flatMap((e) => e.items.filter((i) => i.kind === 'file').map((i) => path.normalize(i.locator))));
  const bundles = [...registered].filter((x) => /^(04-proposal[\\/]review-\d+|06-ops[\\/]delivery-\d+)[\\/]manifest\.yaml$/.test(x)).map((x) => path.dirname(x) + path.sep);
  // 발표·보고서 폴더: 등록된 index.html 옆에 근거 목록(<폴더>.sources.json)이 있으면 그 폴더의 부속(assets·글꼴·캡처·PDF·PPTX)과 근거 목록은 index.html에 딸린 것
  const decks = [...registered].filter((x) => path.basename(x) === 'index.html' && fs.existsSync(path.join(dir, `${path.dirname(x)}.sources.json`))).map((x) => path.dirname(x));
  const inDeck = (rel) => decks.some((d) => rel.startsWith(d + path.sep) || rel === `${d}.sources.json`);
  const lineageOk = (rel) => rel === path.normalize('03-design/lineage.yaml') && derivedLineageOk(dir);
  // 제작 요청 묶음(design handoff)도 파생 기록 — 머리 주석의 지문이 본문과 같으면 인정(--out으로 다른 곳에 만든 것도)
  const handoffOk = (rel) => derivedHandoffOk(path.join(dir, rel));
  // 납품 묶음의 내부 기록(06-ops/delivery-NN.record.yaml): 묶음 manifest가 등록돼 있고 기록 속 고객용 manifest 지문이 지금 manifest와 같을 때
  const recordOk = (rel) => { const m = rel.match(/^06-ops[\\/](delivery-\d+)\.record\.yaml$/); if (!m) return false; const man = path.join('06-ops', m[1], 'manifest.yaml');
    if (!registered.has(path.normalize(man))) return false;
    const t = fs.readFileSync(path.join(dir, rel), 'utf8').replace(/\r\n/g, '\n'); const nl = t.indexOf('\n'); const h = t.slice(0, nl).match(/^# 지문 sha256:([0-9a-f]{64})$/);
    if (!h || sha256(t.slice(nl + 1)) !== h[1]) return false; // 손으로 고침
    try { return (YAML.parse(t) || {}).client_manifest_sha256 === fileHash(path.join(dir, man)); } catch { return false; } };
  // 디자인 참고(design ref): 브리프 references에 적힌 캡처·이미지는 결과물이 아니라 입력 — 브리프를 채운 뒤 실행을 시작하므로 실행 기록 밖에 있는 것이 정상
  const briefRefs = (() => { try { const B = readYaml(path.join(dir, 'briefs', '03-design.yaml'), {}) || {}; return new Set((B.references || []).flatMap((r) => (r && typeof r === 'object' ? [...(r.captures || []), r.source] : [r])).filter((x) => typeof x === 'string').map((x) => path.normalize(x))); } catch { return new Set(); } })();
  const refOk = (rel) => rel.startsWith(path.normalize('03-design/refs/')) && briefRefs.has(rel);
  const inBundle = (rel) => bundles.some((b) => rel.startsWith(b)) || inDeck(rel) || lineageOk(rel) || handoffOk(rel) || recordOk(rel) || refOk(rel);
  for (const st of STAGES) {
    const d = path.join(dir, st); if (!fs.existsSync(d)) continue;
    for (const f of walk(d)) { const rel = path.normalize(path.relative(dir, f)); if (!registered.has(rel) && !inBundle(rel) && !path.basename(f).startsWith('.')) errs.push(rel === path.normalize('03-design/lineage.yaml') ? '03-design/lineage.yaml이 pt --audience process가 만든 그대로가 아닙니다(손으로 고쳤거나 근거 목록이 없음) — pt --audience process로 다시 만드세요.'
      : rel === path.normalize('03-design/handoff.md') ? '03-design/handoff.md가 design handoff가 만든 그대로가 아닙니다(손으로 고쳤거나 지문이 없는 예전 판) — 원본을 고친 뒤 design handoff로 다시 만드세요.'
        : /^06-ops[\\/]delivery-\d+\.record\.yaml$/.test(rel) ? `${rel}: 납품 묶음 내부 기록이 묶음 manifest와 맞지 않습니다(손으로 고쳤거나 묶음이 등록되지 않음) — deliver pack으로 새 차수를 만드세요.`
          : `실행 기록 없는 결과물: ${rel}`); }
  }
  const req = path.join(dir, 'requirements.yaml');
  if (fs.existsSync(req) && (S.requirements.requirements || []).length && !registered.has('requirements.yaml')) errs.push('requirements.yaml이 실행 기록 없이 만들어졌습니다.');
  for (const { data: r } of S.runs) if (r.status === 'running') errs.push(`작업 중인 실행이 남아 있습니다: ${r.run_id}. 끝내거나 실패로 정리하세요.`);
  for (const { data: d, file } of S.approvals) if (d.status === 'needs_review') errs.push(`${file}: 재검토 필요 상태입니다.`);
  const crRuns = new Set((S.changeRequests?.change_requests || []).flatMap((c) => c.runs || []));
  const noInstr = S.runs.filter(({ data: r }) => ['review', 'checking'].includes(r.status) && !(r.instructions || []).length && !crRuns.has(r.run_id) && !(r.mode === 'revise' && r.parent_run)).map(({ data: r }) => r.run_id);
  const condApproved = S.approvals.map((x) => x.data).filter((d) => d.status === 'approved' && (d.conditions || []).filter((c) => !/대체됨/.test(c)).length);
  const crOpen = (S.changeRequests?.change_requests || []).filter((c) => c.decision === 'accept' && !['applied', 'confirmed', 'closed'].includes(c.status)).map((c) => c.id);
  const unresolved = S.runs.filter(({ data: r }) => ['review', 'checking'].includes(r.status)).flatMap(({ data: r }) => (r.instructions || []).filter((i) => !i.result).map((i) => i.id || r.run_id));
  const afterClose = S.runs.flatMap(({ data: r }) => (r.instructions || []).filter((i) => i.after_close && !i.result).map((i) => `${i.id}(${r.run_id})`));
  const warns = [...v.warns, ...(noInstr.length ? [`지시 원문이 없는 실행: ${noInstr.join(', ')} — 팀원의 지시는 run start --instruction 또는 run note로 남기세요.`] : []), ...(unresolved.length ? [`반영 결과가 기록되지 않은 지시: ${unresolved.join(', ')} — instruction result로 남기세요.`] : []), ...(crOpen.length ? [`반영 결정이 났지만 아직 반영 완료가 아닌 수정 요청: ${crOpen.join(', ')}`] : []), ...(afterClose.length ? [`실행이 끝난 뒤 받은 의견: ${afterClose.join(', ')} — 다음 수정 실행에서 반영하거나 instruction result rejected로 정리하세요.`] : []), ...condApproved.map((d) => `조건부 승인 ${d.approval_id}(${d.task_key}): ${d.conditions.filter((c) => !/대체됨/.test(c)).join(', ')}`)];
  report('검토 요청 검사', errs, warns);
  return errs.length ? EXIT.invalid : EXIT.ok;
}
// 03-design/lineage.yaml은 실행 결과물이 아니라 pt --audience process가 기록에서 다시 만드는 파생 기록(BRAIN.md처럼).
// 근거 목록(reports/*.sources.json)의 lineage 지문과 같을 때만 인정 — 손으로 고친 것은 결과물로 잡는다.
export function derivedLineageOk(dir) {
  const lp = path.join(dir, '03-design', 'lineage.yaml'); const rd = path.join(dir, 'reports'); if (!fs.existsSync(lp) || !fs.existsSync(rd)) return false;
  const h = fileHash(lp);
  return fs.readdirSync(rd).filter((x) => x.endsWith('.sources.json')).some((x) => { try { return JSON.parse(fs.readFileSync(path.join(rd, x), 'utf8')).lineage?.sha256 === h; } catch { return false; } });
}
// ---------- 지시 원문 · 결정 · 이력 ----------
// 지시 원문: 팀원이 Claude에게 실제로 한 말(시작 지시, 수정 지시, 의견, 답변)을 고치지 않고 실행 기록에 남긴다.
export const INSTRUCTION_KINDS = ['start', 'revise', 'feedback', 'answer'];
export function nextInsId(dir) {
  const n = allInstructions(load(dir)).reduce((m, i) => Math.max(m, seqOf(i.id)), 0) + 1;
  return tagged(`INS-${String(n).padStart(3, '0')}`);
}
// 지시가 실제로 어떻게 반영됐는지 기록한다(반영 / 일부 반영 / 반영 안 함 + 무엇을 어떻게).
export function instructionResult(dir, id, a) {
  if (!id || !new RegExp(`^INS-\\d{3,4}${ID_TAIL}$`).test(id)) fail('사용법: instruction result <INS-번호> --result applied|partial|rejected|deferred --outcome "무엇을 어떻게 반영(안 했으면 이유)" [--owner 담당 --when 시점(미룸일 때)] [--reading "이 말을 어떻게 읽었나"] [--outputs 경로,REQ-001] [--by 이름]', EXIT.usage);
  if (!RESULT_KO[a.result]) fail(`--result 는 ${Object.keys(RESULT_KO).join(', ')} 중 하나`, EXIT.usage);
  if (!a.outcome || a.outcome === true) fail('필수: --outcome "무엇을 어떻게 반영했는지(반영 안 했으면 이유)"', EXIT.usage);
  const owner = a.owner && a.owner !== true ? String(a.owner).trim() : ''; const when = a.when && a.when !== true ? String(a.when).trim() : '';
  if (a.result === 'deferred' && !owner && !when) fail('미룸(deferred)은 --owner 담당이나 --when 시점(예: "5단계 개발 때")을 함께 적습니다 — 팀원에게 언제·누가 할지 보입니다.', EXIT.usage);
  const S = load(dir);
  const hit = S.runs.find(({ data: r }) => (r.instructions || []).some((i) => i.id === id));
  if (!hit) fail(`지시 기록이 없습니다: ${id}`);
  const run = hit.data; const ins = run.instructions.find((i) => i.id === id);
  ins.result = a.result; ins.outcome = String(a.outcome); ins.resolved_at = now(); ins.resolved_by = String(a.by || run.executor);
  if (owner) ins.owner = owner; else delete ins.owner;
  if (when) ins.when = when; else delete ins.when;
  if (a.reading && a.reading !== true) ins.reading = String(a.reading); // Claude가 이 말을 어떻게 읽었는가 — 디자인 도출 과정 발표의 ③
  if (a.outputs) ins.outputs = list(a.outputs);
  run.events.push({ at: now(), event: 'instruction-result', detail: `${id}=${a.result}` });
  saveRun(dir, run); info(`✔ ${id} ${RESULT_KO[a.result]}: ${ins.outcome.slice(0, 40)}`);
}
// 3단계 실행을 시작할 때 Claude에게 넘긴 해석의 전달본 — 브리프는 계속 바뀌므로 그때 모습을 실행 기록에 남긴다(디자인 도출 과정의 ②)
export function designContext(dir) {
  const bp = path.join(dir, 'briefs', '03-design.yaml'); if (!fs.existsSync(bp)) return {};
  const B = readYaml(bp, {}) || {}; const pick = (x, ks) => Object.fromEntries(ks.filter((k) => x && x[k] !== undefined).map((k) => [k, x[k]]));
  const ctx = {
    brief_sha256: fileHash(bp),
    want: (B.brand?.want || []).map((x) => pick(wantOf(x), ['word', 'observable', 'status', 'ins'])),
    avoid: (B.brand?.avoid || []).map((x) => pick(wantOf(x), ['word', 'observable', 'status', 'ins'])),
    references: (B.references || []).map((r) => (typeof r === 'object' ? pick(r, ['id', 'kind', 'source', 'label', 'fidelity', 'take', 'leave', 'keep', 'reinterpret', 'regions']) : { source: r })),
    proposals: (B.proposals || []).map((x) => pick(x, ['idea', 'ins', 'type', 'intent', 'target', 'relation', 'conflict', 'status', 'decision'])),
    assumptions: (B.assumptions || []).map((x) => pick(x, ['text', 'basis', 'impact', 'status', 'ins'])),
    criteria: B.criteria || [], open_areas: B.open_areas || [], priorities: B.priorities || [],
  };
  return Object.values(ctx).some((v) => (Array.isArray(v) ? v.length : false)) ? { context: ctx } : {};
}
export function instructionShare(dir, id, a) {
  if (!id || !new RegExp(`^INS-\\d{3,4}${ID_TAIL}$`).test(id)) fail('사용법: instruction share <INS-번호> --public "고객에게 보일 정제된 표기" --by 이름 | --private', EXIT.usage);
  const S = load(dir); const hit = S.runs.find(({ data: r }) => (r.instructions || []).some((i) => i.id === id));
  if (!hit) fail(`지시 기록이 없습니다: ${id}`);
  const run = hit.data; const ins = run.instructions.find((i) => i.id === id);
  if (a.private) { delete ins.public; run.events.push({ at: now(), event: 'instruction-private', detail: id }); saveRun(dir, run); info(`✔ ${id} 비공개로 되돌림(고객용 자료에 나오지 않음)`); return; }
  const text = a.public && a.public !== true ? String(a.public).trim() : null; const by = a.by && a.by !== true ? String(a.by) : null;
  if (!text || !by) fail('필수: --public "정제된 표기" --by 이름 — 원문을 그대로 공개하지 않습니다. 비속어·거친 표현·내부 사정은 정제해서 적습니다.', EXIT.usage);
  if (ROUGH.test(text)) fail(`정제되지 않은 표현이 있습니다(${text.match(ROUGH)[0]}) — 공개용 표기는 정제된 말로 적습니다.`);
  if (/\b(paxis|RUN-\d+|INS-\d+|APV-\d+|DEC-\d+)\b/i.test(text)) fail('공개용 표기에 내부 표기(명령·기록 번호)가 있습니다.');
  ins.public = { text, by, at: now() }; run.events.push({ at: now(), event: 'instruction-public', detail: id }); saveRun(dir, run);
  info(`✔ ${id} 공개 표기: “${text.slice(0, 50)}” — 고객용 디자인 도출 과정 발표에는 이 표기만 나갑니다${ROUGH.test(ins.text) ? '(원문에 정제가 필요한 표현이 있었음)' : ''}.`);
}
export function readText(dir, a, textKey, fileKey) {
  if (a[fileKey]) { const p = path.resolve(dir, String(a[fileKey])); if (!fs.existsSync(p)) fail(`파일이 없습니다: ${a[fileKey]}`); return fs.readFileSync(p, 'utf8').replace(/\r\n?/g, '\n').trim(); }
  return a[textKey] === undefined || a[textKey] === true ? null : String(a[textKey]).trim();
}
export function runNote(dir, id, a) {
  const run = loadRun(dir, id);
  const text = readText(dir, a, 'text', 'file');
  if (!text) fail('필수: --text "지시 원문" 또는 --file 지시원문.txt', EXIT.usage);
  const kind = a.kind || 'feedback';
  if (!INSTRUCTION_KINDS.includes(kind)) fail(`--kind 는 ${INSTRUCTION_KINDS.join(', ')} 중 하나`, EXIT.usage);
  run.instructions ||= [];
  const insId = nextInsId(dir);
  const asked = a.question && a.question !== true ? String(a.question).trim() : null;
  if (asked && kind !== 'answer') fail('--question 은 --kind answer 일 때만 씁니다(우리가 물은 말).', EXIT.usage);
  const closed = ['review', 'approved', 'needs_review', 'changes_requested'].includes(run.status);
  const extra = { ...(a['received-at'] && a['received-at'] !== true ? { received_at: new Date(String(a['received-at'])).toISOString() } : {}), ...(a.channel && a.channel !== true ? { channel: String(a.channel) } : {}), ...(a['source-file'] && a['source-file'] !== true ? { source: String(a['source-file']) } : {}), ...(a.cause && a.cause !== true ? { cause: String(a.cause) } : {}), ...(closed ? { after_close: true } : {}) };
  if (extra.cause && !['input', 'direction', 'method', 'generation', 'scope'].includes(extra.cause)) fail('--cause 는 input|direction|method|generation|scope 중 하나', EXIT.usage);
  run.instructions.push({ id: insId, at: now(), by: String(a.by || run.executor), kind, ...(asked ? { asked } : {}), text, ...extra });
  if (closed) info(`△ ${id}는 이미 ${STATUS_KO[run.status]} 상태입니다 — 이 의견은 기록만 하고(승인은 그대로), 다음 수정 실행(revise)에서 반영하거나 instruction result rejected로 정리하세요.`);
  run.events.push({ at: now(), event: 'instruction', detail: kind });
  saveRun(dir, run); info(`✔ ${id} 지시 기록(${kind}): ${text.split('\n')[0].slice(0, 40)}`); info(insId);
}

// ---------- 고객 수정 요청 ----------
// 접수(원문 그대로) → 분류(결함·범위 내 수정·추가 요청) → PM 결정(반영·보류·별도 견적·반영 안 함) → 반영 실행 연결 → 반영 → 고객 확인.
export const CR_CATEGORY_KO = { defect: '결함', in_scope: '범위 내 수정', addition: '추가 요청' };
export const CR_DECISION_KO = { accept: '반영', defer: '보류', quote: '별도 견적', reject: '반영 안 함' };
export const crFile = (dir) => path.join(dir, 'change-requests.yaml');
export function crLoad(dir) { const C = readYaml(crFile(dir), { change_requests: [] }) || { change_requests: [] }; C.change_requests ||= []; return C; }
export function crSave(dir, C) { writeYaml(crFile(dir), C, '# 고객 수정 요청 원본 — paxis cr 명령이 씁니다. 손으로 고치지 않습니다.'); }
export function crUpdate(dir, id, fn) {
  const C = crLoad(dir); const c = C.change_requests.find((x) => x.id === id);
  if (!c) fail(`수정 요청이 없습니다: ${id}`);
  const ev = fn(c); if (ev) c.history.push({ at: now(), ...ev, ...(ev.detail ? { detail: String(ev.detail) } : {}) });
  crSave(dir, C); return c;
}
// 영향 범위 후보: 요구사항 → 그 요구사항을 쓰는 화면 → 그 요구사항·화면이 묶인 승인 묶음·결과물. PM이 확인한다.
export function crImpact(dir, reqs, screens, stage = null, questions = []) {
  const S = load(dir);
  const scr = new Set(screens);
  for (const s of S.screens?.screens || []) if (s.reqs.some((r) => reqs.includes(r))) scr.add(s.id);
  for (const r of S.requirements.requirements || []) if (reqs.includes(r.id)) for (const sid of r.links?.screens || []) scr.add(sid);
  // 영향 범위 후보는 화면·요구사항 기준으로 좁힌다(전부 나오지 않게): 화면 번호가 이름·작업 이름표에 든 결과물, 요구사항이 바뀌면 requirements.yaml,
  // 그 결과물을 담은 승인 묶음과 그 요구사항 지문을 가진 승인 묶음. 화면·요구사항이 하나도 없을 때만 받은 단계 기준(예전 방식)으로 넓힌다.
  const notBundle = (x) => !/^(04-proposal[\\/](review|deck)-\d+|06-ops[\\/]delivery-\d+)([\\/.]|$)/.test(x);
  const hasScr = (s) => [...scr].some((sid) => new RegExp(`\\b${sid}\\b`).test(s));
  const broad = !scr.size && !reqs.length;
  const later = (key) => broad && stage && STAGES.indexOf(key.split(':')[0]) >= Math.max(1, STAGES.indexOf(stage) - 1) && !key.split(':')[1].startsWith('report');
  const outputs = [...new Set(Object.entries(S.outputs.outputs || {}).flatMap(([key, e]) => (later(key) || hasScr(key) ? e.items : e.items.filter((i) => hasScr(i.locator) || (reqs.length && i.locator === 'requirements.yaml'))).map((i) => i.locator)))].filter(notBundle);
  const seen = broad && stage ? STAGES.slice(Math.max(1, STAGES.indexOf(stage) - 1), STAGES.indexOf(stage) + 1) : [];
  const approvals = S.approvals.filter(({ data: d }) => ['approved', 'needs_review'].includes(d.status) && (seen.includes(d.stage) ||
    Object.keys(d.invalidated_by?.req_hashes || {}).some((id) => reqs.includes(id)) || hasScr(d.task_key) || (d.artifacts || []).some((x) => outputs.includes(x.locator))
  )).map(({ data: d }) => d.approval_id);
  return { reqs, screens: [...scr], approvals, outputs, ...(questions.length ? { questions } : {}) };
}
// 바뀐 곳(#요소id) — 고객 제안 발표의 변경 전후 그림을 그 위치로 스크롤해 찍는다
export function crWhere(v) { if (!v || v === true) return null; const s = String(v).trim(); if (!/^#?[A-Za-z][\w-]*$/.test(s)) fail('--where는 화면 안 요소 id입니다(예: #cases).', EXIT.usage); return s.startsWith('#') ? s : `#${s}`; }
export function crCmd(dir, sub, id, a) {
  const by = a.by && a.by !== true ? String(a.by) : null;
  if (sub === 'add') {
    const text = readText(dir, a, 'text', 'file');
    if (!text || !a.from || !a.channel || !by) fail('사용법: cr add --from 요청자 --channel 메일|전화|회의|리뷰|메신저 --by 접수자 (--text "요청 원문" | --file 원문파일) [--stage 단계] [--where "#요소id"(바뀔 곳 — 변경 전후 그림 위치)]', EXIT.usage);
    if (a.stage && !STAGES.includes(a.stage)) fail(`단계는 ${STAGES.join(', ')} 중 하나여야 합니다.`, EXIT.usage);
    const C = crLoad(dir);
    const n = C.change_requests.reduce((m, c) => Math.max(m, seqOf(c.id)), 0) + 1;
    const cid = tagged(`CR-${String(n).padStart(3, '0')}`);
    const rel = path.join('sources', 'cr', `${cid}.txt`).replace(/\\/g, '/');
    fs.mkdirSync(path.join(dir, 'sources', 'cr'), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), `[수정 요청 원문 · ${cid} · 요청자 ${a.from} · ${a.channel} · 접수 ${by} ${localDate()}]\n\n${text}\n`, 'utf8');
    const conf = a['confirmed-by'] && a['confirmed-by'] !== true ? String(a['confirmed-by']) : null;
    const where = crWhere(a.where);
    const c = { id: cid, received_at: now(), received_by: by, from: String(a.from), channel: String(a.channel), ...(a.stage ? { stage: a.stage } : {}), text, file: rel, ...(where ? { where } : {}), ...(conf ? { confirmed: conf } : {}), status: 'received', history: [{ at: now(), by, event: 'received', ...(conf ? { detail: `원문 확인: ${conf}` } : {}) }] };
    C.change_requests.push(c); crSave(dir, C);
    info(`✔ 수정 요청 접수: ${cid} (원문 ${rel})`); info(cid); return;
  }
  if (sub === 'report') { crReport(dir, a); return; }
  if (sub === 'list') {
    const C = crLoad(dir);
    if (!C.change_requests.length) { info('수정 요청 없음'); return; }
    for (const c of C.change_requests) info(`${c.id} [${CR_STATUS_KO[c.status]}] ${c.category ? CR_CATEGORY_KO[c.category] : '미분류'}${c.decision ? ' · ' + CR_DECISION_KO[c.decision] : ''} · ${c.from} · ${c.text.split('\n')[0].slice(0, 40)}`);
    return;
  }
  if (!id || !new RegExp(`^CR-\\d{3,4}${ID_TAIL}$`).test(id)) fail('사용법: cr add | list | classify | decide | apply | confirm | close <CR-번호> …', EXIT.usage);
  if (!by) fail('필수: --by 이름', EXIT.usage);
  if (sub === 'classify') {
    if (!CR_CATEGORY_KO[a.category] || !a.reason || a.reason === true) fail('사용법: cr classify <CR> --category defect|in_scope|addition --reason "근거" --by 이름 [--reqs REQ-001,REQ-002] [--screens SCR-001] [--questions Q-002]', EXIT.usage);
    const reqIds = new Set((load(dir).requirements.requirements || []).map((r) => r.id));
    const reqs = list(a.reqs); for (const r of reqs) if (!reqIds.has(r)) fail(`없는 요구사항: ${r}`);
    if (a.category !== 'addition' && !reqs.length && !list(a.screens).length) fail('결함·범위 내 수정은 관련 요구사항(--reqs)이나 화면(--screens)이 있어야 합니다. 관련 요구사항이 없으면 추가 요청(addition)입니다.');
    const qIds = new Set((load(dir).requirements.questions || []).map((q) => q.id));
    const qs = list(a.questions); for (const q of qs) if (!qIds.has(q)) fail(`없는 질문: ${q}`);
    const cur = crLoad(dir).change_requests.find((x) => x.id === id);
    const impact = crImpact(dir, reqs, list(a.screens), cur?.stage, qs);
    const c = crUpdate(dir, id, (c) => {
      if (['applied', 'confirmed', 'closed'].includes(c.status)) fail(`${id}는 이미 ${CR_STATUS_KO[c.status]} 상태입니다.`);
      c.category = a.category; c.category_reason = String(a.reason); c.classified_by = by; c.impact = impact;
      if (c.status === 'received') c.status = 'classified';
      return { by, event: 'classified', detail: `${CR_CATEGORY_KO[a.category]}${qs.length ? ` · 답변 대기 ${qs.join(',')}` : ''} · 영향 REQ ${impact.reqs.join(',') || '-'} / 화면 ${impact.screens.join(',') || '-'} / 승인 ${impact.approvals.join(',') || '-'}` };
    });
    info(`✔ ${id} 분류: ${CR_CATEGORY_KO[c.category]}`);
    info(`  영향 범위(후보, PM 확인): 요구사항 ${impact.reqs.join(', ') || '없음'} · 화면 ${impact.screens.join(', ') || '없음'} · 승인 묶음 ${impact.approvals.join(', ') || '없음'} · 결과물 ${impact.outputs.join(', ') || '없음'}`);
    if (c.category === 'addition') info('  추가 요청을 반영하면 새 요구사항이 필요합니다: 원문 추출본에 이 요청 원문을 넣어(extract … sources/cr/' + id + '.txt) /rfp-analysis를 revise로 실행하세요.');
    return;
  }
  if (sub === 'decide') {
    if (!CR_DECISION_KO[a.decision]) fail('사용법: cr decide <CR> --decision accept|defer|quote|reject --by PM --note "범위·일정 판단" [--due 2026-12-20]', EXIT.usage);
    if (!a.note || a.note === true) fail('필수: --note "범위·일정 판단 근거"', EXIT.usage);
    // 결정자 확인은 승인과 같은 함수(project.yaml people 연결 적용): PM = 1단계 지정 검토자
    const who = reviewerOf(load(dir).project || {}, '01-rfp', by);
    if (!who.ok) fail(`수정 요청 결정은 PM(1단계 지정 검토자)이 합니다 — ${who.why}`);
    if (who.warn) info(`△ ${who.warn}`);
    if (a.due && !/^\d{4}-\d{2}-\d{2}$/.test(String(a.due))) fail('--due 는 YYYY-MM-DD', EXIT.usage);
    crUpdate(dir, id, (c) => {
      if (!c.category) fail(`${id}는 아직 분류되지 않았습니다. cr classify 먼저.`);
      // 같은 요청을 두 번 결정하지 않는다 — 보류·별도 견적(열린 상태)만 다시 결정할 수 있다
      if (c.decision && !['defer', 'quote'].includes(c.decision)) fail(`${id}는 이미 결정됐습니다(${CR_DECISION_KO[c.decision]} · ${c.decided_by}). 다시 결정하지 않습니다 — 바꿔야 하면 cr close로 닫고 새 요청으로 접수하세요.`);
      if (['applied', 'confirmed', 'closed'].includes(c.status)) fail(`${id}는 이미 ${CR_STATUS_KO[c.status]} 상태입니다.`);
      c.decision = a.decision; c.decided_by = who.label; c.decided_at = now(); c.decision_note = String(a.note); if (a.due) c.due = String(a.due);
      c.status = a.decision === 'reject' ? 'closed' : 'decided';
      return { by: who.label, event: 'decided', detail: `${CR_DECISION_KO[a.decision]} — ${a.note}${a.due ? ` (기한 ${a.due})` : ''}` };
    });
    info(`✔ ${id} 결정: ${CR_DECISION_KO[a.decision]}${a.decision === 'accept' ? ' — 반영 실행은 run start … --cr ' + id : ['defer', 'quote'].includes(a.decision) ? ' — 열린 상태로 남습니다(나중에 다시 결정하거나 cr close)' : ''}`); return;
  }
  if (sub === 'apply') {
    const note = a.note && a.note !== true ? String(a.note) : null;
    if (!note) fail('필수: --note "무엇을 어떻게 반영했는지"', EXIT.usage);
    const S = load(dir);
    crUpdate(dir, id, (c) => {
      if (c.decision !== 'accept') fail(`${id}는 반영 결정이 아닙니다.`);
      const done = (c.runs || []).map((r) => S.runs.find((x) => x.data.run_id === r)?.data).filter((r) => r && ['review', 'approved'].includes(r.status));
      if (!done.length) fail(`${id}에 연결된 실행 중 검토 대기·승인 상태가 없습니다. run start --cr ${id}로 반영 실행을 하고 run finish --status review 뒤에 기록하세요.`);
      c.status = 'applied'; c.applied_note = note; const w = crWhere(a.where); if (w) c.where = w;
      return { by, event: 'applied', detail: `${note} (${done.map((r) => r.run_id).join(', ')})` };
    });
    info(`✔ ${id} 반영 완료 — 고객 확인은 cr confirm ${id} --evidence …`); return;
  }
  if (sub === 'confirm') {
    if (!a.evidence || a.evidence === true) fail('필수: --evidence "고객 확인 근거(메일 링크·파일 경로)"', EXIT.usage);
    crUpdate(dir, id, (c) => { if (c.status !== 'applied') fail(`${id}는 반영 완료 상태가 아닙니다(${CR_STATUS_KO[c.status]}).`); c.status = 'confirmed'; c.client_evidence = String(a.evidence); return { by, event: 'confirmed', detail: String(a.evidence) }; });
    info(`✔ ${id} 고객 확인`); return;
  }
  if (sub === 'verify-text') {
    if (!a['confirmed-by'] || a['confirmed-by'] === true) fail('필수: --confirmed-by "요청자 확인 방법(예: 2026-11-20 메신저로 홍길동 확인)"', EXIT.usage);
    crUpdate(dir, id, (c) => { c.confirmed = String(a['confirmed-by']); return { by, event: 'text-confirmed', detail: c.confirmed }; });
    info(`✔ ${id} 원문 확인 기록`); return;
  }
  if (sub === 'close') {
    if (!a.reason || a.reason === true) fail('필수: --reason "종료 이유"', EXIT.usage);
    crUpdate(dir, id, (c) => { c.status = 'closed'; return { by, event: 'closed', detail: String(a.reason) }; });
    info(`✔ ${id} 종료`); return;
  }
  fail('사용법: cr add | list | classify | decide | apply | confirm | close', EXIT.usage);
}

// ---------- 고객 리뷰 묶음(4단계) ----------
// 고객에게 보일 시안을 회차 폴더(04-proposal/review-NN/)에 모으고, 지문 목록과 고객용 안내 페이지를 만든다.
export function reviewPack(dir, a) {
  // 디자인 두 번 확정(F7, 계약 C13): 기본 모드는 제안 확정(P-…)의 버전에서 그 화면·자산을 되살려 묶음을 만든다(작업 폴더 파일이 아니라 확정한 그대로).
  //  manifest에 제안 번호·제안 지문·버전 지문·화면 범위. 고객 컨펌 기록이 이 회차를 참조(latestReviewFor). 정밀 모드(--files)는 그대로
  let prop = null;
  if (a.proposal) {
    const pid = a.proposal === true ? (activeProposal(dir) || {}).id : String(a.proposal); const P0 = readProposal(dir, pid); if (!P0) fail(`제안 확정을 찾지 못했습니다: ${pid || '(지금 제안 없음)'} — 팀데스크 「제안 확정」 뒤에 만듭니다.`);
    const A0 = activeProposal(dir); if (!A0 || A0.id !== P0.id) fail(`${P0.id}은(는) 지금 제안이 아닙니다(지금 ${A0 ? A0.id : '없음'}) — 지금 제안으로 만듭니다.`);
    const m = readVersion(dir, P0.version); if (!m || m.sha256 !== P0.sha256 || !versionIntact(dir, m).ok) fail(`제안 ${P0.id}의 버전 ${P0.version}이(가) 없거나 지문이 다릅니다.`);
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-proposal-')); restoreVersionFiles(dir, m, stage);
    const rel = (p) => path.relative(dir, p).replace(/\\/g, '/'); const picked = [];
    const sh = (() => { try { return [].concat(readYaml(path.join(stage, 'design', 'shots.yaml'), []) || []); } catch { return []; } })();
    for (const sc of P0.screens || []) { const h = screenHtmlFor((m.files || []).map((f) => ({ path: f.path })), sc); const hp = h ? path.basename(h.path) : `${sc}.html`; const hf = fs.existsSync(path.join(stage, hp)) ? path.join(stage, hp) : null; if (hf) picked.push(hf);
      for (const x of sh.filter((y) => String(y.screen) === sc && y.file)) { const f = path.join(stage, String(x.file)); if (fs.existsSync(f) && insideDir(stage, f)) picked.push(f); } }
    // 시안 사본은 프로젝트 안 임시 자리로(review pack이 프로젝트 기준 경로를 받음) — 끝나면 지움
    const tmp = path.join(dir, 'work', `.proposal-${P0.id}`); fs.rmSync(tmp, { recursive: true, force: true }); fs.cpSync(stage, tmp, { recursive: true }); fs.rmSync(stage, { recursive: true, force: true });
    a.files = picked.map((f) => rel(path.join(tmp, path.relative(stage, f)))).join(','); if (!a.title || a.title === true) a.title = `${seqOf(P0.id)}차 제안 시안 검토`;
    prop = { id: P0.id, sha256: proposalHash(P0), version: m.id, version_sha256: m.sha256, screens: P0.screens || [], tmp };
  }
  try { return reviewPackFiles(dir, a, prop); } finally { if (prop) fs.rmSync(prop.tmp, { recursive: true, force: true }); }
}
function reviewPackFiles(dir, a, prop) {
  const files = list(a.files);
  if (!files.length || !a.title || a.title === true) fail('사용법: review pack --title "1차 시안 검토" --files 03-design/a.html,03-design/exports/b.png [--asks "확인 요청1|확인 요청2"] [--due YYYY-MM-DD] [--contact 담당자]', EXIT.usage);
  const base = path.join(dir, '04-proposal');
  const used = fs.existsSync(base) ? fs.readdirSync(base).filter((x) => /^review-\d+$/.test(x)).map((x) => Number(x.slice(7))) : [];
  const round = a.round ? Number(a.round) : (used.length ? Math.max(...used) + 1 : 1);
  const rel = `04-proposal/review-${String(round).padStart(2, '0')}`; const out = path.join(dir, rel);
  if (fs.existsSync(out) && fs.readdirSync(out).length) fail(`이미 있는 회차입니다: ${rel}. 새 회차는 --round 없이 실행하세요.`);
  const missingFiles = files.filter((src) => !fs.existsSync(path.join(dir, src)));
  if (missingFiles.length) fail(`파일이 없습니다: ${missingFiles.join(', ')}`);
  fs.mkdirSync(out, { recursive: true });
  const refMissing = []; const companions = [];
  const items = files.map((src) => {
    const p = path.join(dir, src);
    const name = path.basename(src); fs.copyFileSync(p, path.join(out, name));
    return { file: name, from: src, sha256: fileHash(p) };
  });
  // 시안 HTML이 tokens.css 같은 옆 파일을 쓰면 함께 복사한다.
  for (const it of items.filter((x) => /\.html?$/i.test(x.file))) {
    const html = fs.readFileSync(path.join(out, it.file), 'utf8');
    for (const m of html.matchAll(/(?:href|src)=["']([^"':#?]+\.(?:css|js|png|jpe?g|svg|webp))["']/gi)) {
      const from = path.join(path.dirname(path.join(dir, it.from)), m[1]); const to = path.join(out, m[1]);
      if (fs.existsSync(from) && !fs.existsSync(to)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); companions.push({ file: m[1].replace(/\\/g, '/'), from: path.relative(dir, from).replace(/\\/g, '/'), sha256: fileHash(from), used_by: it.file }); }
      else if (!fs.existsSync(from)) refMissing.push(`${it.from} → ${m[1]}`);
    }
  }
  for (const r of refMissing) console.log(`△ 시안이 참조하는 파일이 없습니다(고객 화면이 깨질 수 있음): ${r}`);
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  const asks = a.asks && a.asks !== true ? String(a.asks).split('|').map((x) => x.trim()).filter(Boolean) : [];
  const manifest = { round, title: String(a.title), created_at: now(), due: a.due && a.due !== true ? String(a.due) : null, contact: a.contact && a.contact !== true ? String(a.contact) : null, asks, items, ...(companions.length ? { companions } : {}), ...(prop ? { proposal: { id: prop.id, sha256: prop.sha256, version: prop.version, version_sha256: prop.version_sha256, screens: prop.screens } } : {}) }; // companions: 시안이 쓰는 옆 파일(tokens.css 등)의 지문
  writeYaml(path.join(out, 'manifest.yaml'), manifest, '# 고객 리뷰 묶음 — paxis review pack이 만듦. 고객에게 보인 파일의 지문(sha256)을 남겨 어떤 판을 보였는지 증명한다.');
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isImg = (x) => /\.(png|jpe?g|webp|gif|svg)$/i.test(x);
  const page = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(P.name || '')} — ${esc(manifest.title)}</title>
<link rel="stylesheet" href="${PRETENDARD_CSS}">
<style>${uiTokensCss()}
:root{--bg:var(--color-background);--panel:var(--color-surface);--line:var(--color-border);--text:var(--color-text-primary);--muted:var(--color-text-secondary);--accent:var(--color-primary)}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 var(--font-family-base);letter-spacing:-0.01em;word-break:keep-all}
header,main{max-width:960px;margin:0 auto;padding:16px}h1{font-size:24px;font-weight:700;margin:8px 0 4px}.meta{color:var(--muted);font-size:14px;margin:0}section{background:var(--panel);border-radius:var(--radius-card);box-shadow:var(--shadow-card);padding:20px;margin:16px 0}h2{font-size:18px;margin:0 0 8px}
ol,ul{padding-left:20px}.item a{color:var(--accent);font-weight:700}.item img{display:block;max-width:100%;border:1px solid var(--line);border-radius:var(--radius-control);margin-top:8px}.note{color:var(--muted);font-size:13px}</style></head><body>
<header><p class="meta">${esc(P.client || '')} · ${esc(P.name || '')}</p><h1>${esc(manifest.title)}</h1><p class="meta">${manifest.due ? `회신 부탁 기한: ${esc(manifest.due)} · ` : ''}${manifest.contact ? `담당: ${esc(manifest.contact)}` : ''}</p></header>
<main>${asks.length ? `<section aria-labelledby="ask"><h2 id="ask">확인 부탁드리는 것</h2><ol>${asks.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>` : ''}
<section aria-labelledby="files"><h2 id="files">시안</h2><ul>${items.map((it) => `<li class="item"><a href="${encodeURI(it.file)}">${esc(it.file)}</a>${isImg(it.file) ? `<img src="${encodeURI(it.file)}" alt="${esc(it.file)} 시안">` : ''}</li>`).join('')}</ul></section>
<section aria-labelledby="how"><h2 id="how">의견 주시는 방법</h2><p>화면 이름과 위치, 바라시는 점을 적어 회신해 주세요. 받은 의견은 하나씩 번호를 붙여 반영 여부와 일정을 다시 알려 드립니다.</p></section>
<p class="note">이 묶음의 파일 지문은 manifest.yaml에 기록되어 있습니다(검토 판 확인용).</p></main></body></html>`;
  fs.writeFileSync(path.join(out, 'index.html'), page, 'utf8');
  info(`✔ 고객 리뷰 묶음 ${round}회차: 시안 ${items.length}개 → ${rel}/ (index.html, manifest.yaml)`);
  info(rel);
}
// 피드백 분류표: 수정 요청 원본에서 단계·회차별로 만든다(4단계 산출물).
export function crReport(dir, a) {
  const C = crLoad(dir); const stage = a.stage && a.stage !== true ? String(a.stage) : null;
  const rows = C.change_requests.filter((c) => !stage || c.stage === stage);
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  const cnt = (k, v) => rows.filter((c) => c[k] === v).length;
  const L = ['<!-- 자동 생성 — change-requests.yaml에서 paxis cr report로 만듦. 직접 고치지 않음 -->', `# 피드백 분류표 — ${P.name || ''}${stage ? ` (${stage})` : ''}`, '',
    `- ${new Date().toLocaleString('sv-SE').slice(0, 16)} 기준 · ${rows.length}건 · 결함 ${cnt('category', 'defect')} · 범위 내 수정 ${cnt('category', 'in_scope')} · 추가 요청 ${cnt('category', 'addition')} · 미분류 ${rows.filter((c) => !c.category).length}`,
    `- PM 결정: 반영 ${cnt('decision', 'accept')} · 보류 ${cnt('decision', 'defer')} · 별도 견적 ${cnt('decision', 'quote')} · 반영 안 함 ${cnt('decision', 'reject')} · 결정 전 ${rows.filter((c) => !c.decision).length}`, '',
    '| 번호 | 요청(원문) | 요청자·경로 | 분류 | 관련 | PM 결정 | 기한 | 상태 |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((c) => `| ${c.id} | ${c.text.replace(/\|/g, '/').replace(/\n+/g, ' ')} | ${c.from} · ${c.channel}${!c.confirmed && /전화|회의|통화|구두|방문|대면/.test(c.channel) ? ' (원문 미확인)' : ''} | ${c.category ? CR_CATEGORY_KO[c.category] : '미분류'} | ${[...(c.impact?.reqs || []), ...(c.impact?.screens || [])].join(', ') || '-'} | ${c.decision ? `${CR_DECISION_KO[c.decision]} — ${(c.decision_note || '').replace(/\|/g, '/')}` : '-'} | ${c.due || '-'} | ${CR_STATUS_KO[c.status]} |`)];
  const out = path.resolve(dir, a.out && a.out !== true ? String(a.out) : `${stage || '04-proposal'}/feedback.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, L.join('\n') + '\n', 'utf8');
  info(`✔ 피드백 분류표: ${rows.length}건 → ${path.relative(dir, out)}`);
}

// ---------- 검증 근거(5단계) ----------
// 요구사항마다 유형별 검증 근거(EVIDENCE_RULES)를 기록하고, 모든 요구사항에 통과한 근거가 있는지 본다.
export const verPath = (dir) => path.join(dir, 'verification.yaml');
export const looksLikePath = (loc) => !/^[a-z][\w+.-]*:\/\//i.test(loc) && (/[\\/]/.test(loc) || /\.[a-z0-9]{1,5}$/i.test(loc));
export function verifyCmd(dir, sub, a) {
  const S = load(dir); const reqs = (S.requirements.requirements || []).filter((r) => r.status !== 'dropped');
  const V = readYaml(verPath(dir), { evidence: [] }) || { evidence: [] }; V.evidence ||= [];
  if (sub === 'add') {
    const req = a._[2]; const by = a.by && a.by !== true ? String(a.by) : null;
    const types = ['screen', 'test', 'document', 'measurement', 'policy', 'config', 'automated-check', 'manual-check', 'guide', 'training', 'handover', 'approval'];
    if (!req || !types.includes(a.type) || !a.locator || a.locator === true || !['pass', 'fail', 'na', 'unverified'].includes(a.result) || !by) fail(`사용법: verify add <REQ> --type ${types.join('|')} --locator 근거위치 --result pass|fail|na|unverified --by 이름 [--note 조건·내용] [--next 확인 못함일 때 추가 확인 방법] [--run RUN]`, EXIT.usage);
    if (!reqs.some((r) => r.id === req)) fail(`없는 요구사항: ${req}`);
    if (a.result === 'na' && (!a.note || a.note === true)) fail('na(해당 없음)는 --note로 이유를 적어야 합니다. 확인하지 못한 것이면 na가 아니라 unverified입니다.');
    if (a.result === 'unverified' && (!a.next || a.next === true)) fail('unverified(확인 못함)는 --next로 추가로 확인할 방법을 적어야 합니다.');
    const loc = String(a.locator); const abs = path.join(dir, loc);
    if (a.result === 'pass' && looksLikePath(loc) && !fs.existsSync(abs)) fail(`근거 파일이 없습니다: ${loc} — 없는 파일로 통과를 기록할 수 없습니다(주소면 http(s)://로).`);
    const n = V.evidence.reduce((m, e) => Math.max(m, seqOf(e.id)), 0) + 1;
    const e = { id: tagged(`EV-${String(n).padStart(3, '0')}`), req, type: a.type, locator: loc, result: a.result, ...(a.note && a.note !== true ? { note: String(a.note) } : {}), ...(a.next && a.next !== true ? { next: String(a.next) } : {}), sha256: fs.existsSync(abs) && fs.statSync(abs).isFile() ? fileHash(abs) : null, at: now(), by, ...(a.run && a.run !== true ? { run: String(a.run) } : {}) };
    V.evidence.push(e); writeYamlList(verPath(dir), 'evidence', V.evidence, '# 요구사항별 검증 근거 — paxis verify add로 추가합니다. 손으로 고치지 않습니다. 한 근거 = 한 줄(팀 병합용).');
    info(`✔ 검증 근거 ${e.id}: ${req} ${a.type} ${a.result}${e.sha256 ? '' : ' (파일이 아니라 주소·설명으로 기록)'}`); info(e.id); return;
  }
  if (sub === 'report') {
    const rows = []; const gaps = [];
    if (!reqs.length) { console.log('△ 검증할 요구사항이 없습니다(0건) — 검증 완료가 아니라 확인 못함입니다. requirements.yaml을 확인하세요.'); process.exit(EXIT.unverified); }
    for (const r of reqs) {
      const st = reqVerifyState(dir, r, V.evidence);
      if (st.noEvidence && !st.missing.length) st.missing.push('통과한 근거 1개 이상');
      if (!st.ok) gaps.push(r.id);
      rows.push({ r, ...st });
    }
    const P = S.project || {};
    const L = ['<!-- 자동 생성 — verification.yaml·requirements.yaml에서 paxis verify report로 만듦. 직접 고치지 않음 -->', `# 검증 리포트 — ${P.name || ''}`, '',
      `- ${new Date().toLocaleString('sv-SE').slice(0, 16)} 기준 · 요구사항 ${reqs.length}건 중 검증 완료 ${reqs.length - gaps.length}건 · 미완료 ${gaps.length}건${gaps.length ? ` (${gaps.join(', ')})` : ''}`,
      '- 기준: 요구사항 유형별 검증 근거(설계안) — 화면·기능 → 화면·테스트 / 성능 → 측정 / 보안 → 정책·설정·테스트 / 접근성 → 자동 검사 + 수동 검수 / 운영·납품 → 가이드·교육·인수·문서', '',
      '| 요구사항 | 유형 | 합격 조건 | 근거 | 결과 |', '| --- | --- | --- | --- | --- |',
      ...rows.map(({ r, latest, missing, failed, changed, unver, ok }) => `| ${r.id} ${r.title.replace(/\|/g, '/')} | ${r.type} | ${r.acceptance.replace(/\|/g, '/')} | ${latest.map((e) => `${e.id} ${e.type}: ${e.locator}${e.result !== 'pass' ? ` (${e.result})` : ''}${e.note ? ` — ${e.note.replace(/\|/g, '/')}` : ''}`).join('<br>') || '없음'} | ${ok ? '✅ 완료' : `❌ ${[missing.length ? `필요: ${missing.join(', ')}` : '', failed.length ? `실패 ${failed.map((e) => e.id).join(',')}` : '', changed.length ? `근거 파일 바뀜 ${changed.map((e) => e.id).join(',')}` : '', unver.length ? `확인 못함 ${unver.map((e) => `${e.id}(다음: ${(e.next || '').replace(/\|/g, '/')})`).join(',')}` : ''].filter(Boolean).join(' · ')}`} |`)];
    const out = path.resolve(dir, a.out && a.out !== true ? String(a.out) : '05-dev/verification-report.md');
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, L.join('\n') + '\n', 'utf8');
    console.log(gaps.length ? `✖ 검증 미완료 ${gaps.length}건: ${gaps.join(', ')} → ${path.relative(dir, out)}` : `✔ 모든 요구사항 검증 완료(${reqs.length}건) → ${path.relative(dir, out)}`);
    process.exit(gaps.length ? EXIT.invalid : EXIT.ok);
  }
  fail('사용법: verify add <REQ> … | verify report [--out 경로]', EXIT.usage);
}

// ---------- 납품 묶음(6단계) ----------
// 승인된 결과물(작업 이름표별 최신 승인)과 검증 리포트·인계 문서를 한 폴더에 모으고 지문 목록을 만든다.
// ---------- KRDS 적용·검증표 ----------
// profiles/krds/checks.yaml의 기준별로 compliance.yaml에 적용 위치·검증 근거를 남기고, HTML에서 자동으로 볼 수 있는 항목은 도구가 본다.
export const KR_STATUS_KO = { todo: '미검토', applied: '적용', verified: '검증 완료', na: '해당 없음', exception: '예외 검토' };
export function krdsChecks() { return ((readYaml(path.join(LIB, 'profiles', 'krds', 'checks.yaml'), { checks: [] }) || {}).checks || []); }
export function krdsScan(file) {
  const h = fs.readFileSync(file, 'utf8'); const out = {};
  out.lang = /<html[^>]*\blang=["']ko(-KR)?["']/i.test(h) || null; // 아티팩트 본문 조각은 html 태그가 없을 수 있음 → null(확인 못함)
  if (!/<html/i.test(h)) out.lang = null;
  const vp = (h.match(/<meta[^>]+name=["']viewport["'][^>]*>/i) || [''])[0];
  out.zoom = !/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(vp);
  out.title = /<title>\s*[^<\s][^<]*<\/title>/i.test(h);
  out.alt = !/<img(?![^>]*\balt=)[^>]*>/i.test(h);
  const ids = new Set([...h.matchAll(/<label[^>]*\bfor=["']([^"']+)["']/gi)].map((m) => m[1]));
  const inputs = [...h.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)].filter((m) => !/type=["']?(hidden|submit|button|reset|image)/i.test(m[2]));
  out.label = inputs.every((m) => { const id = (m[2].match(/\bid=["']([^"']+)["']/i) || [])[1]; return /aria-label(ledby)?=/i.test(m[2]) || (id && ids.has(id)); });
  out.skiplink = /<a[^>]+href=["']#[^"']+["'][^>]*>\s*(본문\s*바로\s*가기|본문으로\s*건너뛰기|건너뛰기|skip)/i.test(h);
  out.masthead = /공식\s*전자정부\s*누리집/.test(h);
  return out;
}
export function krdsErrors(dir, opt = {}) {
  const errs = [], warns = []; const C = krdsChecks(); const ids = new Set(C.map((c) => c.id));
  const src = readYaml(path.join(LIB, 'profiles', 'krds', 'sources.yaml'), {}) || {};
  if (!src.guideline?.edition) warns.push('라이브러리에 KRDS 지침 판본이 비어 있습니다(profiles/krds/sources.yaml).');
  const unconfirmed = C.filter((c) => c.confirmed === false).map((c) => c.id);
  if (unconfirmed.length) warns.push(`판본 본문과 아직 대조하지 않은 항목: ${unconfirmed.join(', ')} — 필수 여부·세부 요건을 판본에서 확인하세요.`);
  const cp = path.join(dir, 'compliance.yaml');
  if (!fs.existsSync(cp)) { errs.push('compliance.yaml(적용·검증표)이 없습니다 — paxis krds init으로 만드세요.'); return { errs, warns, D: null }; }
  const D = readYaml(cp, null) || {}; errs.push(...schemaErrors('compliance', D, 'compliance.yaml'));
  if (!D.edition) (opt.delivery ? errs : warns).push('프로젝트가 따르는 KRDS 판본(edition)이 확정되지 않았습니다 — 질의서로 확정해 적으세요.');
  const S = load(dir); const decs = new Set((S.decisions?.decisions || []).map((d) => d.id));
  const byId = new Map((D.items || []).map((x) => [x.check, x]));
  for (const c of C) if (!byId.has(c.id)) errs.push(`${c.id}: 적용·검증표에 없습니다(${c.check}).`);
  for (const x of D.items || []) {
    if (/^KR-/.test(x.check) && !ids.has(x.check)) errs.push(`${x.check}: 없는 기준입니다.`);
    if (['na', 'exception'].includes(x.status) && !x.reason) errs.push(`${x.check}: ${KR_STATUS_KO[x.status]}에는 근거(reason)가 필요합니다.`);
    if (x.status === 'exception' && (!x.decision || !decs.has(x.decision))) errs.push(`${x.check}: 예외는 승인 결정(decision: DEC-…)이 있어야 합니다 — 고객 승인만으로 필수 기준을 건너뛰지 않습니다.`);
    if (x.status === 'verified' && !(x.evidence || []).length) errs.push(`${x.check}: 검증 완료에는 근거(evidence)가 필요합니다.`);
    if (['applied', 'verified'].includes(x.status) && !(x.where || []).length) warns.push(`${x.check}: 적용 위치(where)가 비었습니다.`);
    for (const e of x.evidence || []) if (/[\\/.]/.test(e) && !/^https?:/.test(e) && !fs.existsSync(path.join(dir, e))) errs.push(`${x.check}: 근거 파일이 없습니다 — ${e}`);
    if (opt.delivery && ['todo', 'applied'].includes(x.status)) errs.push(`${x.check}: ${KR_STATUS_KO[x.status]} — 납품 전에 검증 완료·해당 없음·예외(승인) 중 하나여야 합니다.`);
  }
  for (const r of (S.requirements.requirements || []).filter((r) => r.krds && r.status !== 'dropped')) if (!(D.items || []).some((x) => (x.reqs || []).includes(r.id))) warns.push(`${r.id}: KRDS 요구사항이 적용·검증표 어느 기준에도 연결되지 않았습니다(reqs).`);
  // HTML 자동 점검
  for (const f of opt.files || []) {
    const fp = path.resolve(dir, f); if (!fs.existsSync(fp)) { errs.push(`파일이 없습니다: ${f}`); continue; }
    const r = krdsScan(fp);
    for (const c of C.filter((c) => c.auto)) {
      const v = r[c.auto];
      if (v === false) (c.confirmed === false ? warns : errs).push(`${f}: ${c.id} ${c.check}${c.confirmed === false ? ' (판본 대조 전이라 경고)' : ''}`);
      else if (v === null) warns.push(`${f}: ${c.id} 확인 못함(문서 조각)`);
    }
  }
  return { errs, warns, D };
}
export function krdsCmd(dir, sub, a) {
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  if (P.design_profile !== 'krds') console.log('△ 이 프로젝트의 디자인 프로필이 krds가 아닙니다(project.yaml design_profile).');
  if (sub === 'init') {
    const cp = path.join(dir, 'compliance.yaml'); if (fs.existsSync(cp) && !a.force) fail('compliance.yaml이 이미 있습니다(--force로 빠진 기준만 추가).', EXIT.busy);
    const cur = fs.existsSync(cp) ? readYaml(cp, {}) || {} : {}; const have = new Set((cur.items || []).map((x) => x.check));
    const items = [...(cur.items || []), ...krdsChecks().filter((c) => !have.has(c.id)).map((c) => ({ check: c.id, status: 'todo' }))];
    fs.writeFileSync(cp, `# KRDS 적용·검증표 — 기준(profiles/krds/checks.yaml)별 적용 위치(where)·검증 근거(evidence)·상태. 상태: todo 미검토 · applied 적용 · verified 검증 완료 · na 해당 없음(reason) · exception 예외(reason + 승인 decision)\n` + YAML.stringify({ edition: cur.edition ?? null, kit: cur.kit ?? null, items }), 'utf8');
    info(`✔ compliance.yaml: 기준 ${items.length}개(미검토 ${items.filter((x) => x.status === 'todo').length})`); return;
  }
  if (sub === 'check') {
    const { errs, warns, D } = krdsErrors(dir, { files: list(a.files), delivery: !!a.delivery });
    for (const w of warns) console.log(`△ ${w}`); for (const e of errs) console.error(`✖ ${e}`);
    if (D) { const n = (s) => (D.items || []).filter((x) => x.status === s).length; info(`  적용·검증표: ${Object.entries(KR_STATUS_KO).map(([k, v]) => `${v} ${n(k)}`).join(' · ')}`); }
    if (errs.length) process.exit(EXIT.invalid);
    info(`✔ KRDS 점검 통과${a.delivery ? '(납품 기준)' : ''}`); return;
  }
  fail('사용법: krds init | krds check [--files a.html,b.html] [--delivery]', EXIT.usage);
}

export function deliverPack(dir, a) {
  const S = load(dir);
  if (S.project?.design_profile === 'krds') { // 납품 때 기준별 적용 위치·검증 결과 제출(기획안 12장)
    const { errs } = krdsErrors(dir, { delivery: true });
    if (errs.length) { for (const e of errs) console.error(`✖ ${e}`); fail('KRDS 적용·검증표가 납품 기준을 채우지 못했습니다 — paxis krds check --delivery로 확인하세요.'); }
  }
  const latest = {};
  for (const { data: d } of S.approvals) if (d.status === 'approved' && (!latest[d.task_key] || String(d.approved_at) > String(latest[d.task_key].approved_at))) latest[d.task_key] = d;
  const extra = list(a.files);
  const base = path.join(dir, '06-ops');
  const used = fs.existsSync(base) ? fs.readdirSync(base).filter((x) => /^delivery-\d+$/.test(x)).map((x) => Number(x.slice(9))) : [];
  const round = used.length ? Math.max(...used) + 1 : 1;
  const rel = `06-ops/delivery-${String(round).padStart(2, '0')}`; const out = path.join(dir, rel);
  const items = []; const problems = []; const excluded = [];
  // 고객 제출용 목록 원칙: 결과물·안내서·보고서만. 내부 기록(팀원 발언 원문이 든 요청 양식, 사람·검토자 목록, 검수 기록, 실행·승인·결정 기록, 디자인 해석 기록)과
  // 고객에게 보이지 않기로 한 탈락안은 넣지 않는다(manifest의 excluded에 이유와 함께 남김).
  const D3 = readYaml(path.join(dir, '03-design', 'directions.yaml'), { directions: [] }) || {}; const chosen = (D3.directions || []).find((x) => x.status === 'chosen');
  const B4 = readYaml(path.join(dir, 'briefs', '04-proposal.yaml'), {}) || {};
  const hideDir = new Set([...(D3.directions || []).filter((x) => chosen && x.id !== chosen.id).map((x) => x.id), ...[].concat(B4.hide_directions || [])]);
  const internalWhy = (rel) => { const l = rel.replace(/\\/g, '/');
    if (/^briefs\//.test(l)) return '내부 기록(요청 양식 — 팀원 발언 원문)'; if (l === 'project.yaml') return '내부 기록(사람·검토자 목록)'; if (l === 'qa.yaml') return '내부 기록(검수 기록)';
    if (/^(runs|approvals|sources)\/|^(decisions|outputs|change-requests)\.yaml$|^(BRAIN|HISTORY|PROMPTS)\.md$/.test(l)) return '내부 기록';
    if (/^03-design\/(directions?\.yaml|lineage\.yaml|handoff\.md)$/.test(l)) return '내부 기록(디자인 해석·제작 요청)';
    if (/\.sources\.json$/.test(l)) return '내부 기록(발표·보고서 근거 목록 — 기록 번호)'; if (/^06-ops\/delivery-\d+(\/|\.record\.yaml$)/.test(l)) return '이전 납품 묶음 기록';
    const d = [...hideDir].find((x) => new RegExp(`\\b${x}\\b`).test(l)); if (d) return `탈락안(${d}) — 고객 제출 대상 아님`;
    return null; };
  // 발표·보고서 폴더(<폴더>.sources.json이 있는 곳)의 PDF·PPTX는 걷어낼 수 없는 바이너리 — 근거 목록으로 “내부 번호 검사를 통과한 HTML에서 만든 판”인지 확인한다.
  // 근거 목록의 HTML 지문이 지금 HTML과 같고 그 HTML에 내부 표기가 없어야 하며(생성 때 검사와 같은 INTERNAL_MARK), PDF·PPTX는 근거 목록 exports에 같은 지문으로 있어야 한다.
  const deckCache = new Map();
  const deckOf = (l) => { const parts = l.split('/'); for (let i = parts.length - 1; i > 0; i--) { const f = parts.slice(0, i).join('/'); if (fs.existsSync(path.join(dir, `${f}.sources.json`))) return f; } return null; };
  const deckProof = (f) => { if (deckCache.has(f)) return deckCache.get(f);
    let s = null; try { s = JSON.parse(fs.readFileSync(path.join(dir, `${f}.sources.json`), 'utf8')); } catch { /* 깨짐 */ }
    const main = s && (s.deck || s.doc); const mainSha = s && (s.deck_sha256 || s.doc_sha256); const mp = main ? path.join(dir, main) : null;
    let r = { ok: true, exports: s?.exports || [] };
    if (!s || !main || !mainSha || !fs.existsSync(mp) || fileHash(mp) !== mainSha) r = { ok: false, why: '예전 판 — 다시 만들기 필요(근거 목록과 발표 HTML 지문이 맞지 않음)' };
    else if (INTERNAL_MARK.test(fs.readFileSync(mp, 'utf8').replace(/<!--[\s\S]*?-->/g, ''))) r = { ok: false, why: '예전 판 — 다시 만들기 필요(내부 번호 검사 전 도구로 만든 발표 — PDF·PPTX에서 걷어낼 수 없음)' };
    deckCache.set(f, r); return r; };
  const deckWhy = (l) => { const f = deckOf(l); if (!f) return null; const pr = deckProof(f); if (!pr.ok) return pr.why;
    if (/\.(pdf|pptx)$/i.test(l) && !pr.exports.some((x) => x.file === l && x.sha256 === fileHash(path.join(dir, l)))) return '예전 판 — 다시 만들기 필요(근거 목록에 없는 내보내기 판 — 내부 번호 검사를 통과했는지 확인할 수 없음)';
    return null; };
  const add = (src, why, { force = false } = {}) => {
    if (items.some((x) => x.file === src.replace(/\\/g, '/'))) return;
    const p = path.join(dir, src); if (!fs.existsSync(p)) { problems.push(`파일이 없습니다: ${src}`); return; }
    const iw = (force ? null : internalWhy(src)) || deckWhy(src.replace(/\\/g, '/')); if (iw) { if (!excluded.some((x) => x.file === src.replace(/\\/g, '/'))) excluded.push({ file: src.replace(/\\/g, '/'), why: iw }); return; }
    const to = path.join(out, src); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(p, to);
    items.push({ file: src.replace(/\\/g, '/'), why, sha256: fileHash(p) });
    // 발표·보고서(근거 목록 <폴더>.sources.json이 있는 index.html)는 그림·글꼴 등 부속 파일까지 함께(빠지면 사본이 깨짐)
    if (path.basename(src) === 'index.html' && fs.existsSync(path.join(dir, `${path.dirname(src)}.sources.json`))) for (const g of walk(path.join(dir, path.dirname(src)))) { const r = path.relative(dir, g); if (r !== path.normalize(src)) add(r, `${why} — 부속 파일`, { force: true }); } // 고객이 본 발표 그대로(비교 그림 포함) — 빠지면 사본이 깨짐
  };
  if (!Object.keys(latest).length) problems.push('승인된 결과물이 하나도 없습니다 — 납품할 근거가 없습니다.');
  for (const { data: d } of S.approvals) if (d.status === 'needs_review') problems.push(`재검토 필요 승인이 있습니다: ${d.approval_id} (${d.task_key}) — 다시 승인받은 뒤 납품하세요.`);
  for (const st of STAGES) {
    const ran = S.runs.some((r) => r.data.task_key.startsWith(st + ':') && !r.data.task_key.split(':')[1].startsWith('report') && ['review', 'approved', 'needs_review'].includes(r.data.status));
    if (ran && !S.approvals.some((x) => x.data.stage === st && x.data.status === 'approved')) problems.push(`${st} 단계에 승인되지 않은 결과물이 있습니다 — 승인 뒤 납품하세요.`);
  }
  for (const d of Object.values(latest)) for (const art of d.artifacts || []) {
    const loc = art.archive || art.locator;
    if (!sameHash(dir, loc, art.sha256)) problems.push(`승인 뒤 바뀐 결과물: ${loc} (${d.approval_id}) — approval recheck 후 다시 승인받으세요`);
    else add(loc, `승인 ${d.approval_id} (${d.task_key})`);
  }
  for (const f of extra) add(f, '인계 문서·검증 자료', { force: true }); // 직접 지정한 인계 문서는 그대로
  if (problems.length) { fs.rmSync(out, { recursive: true, force: true }); for (const p of problems) console.log(`✖ ${p}`); fail('납품 묶음을 만들지 않았습니다.'); }
  // 고객에게 가는 사본에는 사람 이름·내부 번호를 넣지 않는다 — 이름은 역할로, 번호는 빼고, 지문(sha256)은 그대로.
  // 전체 기록(승인 번호·승인자 이름·실행 번호 포함)은 납품 폴더 밖 06-ops/delivery-NN.record.yaml에 남겨 추적이 끊기지 않게 한다.
  const P = S.project || {};
  const approvals = Object.values(latest);
  const sanitized = [];
  const vItem = items.find((x) => x.file === 'verification.yaml');
  if (vItem) { // 검증 근거 사본: 근거 번호(EV-)·실행 번호(RUN-) 빼고, 기록한 사람은 역할로
    const V = (readYaml(path.join(dir, 'verification.yaml'), { evidence: [] }) || {}).evidence || [];
    const clean = V.map(({ id, run, by, note, next, ...e }) => ({ ...e, ...(note ? { note: scrubIds(note) } : {}), ...(next ? { next: scrubIds(next) } : {}), by: roleOfPerson(P, '05-dev', by) }));
    const to = path.join(out, 'verification.yaml');
    writeYamlList(to, 'evidence', clean, '# 요구사항별 검증 근거(고객 제출용 사본) — 기록한 사람은 역할로 적고 내부 번호는 뺐습니다. 근거 파일 지문(sha256)은 원본과 같습니다.');
    vItem.delivered_sha256 = fileHash(to); vItem.note = '고객 제출용 사본 — 사람 이름은 역할로, 내부 번호는 뺌(sha256은 승인 원본의 지문)';
    sanitized.push({ file: 'verification.yaml', original_sha256: vItem.sha256, delivered_sha256: vItem.delivered_sha256, how: '근거 번호·실행 번호 빼고 기록한 사람을 역할로' });
  }
  // 다른 승인 문서의 텍스트 사본(.md·.html·.yaml·.json·.txt 등): 원본은 그대로(승인 지문 유지), 납품 폴더의 사본에서만 내부 번호를 걷어내고 사람 이름을 역할로
  const names = personNames(P, approvals); const broken = [];
  for (const it of items) {
    if (it.file === 'verification.yaml' || !DELIVER_TEXT.test(it.file)) continue;
    const to = path.join(out, it.file); const before = fs.readFileSync(to, 'utf8'); const after = scrubFileText(before, it.file, names);
    if (after === before) continue;
    if (/\.ya?ml$/i.test(it.file)) { let okB = true; try { YAML.parse(before); } catch { okB = false; } if (okB) { try { YAML.parse(after); } catch (e) { broken.push(`${it.file} — 정리 뒤 YAML을 읽을 수 없음(${String(e.message).split('\n')[0]})`); } } }
    fs.writeFileSync(to, after, 'utf8');
    it.delivered_sha256 = fileHash(to); it.note = '고객 제출용 사본 — 내부 번호는 빼고 사람 이름은 역할로(sha256은 승인 원본의 지문)';
    sanitized.push({ file: it.file, original_sha256: it.sha256, delivered_sha256: it.delivered_sha256, how: '내부 기록 번호를 빼고 사람 이름을 역할로' });
  }
  const clientManifest = { round, created_at: now(),
    approvals: approvals.map((d) => ({ task_key: d.task_key, approver: roleOfPerson(P, d.stage || String(d.task_key).split(':')[0], d.approver), approved_at: d.approved_at, client_confirmed: !!d.client_evidence })),
    items: items.map(({ why, ...x }) => ({ ...x, why: scrubIds(why) })), // 내부 번호 정리는 고객용 문장과 같은 scrubIds
    ...(excluded.length ? { excluded: excluded.map((x) => ({ file: scrubIds(x.file), why: x.why })) } : {}) };
  writeYaml(path.join(out, 'manifest.yaml'), clientManifest, '# 납품 묶음 — paxis deliver pack이 만듦. 납품한 파일과 지문(sha256), 근거가 된 승인(역할·날짜)을 기록한다.\n# 고객 제출용이라 사람 이름은 역할로 적고 내부 기록 번호는 넣지 않았다. 전체 기록은 제작사 내부 기록에 남아 있다.');
  { // 걷어낸 뒤에도 납품 폴더의 텍스트 파일에 내부 번호·사람 이름이 남으면 묶음을 막고 위치를 알린다
    const leaks = [...deliveryLeaks(out, names), ...broken];
    if (leaks.length) { fs.rmSync(out, { recursive: true, force: true }); for (const l of leaks.slice(0, 20)) console.log(`✖ ${l}`); if (leaks.length > 20) console.log(`  … 외 ${leaks.length - 20}곳`); fail(`납품 사본에 내부 번호·사람 이름이 ${leaks.length}곳 남았습니다(자동 정리 뒤에도) — 원본에서 고치거나 다시 만든 뒤 묶으세요. 납품 묶음을 만들지 않았습니다.`); }
  }
  const record = { round, created_at: clientManifest.created_at, client_manifest: `${rel}/manifest.yaml`, client_manifest_sha256: fileHash(path.join(out, 'manifest.yaml')),
    approvals: approvals.map((d) => ({ approval_id: d.approval_id, task_key: d.task_key, approver: d.approver, approved_at: d.approved_at, client_evidence: d.client_evidence || null })), items, ...(sanitized.length ? { sanitized } : {}), ...(excluded.length ? { excluded } : {}) };
  { const body = `# 납품 묶음 ${round}차 내부 기록 — paxis deliver pack이 만듦. 고객에게 보내지 않는다(납품 폴더 밖).\n# 승인 번호·승인자 이름·근거 승인과 고객용 사본(${rel}/)의 대응을 남겨 추적이 끊기지 않게 한다.\n# 손으로 고치지 않는다 — 첫 줄 지문(이 아래 본문)과 고객용 manifest 지문을 pr-check가 대조한다.\n${YAML.stringify(record, { lineWidth: 0 })}`;
    fs.writeFileSync(path.join(dir, `${rel}.record.yaml`), `# 지문 sha256:${sha256(body)}\n${body}`, 'utf8'); }
  info(`✔ 납품 묶음 ${round}차: 승인 ${approvals.length}건 · 파일 ${items.length}개 → ${rel}/manifest.yaml(고객용 — 이름은 역할로, 내부 번호 없음) · 전체 기록 ${rel}.record.yaml${excluded.length ? ` · 내부 기록·탈락안 ${excluded.length}개는 넣지 않음(manifest excluded)` : ''}`);
  info(rel);
}
// ---------- 과정 문서(개편 마 · 10절 · 검토 F9) ----------
// 단계마다 원문 → 프롬프트 정리 → 버전(기반·갈래·합본 출처) → 반영 → 확정을 한 장으로. 고객용(--audience client)은 이름 대신 역할, 원문 대신 정리본
export function processCmd(dir, a) {
  const S = load(dir); const P = S.project || {}; const W = deskWork(dir); const client = a.audience === 'client';
  const roleOf = (n) => { if (!client || !n) return n || '-'; const ppl = P.people || {}; const r = Object.entries(ppl).find(([, ns]) => [].concat(ns).map(String).includes(String(n))); return r ? r[0] : '팀원'; };
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const li = (xs) => xs && xs.length ? `<ul>${xs.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : '';
  const sec = STAGE_ORDER.map((k) => {
    const vs = W.versions.filter((v) => v.kind === k); if (!vs.length) return '';
    const c = W.stages[k].confirmed;
    // 고객용: 사람 이름이 들어가는 갈래 이름(“김기획 안”)은 나온 순서대로 A안·B안 — 1차·합본·함께 작업본은 그대로
    const GEN = ['1차', '합본', '함께 작업본']; const named = [...new Set(vs.map((v) => String(v.line || '')).filter((l) => l && !GEN.includes(l)))];
    const lineOf = (v) => { const s = String(v.line || ''); if (!client || !s || GEN.includes(s)) return s; const i = named.indexOf(s); return `${String.fromCharCode(65 + (i % 26))}안`; };
    return `<section><h2>${e(STAGE_KINDS[k])}</h2>${c ? `<p class="ok">확정 — ${e(c.version)} · ${e(roleOf(c.by))} · ${e(String(c.at).slice(0, 10))}${c.stale ? ' · 기준 바뀜' : ''}</p>` : '<p class="sub">아직 확정 전</p>'}<ol class="tl">${vs.map((v) => `<li><h3>${e(v.id)} <small>${e(lineOf(v))}${v.based_on ? ` · 기반 ${e(v.based_on)}` : ''}${v.confirmed ? ' · ✓ 확정' : ''}</small></h3><p class="sub">${e(roleOf(v.by))} · ${e(String(v.created_at).slice(0, 16).replace('T', ' '))}${v.run?.where ? ` · ${v.run.where === 'teamdesk' ? '팀데스크에서' : v.run.where === 'pc-submit' ? '내 PC에서 제출' : '작업 PC에서'} 만듦` : ''}${v.run?.model ? ` · ${e(v.run.model)}` : ''}</p>`
      + (!client && v.run?.said?.length ? `<div class="said"><b>팀원의 말(원문)</b>${v.run.said.map((s) => `<p>${e(s.by)}: “${e(s.text)}”</p>`).join('')}</div>` : '')
      + (v.run?.prompt ? `<div class="pr"><b>프롬프트 정리</b>${v.run.prompt.target ? `<p>대상: ${e([].concat(v.run.prompt.target).join(', '))}</p>` : ''}${v.run.prompt.change ? `<p>바꿀 것</p>${li(v.run.prompt.change)}` : ''}${v.run.prompt.keep ? `<p>유지</p>${li(v.run.prompt.keep)}` : ''}${v.run.prompt.basis ? `<p>근거</p>${li(v.run.prompt.basis)}` : ''}</div>` : '')
      + (v.sources?.length ? `<p class="sub">합본 — ${v.sources.map((s) => `${e(s.part)} ← ${e(s.from)}`).join(' · ')}</p>` : '')
      + (v.branch || v.revise_of ? `<p class="sub">갈래 — ${e(lineOf(v) || '갈래')} · ${e(v.based_on || '-')}에서 갈라짐${!client && v.revise_of ? ` · 수정 작업 ${e(v.revise_of)}(내 PC에서 고침)` : ''}</p>` : '')
      + (v.merge ? `<p class="sub">합본 — 주 계보 ${e(v.merge.main)} + 가져온 갈래 ${v.merge.branches.map((b) => e(b.version)).join(', ')}</p>` : '')
      // 품질 관문(make-together 3): 기준 시안·디자인 확정 판정과 마지막 기록 — 내부용(고객용은 넣지 않음)
      + (!client && v.gate ? `<p class="sub">관문(${e(v.gate.rules)}) — 기준 시안 ${v.gate.base.ok ? '통과' : `남은 것 ${v.gate.base.left.length}가지(${v.gate.base.left.slice(0, 3).map((x) => e(x.label)).join(', ')})`} · 디자인 확정 ${v.gate.confirm.ok ? '통과' : `남은 것 ${v.gate.confirm.left.length}가지`}${v.gate.last ? ` · 판정 기록 ${e(v.gate.last.id)}` : ''}</p>` : '')
      + (v.applied?.length ? `<p class="sub">반영 보고 ${v.applied.length}건 — 반영 ${v.applied.filter((x) => x.status === 'applied').length} · 유지 ${v.applied.filter((x) => x.status === 'kept').length} · 안 함 ${v.applied.filter((x) => x.status === 'declined').length}</p>${client ? '' : li(v.applied.filter((x) => x.note).map((x) => `${{ applied: '반영', kept: '유지', declined: '안 함' }[x.status] || x.status} — ${x.note}`))}` : '')
      + (v.note ? `<p>${e(v.note)}</p>` : '') + `</li>`).join('')}</ol>`
      // 갈래 정리(make-together 2, 설계 6절 7번): 갈래마다 누가·어디서 갈라졌나·상태(진행 중·채택·합본됨·보관 — 보관도 지우지 않음)
      + (k === 'stage_design' && (W.branches || []).length > 1 ? `<h3>갈래 정리</h3><ul>${W.branches.map((b) => `<li><b>${e(lineOf({ line: b.line }) || b.head)}</b> — ${e(BRANCH_STATE_KO[b.state] || b.state)} · ${b.from ? `${e(b.from)}에서 갈라짐` : '처음 버전'} · ${b.chain.map(e).join(' → ')}</li>`).join('')}</ul>` : '')
      + `</section>`;
  }).join('');
  // 정리본이 있으면 정리본으로 그린 쉬운 보고서(2026-12-07 보고서 정리 설계안 2차) — 버전 나열(위 sec)은 내부용 부록으로만
  const plainOut = path.resolve(dir, String(a.out && a.out !== true ? a.out : `process/process-${client ? 'client' : 'internal'}.html`));
  if (!a.raw) { const R = plainProcessReport(dir, { client, scrub: client ? clientScrubber(internalNamesOf(dir), CONFIDENTIAL_NAMES) : null, project: P, appendix: sec });
    if (R && R.errors) { for (const x of R.errors.slice(0, 20)) console.error(`✖ ${x}`); fail(`정리본 검사에 걸려 과정 문서를 만들지 않았습니다(${R.errors.length}건) — process/digest-<단계>.yaml을 고친 뒤 node PAXIS pt digest check → 다시 실행.`); }
    if (R && R.html) { if (!insideDir(dir, plainOut)) fail('과정 문서는 프로젝트 안에 만듭니다.'); fs.mkdirSync(path.dirname(plainOut), { recursive: true }); fs.writeFileSync(plainOut, R.html, 'utf8');
      info(`✔ 과정 문서(${client ? '고객용' : '내부용'}, 정리본으로) → ${path.relative(dir, plainOut).replace(/\\/g, '/')} — 단계 ${R.stages}개`); console.log(plainOut); return plainOut; }
    info('ℹ 정리본(process/digest-<단계>.yaml)이 없어 기록을 그대로 나열합니다 — 쉬운 보고서로 만들려면 node PAXIS pt digest init → 정제해 채움 → pt digest check → 다시 실행.'); }
  const title = `${P.name || P.id} — 이렇게 만들어졌어요`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><style>${uiTokensCss()}
body{margin:0;background:var(--color-background);color:var(--color-text-primary);font:15px/1.7 var(--font-family-base);word-break:keep-all}main{max-width:900px;margin:0 auto;padding:32px 16px 80px}h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:40px 0 10px;padding-top:10px;border-top:2px solid var(--color-border)}h3{font-size:16px;margin:0}small{font-weight:400;color:var(--color-text-secondary)}.sub{color:var(--color-text-secondary);font-size:13px;margin:2px 0}.ok{color:var(--color-success);font-weight:700}.tl{list-style:none;padding:0;margin:0;border-left:2px solid var(--color-border)}.tl>li{position:relative;padding:0 0 18px 18px}.tl>li::before{content:"";position:absolute;left:-7px;top:6px;width:12px;height:12px;border-radius:50%;background:var(--color-primary)}.said,.pr{border-radius:10px;padding:8px 12px;margin:8px 0}.said{background:var(--color-surface-subtle)}.pr{background:var(--color-ai-subtle);border-left:3px solid var(--color-ai)}.said p,.pr p{margin:2px 0}ul{margin:2px 0;padding-left:20px}</style></head><body><main><h1>${e(title)}</h1><p class="sub">${e(P.client || '')} · ${client ? '고객용(역할로 표기, 원문 제외)' : '내부용(원문 포함)'} · ${e(now().slice(0, 10))} 기록 기준</p>${sec || '<p>아직 단계 버전이 없습니다.</p>'}</main></body></html>`;
  const out = path.resolve(dir, String(a.out && a.out !== true ? a.out : `process/process-${client ? 'client' : 'internal'}.html`));
  if (!insideDir(dir, out)) fail('과정 문서는 프로젝트 안에 만듭니다.');
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html, 'utf8');
  info(`✔ 과정 문서(${client ? '고객용' : '내부용'}) → ${path.relative(dir, out).replace(/\\/g, '/')} — 단계 ${STAGE_ORDER.filter((k) => W.versions.some((v) => v.kind === k)).length}개 · 버전 ${W.versions.length}개`);
  console.log(out); return out;
}
// ---------- 단계별 요청 양식 ----------
// 예전 프로젝트에 없는 단계 양식은 라이브러리(templates/project/briefs)에서 복사한다(3단계 design brief와 같은 방식).
// addKeys: 이미 있으면 라이브러리 양식에 새로 생긴 칸만 더한다 — 승인된 양식이면 더하지 않고 알림(승인이 깨지지 않게).
export function stageBrief(dir, stage, { addKeys = false } = {}) {
  const tpl = path.join(LIB, 'templates', 'project', 'briefs', `${stage}.yaml`);
  if (!fs.existsSync(tpl)) return null;
  const rel = `briefs/${stage}.yaml`; const bp = path.join(dir, 'briefs', `${stage}.yaml`);
  if (!fs.existsSync(bp)) {
    fs.mkdirSync(path.dirname(bp), { recursive: true }); fs.copyFileSync(tpl, bp);
    info(`ℹ ${stage} 요청 양식이 없어 라이브러리에서 복사했습니다 → ${rel} — 필수 항목을 채운 뒤 진행하세요(빈 필수 항목은 스킬이 한 번에 모아 묻습니다).`);
    return 'copied';
  }
  if (!addKeys) return 'exists';
  const doc = YAML.parseDocument(fs.readFileSync(bp, 'utf8')); const tplDoc = YAML.parseDocument(fs.readFileSync(tpl, 'utf8'));
  const missing = (tplDoc.contents?.items || []).filter((it) => !doc.has(String(it.key)));
  if (!missing.length) { info(`✔ ${rel}: 라이브러리 양식의 칸이 모두 있습니다.`); return 'exists'; }
  const S = load(dir);
  const approved = S.approvals.some((x) => x.data.status === 'approved' && (x.data.artifacts || []).some((art) => path.normalize(art.locator) === path.normalize(rel)));
  if (approved) { info(`ℹ ${rel}은(는) 승인된 양식이라 새 칸을 자동으로 넣지 않았습니다(넣으면 승인이 깨짐): ${missing.map((it) => String(it.key)).join(', ')} — 다음 수정 실행(revise)에서 필요한 칸만 더하세요.`); return 'approved'; }
  if (!doc.contents?.items) fail(`${rel}이(가) 비었거나 YAML 맵이 아닙니다 — 파일을 지우고 다시 실행하면 라이브러리 양식을 복사합니다.`);
  for (const it of missing) doc.contents.items.push(it); // 주석·서식은 그대로 두고 새 칸만 끝에 더함
  fs.writeFileSync(bp, doc.toString({ lineWidth: 0 }), 'utf8');
  info(`ℹ ${rel}에 라이브러리 양식의 새 칸을 더했습니다: ${missing.map((it) => String(it.key)).join(', ')}`);
  return 'added';
}
export function briefCmd(dir, sub) {
  const st = STAGES.find((s) => s === sub || (sub && s.startsWith(`${String(sub).padStart(2, '0')}-`)));
  if (!st) fail(`사용법: brief <단계> — ${STAGES.join(' | ')} (앞 두 자리만 써도 됨, 예: brief 04)`, EXIT.usage);
  if (!fs.existsSync(path.join(dir, 'project.yaml'))) fail(`P.AXIS 프로젝트 폴더가 아닙니다(project.yaml 없음): ${dir}`, EXIT.usage);
  if (stageBrief(dir, st, { addKeys: true }) === null) fail(`라이브러리에 ${st} 요청 양식이 없습니다(templates/project/briefs/${st}.yaml).`);
}
