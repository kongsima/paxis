// 기획 문서 도구(2026-12-04 설계안 2차 4장 — docs/paxis-teamdesk-layer-and-plan-docs.md)
//  제안서·IA·와이어프레임·착수보고서를 「내용(content.json) + 겉모습(템플릿)」으로 나눠 만든다.
//  - 내용: Claude가 schemas/doc-<문서>.schema.json 형식으로 쓴다(사실은 기획 버전·받은 자료에서만, 모르는 것은 assumptions·questions).
//  - 겉모습: templates/doc/plan/<템플릿>/template.html + template.yaml(한 템플릿이 여러 문서 종류를 kinds로 맡음).
//  - 결과: work/docs/<문서>-v<n>/{content.json, manifest.json, <문서>.html} — 단계 버전(versions/)이 아니다(번호 doc_<문서>-v<n>, 단계 확정·관문과 섞이지 않음).
//  - 네 문서가 같은 화면 목록을 쓴다: 기획 버전(stage_plan)의 screens, 기획이 없으면 work/docs/screens-draft-v<n>.json.
// 이 파일은 shared.mjs를 가져오지 않는다(shared.mjs가 이 파일의 listPlanDocs를 씀 — 돌림 참조 방지).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';
import { LIB, now, sha256, fileHash, schemaErrors, readVersion, listVersions, currentConfirmed, readYaml } from './core.mjs';
import { renderDoc } from '../docpage.mjs';
import { esc } from '../ptdeck.mjs';
import { assertOutlineSafe } from './outline-guard.mjs';

export const DOC_KINDS = {
  proposal: { job: 'doc_proposal', label: '제안서' },
  ia: { job: 'doc_ia', label: 'IA(정보 구조도)' },
  wire: { job: 'doc_wire', label: '와이어프레임' },
  spec: { job: 'doc_spec', label: '화면설계서' }, // 2026-12-07 검토안 P1 — 기획 화면 구성(parts)·흐름을 문서로
  story: { job: 'doc_story', label: '스토리보드' }, // 2026-12-07 검토안 P1 — 기획 장면(scenes)을 문서로
  kickoff: { job: 'doc_kickoff', label: '착수보고서' },
};
export const DOC_JOBS = Object.fromEntries(Object.entries(DOC_KINDS).map(([k, v]) => [v.job, v.label]));
export const DOC_NO_MAX = 999999; // 번호 상한 — 만들기·찾기·자산 기록이 같은 규칙(Codex 검토 F8)
export const DOC_ID_RE = /^doc_(proposal|ia|wire|spec|story|kickoff)-v(\d{1,6})$/;
export const DRAFT_RE = /^screens-draft-v(\d{1,6})\.json$/;
export const kindOfJob = (job) => { const m = String(job || '').match(/^doc_(proposal|ia|wire|spec|story|kickoff)$/); return m ? m[1] : null; };
const docsRoot = (dir) => path.join(dir, 'work', 'docs');
// RFP 주요사항(2026-12-07 docs/paxis-plan-dev-cards.md 2차 F1) — 담당자 PC 대기열 작업 plan_brief가 받은 자료(sources/)를 읽고 plan/brief.json에 쓴다.
//  팀데스크 기획 Brief 「RFP 주요사항」 카드가 이 값을 처음 값(AI 제안)으로 쓰고, 사람이 고친 칸은 다시 정리해도 남긴다. 원문 문장·비밀·고객 원문 통째 인용은 넣지 않는다(요약만).
export const BRIEF_FIELDS = ['scope', 'reqs', 'schedule', 'eval', 'tech', 'open'];
export const BRIEF_MAX = 3000; // 칸마다 글자 상한
export const briefPath = (dir) => path.join(dir, 'plan', 'brief.json');
export function briefProblems(b) {
  const errs = []; if (!b || typeof b !== 'object' || Array.isArray(b)) return ['plan/brief.json이 JSON 객체가 아닙니다.'];
  for (const k of BRIEF_FIELDS) if (b[k] != null && typeof b[k] !== 'string') errs.push(`${k}는 글(문자열)이어야 합니다.`);
  if (!BRIEF_FIELDS.some((k) => String(b[k] || '').trim())) errs.push(`정리한 칸이 하나도 없습니다(${BRIEF_FIELDS.join('·')}).`);
  for (const k of BRIEF_FIELDS) if (String(b[k] || '').length > BRIEF_MAX) errs.push(`${k}가 ${BRIEF_MAX}자를 넘습니다 — 요약으로 줄여 주세요.`);
  if (b.materials != null && !Array.isArray(b.materials)) errs.push('materials는 자료 이름 목록이어야 합니다.');
  return errs;
}
export function readBrief(dir) {
  const f = briefPath(dir); if (!fs.existsSync(f)) return null; let b; try { b = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch { return null; }
  if (briefProblems(b).length) return null;
  return { ...Object.fromEntries(BRIEF_FIELDS.map((k) => [k, String(b[k] || '').slice(0, BRIEF_MAX)])), materials: (b.materials || []).map((x) => String(x).slice(0, 160)).slice(0, 30), at: String(b.at || fs.statSync(f).mtime.toISOString()), queue: b.queue ? String(b.queue).slice(0, 160) : null };
}
const SCR_RE = /^SCR-[0-9]{2,3}$/;

// ── 문서 키트(2026-12-07 docs/paxis-plan-docs-mine.md): 팀데스크 「여기서 바로」가 내 Claude에게 넘기는 작성 가이드·내용 형식 — 빌드 때 화면에 실림(/*__DOCKIT__*/)
export function docKit(lib = LIB) {
  const schemas = Object.fromEntries(Object.keys(DOC_KINDS).map((k) => [k, JSON.parse(fs.readFileSync(path.join(lib, 'schemas', `doc-${k}.schema.json`), 'utf8'))]));
  return { guide: fs.readFileSync(path.join(lib, 'templates', 'doc', 'plan', 'guide.md'), 'utf8'), schemas };
}
// ── 템플릿 목록(동기화가 팀데스크에 올리는 고르기 목록 — 새 템플릿 폴더를 넣으면 다음 동기화부터 보임, 코드 수정 없음)
export function listDocTemplates(lib = LIB) {
  const root = path.join(lib, 'templates', 'doc', 'plan'); if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root).sort().map((id) => {
    const d = path.join(root, id); const yf = path.join(d, 'template.yaml'); const hf = path.join(d, 'template.html');
    if (!fs.existsSync(yf) || !fs.existsSync(hf)) return null;
    let y; try { y = YAML.parse(fs.readFileSync(yf, 'utf8')); } catch (e) { return { id, errors: [`template.yaml을 읽지 못했습니다: ${e.message}`] }; }
    const errors = schemaErrors('doc-template', y, `templates/doc/plan/${id}/template.yaml`);
    if (y && y.id !== id) errors.push(`template.yaml의 id(${y?.id})가 폴더 이름(${id})과 다릅니다.`);
    const html = fs.readFileSync(hf, 'utf8'); for (const ph of ['<!--__BODY__-->', '<!--__COVER__-->']) if (!html.includes(ph)) errors.push(`template.html에 ${ph} 칸이 없습니다.`);
    return { id, name: y?.name || id, version: y?.version || null, summary: y?.summary || '', kinds: y?.kinds || [], needs: y?.needs || {}, dir: d, errors };
  }).filter(Boolean);
}
// 팀데스크에 싣는 칸만(경로 없이)
export const docTemplateCatalog = (lib = LIB) => listDocTemplates(lib).filter((t) => !t.errors.length).map((t) => ({ id: t.id, name: t.name, version: t.version, summary: t.summary, kinds: t.kinds }));

