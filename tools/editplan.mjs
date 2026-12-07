// P.AXIS 편집 계획 — 발표·보고서를 "기록 → 편집 계획 → 그리기"로 만든다.
// 편집 계획(reports/plans/<자료>.yaml)은 사실 원본이 아니라 기록을 참조하는 파생 계획이다.
//  - 도구: 기록에서 사실 블록과 기본 장 구성(초안)을 만들고, 계획을 검사하고, 그린다.
//  - Claude(/pt 스킬): 초안을 받아 장마다 결론(say)·설명(body)·화면 설명 표시(marks)·확대 위치(focus)를 기록에 근거해 쓴다.
//  - 사람: 강조할 메시지와 설명이 맞는지, 최종 화면을 본다.
// 숫자·상태·원문은 계획에 적지 않는다 — 장의 사실은 그릴 때마다 기록에서 다시 읽는다(계획은 문장·순서·배치만 바꾼다).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

export const PLAN_KINDS = ['overview', 'process', 'process-client', 'proposal', 'completion'];
export const planFile = (dir, kind) => path.join(dir, 'reports', 'plans', `${kind}.yaml`);
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// ---------- 문장 단위 요약: 글자 수로 자르지 않는다(… 없음) ----------
// 긴 글은 의미가 끝나는 곳(문장 끝 → 끝맺는 구)에서 끊고, 끊을 곳이 없으면 그대로 둔다(배치가 감당하거나 본문으로 내림).
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const len = (s) => [...s].length;
export function sentences(s) {
  const t = norm(s); if (!t) return [];
  return t.split(/(?<=[.!?。])\s+/u).map((x) => x.trim()).filter(Boolean);
}
export function brief(s, n = 60) {
  const t = norm(s); if (!t || len(t) <= n) return t;
  const ss = sentences(t); let out = '';
  for (const x of ss) { if (len(out ? `${out} ${x}` : x) > n) break; out = out ? `${out} ${x}` : x; }
  if (out) return out;
  const noTail = t.replace(/\s*\([^()]*\)\s*([.。]?)$/, '$1'); // 끝의 괄호 덧말(예: “(가상 프로젝트)”)은 빼도 뜻이 남는다
  if (len(noTail) <= n) return noTail;
  // 끝맺는 구(“— ”, “: ” 앞의 머리말)는 그 자체로 뜻이 끝나는 경우만
  const head = noTail.split(/\s[—–]\s/)[0];
  if (head !== noTail && len(head) <= n && len(head) >= 8) return head;
  return noTail; // 끊을 곳이 없으면 자르지 않는다
}
export const fits = (s, n) => len(norm(s)) <= n;

// ---------- 이미지 크기(배치 비율·설명 표시 위치 계산용) ----------
let sizeOf = null;
export function imgSize(abs) {
  try {
    if (!sizeOf) { const req = createRequire(import.meta.url); const m = req('image-size'); sizeOf = m.imageSize || m.default || m; }
    const d = sizeOf(fs.readFileSync(abs)); return d?.width && d?.height ? { w: d.width, h: d.height } : null;
  } catch { return null; }
}

// ---------- 계획 읽기 ----------
export function loadPlan(ctx, kind) {
  const f = planFile(ctx.dir, kind); if (!fs.existsSync(f)) return null;
  const p = ctx.readYaml(f, null); if (!p || typeof p !== 'object') throw new Error(`편집 계획을 읽지 못했습니다: ${path.relative(ctx.dir, f)}`);
  if (p.kind && p.kind !== kind) throw new Error(`편집 계획의 kind(${p.kind})가 자료(${kind})와 다릅니다: ${path.relative(ctx.dir, f)}`);
  return { ...p, file: path.relative(ctx.dir, f).replace(/\\/g, '/'), sha256: sha(f) };
}