// ── 만든 문서 목록·번호
export function listPlanDocs(dir) {
  const root = docsRoot(dir); if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root).map((x) => { const m = x.match(/^(proposal|ia|wire|spec|story|kickoff)-v(\d{1,6})$/); if (!m) return null;
    try { const mf = JSON.parse(fs.readFileSync(path.join(root, x, 'manifest.json'), 'utf8')); return mf && mf.id === `doc_${x}` ? mf : null; } catch { return null; } })
    .filter(Boolean).sort((a, b) => (a.kind === b.kind ? a.n - b.n : a.kind.localeCompare(b.kind)));
}
export const readPlanDoc = (dir, id) => listPlanDocs(dir).find((d) => d.id === id) || null;
// 다음 번호: 만든 문서와 대기열에 이미 매긴 번호(만드는 중·보류 포함 — 같은 번호를 두 번 주지 않음) 중 가장 큰 것 + 1
export function nextDocNo(dir, kind) {
  const qs = listQ(dir);
  const n = Math.max(0, ...listPlanDocs(dir).filter((d) => d.kind === kind).map((d) => d.n), ...qs.filter((q) => q.doc && q.doc.kind === kind).map((q) => Number(q.doc.no) || 0)) + 1;
  if (n > DOC_NO_MAX) throw new Error(`${DOC_KINDS[kind]?.label || kind} 번호가 상한(${DOC_NO_MAX})을 넘습니다.`);
  return n;
}