// 근거로 쓸 수 있는 기록 번호·파일
export function knownRefs(ctx) {
  const S = ctx.S; const ids = new Set();
  for (const i of ctx.ins || []) if (i.id) ids.add(i.id);
  for (const d of S.decisions?.decisions || []) ids.add(d.id);
  for (const c of S.changeRequests?.change_requests || []) ids.add(c.id);
  for (const r of S.requirements?.requirements || []) ids.add(r.id);
  for (const q of S.requirements?.questions || []) ids.add(q.id);
  for (const s of S.screens?.screens || []) ids.add(s.id);
  for (const r of S.runs || []) if (r.data?.run_id) ids.add(r.data.run_id);
  for (const a of S.approvals || []) if (a.data?.approval_id) ids.add(a.data.approval_id);
  const Dd = fs.existsSync(path.join(ctx.dir, '03-design', 'directions.yaml')) ? ctx.readYaml(path.join(ctx.dir, '03-design', 'directions.yaml'), {}) || {} : {};
  for (const d of Dd.directions || []) ids.add(d.id);
  for (const v of Dd.variants || []) ids.add(v.id);
  for (const r of ctx.readYaml(path.join(ctx.dir, 'briefs', '03-design.yaml'), {})?.references || []) ids.add(r.id);
  for (const e of ctx.V || []) if (e.id) ids.add(e.id);
  return ids;
}
const refOk = (ctx, ids, r) => { const x = String(r).split('#')[0]; return ids.has(x) || fs.existsSync(path.join(ctx.dir, x)); };

// 사람 이름(고객용에 넣지 않음) — 기록에 남은 말한 사람·실행자·승인자·요청자
export function peopleNames(ctx) {
  const S = ctx.S; const n = new Set();
  for (const i of ctx.ins || []) { if (i.by) n.add(i.by); if (i.resolved_by) n.add(i.resolved_by); if (i.public?.by) n.add(i.public.by); }
  for (const r of S.runs || []) if (r.data?.executor) n.add(r.data.executor);
  for (const a of S.approvals || []) if (a.data?.approver) n.add(a.data.approver);
  for (const c of S.changeRequests?.change_requests || []) { if (c.from) n.add(c.from); if (c.received_by) n.add(c.received_by); }
  for (const d of S.decisions?.decisions || []) if (d.by) n.add(d.by);
  for (const e of ctx.V || []) if (e.by) n.add(e.by); // 검증을 확인한 사람
  for (const ns of Object.values(S.project?.people || ctx.P?.people || {})) for (const x of [].concat(ns || [])) if (x) n.add(String(x).trim());
  const roles = new Set(Object.values(S.project?.reviewers || {}).flat().map(String)); // 역할 이름(PM·아트디렉터)은 이름이 아님
  return [...n].map(String).filter((x) => x.length >= 2 && !roles.has(x) && !/^(Claude|PM|P\.AXIS)$/i.test(x));
}

// ---------- 계획 적용 ----------
// draft: 도구가 기록으로 만든 장 [{ id, part, type, title, body, refs, ... }] — 계획은 id로 짝을 맞춰 문장·표시·순서만 바꾼다.
// 계획에 없는 장은 초안 위치에 남기고 경고(기록이 늘었을 수 있음). 계획에만 있는 장은 글만 있는 장(section·lead)만 허용.
const TEXT_ONLY = new Set(['section', 'lead']);
const NOTE_KEYS = ['say', 'body', 'part', 'points', 'marks', 'focus', 'note', 'legend', 'kind', 'crop', 'groups', 'cover_title', 'cover_sub'];
// 문장 종류 — 직접 인용 · 사실 요약 · 근거 기반 해설 · 편집 제안(꼬리말에 출처와 함께 보임)
export const STATEMENT_KINDS = { quote: '직접 인용', fact_summary: '사실 요약', grounded_explanation: '근거 기반 해설', proposal: '편집 제안' };
// 공식 제출본은 사람이 확인한 계획(reviewed_by)만 — 그 전에는 검토본
export const reviewState = (plan) => (plan?.reviewed_by ? 'final' : 'review');
export function applyPlan(draft, plan, { warn }) {
  if (!plan) return draft.map((s) => ({ ...s }));
  const byId = new Map(draft.map((s) => [s.id, s])); const used = new Set(); const out = [];
  for (const p of plan.slides || []) {
    if (!p || !p.id) continue;
    const base = byId.get(p.id) || (p.use ? byId.get(p.use) : null);
    if (!base) {
      if (!TEXT_ONLY.has(p.layout)) { warn(`편집 계획의 장 ${p.id}: 기록으로 만든 장이 없습니다(layout ${p.layout || '-'}) — 건너뜀`); continue; }
      if (p.skip) continue;
      out.push({ id: p.id, type: p.layout, part: p.part || null, title: p.say || '', body: p.body || '', sub: p.body || '', refs: p.refs || [], planned: true, from: [] });
      continue;
    }
    used.add(base.id); if (p.skip) continue;
    const s = { ...base, planned: true, id: p.id, draftJson: JSON.stringify(base) /* 계획 적용 전 초안 = 기록에서 만든 칸만(편집된 칸이 자기 근거가 되지 않음) */, draftText: [base.title, base.body, ...(base.points || []).map((x) => `${x.label || ''} ${x.text || ''}`)].filter(Boolean).join(' ') }; // 초안 문장은 기록에서 나온 것 — 검사의 사실 범위
    if (p.say) s.title = String(p.say);
    if (p.body !== undefined) s.body = p.body ? String(p.body) : '';
    if (p.part) s.part = String(p.part);
    if (p.note) s.note = String(p.note);
    if (Array.isArray(p.points) && s.type === 'lead') s.points = p.points.map((x) => (typeof x === 'string' ? { text: x } : x));
    if (Array.isArray(p.marks)) s.marks = p.marks.filter((m) => m && Number.isFinite(+m.x) && Number.isFinite(+m.y) && m.text).map((m) => ({ x: +m.x, y: +m.y, text: String(m.text), on: m.on || 'main' }));
    if (p.focus && ['quote'].includes(s.type)) s.focus = p.focus;
    if (p.crop && s.type === 'versus') s.options = (s.options || []).map((o) => ({ ...o, focus: p.crop })); // 같은 영역·배율로 확대(제목 표현 등)
    s.kind = p.kind && STATEMENT_KINDS[p.kind] ? p.kind : (p.say || p.body ? 'grounded_explanation' : s.kind);
    if (p.kind && !STATEMENT_KINDS[p.kind]) warn(`편집 계획 ${p.id}: 모르는 문장 종류 ${p.kind} — ${Object.keys(STATEMENT_KINDS).join(' | ')}`);
    if (Array.isArray(p.groups) && s.type === 'flow' && s.groupable) s.items = p.groups.map((g) => ({ kicker: g.kicker || '', title: String(g.title || ''), text: [g.text, g.roles ? `협의할 역할(제안): ${g.roles} · 담당·기한: 미정` : ''].filter(Boolean).join('\n'), src: [...(g.questions || []), ...(g.reqs || [])].join(' · '), refs: [...(g.questions || []), ...(g.reqs || [])] })), s.refs = [...new Set([...(s.refs || []), ...s.items.flatMap((x) => x.refs)])];
    if (s.type === 'cover') { if (p.cover_title) s.title = String(p.cover_title); if (p.cover_sub) s.sub = String(p.cover_sub); }
    if (p.refs) s.refs = [...new Set([...(base.refs || []), ...p.refs])];
    out.push(s);
  }
  draft.forEach((s, i) => {
    if (used.has(s.id)) return;
    warn(`편집 계획에 없는 장 ${s.id}(${s.type}) — 초안 그대로 넣음. 계획을 다시 확인하세요(pt … --draft-plan).`);
    const prev = draft.slice(0, i).reverse().find((x) => out.some((o) => o.id === x.id));
    const at = prev ? out.findIndex((o) => o.id === prev.id) + 1 : 0; out.splice(at, 0, { ...s });
  });
  for (const k of Object.keys(plan)) if (!['kind', 'reader', 'question', 'action', 'audience', 'based_on', 'drafted_by', 'edited_by', 'reviewed_by', 'parts', 'slides', 'sections', 'file', 'sha256', 'note'].includes(k)) warn(`편집 계획의 모르는 칸: ${k}`);
  for (const p of plan.slides || []) for (const k of Object.keys(p || {})) if (![...NOTE_KEYS, 'id', 'use', 'layout', 'refs', 'skip', 'shots', 'detail'].includes(k)) warn(`편집 계획 ${p.id}의 모르는 칸: ${k}`);
  return out;
}