// ── 같은 화면 목록
//  기준 기획: 고른 버전(--plan) → 지금 확정 → 가장 최근 기획 버전. 기획 버전이 없으면 화면 목록 초안(screens-draft)
export function planBase(dir, want) {
  if (want) { const m = readVersion(dir, want); return m && m.kind === 'stage_plan' ? m : null; }
  const c = currentConfirmed(dir, 'stage_plan'); if (c) { const m = readVersion(dir, c.version); if (m) return m; }
  return listVersions(dir).filter((m) => m.kind === 'stage_plan').sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0] || null;
}
export function planContent(dir, m) {
  const f = (m.files || []).find((x) => /\.json$/.test(x.path)); if (!f) return null;
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'versions', m.id, 'files', f.stored), 'utf8')); } catch { return null; }
}
const pickScreens = (arr) => (Array.isArray(arr) ? arr : []).filter((s) => s && SCR_RE.test(String(s.id || '')) && s.name).map((s) => ({ id: String(s.id), name: String(s.name).slice(0, 60), purpose: String(s.purpose || '').slice(0, 300) }));
export function latestDraft(dir) {
  const root = docsRoot(dir); if (!fs.existsSync(root)) return null;
  const n = Math.max(0, ...fs.readdirSync(root).map((x) => Number(x.match(DRAFT_RE)?.[1] || 0))); if (!n) return null;
  try { const d = JSON.parse(fs.readFileSync(path.join(root, `screens-draft-v${n}.json`), 'utf8')); return { n, file: `work/docs/screens-draft-v${n}.json`, screens: pickScreens(d.screens) }; } catch { return null; }
}
// 화면 목록 초안 저장(기획 버전이 없을 때 첫 문서가 만든다 — 다음 문서도 이 목록을 씀)
export function readDraft(src) {
  let d; try { d = JSON.parse(fs.readFileSync(src, 'utf8')); } catch (e) { throw new Error(`화면 목록 초안을 읽지 못했습니다: ${e.message}`); }
  const screens = pickScreens(d.screens); if (!screens.length) throw new Error('화면 목록 초안에 screens([{ id: SCR-01, name, purpose }])가 없습니다.');
  if (new Set(screens.map((s) => s.id)).size !== screens.length) throw new Error('화면 목록 초안에 겹치는 화면 번호가 있습니다.');
  return screens;
}
// 검사·그리기가 통과한 뒤에만 저장(검사에 걸린 초안이 다음 문서의 화면 목록이 되지 않게 — Codex 검토 F4)
export function saveDraft(dir, src) { return writeDraft(dir, readDraft(src)); }
function writeDraft(dir, screens, at = null) {
  const n = at || (latestDraft(dir)?.n || 0) + 1; if (n > DOC_NO_MAX) throw new Error('화면 목록 초안 번호가 상한을 넘습니다.'); fs.mkdirSync(docsRoot(dir), { recursive: true });
  fs.writeFileSync(path.join(docsRoot(dir), `screens-draft-v${n}.json`), `${JSON.stringify({ n, at: now(), screens }, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' }); // 같은 번호 초안을 덮어쓰지 않음
  return { n, file: `work/docs/screens-draft-v${n}.json`, screens };
}
export function sharedScreens(dir, { plan, from } = {}) {
  if (from === 'none') return { from: 'none', plan: null, screens: [] };
  const m = from === 'draft' ? null : planBase(dir, plan);
  if (m) { const c = planContent(dir, m); return { from: 'plan', plan: { version: m.id, sha256: m.sha256 }, screens: pickScreens(c?.screens) }; }
  if (from === 'plan') return null;
  const d = latestDraft(dir); return d ? { from: 'draft', plan: null, draft: d.file, screens: d.screens } : null;
}

// ── 내용 검사(만들기 전에 — 하나라도 걸리면 파일을 남기지 않음)
const walk = (nodes, f, depth = 1) => { for (const n of nodes || []) { f(n, depth); walk(n.children, f, depth + 1); } };
export function checkDocContent(kind, c, tpl, shared) {
  const errs = schemaErrors(`doc-${kind}`, c, 'content.json'); if (errs.length) return errs;
  if (c.kind !== kind) errs.push(`content.json의 kind(${c.kind})가 만들 문서(${kind})와 다릅니다.`);
  if (!tpl) errs.push('템플릿을 찾지 못했습니다.');
  else {
    if (tpl.errors.length) errs.push(...tpl.errors);
    if (!tpl.kinds.includes(kind)) errs.push(`템플릿 ${tpl.id}은(는) ${DOC_KINDS[kind].label}을(를) 맡지 않습니다(맡는 문서: ${tpl.kinds.join(', ')}).`);
    for (const k of tpl.needs[kind] || []) { const v = c[k]; if (v == null || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) || (typeof v === 'string' && !v.trim())) errs.push(`템플릿 ${tpl.id}이(가) 필요로 하는 칸이 비었습니다: ${k}`); }
  }
  if (!shared) { errs.push('같은 화면 목록이 없습니다 — 기획 버전이 없으면 --screens-draft로 화면 목록 초안을 먼저 넣으세요(basis.screens_from: draft).'); return errs; }
  if (c.basis.screens_from !== shared.from) errs.push(`basis.screens_from(${c.basis.screens_from})이 실제로 쓴 화면 목록(${shared.from})과 다릅니다.`);
  if (shared.from === 'plan' && (c.basis.plan_version || null) !== shared.plan.version) errs.push(`basis.plan_version(${c.basis.plan_version || '없음'})이 기준 기획 ${shared.plan.version}과 다릅니다.`);
  const known = new Map(shared.screens.map((s) => [s.id, s]));
  const refs = []; // [화면 번호, 어디, 추정 여부]
  walk(c.tree, (n, depth) => { if (depth > 4) errs.push(`정보 구조도가 4단계를 넘습니다(${n.name}).`); if (n.screen) refs.push([n.screen, `tree「${n.name}」`, !!n.estimated]); });
  for (const s of c.key_screens || []) refs.push([s.id, 'key_screens', false]);
  if (kind === 'ia') { const seen = new Set(); for (const s of c.screens) { if (seen.has(s.id)) errs.push(`screens에 같은 화면 번호가 두 번 있습니다: ${s.id}`); seen.add(s.id); refs.push([s.id, 'screens', !!s.estimated]); }
    // 구조도와 화면 목록이 같은 화면을 말하는지, 상위 화면이 목록에 있는지(Codex 검토 F5)
    for (const s of c.screens) if (s.parent && (!SCR_RE.test(s.parent) || !seen.has(s.parent) || s.parent === s.id)) errs.push(`screens ${s.id}의 parent(${s.parent})가 화면 목록에 있는 다른 화면이 아닙니다.`);
    const inTree = new Set(); walk(c.tree, (n) => { if (n.screen) inTree.add(n.screen); });
    for (const id of inTree) if (!seen.has(id)) errs.push(`구조도의 ${id}이(가) 화면 목록(screens)에 없습니다.`);
    for (const id of seen) if (!inTree.has(id)) errs.push(`화면 목록의 ${id}이(가) 구조도(tree)에 없습니다.`); }
  if (kind === 'wire') { const seenW = new Set(); for (const s of c.screens) { if (seenW.has(s.id)) errs.push(`와이어프레임에 같은 화면(${s.id})이 두 번 있습니다.`); seenW.add(s.id); } }
  if (kind === 'wire') for (const s of c.screens) { refs.push([s.id, 'screens', false]); const nos = s.regions.map((r) => r.no); if (new Set(nos).size !== nos.length) errs.push(`와이어프레임 ${s.id}의 영역 번호가 겹칩니다.`);
    for (const r of s.regions) for (const to of r.to || []) refs.push([to, `와이어프레임 ${s.id} 영역 ${r.no} 이동처`, false, true]); } // 기획 보강 A3(2026-12-07, Codex F4): 영역 이동처도 같은 화면 목록에 있어야 함(추정 화면 표시 없음)
  // 화면설계서(2026-12-07 검토안 P1): 와이어와 같은 영역 규칙 + 상위 화면·이동처가 같은 화면 목록에
  if (kind === 'spec') { const seenS = new Set(); for (const s of c.screens) { if (seenS.has(s.id)) errs.push(`화면설계서에 같은 화면(${s.id})이 두 번 있습니다.`); seenS.add(s.id); refs.push([s.id, 'screens', false]);
    if (s.parent) { if (s.parent === s.id) errs.push(`화면설계서 ${s.id}의 parent가 자기 자신입니다.`); else refs.push([s.parent, `화면설계서 ${s.id} 상위 화면`, false, true]); }
    const nos = s.regions.map((r) => r.no); if (new Set(nos).size !== nos.length) errs.push(`화면설계서 ${s.id}의 영역 번호가 겹칩니다.`);
    for (const r of s.regions) for (const to of r.to || []) refs.push([to, `화면설계서 ${s.id} 영역 ${r.no} 이동처`, false, true]); } }
  // 스토리보드(2026-12-07 검토안 P1): 장면 번호·단계 번호가 겹치지 않고, 단계의 화면·이동처가 같은 화면 목록에
  if (kind === 'story') { const sn = c.scenes.map((s) => s.no); if (new Set(sn).size !== sn.length) errs.push('스토리보드의 장면 번호가 겹칩니다.');
    for (const s of c.scenes) { const st = s.steps.map((x) => x.no); if (new Set(st).size !== st.length) errs.push(`스토리보드 장면 ${s.no}의 단계 번호가 겹칩니다.`);
      for (const x of s.steps) { if (x.screen) refs.push([x.screen, `스토리보드 장면 ${s.no} 단계 ${x.no}`, false, true]); if (x.to) refs.push([x.to, `스토리보드 장면 ${s.no} 단계 ${x.no} 이동처`, false, true]); } } }
  if (shared.from === 'none') { if (refs.length) errs.push('화면 목록 없이(screens_from: none) 만드는 문서에는 화면 번호를 쓰지 않습니다.'); if (kind === 'ia' || kind === 'wire' || kind === 'spec') errs.push(`${DOC_KINDS[kind].label}은(는) 같은 화면 목록(기획 버전이나 초안)이 있어야 만듭니다.`); }
  else for (const [id, where, est, moveTo] of refs) if (!known.has(id) && !est) errs.push(`${where}의 ${id}이(가) 같은 화면 목록에 없습니다 — ${moveTo ? '이동처는 목록에 있는 화면 번호만 씁니다.' : '목록에 있는 번호를 쓰거나, 새로 추정한 화면이면 estimated: true로 표시하세요.'}`);
  return errs;
}

// ── 그리기: 내용 → 절(읽는 보고서 렌더러 renderDoc + 나무·와이어 블록) → 템플릿 칸 채우기
const scrubDeep = (o, f) => (typeof o === 'string' ? f(o) : Array.isArray(o) ? o.map((x) => scrubDeep(x, f)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, scrubDeep(v, f)])) : o);
const tbl = (head, rows, empty) => ({ table: { head, rows, empty } });
const extras = (c) => ({ title: '가정과 확인할 것', appendix: true, lead: '자료에 없어 가정한 것과, 확정 전에 물어볼 것입니다.', blocks: [...((c.assumptions || []).length ? [{ h3: '가정' }, { list: c.assumptions }] : []), ...((c.questions || []).length ? [{ h3: '확인할 것' }, { list: c.questions }] : [])] });
export function docSections(kind, c, shared) {
  const nameOf = (id) => shared?.screens.find((s) => s.id === id)?.name || '';
  if (kind === 'proposal') return [
    { title: '과업 이해', blocks: [{ p: c.understanding.text }, { list: c.understanding.points || [] }] },
    { title: '목표', blocks: [{ uses: c.goals.map((g) => ({ title: g.title, text: g.text || '' })) }] },
    { title: '제안 방향', blocks: [{ uses: c.direction.map((g) => ({ title: g.title, text: g.text || '' })) }] },
    { title: '정보 구조', blocks: [{ tree: c.tree || [] }] },
    { title: '핵심 화면', blocks: [tbl(['화면', '이름', '왜 중요한가'], (c.key_screens || []).map((s) => [s.id, nameOf(s.id), s.why || '']))] },
    { title: '일정', blocks: [tbl(['단계', '기간', '산출물'], c.schedule.map((s) => [s.phase, s.period || '', s.output || '']))] },
    { title: '수행 조직', blocks: [tbl(['역할', '맡는 일'], (c.team || []).map((t) => [t.role, t.duty || '']))] },
    { title: '확인 기준', blocks: [{ list: c.checks || [] }] },
    extras(c)];
  if (kind === 'ia') return [
    { title: '정보 구조도', lead: '메뉴 단계와 화면 번호입니다. 화면 번호는 제안서·와이어프레임과 같습니다.', blocks: [{ tree: c.tree }] },
    { title: '화면 목록', blocks: [tbl(['화면', '이름', '상위', '목적'], c.screens.map((s) => [s.id, `${s.name}${s.estimated ? ' (추정)' : ''}`, s.parent || '—', s.purpose || '']))] },
    extras(c)];
  if (kind === 'wire') return [
    { title: '와이어프레임', lead: '흑백 로우파이입니다 — 영역의 순서와 역할만 정하고, 색·사진·글꼴은 디자인 단계에서 정합니다.', blocks: [{ wire: c.screens }] },
    extras(c)];
  if (kind === 'spec') return [ // 화면설계서(2026-12-07 검토안 P1): 화면마다 한 절 — 배치(흑백 상자) + 영역별 기능 표 + 상태·예외
    ...c.screens.map((s) => ({ title: `${s.id} ${s.name}`, lead: [s.purpose, s.parent ? `상위 화면: ${s.parent} ${nameOf(s.parent)}`.trim() : ''].filter(Boolean).join(' · '),
      blocks: [{ wire: [{ ...s, purpose: '' }] },
        ...((s.info || []).length ? [{ h3: '먼저 알아야 할 정보' }, { list: s.info }] : []), ...((s.actions || []).length ? [{ h3: '핵심 행동' }, { list: s.actions }] : []),
        // 배치 그림 옆 설명(이름·메모·이동)과 겹치지 않게 — 규칙·필수 표시가 있는 영역만 표로(2026-12-07 「장황하지 않게」)
        ...(s.regions.some((r) => (r.rules || []).length || r.required) ? [{ h3: '영역별 기능·규칙' }, tbl(['번호', '영역', '기능·규칙'], s.regions.filter((r) => (r.rules || []).length || r.required).map((r) => [String(r.no), `${r.name}${r.required ? ' (기획 필수)' : ''}`, (r.rules || []).join(' / ') || '기획에서 꼭 넣기로 한 구간입니다.']))] : []),
        ...((s.states || []).length ? [{ h3: '상태와 예외' }, tbl(['상태', '보여 줄 것'], s.states.map((x) => [x.name, x.desc]))] : []),
        ...(s.admin ? [{ h3: '관리' }, { p: s.admin }] : [])] })),
    extras(c)];
  if (kind === 'story') { const KO = { normal: '', branch: '갈림', error: '오류', return: '되돌아감' }; return [ // 스토리보드(2026-12-07 검토안 P1): 장면마다 한 절 — 누가·왜 + 단계 표
    ...c.scenes.map((s) => ({ title: `장면 ${s.no}. ${s.title}`, lead: [s.user ? `누가: ${s.user}` : '', s.goal ? `하려는 일: ${s.goal}` : ''].filter(Boolean).join(' · '),
      blocks: [...(s.entry ? [{ p: `시작: ${s.entry}` }] : []),
        tbl(['단계', '화면', '사용자 행동', '화면 반응', '다음'], s.steps.map((x) => [`${x.no}${KO[x.kind] ? ` (${KO[x.kind]})` : ''}`, x.screen ? `${x.screen} ${nameOf(x.screen)}`.trim() : '—', x.action, [x.result, x.note].filter(Boolean).join(' — '), x.to || ''])),
        ...(s.success ? [{ p: `끝(성공): ${s.success}` }] : [])] })),
    extras(c)]; }
  return [ // kickoff — 기본 7장(Codex 상의 결정 3)
    { title: '사업 개요', blocks: [{ p: c.overview.text }, tbl(['항목', '내용'], (c.overview.items || []).map((x) => [x.name, x.value]))] },
    { title: '목표', blocks: [{ list: c.goals }] },
    { title: '범위', blocks: [{ two: [{ title: '포함', text: c.scope.in.join('\n') }, { title: '제외', text: (c.scope.out || []).join('\n') || '정해진 제외 범위 없음' }] }] },
    { title: '수행 조직', blocks: [tbl(['역할', '맡는 일'], c.team.map((t) => [t.role, t.duty || '']))] },
    { title: '일정', blocks: [tbl(['단계', '기간', '산출물'], c.schedule.map((s) => [s.phase, s.period || '', s.output || '']))] },
    { title: '산출물', blocks: [tbl(['산출물', '단계', '형태'], c.deliverables.map((d) => [d.name, d.stage || '', d.form || '']))] },
    { title: '소통과 위험 관리', blocks: [{ h3: '소통' }, tbl(['무엇을', '어떻게', '언제'], c.comms.map((x) => [x.what, x.how || '', x.when || ''])), { h3: '위험과 대응' }, tbl(['위험', '대응'], c.risks.map((x) => [x.risk, x.plan || '']))] },
    extras(c)];
}
export function renderPlanDoc(kind, content, tpl, shared, meta = {}, lib = LIB) {
  const c = scrubDeep(content, meta.scrub || ((s) => s));
  const SF = { plan: `기획 ${shared?.plan?.version || ''}`.trim(), draft: '화면 목록 초안', none: '화면 목록 없음' };
  const r = renderDoc({ title: c.title, kicker: DOC_KINDS[kind].label, sub: c.summary || '', brand: meta.brand, headerSmall: `${meta.client || ''}\n${DOC_KINDS[kind].label}`.trim(),
    meta: [['문서', `${DOC_KINDS[kind].label} ${meta.no ? `${meta.no}차` : ''}`.trim()], ['기준', SF[shared?.from || 'none']], ['만든 날', meta.date || new Date().toLocaleDateString('sv-SE')]],
    scope: meta.scope || '검토본', sections: docSections(kind, c, shared), foot: `${DOC_KINDS[kind].label} · 템플릿 ${tpl.name} ${tpl.version}` });
  const tokens = fs.readFileSync(path.join(lib, 'templates', 'pt', 'pt-tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\//g, '');
  const font = `data:font/woff2;base64,${fs.readFileSync(path.join(lib, 'templates', 'pt', 'assets', 'pretendard.woff2')).toString('base64')}`;
  const html = fs.readFileSync(path.join(tpl.dir, 'template.html'), 'utf8').replace('/*__PT_TOKENS__*/', () => tokens).replace('<!--__TITLE__-->', () => esc(String(c.title).replace(/\n/g, ' ')))
    .replace('<!--__COVER__-->', () => r.cover).replace('<!--__TOC__-->', () => r.toc).replace('<!--__BODY__-->', () => r.body).replace('<!--__FOOT__-->', () => r.foot).replace('url("__FONT_URL__")', () => `url("${font}")`); // 주석 속 같은 글자가 아니라 @font-face 선언 자리만
  if (!html.includes(font.slice(0, 60))) throw new Error('템플릿에 글꼴 칸 url("__FONT_URL__")이 없습니다.');
  assertOutlineSafe(html, `${DOC_KINDS[kind].label} 문서`); // K-06
  return { html, sections: r.count };
}

// ── 만들기: 검사 → 그리기 → work/docs/<문서>-v<n>/ 세 파일(content.json·manifest.json·<문서>.html)
//  opts = { kind, content(경로), template(id), no, plan, from, screensDraft(경로), queue(id), origin(팀데스크 글 — 내 Claude가 쓴 내용, 2026-12-07), by, brand, client, scrub }
export function makePlanDoc(dir, opts) {
  const kind = opts.kind; if (!DOC_KINDS[kind]) throw new Error(`문서 종류는 ${Object.keys(DOC_KINDS).join('·')} 중 하나입니다.`);
  let content; try { content = JSON.parse(fs.readFileSync(opts.content, 'utf8')); } catch (e) { throw new Error(`내용 파일(content.json)을 읽지 못했습니다: ${e.message}`); }
  const tpl = listDocTemplates(opts.lib || LIB).find((t) => t.id === (opts.template || 'basic')) || null;
  if (opts.templateVersion && tpl && tpl.version !== opts.templateVersion) throw new Error(`요청 때 고른 템플릿 ${tpl.id} ${opts.templateVersion}이(가) 지금 ${tpl.version}으로 바뀌었습니다 — 새로 요청해 주세요.`);
  const from = content?.basis?.screens_from;
  // 대기열 요청은 접수 때 고정한 기준 기획만(lockPlan: 기획 버전 | 'none' = 접수 때 기획 버전 없음) — 다른 기준으로 만들지 않음(Codex 검토 F1)
  const lock = opts.lockPlan || null;
  if (lock && lock !== 'none') { if (from !== 'plan') throw new Error(`이 요청은 기획 ${lock} 기준입니다 — basis.screens_from: plan, plan_version: ${lock}로 쓰세요.`); if (opts.plan && opts.plan !== lock) throw new Error(`이 요청은 기획 ${lock} 기준입니다(--plan ${opts.plan} 아님).`); if (opts.screensDraft) throw new Error(`이 요청은 기획 ${lock} 기준이라 --screens-draft를 쓰지 않습니다.`); }
  if (lock === 'none' && from === 'plan') throw new Error('이 요청은 기획 버전이 없을 때 접수됐습니다 — 화면 목록 초안(draft)이나 화면 목록 없음(none)으로 만드세요. 기획 기준이 필요하면 새로 요청해 주세요.');
  let shared = null, newDraft = null, draftN = null;
  if (from === 'draft' && opts.screensDraft) { newDraft = readDraft(opts.screensDraft); draftN = (latestDraft(dir)?.n || 0) + 1; shared = { from: 'draft', plan: null, draft: `work/docs/screens-draft-v${draftN}.json`, screens: newDraft }; }
  else shared = sharedScreens(dir, { plan: lock && lock !== 'none' ? lock : opts.plan, from });
  const errs = checkDocContent(kind, content, tpl, shared); if (errs.length) { const e = new Error(`내용 검사에 걸렸습니다(${errs.length}건):\n  - ${errs.slice(0, 20).join('\n  - ')}`); e.errors = errs; throw e; }
  const no = Number(opts.no) || nextDocNo(dir, kind); const id = `doc_${kind}-v${no}`; const out = path.join(docsRoot(dir), `${kind}-v${no}`);
  if (fs.existsSync(out)) throw new Error(`${id}이(가) 이미 있습니다 — 같은 번호로 다시 만들지 않습니다(새 번호로 요청).`);
  const { html, sections } = renderPlanDoc(kind, content, tpl, shared, { brand: opts.brand, client: opts.client, no, scrub: opts.scrub });
  // 임시 폴더에 세 파일을 다 쓴 뒤 이름 바꾸기로 확정 — 같은 번호가 겹치거나 반쯤 만든 폴더가 남지 않게(Codex 검토 F3)
  fs.mkdirSync(docsRoot(dir), { recursive: true }); const tmp = `${out}.tmp-${process.pid}-${crypto.randomBytes(3).toString('hex')}`; fs.mkdirSync(tmp);
  try {
  const cj = `${JSON.stringify(content, null, 2)}\n`; fs.writeFileSync(path.join(tmp, 'content.json'), cj, 'utf8');
  fs.writeFileSync(path.join(tmp, `${kind}.html`), html, 'utf8');
  const files = [{ path: 'content.json', sha256: sha256(Buffer.from(cj)) }, { path: `${kind}.html`, sha256: fileHash(path.join(tmp, `${kind}.html`)), bytes: Buffer.byteLength(html) }];
  const mf = { id, kind, n: no, label: DOC_KINDS[kind].label, title: String(content.title).slice(0, 120), template: { id: tpl.id, version: tpl.version, name: tpl.name },
    basis: { screens_from: shared.from, plan: shared.plan || null, ...(shared.draft ? { draft: shared.draft } : {}), screens: shared.screens.length }, sections,
    queue: opts.queue || null, ...(opts.origin ? { origin: opts.origin } : {}), by: opts.by || null, at: now(), files, asset: null, sha256: sha256(Buffer.from(JSON.stringify(files.map((f) => [f.path, f.sha256])))) };
  fs.writeFileSync(path.join(tmp, 'manifest.json'), `${JSON.stringify(mf, null, 2)}\n`, 'utf8');
  if (fs.existsSync(out)) throw new Error(`${id}이(가) 방금 다른 실행으로 만들어졌습니다 — 같은 번호로 다시 만들지 않습니다.`);
  if (draftN && fs.existsSync(path.join(docsRoot(dir), `screens-draft-v${draftN}.json`))) throw new Error(`화면 목록 초안 v${draftN}을(를) 방금 다른 실행이 만들었습니다 — 다시 실행해 주세요.`);
  try { fs.renameSync(tmp, out); } catch (e) { throw new Error(`${id} 폴더를 확정하지 못했습니다(${e.code || e.message}) — 같은 번호를 다른 실행이 만들었는지 확인하세요.`); }
  // 초안은 문서 폴더가 확정된 뒤에 저장 — 문서 만들기가 어디서 실패해도 초안이 남지 않게(Codex 반영 검토 F6)
  if (newDraft) writeDraft(dir, newDraft, draftN);
  return { ...mf, dir: out, html: path.join(out, `${kind}.html`) };
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true }); }
}
// 다시 시도(retry_of)가 원래 요청의 번호를 이어받았을 때: 원래 요청으로 이미 만든 문서를 새 요청 것으로 옮김(새로 만들지 않고 올리기·완료를 이어 감 — Codex 검토 F2)
// 대기열 파일 읽기(동기화·만들기가 같은 파일 이름 규칙)
const Q_ENDED = ['failed', 'cancelled', 'held']; // 끝났지만 완료는 아닌 상태 — 이때만 다시 시도가 이어받음
const qFile = (dir, id) => path.join(dir, 'queue', `${String(id).replace(/[^A-Za-z0-9_~-]/g, '_').slice(0, 140)}.yaml`);
const readQ = (dir, id) => (fs.existsSync(qFile(dir, id)) ? readYaml(qFile(dir, id), null) : null);
const listQ = (dir) => { const qd = path.join(dir, 'queue'); return fs.existsSync(qd) ? fs.readdirSync(qd).filter((f) => f.endsWith('.yaml')).map((f) => readYaml(path.join(qd, f), null)).filter((q) => q && q.id) : []; };
// 접수 때 다시 시도 판정(Codex 반영 검토 F1·F2): 원 요청이 같은 종류 문서 요청이고 완료 전이면
//  · 실패·취소·보류로 끝났고 같은 번호를 쓰는 다른 요청이 진행·완료 중이 아니면 → 이어받음({ inherit: 원 요청 })
//  · 아직 진행 중이거나 이미 다른 다시 시도가 있으면 → 보류({ held: 이유 }) — 새 번호로 내려가지 않음
//  · 원 요청이 없음·다른 종류·완료면 → 새 요청({})
export function retryInherit(dir, retryOf, kind, selfId) {
  const o = retryOf ? readQ(dir, retryOf) : null;
  if (!o || o.id === selfId || !o.doc || o.doc.kind !== kind || o.status === 'done') return {};
  if (!Q_ENDED.includes(o.status)) return { held: `원래 요청이 아직 끝나지 않았습니다(${o.status}) — 실패한 뒤에 다시 시도해 주세요.` };
  const busy = listQ(dir).find((y) => y.id !== o.id && y.id !== selfId && y.doc && y.doc.kind === kind && Number(y.doc.no) === Number(o.doc.no) && !Q_ENDED.includes(y.status));
  if (busy) return { held: busy.status === 'done' ? `${DOC_KINDS[kind].label} ${o.doc.no}차는 다른 요청이 이미 끝냈습니다.` : `같은 문서를 이미 다시 시도하고 있습니다(${busy.label || busy.id}) — 그 결과를 기다려 주세요.` };
  return { inherit: o };
}
// 만들 때 이어받은 원 요청 연쇄(F3): retry_from을 따라 같은 종류·같은 번호이고 실패 계열로 끝난 요청들(최대 20단계). 그 사이 같은 번호를 쓰는 다른 진행·완료 요청이 있으면 막음(F1)
export function retryOwners(dir, q) {
  const ids = []; const kind = q?.doc?.kind; const no = Number(q?.doc?.no); let cur = q?.doc?.retry_from || null;
  while (cur && ids.length < 20 && !ids.includes(cur)) { const o = readQ(dir, cur); if (!o || !o.doc || o.doc.kind !== kind || Number(o.doc.no) !== no) break;
    if (!Q_ENDED.includes(o.status)) return { ids: [], why: `원래 요청 ${o.id}이(가) 지금 ${o.status} 상태입니다 — 이어받지 않습니다.` }; ids.push(o.id); cur = o.doc.retry_from || null; }
  const busy = listQ(dir).find((y) => y.id !== q.id && !ids.includes(y.id) && y.doc && y.doc.kind === kind && Number(y.doc.no) === no && !Q_ENDED.includes(y.status));
  if (busy) return { ids: [], why: `같은 번호(${DOC_KINDS[kind]?.label || kind} ${no}차)를 다른 요청 ${busy.id}(${busy.status})이 쓰고 있습니다.` };
  return { ids };
}
export function adoptPlanDoc(dir, id, qid, owners = []) {
  const f = path.join(docsRoot(dir), String(id).replace(/^doc_/, ''), 'manifest.json'); const mf = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (mf.queue === qid) return mf; if (!mf.queue || !owners.includes(mf.queue)) throw new Error(`${id}은(는) 다른 요청(${mf.queue || '대기열 밖'})으로 만든 문서입니다.`);
  mf.retry_from = mf.queue; mf.queue = qid; fs.writeFileSync(f, `${JSON.stringify(mf, null, 2)}\n`, 'utf8'); return mf;
}
// 팀데스크 자산 보관함에 올린 HTML(.html.txt) 번호를 기록 — 팀데스크 A5 팝업·「HTML 받기」가 이 자산을 읽음
export function setDocAsset(dir, id, asset) {
  if (!DOC_ID_RE.test(String(id))) throw new Error(`문서 번호 형식이 아닙니다: ${id}`);
  if (!/^[0-9a-f]{32}$/.test(String(asset))) throw new Error('자산 번호는 32자리 16진수입니다(올린 결과의 id).');
  const f = path.join(docsRoot(dir), String(id).replace(/^doc_/, ''), 'manifest.json'); if (!fs.existsSync(f)) throw new Error(`만든 문서가 없습니다: ${id}`);
  const mf = JSON.parse(fs.readFileSync(f, 'utf8')); const h = path.join(path.dirname(f), `${mf.kind}.html`);
  if (fileHash(h) !== mf.files.find((x) => x.path === `${mf.kind}.html`)?.sha256) throw new Error(`${id}의 HTML이 만든 뒤 바뀌었습니다 — 손으로 고치지 말고 내용을 고쳐 새 번호로 만드세요.`);
  mf.asset = String(asset); mf.asset_at = now(); fs.writeFileSync(f, `${JSON.stringify(mf, null, 2)}\n`, 'utf8'); return mf;
}
// 팀데스크 현황에 싣는 칸
export const planDocsForDesk = (dir) => listPlanDocs(dir).map((d) => ({ id: d.id, kind: d.kind, n: d.n, label: d.label, title: d.title, template: d.template, plan: d.basis?.plan?.version || null, from: d.basis?.screens_from || null, asset: d.asset || null, by: d.by || null, at: d.at || null, queue: d.queue || null, origin: d.origin || null }));

// ── 과정 문서·발표(보고서) — 2026-12-04 「산출물·과정을 보고서로」: 작업 PC가 만든 HTML(process/process-*.html·/pt 발표)을 팀데스크에서 보이게
//  work/reports/<종류>-<대상>-v<n>/{report.html, manifest.json} · 번호 rpt_<종류>-<대상>-v<n> — 단계 버전이 아님(확정·관문과 섞지 않음)
export const REPORT_KINDS = { process: '과정 문서', deck: '과정 발표' };
export const REPORT_AUD = { internal: '내부', client: '고객 공유' };
export const REPORT_ID_RE = /^rpt_(process|deck)-(internal|client)-v(\d{1,6})$/;
const repRoot = (dir) => path.join(dir, 'work', 'reports');
export function listReports(dir) {
  const root = repRoot(dir); if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root).map((d) => { try { return JSON.parse(fs.readFileSync(path.join(root, d, 'manifest.json'), 'utf8')); } catch { return null; } })
    .filter((m) => m && REPORT_ID_RE.test(m.id)).sort((a, b) => String(a.at).localeCompare(String(b.at)));
}
// 사본은 report.html 한 파일만 옮겨지므로, HTML 옆 폴더의 글꼴(url("assets/….woff2"))은 데이터로 넣는다(없으면 다른 글꼴로 바뀌어 보임 — 12-04 클베 발표)
export function inlineLocalFonts(html, baseDir) {
  return html.replace(/url\(\s*(["']?)((?!data:|https?:|\/)[^"')]+\.(woff2?|ttf|otf))\1\s*\)/gi, (all, q, rel, ext) => {
    const f = path.resolve(baseDir, rel); if (!f.startsWith(path.resolve(baseDir)) || !fs.existsSync(f)) return all;
    const mime = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' }[ext.toLowerCase()];
    return `url("data:${mime};base64,${fs.readFileSync(f).toString('base64')}")`; });
}
// 만든 HTML을 사본으로 남김(원본이 다시 만들어져도 그때 본 것 그대로) — 같은 내용(지문)이 이미 있으면 새 번호를 만들지 않음
export function addReport(dir, { file, kind, audience = 'internal', title = null, queue = null, by = null }) {
  if (!REPORT_KINDS[kind]) throw new Error(`보고서 종류는 ${Object.keys(REPORT_KINDS).join('·')} 가운데 하나입니다.`);
  if (!REPORT_AUD[audience]) throw new Error(`대상은 ${Object.keys(REPORT_AUD).join('·')} 가운데 하나입니다.`);
  if (!file || !fs.existsSync(file) || !/\.html?$/i.test(file)) throw new Error(`HTML 파일이 없습니다: ${file}`);
  const html = inlineLocalFonts(fs.readFileSync(file, 'utf8'), path.dirname(file)); assertOutlineSafe(html, path.basename(file)); // K-06: 보고서로 남기기 전에 막음
  const h = sha256(Buffer.from(html, 'utf8')); const same = listReports(dir).find((m) => m.kind === kind && m.audience === audience && m.sha256 === h);
  if (same) return { ...same, existed: true };
  const n = listReports(dir).filter((m) => m.kind === kind && m.audience === audience).reduce((x, m) => Math.max(x, m.n || 0), 0) + 1;
  if (n > DOC_NO_MAX) throw new Error('보고서 번호가 상한을 넘습니다.');
  const name = `${kind}-${audience}-v${n}`; const out = path.join(repRoot(dir), name); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'report.html'), html, 'utf8');
  const t = title || (html.match(/<title>([^<]{1,200})<\/title>/i)?.[1] || '').trim() || `${REPORT_KINDS[kind]}(${REPORT_AUD[audience]})`;
  const mf = { id: `rpt_${name}`, kind, audience, n, label: `${REPORT_KINDS[kind]}(${REPORT_AUD[audience]}) ${n}차`, title: t, source: path.basename(file), sha256: h, queue, by, at: now(), asset: null };
  fs.writeFileSync(path.join(out, 'manifest.json'), `${JSON.stringify(mf, null, 2)}\n`, 'utf8'); return mf;
}
export function setReportAsset(dir, id, asset) {
  const m = String(id).match(REPORT_ID_RE); if (!m) throw new Error(`보고서 번호 형식이 아닙니다: ${id}`);
  if (!/^[0-9a-f]{32}$/.test(String(asset))) throw new Error('자산 번호는 32자리 16진수입니다(올린 결과의 id).');
  const f = path.join(repRoot(dir), String(id).replace(/^rpt_/, ''), 'manifest.json'); if (!fs.existsSync(f)) throw new Error(`기록한 보고서가 없습니다: ${id}`);
  const mf = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (fileHash(path.join(path.dirname(f), 'report.html')) !== mf.sha256) throw new Error(`${id}의 HTML이 기록한 뒤 바뀌었습니다 — 다시 만들어 doc report add로 새 번호를 받으세요.`);
  mf.asset = String(asset); mf.asset_at = now(); fs.writeFileSync(f, `${JSON.stringify(mf, null, 2)}\n`, 'utf8'); return mf;
}
export const reportsForDesk = (dir) => listReports(dir).map((m) => ({ id: m.id, kind: m.kind, audience: m.audience, n: m.n, label: m.label, title: m.title, asset: m.asset || null, by: m.by || null, at: m.at || null, queue: m.queue || null }));