// ---------- 검사: 계획이 기록에 없는 사실을 만들지 않았는지 ----------
// 숫자: 계획이 쓴 문장(say·body·points·marks)의 숫자는 그 장의 사실(초안 데이터)·근거 기록·공통 사실에 있어야 한다.
// 성과 표현: 측정 근거 없이 쓰면 안 되는 표현(설정 publishing.yaml plans.claims_need_evidence).
// 고객용: 사람 이름·내부 발췌 장 금지. 시제: 확인 전 요구사항을 근거로 “완료·충족”이라 쓰면 경고.
const NUM = /\d+(?:[.,:/]\d+)*/g;
export function checkPlan(ctx, slides, { client, factText = '', claims = [], warn }) {
  const errs = []; const ids = knownRefs(ctx); const names = client ? peopleNames(ctx) : [];
  const recText = (r) => {
    const id = String(r).split('#')[0]; const S = ctx.S;
    const hit = [...(ctx.ins || []), ...(S.decisions?.decisions || []), ...(S.changeRequests?.change_requests || []), ...(S.requirements?.requirements || []), ...(S.requirements?.questions || []), ...(S.screens?.screens || [])].find((x) => x.id === id);
    if (hit) return JSON.stringify(hit);
    const f = path.join(ctx.dir, id); try { if (fs.existsSync(f) && fs.statSync(f).isFile() && fs.statSync(f).size < 400000 && /\.(ya?ml|md|txt|json)$/i.test(f)) return fs.readFileSync(f, 'utf8'); } catch { /* 무시 */ }
    return '';
  };
  for (const s of slides) {
    if (!s.planned) continue;
    const label = `편집 계획 ${s.id}`;
    for (const r of s.refs || []) if (!refOk(ctx, ids, r)) errs.push(`${label}: 없는 근거 ${r}`);
    const written = [s.title, s.body, s.sub && s.type === 'cover' ? s.sub : '', s.note, s.part, s.by, ...(s.points || []).map((p) => `${p.label || ''} ${p.text || ''}`), ...(s.marks || []).map((m) => m.text), ...(s.groupable ? (s.items || []).map((x) => `${x.kicker || ''} ${x.title} ${x.text}`) : [])].filter(Boolean).join(' ');
    if (!written) continue;
    const facts = `${s.draftText || ''} ${s.draftJson ?? JSON.stringify({ ...s, title: undefined, body: undefined, points: undefined, marks: undefined, draftText: undefined, note: undefined, part: undefined, by: undefined })} ${(s.refs || []).map(recText).join(' ')} ${factText}`;
    const factNums = new Set(facts.match(NUM) || []); // 숫자 낱말 단위로 대조(시각 값 속 ‘30’ 같은 부분 일치를 근거로 보지 않음)
    for (const n of written.match(NUM) || []) if (!factNums.has(n)) errs.push(`${label}: 기록에 없는 숫자 “${n}” — 숫자는 그 장의 기록·근거(refs)에 있는 것만 씁니다`);
    for (const c of claims) if (written.includes(c)) errs.push(`${label}: 측정 근거 없이 쓸 수 없는 표현 “${c}”`);
    if (client) {
      for (const nm of names) if (written.includes(nm)) errs.push(`${label}: 고객용에 사람 이름(${nm}) — 역할로 씁니다`);
      if (s.type === 'excerpt') errs.push(`${label}: 고객용에는 프롬프트·기록 발췌 장을 넣지 않습니다`);
    }
    const reqRefs = (s.refs || []).filter((r) => /^REQ-/.test(r));
    // 가설을 확정처럼: 확인 전 감성어 해석(status proposed)을 다루면서 ‘확인 전·가설’을 밝히지 않으면 경고
    for (const h of ctx.hypotheses || []) if (written.includes(h.token) && !/(확인 전|가설|확인이 필요|확인 필요)/.test(written)) warn(`${label}: “${h.word}” 해석은 기록상 확인 전(가설)입니다 — 확정처럼 쓰지 말고 ‘확인 전’을 밝히세요`);
    if (reqRefs.some((r) => !ctx.verifiedIds.has(r)) && /(완료했|충족했|모두 확인했|검증을 마쳤)/.test(written)) warn(`${label}: 근거가 확인되지 않은 요구사항(${reqRefs.filter((r) => !ctx.verifiedIds.has(r)).join(', ')})을 “완료·충족”으로 썼습니다 — “목표로 했습니다·확인 예정”으로`);
  }
  if (errs.length) throw new Error(`편집 계획 검사 실패:\n  - ${errs.join('\n  - ')}`);
}

// 계획을 쓸 때 본 기록이 그 뒤에 바뀌었는지
export function staleCheck(ctx, plan, warn) {
  for (const b of plan?.based_on || []) {
    const f = path.join(ctx.dir, b.file || ''); if (!b.file || !fs.existsSync(f)) { warn(`편집 계획이 본 기록이 없습니다: ${b.file}`); continue; }
    if (b.sha256 && sha(f) !== b.sha256) warn(`편집 계획을 쓴 뒤 기록이 바뀌었습니다: ${b.file} — 문장이 지금 기록과 맞는지 다시 확인하세요(사실 칸은 지금 기록으로 그림).`);
  }
}

// ---------- 초안 쓰기(--draft-plan) ----------
export function draftPlan(ctx, kind, slides, basis, { parts = {} } = {}) {
  const based = [...new Set(basis)].filter((f) => fs.existsSync(path.join(ctx.dir, f)) && fs.statSync(path.join(ctx.dir, f)).isFile()).map((f) => ({ file: f, sha256: sha(path.join(ctx.dir, f)) }));
  return {
    kind, based_on: based, drafted_by: 'paxis', edited_by: null, reviewed_by: null,
    parts,
    slides: slides.filter((s) => s.id && !['toc', 'closing'].includes(s.type) && !(s.type === 'section' && !s.planned)).map((s) => ({
      id: s.id, layout: s.type, part: s.part || undefined, kind: s.kind || 'fact_summary', ...(s.type === 'cover' ? { cover_title: s.title, cover_sub: s.sub || undefined } : { say: s.title || undefined, body: s.body || undefined }),
      ...(s.groupable ? { groups: (s.items || []).map((x) => ({ kicker: x.kicker || undefined, title: x.title, text: x.text || undefined, questions: (x.refs || []).filter((r) => /^Q-/.test(r)), reqs: (x.refs || []).filter((r) => /^REQ-/.test(r)) })) } : {}),
      ...(s.type === 'versus' && s.croppable ? { crop: null } : {}),
      ...(['hero', 'quote'].includes(s.type) ? { marks: s.marks || [] } : {}),
      ...(s.type === 'quote' ? { focus: s.focus || null } : {}),
      refs: (s.refs || []).length ? s.refs : undefined,
    })),
  };
}
export const DRAFT_HEAD = (kind) => `# 편집 계획(${kind}) — 파생 기록. 사실 원본이 아니다.
# 도구가 기록으로 만든 초안이다. Claude가 장마다 결론(say)·설명(body)·화면 설명 표시(marks: x·y는 그림 안의 %)·확대 위치(focus)를 기록에 근거해 고쳐 쓴다.
# 숫자·상태·원문은 여기에 적지 않는다 — 장의 사실(목록·화면·상태)은 그릴 때마다 기록에서 다시 읽는다. say·body에 쓴 숫자는 그 장의 기록·refs에 있어야 한다(도구가 검사).
# 확인 전 요구사항은 “구성하는 것을 목표로 했습니다·확인 예정”처럼 기록의 상태를 따라 쓴다. 고객용에는 사람 이름·기록 번호를 쓰지 않는다.
# 장 빼기: skip: true · 순서 바꾸기: 줄 순서 · 글만 있는 장 더하기: layout: section | lead.
`;
