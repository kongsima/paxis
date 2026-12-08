// P.AXIS 발표·보고서 다섯 가지의 구성 — 사실은 모두 프로젝트 기록에서만 가져온다(reportData·디자인 기록·실행 기록·리뷰 묶음).
// 흐름: 기록 수집 → 독자별 공개 필터(said·clean·고객용 검사) → 의미 단위 편집안(이 파일의 초안 + reports/plans/<자료>.yaml) → 배치 선택(내용의 관계)
//       → 그리기(ptdeck·docpage) → 사실·시각 검수(editplan 검사, 호출 쪽 고객용 표기 검사, selftest)
// 자료마다 독자의 질문과 순서가 다르다(config/publishing.yaml reports):
//  overview        무엇을 만들었고 무엇까지 확인했나 — 결과 표지 → 사용자 흐름(구현 상태) → 디자인 접근 → 구현 확인 → 현재 상태 → 다음 실행
//  process(내부)   사람이 결정한 것과 AI가 보완한 해석 — 결정별 비교·확대·해석 → 말→전달→규칙(발췌) → 버전 연결 → 다음 실행의 입력 → 검토할 상태 + 부록(추적 전문·전달본 원문·번호)
//  process(고객)   요청이 어떤 해석과 선택을 거쳐 화면이 됐나 — 확정 방향 → 후보 비교 → 제목 표현 → 감각을 화면으로(AI 보완·사람 확인) → 버전 흐름 → 다음 기준
//  proposal        무엇을 보고 무엇을 정해야 하나 — 결과 표지(최신 리뷰) → 시안 → 변경 전후 → 선택 근거 → 필수 요구 상태 → 남은 확인 → 회신 요청
//  completion      무엇이 확인됐고 무엇이 남았나 — 현재 판단 → 요구사항별 결과 → 검증 범위와 한계 → 남은 조치 → 산출물·인계 → 부록
// 원칙: 글자 수로 자르지 않는다. 개수로 장을 나누지 않는다(의미 단위). 같은 결론을 본문에서 반복하지 않는다(긴 추적은 부록).
//       상태 축(요구사항·검증·범위·일정·승인)을 섞지 않는다. 그림·캡션·설명의 버전을 맞춘다. 평가·담당·기한을 만들지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { brief, imgSize, loadPlan, applyPlan, checkPlan, staleCheck, draftPlan, STATEMENT_KINDS, reviewState, peopleNames } from './editplan.mjs';
import { findChrome, headless } from './ptdeck.mjs';
import * as DIGEST from './lib/process-digest.mjs';

const IMG = /\.(png|jpe?g|webp)$/i;
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const uniq = (xs) => [...new Set(xs.filter(Boolean))];
const INTERNAL = /\b(paxis|RUN-\d+|INS-\d+|APV-\d+|DEC-\d+)\b/i;
// 고객용 문장에서 내부 기록 번호를 뺀다(괄호째) — 원문 뜻은 그대로
const clean = (t) => norm(String(t ?? '').replace(/\(\s*(?:(?:RUN|INS|APV|DEC)-[\w-]+[\s,·]*)+\)/g, '').replace(/\b(?:RUN|INS|APV|DEC)-[\w-]+:?\s*/g, '').replace(/\(\s*\)/g, ''));
// 규칙 객체({rule, level} 등)를 글로 — `[object Object]`가 화면에 나가지 않게
const txt = (x) => (x && typeof x === 'object' ? norm(x.rule || x.text || x.what || x.label || x.name || '') : norm(x));
// 결정 이유 — 내부용은 원문, 고객용은 정제된 공개 표기(decision share --public)만. 없으면 null(그 칸을 뺀다)
const decWhy = (ctx, d) => { if (!d) return null; if (!ctx.client) return d.reason; if (d.public?.text) return norm(d.public.text); ctx.pendingPublic?.add(d.id); return null; };
const dot = (t) => { const x = norm(t); return !x || /[.!?。…)”"]$/.test(x) ? x : /[다요음함됨임]$/.test(x) ? `${x}.` : x; };
// 받침에 맞춘 조사(을/를, 이/가, 으로/로)
const josa = (w, a, b) => { const s = norm(w); const c = s.charCodeAt(s.length - 1); if (c < 0xac00 || c > 0xd7a3) return `${s}${a}(${b})`; const j = (c - 0xac00) % 28; if (a === '으로') return `${s}${j === 0 || j === 8 ? '로' : '으로'}`; return `${s}${j ? a : b}`; };

// 공통: 디자인 기록 읽기
export function designRecords(ctx) {
  const { dir, readYaml } = ctx;
  const B = readYaml(path.join(dir, 'briefs', '03-design.yaml'), {}) || {};
  const Dd = fs.existsSync(path.join(dir, '03-design', 'directions.yaml')) ? (readYaml(path.join(dir, '03-design', 'directions.yaml'), { directions: [] }) || {}) : { directions: [] };
  const V = fs.existsSync(path.join(dir, '03-design', 'direction.yaml')) ? (readYaml(path.join(dir, '03-design', 'direction.yaml'), {}) || {}) : {};
  const ds = Dd.directions || []; const ch = ds.find((x) => x.status === 'chosen') || null;
  const RK = ['hierarchy', 'layout', 'typography', 'imagery', 'motion', 'terms', 'states', 'dont'];
  const rules = RK.flatMap((k) => (V[k] || []).filter((x) => typeof x === 'object').map((x) => ({ ...x, area: k })));
  const decs = new Map((ctx.S.decisions?.decisions || []).map((d) => [d.id, d]));
  const insMap = new Map(ctx.ins.filter((i) => i.id).map((i) => [i.id, i]));
  const designRuns = ctx.S.runs.map((r) => r.data).filter((r) => r && String(r.task_key).startsWith('03-design:')).sort((a, b) => String(a.started_at).localeCompare(String(b.started_at)));
  const context = designRuns.map((r) => r.context).filter(Boolean)[0] || null; // 처음 넘긴 전달본
  return { B, Dd, V, ds, ch, rules, decs, insMap, designRuns, context, variants: (Dd.variants || []).filter((v) => !ch || v.direction === ch.id) };
}
// 이미지 모으기: 프로젝트 안 파일(또는 캡처한 절대 경로) → 결과 폴더 assets/shots/ (+ 크기: 설명 표시 위치 계산용)
function imager(ctx) {
  const images = []; const seen = new Map();
  const add = (rel, alt, caption) => {
    if (!rel || !IMG.test(rel)) return null; const abs = path.isAbsolute(rel) ? rel : path.join(ctx.dir, rel); if (!fs.existsSync(abs)) return null;
    if (!seen.has(abs)) { const to = `assets/shots/${images.length + 1}-${path.basename(abs).replace(/[^\w.-]/g, '_')}`; images.push({ from: abs, to }); seen.set(abs, { to, ...(imgSize(abs) || {}) }); }
    const x = seen.get(abs); return { src: x.to, w: x.w, h: x.h, alt: alt || path.basename(abs), caption: caption === undefined ? alt : caption };
  };
  return { images, add };
}
// 리뷰 묶음 HTML을 그림으로(변경 전후) — 이미 설치된 크롬 헤드리스(무료). 없으면 null
function captureHtml(abs, w = 1280, h = 800) {
  const bin = findChrome(); if (!bin || !fs.existsSync(abs)) return null;
  const out = path.join(os.tmpdir(), `review-shot-${path.basename(path.dirname(abs))}-${crypto.createHash('sha1').update(abs + fs.statSync(abs).mtimeMs).digest('hex').slice(0, 12)}.png`);
  if (!fs.existsSync(out)) headless(bin, [`--screenshot=${out}`, `--window-size=${w},${h}`, pathToFileURL(abs).href]);
  return fs.existsSync(out) && fs.statSync(out).size > 1000 ? out : null;
}
// 팀원의 말 — 내부용은 원문(전문)·말한 사람, 고객용은 공개 표기만(없으면 공개 범위 밖)
function said(ctx, i) {
  if (!i) return null;
  if (ctx.client) return i.public?.text ? { text: `“${i.public.text}”`, who: '' } : null;
  return { text: `“${norm(i.text)}”`, who: `${i.by || '팀원'}${i.kind === 'answer' && i.asked ? ` — 물음: ${norm(i.asked)}` : ''}` };
}

// 요구사항 상태(완료는 근거가 확인된 것만) + 사유(검증 메모)
function reqFacts(ctx) {
  const V = ctx.V || []; const all = ctx.S.requirements?.requirements || [];
  const evOf = (id) => V.filter((e) => e.req === id);
  const state = (r) => { const ev = evOf(r.id); if (r.status === 'dropped') return 'drop'; if (ctx.verifiedIds.has(r.id)) return 'done'; if (ev.some((e) => e.result === 'fail')) return 'fail'; if (ev.length && ev.every((e) => e.result === 'na')) return 'na'; return ev.length ? 'doing' : 'plan'; };
  const why = (r) => uniq(evOf(r.id).filter((e) => e.result !== 'pass' || state(r) === 'done').map((e) => clean(e.note))).join(' / ');
  return { all, evOf, state, why, of: (st) => all.filter((r) => state(r) === st) };
}
// ---------- 3. 디자인 도출 과정: 결정 단위로 묶기 ----------
// 같은 말이 여러 장에 반복되지 않게, 말(INS)마다 가장 구체적인 결정 한 곳에만 전문으로 싣는다:
//   감성어 확인(want.ins) > 표현 비교(variant.from) > 규칙(rule.from) > 방향(direction.from)
function designUnits(ctx, R) {
  const wantsAll = [...(R.B.brand?.want || []).map((x) => ({ k: '원함', ...ctx.wantOf(x) })), ...(R.B.brand?.avoid || []).map((x) => ({ k: '피함', ...ctx.wantOf(x) }))].filter((w) => w.word && w.observable);
  const dirU = { key: 'direction', kind: 'direction', ins: [], rules: [], wants: [], crs: [], decision: R.ch.decision };
  const varUs = R.variants.filter((v) => v.chosen).map((v) => ({ key: `variant-${v.id}`, kind: 'variant', v, ins: [], rules: [], wants: [], crs: [], decision: v.decision }));
  const impUs = [];
  const unitOfWord = (word) => impUs.find((u) => u.wants.some((w) => w.word === word));
  for (const w of wantsAll) { const rs = R.rules.filter((x) => [].concat(x.want || []).includes(w.word)); if (!rs.length && !w.ins) continue; impUs.push({ key: `impression-${impUs.length + 1}`, kind: 'impression', ins: [], rules: [], wants: [w], crs: [], decision: null }); }
  for (const r of R.rules) {
    const vu = varUs.find((u) => (r.from || []).some((x) => (u.v.from || []).includes(x)));
    if (vu) { vu.rules.push(r); continue; }
    const ws = [].concat(r.want || []).map(unitOfWord).filter(Boolean);
    if (ws.length) { const [u, ...others] = uniq(ws); for (const o of others) { u.wants.push(...o.wants); impUs.splice(impUs.indexOf(o), 1); } u.rules.push(r); continue; }
    dirU.rules.push(r);
  }
  const units = [dirU, ...varUs, ...impUs];
  const taken = new Set(); const give = (u, id) => { const i = R.insMap.get(id); if (!i || taken.has(id)) return; taken.add(id); u.ins.push(i); };
  for (const u of impUs) for (const w of u.wants) if (w.ins) give(u, w.ins);
  for (const u of varUs) for (const id of u.v.from || []) give(u, id);
  for (const u of units) for (const r of u.rules) for (const id of r.from || []) give(u, id);
  for (const id of R.ch.from || []) give(dirU, id);
  if (!dirU.ins.length) for (const i of R.designRuns.flatMap((r) => (r.instructions || []).filter((x) => x.kind === 'start')).slice(0, 1)) give(dirU, i.id);
  const crIds = uniq([...JSON.stringify([R.ch.solves, R.ch.fit, dirU.rules]).matchAll(/CR-\d+/g)].map((m) => m[0]));
  dirU.crs = (ctx.S.changeRequests?.change_requests || []).filter((c) => crIds.includes(c.id));
  for (const u of units) u.ins.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return { units: units.filter((u) => u.kind !== 'impression' || u.rules.length || u.ins.length), wantsAll };
}

// ---------- 상태 축: 요구사항 상태·검증 결과·범위 결정·일정을 섞지 않는다 ----------
// 「해당 없음」 검증은 요구사항의 제외가 아니다. 필수인데 만들지 않은 것은 제외 승인 기록이 있을 때만 「제외」, 그 전에는 「미구현 · 조정 필요」.
// 판정은 기록에서만: 검증 결과, 우선순위·유형, 검증 메모의 일정 표현과 답이 없는 질문 번호.
export function reqStates(ctx) {
  const F = reqFacts(ctx); const openQ = new Set((ctx.S.requirements?.questions || []).filter((q) => !q.answer).map((q) => q.id));
  const sentencesOf = (t) => String(t || '').split(/(?<=[.。])\s+|\s\/\s/).map(norm).filter(Boolean);
  return F.all.map((r) => {
    const st = F.state(r); const note = F.why(r); const ss = sentencesOf(note);
    const qs = uniq((note.match(/Q-\d+/g) || []).filter((q) => openQ.has(q)));
    const sched = /예정|아직 오지 않은|도래/.test(note);
    const NEG = /미구현|구현하지|구현 안|구현되지|만들지 않|만들지 못|넣지 않|반영하지 않|하지 않음/; // 부정문은 구현 근거가 아니다
    const saysNotBuilt = NEG.test(note);
    // 구현 여부와 확인 여부를 섞지 않는다: 화면·시험 근거가 통과했거나 메모가 “구현·자리·칸”을 말하면 구현한 것. 남은 확인이 고객 자료·답을 기다리면 “자료 받은 뒤 확인”
    const ev = F.evOf(r.id); const pass = ev.filter((e) => e.result === 'pass'); const unv = ev.filter((e) => e.result === 'unverified');
    const waitTxt = (e) => `${e.note || ''} ${e.next || ''}`;
    const dataWait = unv.length > 0 && unv.every((e) => /Q-\d+|자료|원고|답\s|답$|답\(|받은 뒤|받지|회신|정해진 뒤/.test(waitTxt(e)));
    const built = pass.some((e) => ['screen', 'test', 'automated-check', 'manual-check', 'config', 'measure'].includes(e.type)) || unv.some((e) => /구현|자리|칸[\s(]|만들었|넣었/.test(e.note || '') && !NEG.test(e.note || ''));
    const unvNext = uniq(unv.map((e) => clean(e.next || e.note))).join(' / ');
    const unvQs = uniq(unv.flatMap((e) => waitTxt(e).match(/Q-\d+/g) || []).filter((q) => openQ.has(q)));
    let tag; let kind; let pick; let limit = null; let isBuilt = false;
    if (st === 'done') { tag = '근거 확인'; kind = 'ok'; pick = ss.find((x) => /못함|후|별도|않음|확인 전|뒤|전 가정|답 전/.test(x)); limit = pick || null; } // 한계는 한계 문장만(확인한 내용을 한계로 쓰지 않음)
    else if (st === 'fail') { tag = '재검증 필요'; kind = 'redo'; pick = ss.find((x) => /받지|자리 표시|원고/.test(x)); }
    else if (st === 'drop') { tag = '제외(기록됨)'; kind = 'none'; }
    else if (r.priority === 'must' && saysNotBuilt && r.type !== 'delivery' && !pass.length && !built) { tag = '미구현 · 조정 필요'; kind = 'gap'; pick = ss.find((x) => /어긋|결정 필요/.test(x)) || ss.find((x) => NEG.test(x)); } // 필수인데 ‘미구현’이라 적힌 것은 ‘예정’이 있어도 먼저
    else if (sched) { tag = r.type === 'delivery' ? '일정 도래 전' : '뒤 단계에서 확인'; kind = 'wait'; pick = ss.find((x) => /예정|아직/.test(x)); }
    else if (built && (pass.length || unv.length)) { isBuilt = true; tag = dataWait ? '구현함 · 고객 자료 받은 뒤 확인' : unv.length ? '구현함 · 남은 확인 있음' : '구현함 · 근거 보완 필요'; kind = 'wait'; pick = unvNext || null; qs.push(...unvQs.filter((q) => !qs.includes(q))); }
    else if (dataWait) { tag = '확인 못함 · 자료 대기'; kind = 'wait'; pick = unvNext || null; qs.push(...unvQs.filter((q) => !qs.includes(q))); }
    else if (pass.length && !unv.length) { tag = '근거 일부 · 보완 필요'; kind = 'wait'; pick = uniq(pass.map((e) => clean(e.note))).join(' / ') || null; }
    else if (r.priority === 'must') { tag = '미구현 · 조정 필요'; kind = 'gap'; pick = ss.find((x) => /어긋|결정 필요/.test(x)) || ss.find((x) => /만들지|않음/.test(x)); }
    else if (qs.length) { tag = '답변 대기 · 미구현'; kind = 'wait'; pick = ss.find((x) => /Q-\d+/.test(x)); }
    else { tag = st === 'na' ? '미구현' : st === 'doing' ? '근거 일부' : '확인 전'; kind = 'wait'; }
    return { r, id: r.id, title: r.title, priority: r.priority, st, tag, kind, qs, note, limit, built: isBuilt, next: pick || ss[0] || (st === 'done' ? '근거 확인' : ev.length ? '남은 확인 기록 없음' : '검증 근거 없음') };
  });
}
const tagCell = (x) => ({ tag: x.tag, kind: x.kind });
const PRI = { must: '필수', should: '권장', could: '선택', wont: '제외' };

// 남은 확인 — 상태가 같은 것끼리 묶는다(의미 단위). 편집 계획 groups로 주제를 다시 묶을 수 있다(역할은 「제안」, 담당·기한은 미정).
function checkGroups(ctx, RS) {
  const Q = (ctx.S.requirements?.questions || []).filter((q) => !q.answer);
  const used = new Set(); const take = (xs) => xs.filter((q) => !used.has(q) && used.add(q));
  const G = [
    ['다시 확인할 것', RS.filter((x) => x.kind === 'redo')],
    ['결정이 필요한 것', RS.filter((x) => x.kind === 'gap')],
    ['답을 받아야 하는 것', RS.filter((x) => x.tag.startsWith('답변 대기'))],
    ['고객 자료를 받은 뒤 확인할 것', RS.filter((x) => /자료 받은 뒤|자료 대기/.test(x.tag))],
    ['구현했고 확인이 남은 것', RS.filter((x) => /^구현함 · (남은 확인|근거 보완)/.test(x.tag))],
    ['근거를 보완할 것', RS.filter((x) => /^근거 일부 · 보완/.test(x.tag))],
    ['뒤 단계에서 확인할 것', RS.filter((x) => ['일정 도래 전', '뒤 단계에서 확인'].includes(x.tag))],
  ].filter(([, xs]) => xs.length).map(([k, xs]) => { const qs = take(uniq(xs.flatMap((x) => x.qs))); return { kicker: k, title: xs.map((x) => x.title).join(' · '), text: xs.map((x) => x.next).join('\n'), src: [...qs, ...xs.map((x) => x.id)].join(' · '), refs: [...qs, ...xs.map((x) => x.id)] }; });
  const rest = Q.map((q) => q.id).filter((id) => !used.has(id));
  if (rest.length) { const g = G.find((x) => x.kicker === '답을 받아야 하는 것'); const add = Q.filter((q) => rest.includes(q.id)); if (g) { g.src = `${g.src} · ${rest.join(' · ')}`; g.refs.push(...rest); } else G.push({ kicker: '답을 받아야 하는 것', title: `답을 기다리는 질문 ${add.length}건`, text: add.map((q) => norm(q.text || q.question)).slice(0, 2).join('\n'), src: rest.join(' · '), refs: rest }); }
  return G;
}

// 고객 리뷰 묶음(버전) — 차수·만든 때·묻는 것
function reviewsOf(ctx) {
  const d4 = path.join(ctx.dir, '04-proposal');
  const ds = fs.existsSync(d4) ? fs.readdirSync(d4).filter((x) => /^review-\d+$/.test(x)).sort() : [];
  return ds.map((r) => ({ dir: r, m: ctx.readYaml(path.join(d4, r, 'manifest.yaml'), null) })).filter((x) => x.m);
}
const reviewHtml = (x) => (x?.m.items || []).map((y) => y.file).find((f) => /\.html$/.test(f) && !/^index\.html$/.test(f));
// where: 바뀐 곳(#요소id) — 있으면 그 위치로 스크롤한 그림, 'full'이면 전체 페이지 축소본(호출 쪽이 미리 찍어 ctx.reviewShots에 둠), 없으면 첫 화면
const reviewShot = (ctx, x, where = null) => { const f = reviewHtml(x); if (!f) return null; const pre = ctx.reviewShots?.get(`${x.dir}|${where || ''}`); return pre && fs.existsSync(pre) ? pre : where ? null : captureHtml(path.join(ctx.dir, '04-proposal', x.dir, f)); };
export const reviewShotKeys = (ctx) => { // 미리 찍을 그림 목록(리뷰 묶음 화면 × 바뀐 곳)
  const revs = reviewsOf(ctx); const crs = (ctx.S.changeRequests?.change_requests || []).filter((c) => c.decision === 'accept');
  return revs.flatMap((x) => { const f = reviewHtml(x); if (!f) return []; return uniq(crs.map((c) => c.where || 'full')).map((w) => ({ key: `${x.dir}|${w}`, file: path.join(ctx.dir, '04-proposal', x.dir, f), where: w })); });
};
// 요청 양식(briefs/04-proposal.yaml)에서 고객에게 “보이지 않음”으로 정한 방향 — hide_directions 또는 show_scope 문장 속 “DIR-B는 보이지 않음”
export function hiddenDirections(ctx) {
  const B4 = ctx.readYaml(path.join(ctx.dir, 'briefs', '04-proposal.yaml'), {}) || {};
  const out = new Set([].concat(B4.hide_directions || []).map(String));
  for (const s of String(B4.show_scope || '').split(/[.。,]|\n/)) if (/보이지\s*않|숨김|숨긴|빼고|제외/.test(s)) for (const m of s.matchAll(/DIR-[A-Z]\b/g)) out.add(m[0]);
  return out;
}
const appliedWhat = (c) => { const at = (c.history || []).find((h) => h.event === 'applied'); return at ? dot(clean(String(at.detail || '').replace(/^[^:]*:\s*/, ''))) : ''; };
// 반영 시각은 반영 이력(applied)에서만 — 없으면 null(접수 시각으로 대신하지 않음). 반영으로 셀 상태도 따로 확인
const appliedAt = (c) => ((c.history || []).find((h) => h.event === 'applied') || {}).at || null;
const isApplied = (c) => c.decision === 'accept' && ['applied', 'confirmed', 'closed'].includes(c.status);

// 버전 흐름: 방향 선택 → 고객 검토 n차(받은 의견) → 반영 시안 — 그림·설명을 버전마다 따로
function versionFlow(ctx, R, revs) {
  const crs = ctx.S.changeRequests?.change_requests || [];
  const items = [];
  if (R.ch) items.push({ kicker: '방향 선택', title: `${josa(R.ch.leads_with, '을', '를')} 먼저`, text: `${R.ch.name} — ${R.ch.structure}`, src: `방향 ${R.ch.id}` });
  revs.forEach((x, i) => {
    const prev = revs[i - 1]; const next = revs[i + 1];
    // 경계: 반영은 (앞 리뷰, 이 리뷰] — 같은 시각이면 이 리뷰에 포함, 받은 의견은 [이 리뷰, 다음 리뷰)
    const appliedHere = crs.filter((c) => isApplied(c) && appliedAt(c) && prev && String(appliedAt(c)) > String(prev.m.created_at) && String(appliedAt(c)) <= String(x.m.created_at));
    const received = crs.filter((c) => String(c.received_at) >= String(x.m.created_at) && (!next || String(c.received_at) < String(next.m.created_at)));
    const noTime = i === revs.length - 1 ? crs.filter((c) => isApplied(c) && !appliedAt(c)) : []; // 반영 상태인데 반영 시각 기록이 없는 것 — 어느 판에 들었는지 단정하지 않음
    items.push({ kicker: `고객 검토 ${x.m.round}차`, title: norm(x.m.title || `${x.m.round}차 시안`), text: [...appliedHere.map((c) => `반영: ${appliedWhat(c)}`), ...received.map((c) => `받은 의견: “${norm(c.text)}”`), ...noTime.map((c) => `반영 상태: “${norm(c.text)}” — 반영 시점 기록 없음`)].join('\n'), src: ctx.client ? [appliedHere.length ? `반영 ${appliedHere.length}건` : '', received.length ? `받은 의견 ${received.length}건` : ''].filter(Boolean).join(' · ') : [x.dir, ...appliedHere.map((c) => c.id), ...received.map((c) => c.id)].join(' · '), on: i === revs.length - 1 }); // 고객용은 폴더 이름·요청 번호 대신 건수
  });
  if (items.length > 4) { const mid = items.slice(1, -2); const n = (re) => mid.reduce((a, x) => a + (String(x.text).match(re) || []).length, 0); items.splice(1, mid.length, { kicker: `${mid[0].kicker} ~ ${mid[mid.length - 1].kicker.replace(/^고객 검토 /, '')}`, title: `중간 검토 ${mid.length}회`, text: `반영 ${n(/반영: /g)}건 · 받은 의견 ${n(/받은 의견: /g)}건`, src: ctx.client ? '' : mid.map((x) => x.src).filter(Boolean).join(' · ') }); }
  return items;
}
// 공통 판단 기준 비교: 행 = 기준, 열 = 후보. 평가가 없는 칸은 만들지 않고 「자료에 평가 없음」
function criteriaTable(R, opts) {
  const lvl = { strong: '잘 맞음', partial: '일부 충족', weak: '약함' };
  const names = uniq([...(R.B.criteria || []), ...opts.flatMap((o) => (o.fit || []).map((f) => f.criterion))]);
  return names.map((n) => ({ name: n, cells: opts.map((o) => { const f = (o.fit || []).find((x) => x.criterion === n); return f ? { text: lvl[f.level] || f.level } : { text: '자료에 평가 없음', none: true }; }) }));
}
// 결과·검증 상태: 승인과 검증은 다른 축
function statusSlide(ctx, RS, extra = {}) {
  const done = RS.filter((x) => x.kind === 'ok'); const redo = RS.filter((x) => x.kind === 'redo'); const rest = RS.filter((x) => !['ok', 'redo', 'none'].includes(x.kind));
  const nA = ctx.D.kpis.stages_approved;
  const gaps = rest.map((x) => x.title);
  return { type: 'status', title: `검증 근거가 있는 요구사항은 ${done.length}건입니다`, big: { value: `${done.length} / ${RS.filter((x) => x.kind !== 'none').length}건`, label: '검증 근거가 확인된 요구사항' },
    segs: [{ kind: 'ok', label: '근거 확인', n: done.length }, { kind: 'redo', label: '재검증', n: redo.length }, { kind: 'rest', label: '그 외', n: rest.length }],
    blocks: [
      ...(done.length ? [{ title: '확인한 것', text: `${done.map((x) => x.title).join(' · ')}.${uniq(done.map((x) => x.limit).filter(Boolean)).length ? ` 한계: ${uniq(done.map((x) => x.limit).filter(Boolean)).join(' / ')}` : ''}` }] : []),
      ...(redo.length ? [{ title: '다시 확인할 것', text: redo.map((x) => `${x.title} — ${x.next}`).join('\n') }] : []),
      { title: '승인 기록과 별도로 판단할 것', text: `단계 승인 ${nA}/6은 승인 기록입니다. ${gaps.length ? `${gaps.join(' · ')}의 완료를 뜻하지는 않습니다.` : '요구사항 검증과는 다른 축입니다.'}` },
    ], refs: ['verification.yaml'], ...extra };
}

// ---------- 장 묶기: 편집 계획 적용 → 검사 → (구분 장은 계획이 결론을 줄 때만) → 꼬리말(문장 종류·근거) ----------
const SRC_KO = [[/^requirements\.yaml/, '요구사항'], [/^verification\.yaml/, '검증 기록'], [/^03-design\/directions\.yaml/, '디자인 후보'], [/^03-design\/direction\.yaml/, '디자인 규칙'], [/^03-design\/lineage/, '도출 기록'], [/^briefs\//, '디자인 브리프'], [/^change-requests\.yaml/, '수정 요청'], [/^04-proposal/, '고객 리뷰 묶음'], [/^runs/, '실행 기록'], [/^screens\.yaml/, '화면 목록'], [/^project\.yaml/, '프로젝트'], [/^approvals/, '승인 기록'], [/^deployments/, '게시 기록']];
const human = (src) => uniq(src.map((x) => SRC_KO.find(([re]) => re.test(String(x)))?.[1])).join('·');
// 확인 전 감성어 해석(가설) — 계획 문장이 확정처럼 쓰면 경고
const hypotheses = (ctx) => { const B = ctx.readYaml(path.join(ctx.dir, 'briefs', '03-design.yaml'), {}) || {}; return [...(B.brand?.want || []), ...(B.brand?.avoid || [])].map(ctx.wantOf || ((x) => x)).filter((w) => w && w.word && !['confirmed', 'revised'].includes(w.status)).map((w) => ({ word: w.word, token: String(w.word).split(/s+/)[0].slice(0, 2) })); };
function finish(ctx, kind, draft, o) {
  ctx.hypotheses ||= hypotheses(ctx);
  const warns = []; const warn = (m) => warns.push(m);
  const plan = loadPlan(ctx, kind); if (plan) staleCheck(ctx, plan, warn);
  for (const id of ctx.pendingPublic || []) warn(`결정 ${id}의 이유는 공개 표기가 없어 고객용에서 뺐습니다 — 보이려면 담당자가 decision share ${id} --public "고객에게 보일 이유" --by 이름으로 정리하세요(담당자 정리 대기).`);
  let slides = applyPlan(draft, plan, { warn });
  // 고객용: 편집 계획 문장에 결정 원문 이유가 옮겨 적혀 있으면 공개 표기로 바꾸거나 뺀다(원문 이유는 내부용)
  if (o.client) {
    const decs = (ctx.S.decisions?.decisions || []).filter((x) => x.reason && norm(x.reason).length >= 6); const hit = new Map();
    const fix = (s) => { let x = s; for (const dd of decs) if (x.includes(dd.reason)) { x = x.split(dd.reason).join(dd.public?.text ? norm(dd.public.text) : ''); hit.set(dd.id, !!dd.public?.text); } return x === s ? s : x.replace(/고른 이유:\s*(?=\s*(?:·|$|\n))/g, '').replace(/^[ \t]*·[ \t]*|[ \t]*·[ \t]*$/gm, '').replace(/[ \t]{2,}/g, ' ').trim(); };
    const deep = (v, k = '') => (typeof v === 'string' ? (['src', 'from', 'to', 'id'].includes(k) ? v : fix(v)) : Array.isArray(v) ? v.map((y) => deep(y, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([kk, y]) => [kk, deep(y, kk)])) : v);
    slides = deep(slides);
    for (const [id, pub] of hit) warn(`편집 계획 문장에 결정 ${id}의 원문 이유가 있어 고객용에서는 ${pub ? '공개 표기로 바꿨습니다' : '뺐습니다(공개 표기 없음 — decision share로 정리)'}.`);
  }
  const partSlides = Object.entries(plan?.parts || {}).map(([k, v]) => ({ id: `parts:${k}`, planned: true, title: k, body: typeof v === 'string' ? v : [v?.lead, v?.sub].filter(Boolean).join(' '), refs: [] }));
  checkPlan(ctx, [...slides, ...partSlides], { client: o.client, factText: o.factText || '', claims: ctx.claims || [], warn });
  const parts = Object.fromEntries(Object.entries(plan?.parts || {}).map(([k, v]) => [k, typeof v === 'string' ? { lead: v } : v]));
  const out = [];
  slides.forEach((s, i) => {
    if (s.part && s.type !== 'cover' && (i === 0 || slides[i - 1].part !== s.part) && parts[s.part]?.lead) {
      let j = i; while (j < slides.length && slides[j].part === s.part) j++;
      if (j - i >= (ctx.sectionMin || 3)) out.push({ type: 'section', id: `sec-${i}`, num: '', title: s.part, sub: parts[s.part].lead, label: s.part, from: [] });
    }
    out.push(s);
  });
  const review = o.client && reviewState(plan) !== 'final';
  const slideSources = out.map((s, i) => ({ n: i + 1, type: s.type, label: s.label || s.part || s.title, id: s.id || null, kind: s.kind || 'fact_summary', sources: uniq([...(s.from || []), ...(s.refs || [])]) }));
  const final = out.map((s) => {
    const src = uniq([...(s.from || []), ...(s.refs || [])]);
    // 발표자 노트: 내부용은 근거 파일, 고객용은 파일 이름 대신 말할 거리(장의 결론·설명 요약 + 근거 종류를 쉬운 말로)
    const talk = () => { const lines = [norm(s.say || s.title || ''), brief(norm(String(s.body || s.sub || '').replace(/\n+/g, ' ')), 140)].filter(Boolean); const h = human(src); return [...uniq(lines), h ? `근거: ${h}` : ''].filter(Boolean).join('\n'); };
    const note = s.note || (o.client ? talk() : src.length ? `근거: ${src.join(' · ')}` : '');
    const k = STATEMENT_KINDS[s.kind || 'fact_summary'];
    const foot = s.type === 'cover' ? `${review ? '검토본 — 설명 문장은 담당자 확인 전 · ' : ''}${o.question || ''}` : `${review ? '검토본 · ' : ''}${k}${human(src) ? ` · 근거: ${human(src)}` : ''}`;
    const { from, refs, planned, draftText, draftJson, groupable, croppable, ...rest } = s;
    return { ...rest, foot, label: s.type === 'cover' ? '표지' : s.label || s.part || norm(s.title).slice(0, 20), note: o.client && INTERNAL.test(note) ? '' : note };
  });
  const NS = o.client ? nameScrub(ctx) : null;
  return { slides: NS ? NS.deep(final) : final, slideSources, images: o.images, appendix: NS ? NS.deep(o.appendix || []) : o.appendix || [], names: NS ? NS.names : [], warnings: warns, review: review ? 'review' : 'final', question: o.question || null,
    plan: plan ? { file: plan.file, sha256: plan.sha256, edited_by: plan.edited_by || null, reviewed_by: plan.reviewed_by || null } : null,
    planDraft: () => ({ ...draftPlan(ctx, kind, draft, o.basis || []), reader: o.reader || null, question: o.question || null, action: o.action || null }) };
}
// 고객용 실명 → 역할: 기록 전체의 사람 이름(지시·실행·승인·수정 요청·결정)을 project.yaml people의 역할로, 모르면 ‘담당자’. 호출 쪽이 최종 HTML에 이름이 남았는지 다시 본다(names)
const escRe = (x) => String(x).replace(/[.*+?^${}()|[]\]/g, '\const D_ = () => {');
function nameScrub(ctx) {
  const names = [...new Set(peopleNames(ctx))].sort((a, b) => b.length - a.length);
  const roleOf = new Map(); for (const [r, ns] of Object.entries(ctx.P?.people || {})) for (const n of [].concat(ns || [])) roleOf.set(String(n).trim(), r);
  const re = names.length ? new RegExp(names.map(escRe).join('|'), 'g') : null;
  const fix = (t) => (re && typeof t === 'string' ? t.replace(re, (m) => roleOf.get(m) || '담당자') : t);
  const deep = (v, k = '') => (typeof v === 'string' ? (['src', 'from', 'to', 'id'].includes(k) ? v : fix(v)) : Array.isArray(v) ? v.map((x) => deep(x, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, deep(x, kk)])) : v);
  return { names, deep };
}
const D_ = () => { const d = []; return { d, add: (s, from = []) => { d.push({ kind: 'fact_summary', ...s, refs: s.refs || [], from }); } }; };
const REPORTS = (ctx, k) => ctx.reports?.[k] || {};

// ---------- 1. 프로젝트 설명 — 무엇을 만들었고, 무엇까지 확인했나 ----------
export function buildOverview(ctx) {
  const { D, P, S } = ctx; const R = designRecords(ctx); const im = imager(ctx); const RS = reqStates(ctx); const { d, add } = D_();
  const cfg = REPORTS(ctx, 'overview'); const goal = P.summary && !/한두 문장 요약/.test(P.summary) ? norm(P.summary) : '';
  const scr = S.screens?.screens || [];
  const desk = R.ch ? im.add(R.ch.shots?.desktop, `${R.ch.name} — 초기 디자인(방향 선택)`) : null;
  add({ id: 'cover', type: 'cover', kicker: '프로젝트 설명', title: D.project.name, sub: goal, meta: `${D.project.client} · 기준일 ${ctx.today}`, image: desk, refs: ['project.yaml'] }, ['project.yaml']);
  // 사용자 흐름: 화면 역할 + 구현 상태(화면 목록에 있다고 구현된 것이 아님)
  const RANK = { gap: 0, redo: 1, wait: 2, ok: 3, none: 4 }; // 한 화면에 요구사항이 여럿이면 가장 덜 된 상태를 대표로(통과한 하나가 미완료를 가리지 않게)
  const stOf = (ids) => { const xs = RS.filter((x) => ids.includes(x.id)).sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9)); if (!xs.length) return null; const w = xs[0]; return xs.length > 1 ? { ...w, tag: `${w.tag} 외 ${xs.length - 1}건(${uniq(xs.slice(1).map((x) => x.tag)).join('·')})` } : w; };
  const reqsOf = (s) => uniq([...(s.reqs || []), ...((s.notes || '').match(/REQ-\d+/g) || [])]);
  const pagesAll = scr.filter((s) => s.kind !== 'admin'); const admin = scr.filter((s) => s.kind === 'admin');
  const pages = pagesAll.length > 4 ? [...pagesAll].sort((a, b) => (RANK[stOf(reqsOf(a))?.kind] ?? 9) - (RANK[stOf(reqsOf(b))?.kind] ?? 9)).slice(0, 4) : pagesAll; const pagesRest = pagesAll.filter((s) => !pages.includes(s));
  if (pages.length) add({ id: 'journey', part: '사용자의 흐름', type: 'flow', title: '화면마다 맡은 역할과 지금 상태', body: '화면 목록에 있다고 모두 구현된 것은 아닙니다. 화면마다 연결된 요구사항의 상태를 함께 적었습니다.',
    items: pages.map((s) => { const x = stOf(reqsOf(s)); return { kicker: `${s.id}${s.parent ? '' : ' · 시작'}`, title: s.name, text: (s.functions || []).join(' · '), tag: x ? `${x.tag}${x.id ? ` (${x.id})` : ''}` : '연결된 요구사항 없음', kind: x?.kind || 'none' }; }),
    foot2: [...(pagesRest.length ? [`그 밖의 화면 ${pagesRest.length}개: ${pagesRest.map((s) => `${s.id} ${s.name}`).join(' · ')}`] : []), ...admin.map((s) => { const x = stOf(reqsOf(s)); return `별도 운영 화면 ${s.id} ${s.name}: ${x ? `${x.tag} — ${x.next}` : '연결된 요구사항 없음'}`; })].join('\n'), refs: uniq(scr.flatMap(reqsOf)) }, ['screens.yaml', 'verification.yaml']);
  if (R.ch) add({ id: 'design', part: '디자인 접근', type: 'hero', title: `${josa(R.ch.leads_with, '을', '를')} 먼저 보이도록 했습니다`, body: dot(R.V.why || ''), main: desk, side: im.add(R.ch.shots?.mobile, '모바일 — 초기 디자인'), legend: (R.V.hierarchy || []).map(txt).filter(Boolean), legendTitle: '화면에서 보는 순서', refs: uniq([R.ch.decision]) }, ['03-design/directions.yaml', '03-design/direction.yaml']);
  const V = ctx.V || [];
  const dev = uniq(V.filter((e) => e.result === 'pass' && IMG.test(e.locator || '')).map((e) => e.locator)).map((l) => ({ l, ...(imgSize(path.join(ctx.dir, l)) || {}) })).filter((x) => x.w).sort((a, b) => b.w / b.h - a.w / a.h);
  if (dev.length) {
    const lim = uniq(RS.filter((x) => x.kind === 'ok' && x.limit).map((x) => dot(x.limit)));
    add({ id: 'built', part: '구현 확인', type: 'hero', title: '구현 화면을 넓은 화면과 좁은 화면에서 확인했습니다', body: lim.length ? `확인의 범위: ${lim.join(' ')}` : '', main: im.add(dev[0].l, `구현 — ${path.basename(dev[0].l)}`), side: dev.length > 1 ? im.add(dev[dev.length - 1].l, `구현 — ${path.basename(dev[dev.length - 1].l)}`) : null, refs: ['verification.yaml'] }, ['verification.yaml']);
  }
  add({ id: 'status', part: '현재 상태', ...statusSlide(ctx, RS) }, ['verification.yaml', 'approvals/']);
  const G = checkGroups(ctx, RS);
  if (G.length) add({ id: 'next', part: '다음 실행', type: 'flow', groupable: true, title: '남은 확인을 상태별로 묶었습니다', items: G, foot2: '담당자와 기한은 기록에 없어 정하지 않았습니다(미정).', refs: G.flatMap((g) => g.refs) }, ['requirements.yaml', 'verification.yaml']);
  return finish(ctx, 'overview', d, { client: true, images: im.images, question: cfg.question, reader: cfg.reader, action: cfg.action, basis: ['project.yaml', 'requirements.yaml', 'screens.yaml', 'verification.yaml', '03-design/directions.yaml', '03-design/direction.yaml'],
    factText: JSON.stringify(D.kpis) + JSON.stringify(RS.map((x) => [x.tag, x.next])) });
}

// ---------- 3. 디자인 도출 과정 — 결정 단위 + 본문(비교·이유) / 부록(전체 추적) ----------
// (designUnits는 위에 그대로)
export function buildProcess(ctx) {
  const R = designRecords(ctx); const im = imager(ctx);
  // make-together 6(설계 6-1절): 단계 버전의 제작 프롬프트·반영 보고·만든 사람·통로(ctx.makeTrail — lib/shared makeTrail). 정밀 모드 방향 기록이 없으면(기본 모드) 이것으로 과정 발표를 만든다
  const MT = typeof ctx.makeTrail === 'function' ? ctx.makeTrail(!!ctx.client) : null; const hasMT = !!(MT && MT.stages && MT.stages.some((s) => s.steps.length));
  if (!R.ch && hasMT) return buildMakeProcess(ctx, MT, !!ctx.client);
  if (!R.ch) throw new Error('확정된 디자인(고른 방향)이 없습니다 — 3단계에서 방향을 고른 뒤(design choose) 만들 수 있습니다.');
  const client = !!ctx.client; const { d, add } = D_(); const cfg = REPORTS(ctx, client ? 'process_client' : 'process'); ctx.pendingPublic = new Set();
  const C = R.context || {}; const rec = R.Dd.recommendation; const chDec = R.decs.get(R.ch.decision);
  const nowWant = new Map([...(R.B.brand?.want || []), ...(R.B.brand?.avoid || [])].map(ctx.wantOf).map((w) => [w.word, w]));
  const ok = (st) => ['confirmed', 'revised'].includes(st);
  const wState = (w) => { const later = nowWant.get(w.word)?.status; return ok(w.status) ? '(확인됨)' : ok(later) ? '(넘길 때 가설 → 뒤에 확인됨)' : '(가설)'; };
  const refLine = (r) => `참고 “${r.label || r.source}”에서 가져올 것: ${(r.take || []).map((t) => (typeof t === 'object' ? `${t.role ? `[${ctx.REF_ROLE_KO[t.role] || t.role}] ` : ''}${t.what}` : t)).join(' / ') || '-'}${(r.leave || []).length ? ` · 가져오지 않을 것: ${r.leave.join(', ')}` : ''}`;
  const { units, wantsAll } = designUnits(ctx, R);
  const revs = reviewsOf(ctx); const crs = ctx.S.changeRequests?.change_requests || [];
  const desk = im.add(R.ch.shots?.desktop, `${R.ch.name} — 초기 디자인(방향 선택)`);
  const elements = []; const appendix = [];
  add({ id: 'cover', type: 'cover', kicker: client ? '디자인 도출 과정 · 고객 공유' : '디자인 도출 과정 · 내부용', title: `${ctx.D.project.name}\n디자인 도출 과정`, sub: client ? '요청이 어떤 해석과 선택을 거쳐 화면이 되었는지 보여 드립니다.' : '사람이 말한 의도, AI가 보완한 해석, 확인된 결정과 남은 가설을 구분해 다음 작업으로 넘깁니다.', meta: `확정: ${R.ch.name} · 기준일 ${ctx.today}`, image: desk, refs: [] }, ['03-design/directions.yaml']);
  if (client) add({ id: 'final', part: '확정한 방향', type: 'hero', title: `${josa(R.ch.leads_with, '을', '를')} 먼저 보게 했습니다`, body: dot(R.V.why || ''), main: desk, side: im.add(R.ch.shots?.mobile, '모바일 — 초기 디자인'), legend: (R.V.hierarchy || []).map(txt).filter(Boolean), legendTitle: '화면에서 보는 순서', refs: [] }, ['03-design/directions.yaml', '03-design/direction.yaml']);
  units.forEach((u, ui) => {
    const n = ui + 1; const team = u.ins; const T = team.map((i) => said(ctx, i)).filter(Boolean);
    const crQuotes = u.crs.map((c) => ({ text: `“${norm(c.text)}”`, who: client ? '고객 요청' : `고객 요청 · ${c.from || ''} · ${c.channel || ''}` }));
    const readings = team.filter((i) => i.reading).map((i) => `읽은 뜻: ${norm(i.reading)}`);
    let title = ''; let paxis = []; let claude = []; let result = []; let visual = null; let partName = '';
    if (u.kind === 'direction') {
      partName = client ? '선택의 근거' : `결정 ${n} · 방향`;
      title = `${josa(R.ch.leads_with, '을', '를')} 먼저 보여 주는 ‘${R.ch.name}’ 안을 골랐습니다`;
      paxis = [...((C.criteria || []).length ? [`판단 기준: ${C.criteria.join(' / ')}`] : []), ...(C.references || []).filter((r) => (r.take || []).length).map(refLine), ...((C.priorities || []).length ? [`우선순위: ${C.priorities.join(' → ')}`] : [])];
      claude = [...(rec ? [`추천 ${rec.pick === R.ch.id ? '이 방향' : rec.pick}: ${(rec.why || []).join(' / ')}`] : []), ...readings, ...(rec?.risks || []).map((x) => `감수할 점: ${x}`), ...(rec?.ask || []).map((x) => `확인할 것: ${x}`)];
      result = [`${josa(R.ch.leads_with, '을', '를')} 먼저, ${R.ch.structure}`, ...(chDec ? [`고른 이유: ${chDec.reason}`] : []), ...u.rules.map((x) => `${x.scope || x.area}: ${x.rule}${x.level === 'required' ? ' (꼭 지킬 것)' : ''}`)];
      const hide = client ? hiddenDirections(ctx) : new Set(); hide.delete(R.ch.id);
      const opts = R.ds.filter((x) => x.shots?.desktop && !hide.has(x.id)); // 고객용: 요청 양식에서 “보이지 않음”으로 정한 탈락안은 빼고
      visual = opts.length >= 2 ? { type: 'versus', title, body: [decWhy(ctx, chDec) ? `고른 이유: ${decWhy(ctx, chDec)}` : '', (rec?.risks || []).length ? `감수한 점: ${rec.risks.join(' / ')}` : ''].filter(Boolean).join('  ·  '), options: opts.map((x) => ({ ...im.add(x.shots.desktop, `${x.id} ${x.name} — 초기 디자인`), label: `${x.id.replace(/^DIR-/, '')} · ${x.name}`, badge: x.id === R.ch.id ? '선택안' : '비교안', chosen: x.id === R.ch.id, text: x.id === R.ch.id ? `먼저: ${x.leads_with}` : `양보: ${(x.tradeoffs || []).join(', ')}` })), criteria: criteriaTable(R, opts) }
        : { type: 'hero', title, body: dot(decWhy(ctx, chDec) || ''), main: desk, legend: (R.ch.solves || []).map(txt).filter(Boolean) };
    } else if (u.kind === 'variant') {
      const v = u.v; const o = (v.options || []).find((x) => x.key === v.chosen); const dd = R.decs.get(v.decision); partName = client ? '제목의 표현' : `결정 ${n} · ${v.about}`;
      title = `${v.about}: ‘${o?.label || v.chosen}’${o?.label ? josa(o.label, '을', '를').slice(o.label.length) : '을'} 골랐습니다`;
      paxis = [`같은 ${v.scene || '장면'}에서 고정한 것: ${(v.fixed || []).join(', ') || '-'}`, `비교할 표현: ${(v.options || []).map((x) => `${x.key} ${x.label}`).join(' / ')}`];
      claude = [...(v.recommendation ? [`추천 ${(v.options || []).find((x) => x.key === v.recommendation.pick)?.label || v.recommendation.pick}: ${(v.recommendation.why || []).join(' / ')}`] : []), ...readings];
      result = [`고른 표현: ${o?.label || v.chosen}`, ...(dd ? [`고른 이유: ${dd.reason}`] : []), ...u.rules.map((x) => `${x.scope || x.area}: ${x.rule}`)];
      const vo = (v.options || []).filter((x) => x.shot).map((x) => ({ ...im.add(x.shot, `${v.about} ${x.key.toUpperCase()} — ${x.label}`), label: `${x.key.toUpperCase()} · ${x.label}`, badge: x.key === v.chosen ? '선택' : '비교', chosen: x.key === v.chosen, text: x.key === v.recommendation?.pick ? `추천 이유: ${(v.recommendation.why || []).join(' / ')}` : '' })).filter((x) => x.src);
      visual = vo.length >= 2 ? { type: 'versus', croppable: true, title, body: decWhy(ctx, dd) ? dot(`고른 이유: ${decWhy(ctx, dd)}`) : '', options: vo, chips: [{ text: `고정: ${(v.fixed || []).join('·')}` }, { text: `바꾼 것: ${v.about}`, on: true }, ...u.rules.map((x) => ({ text: x.rule }))] } : { type: 'lead', title, body: result.join('\n\n') };
    } else {
      partName = client ? '감각을 화면으로' : `결정 ${n} · 인상`;
      title = `${u.wants.map((w) => `“${w.word}”`).join(' · ')} — 확인된 해석과 아직 가설인 해석`;
      paxis = u.wants.map((w) => { const c = [...(C.want || []), ...(C.avoid || [])].find((x) => x.word === w.word); return c ? `인상 “${c.word}” → ${norm(c.observable)} ${wState(c)}` : `인상 “${w.word}” → ${norm(w.observable)} (넘긴 전달본에 없음 — 뒤에 기록됨)`; });
      claude = [...readings, ...u.rules.map((x) => `규칙으로 옮김: ${x.rule}`)];
      result = [...u.rules.map((x) => `${x.scope || x.area}: ${x.rule}`), ...u.wants.map((w) => `“${w.word}” — ${ctx.WANT_STATUS_KO[w.status] || '해석 제안(확인 전)'}`)];
      const confirmedBy = team.filter((i) => i.kind === 'answer');
      const roles = client ? `AI가 감성어를 관찰할 수 있는 화면 규칙으로 풀어 제안했고, 사람이 답변으로 확인한 해석만 ‘확인됨’으로 표시합니다.${u.wants.some((w) => !ok(w.status)) ? ' ‘확인 전’ 해석은 아직 가설입니다.' : ''}`
        : [`AI(Claude)가 보완한 해석 — ${team.filter((i) => i.reading).map((i) => `${i.by}: ${norm(i.reading)}`).join(' / ') || '기록 없음'}`, `사람의 확인 — ${confirmedBy.length ? confirmedBy.map((i) => `${i.by} 답변 “${norm(i.text)}”`).join(' / ') : '기록 없음'}`].join('\n');
      visual = { type: 'quote', title, quotes: T.slice(0, 2), body: '', rules: [...u.wants.map((w) => ({ tag: ok(w.status) ? '확인됨' : '확인 전', kind: ok(w.status) ? 'ok' : 'wait', text: `“${w.word}”(${w.k}) → ${norm(w.observable)}` })), ...u.rules.map((x) => ({ tag: '화면 규칙', kind: 'none', text: `${x.scope || x.area}: ${x.rule}` }))], roles, image: chosenCrop(im, R) };
    }
    const from = uniq([...team.map((i) => i.id), ...u.rules.flatMap((x) => x.from || []), u.decision, ...u.crs.map((c) => c.id)]);
    const reqQ = [...crQuotes, ...T].slice(0, 2);
    if (visual.type === 'versus' && reqQ.length && u.kind === 'direction' && !(visual.criteria || []).length) visual.body = [client ? `요청: ${reqQ.map((q) => q.text).join(' ')}` : `말: ${reqQ.map((q) => `${q.text}${q.who ? ` — ${q.who}` : ''}`).join(' / ')}`, visual.body].filter(Boolean).join('\n\n');
    add({ id: u.key, part: partName, ...visual, refs: from }, ['03-design/directions.yaml', '03-design/direction.yaml']);
    // 전체 추적은 부록으로(내부용) — 본문에서 같은 결론을 반복하지 않는다
    if (!client) appendix.push({ title: `${partName} — 추적 전문`, sub: `연결: ${from.join(' · ')}`, blocks: [{ steps: [
      { label: '팀원의 말', lines: [...crQuotes.map((q) => `${q.text} — ${q.who}`), ...T.map((q) => `${q.text} — ${q.who}`)].length ? [...crQuotes.map((q) => `${q.text} — ${q.who}`), ...T.map((q) => `${q.text} — ${q.who}`)] : ['기록된 팀원의 말 없음'], src: from.filter((x) => /^(INS|CR)-/.test(x)).join(' · ') },
      { label: 'P.AXIS가 해석해 넘긴 것', lines: paxis.length ? paxis : ['(그때 넘긴 해석 기록 없음)'] },
      { label: 'Claude의 해석', lines: claude.length ? claude : ['(해석 기록 없음)'] },
      { label: '도출된 디자인', lines: result },
    ] }] });
    elements.push({ key: u.key, kind: u.kind, title, decision: u.decision || null,
      team: team.map((i) => ({ ins: i.id, text: i.text, public: i.public?.text || null, by: i.by, reading: i.reading || null })), requests: u.crs.map((c) => ({ cr: c.id, text: c.text })),
      paxis, claude, result, rules: u.rules.map((x) => ({ area: x.area, scope: x.scope || null, rule: x.rule, level: x.level || null })), from,
      screen: { title, lines: [T[0]?.text, brief(paxis[0] || '', 60), brief(claude[0] || '', 60), brief(result[0] || '', 60)].filter(Boolean) } });
  });
  // 내부용: 말 → 전달본 → 규칙(발췌) — 원문 전달본은 부록
  const run = R.designRuns.find((r) => r.context);
  if (!client && (C.want || C.avoid)) {
    const ex = YAML.stringify({ want: (C.want || []).map(({ word, observable, status }) => ({ word, observable, status })), avoid: (C.avoid || []).map(({ word, observable, status }) => ({ word, observable, status })) }, { lineWidth: 0 }).trim().split('\n');
    const words = [...(C.want || []), ...(C.avoid || [])];
    add({ id: 'handoff', part: '말 → 전달 → 규칙', type: 'excerpt', title: '느낌을 규칙으로 옮기되, 확정 여부를 보존했습니다', codeLabel: `발췌 — ${run?.run_id || '실행'} context(처음 넘긴 전달본)의 관련 부분 · 원문은 부록`, code: ex.map((l) => ({ text: l, hl: /observable|status/.test(l) })),
      sideLabel: '넘긴 뒤 바뀐 상태', side: words.map((w) => `“${w.word}” ${wState(w)}`), refs: uniq([run?.run_id]) }, ['runs/', '03-design/direction.yaml']);
    appendix.push({ title: '처음 넘긴 전달본(run.context) 원문', sub: `${run?.run_id || ''} · brief_sha256 ${C.brief_sha256 || '-'}`, blocks: [{ code: YAML.stringify(C, { lineWidth: 0 }) }] });
  }
  // 버전 흐름
  const vf = versionFlow(ctx, R, revs);
  if (vf.length > 1) add({ id: 'versions', part: client ? '방향에서 수정 시안까지' : '버전 연결', type: 'flow', title: '방향을 고른 뒤 고객 검토를 거쳐 바뀐 버전', items: vf, foot2: '초기 방향과 검토 시안은 다른 버전입니다. 그림·설명은 버전마다 따로 표시하고, 방향 단계의 구성을 최신 시안의 고정 규칙으로 이어 쓰지 않습니다.', refs: uniq([...revs.map((x) => `04-proposal/${x.dir}/manifest.yaml`), ...crs.map((c) => c.id)]) }, ['04-proposal/', 'change-requests.yaml']);
  // 다음 실행의 입력: 유지 · 다듬을 영역 · 확인할 것(한 장)
  const Q = (ctx.readYaml(path.join(ctx.dir, 'qa.yaml'), { items: [] }) || {}).items || [];
  const rejected = R.ds.filter((x) => x.status === 'rejected' || (x.status === 'candidate' && x.id !== R.ch.id));
  const carry = {
    confirmed: wantsAll.filter((w) => ok(w.status)).map((w) => ({ word: w.word, kind: w.k, observable: w.observable })),
    open_areas: (R.V.open_areas || R.B.open_areas || []).map((x) => (typeof x === 'string' ? x : x.rule)),
    open_assumptions: (R.B.assumptions || []).filter((x) => x && !['confirmed', 'rejected'].includes(x.status)).map((x) => x.text),
    suggestions: Q.filter((q) => q.result === 'suggestion').map((q) => q.note).filter(Boolean).slice(0, 5),
    rejected: rejected.map((x) => ({ id: x.id, name: x.name, leads_with: x.leads_with, tradeoffs: x.tradeoffs || [] })),
    keep: [...R.rules.filter((x) => x.level === 'required').map((x) => `${x.scope || x.area}: ${x.rule}`), `방향: ${R.ch.name} — ${R.ch.leads_with}`, ...R.variants.filter((v) => v.chosen).map((v) => `${v.about}: ${(v.options || []).find((o) => o.key === v.chosen)?.label || v.chosen}`)],
    changeable: R.rules.filter((x) => x.level !== 'required').map((x) => `${x.scope || x.area}: ${x.rule}`),
    to_check: [...wantsAll.filter((w) => !ok(w.status)).map((w) => `“${w.word}”(${w.k}) 해석은 아직 확인 전 — ${w.observable}`), ...uniq([...(rec?.ask || []), ...(R.B.assumptions || []).filter((x) => x && x.status === 'asked').map((x) => `가정: ${x.text}`)])],
  };
  const panel = (title, icon, xs) => ({ icon, title, rows: xs.map((t) => { const m = String(t).match(/^([^:]{1,14}):\s*(.+)$/); return m ? { label: m[1], text: m[2] } : { label: '·', text: String(t) }; }) });
  const keepRows = [...carry.keep, ...carry.confirmed.map((w) => `“${w.word}”: ${w.observable}`)];
  const changeRows = [...carry.changeable, ...(carry.open_areas.length ? [`열린 영역: ${carry.open_areas.join(' · ')}`] : [])];
  const hidden = client ? [...hiddenDirections(ctx)].filter((x) => x !== R.ch.id) : []; // 고객용: 보이지 않기로 한 탈락안을 가리키는 줄은 뺀다
  const checkRows = [...carry.to_check, ...carry.suggestions.map((x) => `제안: ${x}`)].filter((x) => !hidden.some((h) => new RegExp(`\\b${h}\\b`).test(x)));
  add({ id: 'carry', part: client ? '다음 디자인의 기준' : '다음 실행의 입력', type: 'compare', dense: true, title: client ? '유지할 것과 더 다듬을 것을 나눕니다' : '고정 규칙과 열린 영역을 함께 넘깁니다', sub: client ? '' : '03-design/lineage.yaml로 남아 다음 /design 실행의 입력이 됩니다.',
    panels: [panel('유지할 것', 'check', keepRows), panel('바꿀 수 있는 것', 'design', changeRows), panel('확인할 것', 'flag', checkRows)].filter((x) => x.rows.length), refs: [] }, ['03-design/direction.yaml', 'briefs/03-design.yaml']);
  if (!client) add({ id: 'status', part: '검토할 상태', ...statusSlide(ctx, reqStates(ctx), { title: '디자인 승인과 구현 검증을 나눠 이어 갑니다' }) }, ['verification.yaml', 'approvals/']);
  if (!client) appendix.push({ title: '기록 번호', sub: '본문에서 뺀 결정·실행·지시 번호', blocks: [{ head: ['구분', '번호', '내용'], rows: [
    ...[...R.decs.values()].filter((x) => [R.ch.decision, ...R.variants.map((v) => v.decision)].includes(x.id)).map((x) => ['결정', x.id, x.reason]),
    ...R.designRuns.map((r) => ['실행', r.run_id, `${r.task_key} · ${r.started_at}`]),
    ...units.flatMap((u) => u.ins).map((i) => ['지시', i.id, `${i.by} · ${norm(i.text)}`]),
  ] }] });
  const kind = client ? 'process-client' : 'process';
  const built = finish(ctx, kind, d, { client, images: im.images, appendix, question: cfg.question, reader: cfg.reader, action: cfg.action, basis: ['03-design/directions.yaml', '03-design/direction.yaml', 'briefs/03-design.yaml', 'change-requests.yaml'],
    factText: JSON.stringify({ revs: revs.map((x) => x.m), crit: R.B.criteria, cr: crs.map((c) => [c.text, appliedWhat(c)]), ins: units.flatMap((u) => u.ins.map((i) => i.outcome || '')) }) });
  const lineage = { generated_at: ctx.now, direction: { id: R.ch.id, name: R.ch.name, leads_with: R.ch.leads_with, structure: R.ch.structure, decision: R.ch.decision || null }, context_from_run: run?.run_id || null, context: C, versions: vf.map((x) => ({ step: x.kicker, title: x.title, detail: x.text, src: x.src })), elements, carry_forward: carry, ...(hasMT ? { make: MT } : {}) };
  return { ...built, lineage };
}
// make-together 6 → 2026-12-04 다시 설계(C:/P.AXIS/docs/process-deck-redesign.md, 담당자 승인): 기본 모드 과정 발표 —
//  단계(기획·디자인·개발)마다 ① 무엇이 확정됐나 ② 어떻게 결정됐나 ③ 어떻게 만들었나 ④ 어떤 규칙을 따랐나(내부용) ⑤ 이렇게 시키면 된다(프롬프트 카드).
//  글은 Claude가 정제해 쓴 정리본(process/digest-<단계>.yaml, lib/process-digest)에서만 — 없거나 낡거나 검사에 걸리면 만들지 않는다(원문 잘라 붙이기로 돌아가지 않음).
//  버전 흐름(제작 프롬프트·반영 보고·만든 사람·통로)은 부록으로. 고객용은 이름·규칙(keep) 없이 의도만(make-together 7 나.18), 정리본도 고객용 검사를 한 번 더 통과해야 한다.
function buildMakeProcess(ctx, MT, client) {
  const im = imager(ctx); const { d, add } = D_(); const cfg = REPORTS(ctx, client ? 'process_client' : 'process'); ctx.pendingPublic = new Set();
  const vN = (v) => String(v || '').replace(/^stage_[a-z]+-v/, 'v'); const appendix = []; const arr = (x) => [].concat(x ?? []).filter((v) => v !== null && v !== undefined && v !== '');
  const T = (x) => (x && typeof x === 'object' ? norm(x.text) : norm(x));
  const live = new Set(MT.stages.filter((s) => s.steps.length).map((s) => s.stage));
  const DG = (typeof ctx.digests === 'function' ? ctx.digests(client) : []).filter((r) => live.has(r.t.stage));
  const bad = DG.filter((r) => r.errors.length);
  if (!DG.length || bad.length) throw new Error(`과정 발표 정리본을 먼저 채우세요${client ? '(고객용 검사 포함)' : ''} — ${bad.map((r) => `${r.t.label}: ${r.errors.slice(0, 3).join(' / ')}${r.errors.length > 3 ? ` 외 ${r.errors.length - 3}건` : ''}`).join(' · ') || '정리본 없음'}\n  node PAXIS pt digest init → process/digest-<단계>.yaml을 정제해 채움 → node PAXIS pt digest check`);
  const shot = (ref, cap) => (ref ? im.add(DIGEST.shotPath(ctx.dir, ref), cap) : null);
  add({ id: 'cover', type: 'cover', kicker: client ? '제작 과정 · 고객 공유' : '제작 과정 · 내부용', title: `${ctx.D.project.name}\n어떻게 정하고, 어떻게 만들었나`, sub: client ? '단계마다 무엇을 정했고 어떤 방식으로 만들었는지 보여 드립니다.' : '단계마다 결정·제작 방식·따른 규칙·다음에 그대로 쓸 프롬프트를 정리했습니다.', meta: `기준일 ${ctx.today}`, refs: [] }, ['process/']);
  add({ id: 'summary', type: 'lead', title: client ? '단계마다 이렇게 정했습니다' : '세 단계의 결정을 한 줄씩', body: '', points: DG.map((r) => ({ label: r.t.label, text: T(r.d.summary) })), refs: [] }, ['process/']);
  const copyOf = [];
  for (const { t, d: g } of DG) {
    const L = t.label; const c = t.confirm; const when = c ? `${client ? '' : `${c.by} · `}${String(c.at || '').slice(0, 10)} 확정` : '확정 전 — 마지막 버전';
    const src = ['process/', t.version.id];
    const main = shot(g.result?.shot, `${L} — ${vN(t.version.id)}`);
    if (main) add({ id: `${t.stage}-result`, part: `${L} · 무엇이 확정됐나`, type: 'hero', title: T(g.result.title), body: T(g.result.body), main, legend: [`${vN(t.version.id)} · ${when}`], refs: [] }, src);
    else add({ id: `${t.stage}-result`, part: `${L} · 무엇이 확정됐나`, type: 'lead', title: T(g.result.title), body: [T(g.result.body), `${vN(t.version.id)} · ${when}`].filter(Boolean).join('\n\n'), refs: [] }, src);
    const cands = arr(g.decided?.candidates).map((x) => ({ ...(shot(x.shot, x.label) || {}), label: norm(x.label), badge: x.chosen ? '선택' : '비교', chosen: !!x.chosen, text: norm(x.text) }));
    const why = arr(g.decided?.why).map(T).filter(Boolean); const fb = g.decided?.feedback ? T(g.decided.feedback) : '';
    if (cands.filter((x) => x.src).length >= 2) add({ id: `${t.stage}-decided`, part: `${L} · 어떻게 결정됐나`, type: 'versus', title: T(g.decided.title), body: [why.join('\n'), fb].filter(Boolean).join('\n\n'), options: cands, refs: [] }, src);
    else if (cands.length) add({ id: `${t.stage}-decided`, part: `${L} · 어떻게 결정됐나`, type: 'flow', title: T(g.decided.title), body: [why.join('\n'), fb].filter(Boolean).join('\n\n'), items: cands.map((x) => ({ kicker: x.chosen ? '고른 것' : '비교한 것', title: x.label, text: x.text, on: x.chosen })), refs: [] }, src); // 그림 없는 후보(버전 차례)는 흐름으로 — 이유는 본문
    else add({ id: `${t.stage}-decided`, part: `${L} · 어떻게 결정됐나`, type: 'lead', title: T(g.decided.title), body: fb, points: why.map((x) => ({ label: '이유', text: x })), refs: [] }, src);
    add({ id: `${t.stage}-made`, part: `${L} · 어떻게 만들었나`, type: 'process', title: T(g.made.title), steps: arr(g.made?.steps).slice(0, 6).map((s, i) => ({ small: String(i + 1).padStart(2, '0'), title: norm(s.label), text: norm(s.text) })), refs: [] }, src);
    const panel = (title, icon, xs) => ({ icon, title, rows: xs.map((x) => ({ label: '', text: T(x) })) });
    if (!client) add({ id: `${t.stage}-rules`, part: `${L} · 어떤 규칙을 따랐나`, type: 'compare', dense: true, title: T(g.rules.title) || '지킨 것과 피한 것', panels: [panel('지킨 것', 'check', arr(g.rules.keep)), panel('피한 것', 'flag', arr(g.rules.avoid))], refs: [] }, src);
    const P = g.prompt || {}; const S = (k) => arr(P[k]).map((x) => T(x)).filter(Boolean);
    const rows = [['목적', norm(P.purpose)], ['대상', norm(P.audience)], ['인상', norm(P.impression)], ...(client ? [] : [['출발점', norm(P.start)], ['지킬 것', S('keep')], ['피할 것', S('avoid')], ['확인 방법', S('check')]])]
      .filter(([, v]) => (Array.isArray(v) ? v.length : v)).map(([label, value]) => ({ label, value }));
    const copy = client ? '' : rows.map((r) => (Array.isArray(r.value) ? `${r.label}:\n${r.value.map((v) => `- ${v}`).join('\n')}` : `${r.label}: ${r.value}`)).join('\n');
    if (!client) copyOf.push({ stage: L, copy });
    add({ id: `${t.stage}-prompt`, part: `${L} · 이렇게 시키면 된다`, type: 'prompt', title: T(P.title) || `${L}을 이어 만들 때의 지시`, cardLabel: client ? `${L} — 노린 것` : `${L} 제작 프롬프트 · 기준 ${vN(t.version.id)}`, rows, copy, refs: [] }, src);
  }
  // 버전 흐름(예전 본문) → 부록. 고객용도 확정까지의 계보·의도만(makeTrail client가 이름·지시문·keep을 이미 뺌)
  for (const st of MT.stages) {
    const steps = st.steps.filter((s) => !client || s.in_line); if (!steps.length) continue;
    appendix.push({ title: `${st.label} 버전 흐름${st.confirmed ? ` · ${vN(st.confirmed)} 확정` : ''}`, sub: client ? '확정까지 이어진 버전' : '제출된 버전과 의견 반영', blocks: [{ steps: steps.map((s) => { const k = s.applied_count || {}; const n = (k.applied || 0) + (k.kept || 0) + (k.declined || 0);
      return { label: `${vN(s.version)}${s.line && !client ? ` · ${s.line}` : ''} · ${s.channel_ko}${client ? '' : ` · ${s.by || '-'}`}`, lines: [s.prompt ? s.prompt.concept : '(제작 프롬프트 없음)', ...(!client && s.prompt && (s.prompt.keep || []).length ? [`지킬 것: ${s.prompt.keep.join(' / ')}`] : []), n ? `의견 반영 ${k.applied || 0} · 살림 ${k.kept || 0} · 안 함 ${k.declined || 0}` : '의견 반영 없음'] }; }) }] });
    if ((st.proposals || []).length) appendix.push({ title: `${st.label} 제안·고객 컨펌`, sub: `제안 ${st.proposals.length}차`, blocks: [{ steps: st.proposals.map((p) => ({ label: `${p.label}${!client && p.version ? ` · ${vN(p.version)}` : ''}`, lines: [client ? `화면 ${p.screens}개로 제안` : `화면 ${(p.screens || []).join(', ')}`, p.client ? `${p.client.result_ko}${!client && p.client.note ? ` — ${p.client.note}` : ''}` : '고객 컨펌 기다림'] })) }] });
    if (!client) for (const s of steps) appendix.push({ title: `${st.label} ${vN(s.version)} — 제작 프롬프트·반영 보고`, sub: `${s.channel_ko} · ${s.by || '-'}${s.account ? `(${s.account})` : ''} · ${String(s.at || '').slice(0, 16)}`, blocks: [{ steps: [
      { label: '무엇을 노렸나', lines: [s.prompt ? s.prompt.concept : '(제작 프롬프트 없음)'] }, { label: '지킬 것', lines: s.prompt && (s.prompt.keep || []).length ? s.prompt.keep : ['-'] },
      { label: '지시문', lines: s.prompt && s.prompt.text ? s.prompt.text.split(/\n+/).slice(0, 12) : ['-'] }, { label: '의견 반영 보고', lines: (s.applied || []).length ? s.applied.map((x) => `${x.feedback} — ${x.status}${x.note ? `: ${x.note}` : ''}`) : ['-'] } ] }] });
  }
  if (!client) {
    const keepAll = DG.flatMap((r) => arr(r.d.prompt?.keep).map((x) => `${r.t.label}: ${T(x)}`)); const checkAll = DG.flatMap((r) => arr(r.d.prompt?.check).map((x) => `${r.t.label}: ${T(x)}`));
    const panel = (title, icon, xs) => ({ icon, title, rows: xs.map((x) => ({ label: '', text: x })) });
    add({ id: 'carry', part: '다음 디벨롭의 입력', type: 'compare', dense: true, title: '다음 작업이 이어 받을 것', sub: '각 단계의 프롬프트 카드가 다음 수정의 출발점입니다.', panels: [panel('지킬 것', 'check', keepAll), panel('확인할 것', 'flag', checkAll)].filter((x) => x.rows.length), refs: [] }, ['process/']);
  }
  // 남은 일(2026-12-07 보고서 정리 설계안 2차 — Codex F6): 문서 「한눈에 보기」와 같은 칸(next), 단계마다 3개까지 — 내부·고객 모두
  { const nx = DG.flatMap((r) => arr(r.d.next).slice(0, 3).map((x) => ({ label: r.t.label, text: T(x) }))).filter((x) => x.text);
    if (nx.length) add({ id: 'next', part: '남은 일', type: 'lead', title: client ? '다음에 할 일' : '남은 일', body: '', points: nx.slice(0, 6), refs: [] }, ['process/']); }
  const built = finish(ctx, client ? 'process-client' : 'process', d, { client, images: im.images, appendix, question: cfg.question, reader: cfg.reader, action: cfg.action, basis: ['process/', 'versions/'], factText: JSON.stringify({ MT, digests: DG.map((r) => r.d) }) });
  return { ...built, lineage: { generated_at: ctx.now, mode: 'basic', make: MT, digests: DG.map((r) => ({ stage: r.t.stage, version: r.t.version.id, sha256: r.t.version.sha256, summary: T(r.d.summary), ...(client ? {} : { prompt: copyOf.find((x) => x.stage === r.t.label)?.copy || '' }) })) } };
}
// 해석 장의 그림: 고른 방향 데스크톱(초기 디자인) — 확대 위치는 편집 계획 focus
const chosenCrop = (im, R) => im.add(R.ch.shots?.desktop, `${R.ch.name} — 초기 디자인`);

// ---------- 4. 고객 제안 — 무엇을 보고 무엇을 정해야 하나 ----------
export function buildProposal(ctx) {
  const { D, S, reqs } = ctx; const R = designRecords(ctx); const im = imager(ctx); const RS = reqStates(ctx); const { d, add } = D_(); const cfg = REPORTS(ctx, 'client_proposal');
  const revs = reviewsOf(ctx); const last = revs[revs.length - 1] || null; const lastRev = last?.m || null;
  const deps = ((ctx.readYaml(path.join(ctx.dir, 'deployments.yaml'), { deployments: [] }) || {}).deployments || []).filter((x) => x.url);
  const link = deps.length ? deps[deps.length - 1].url : null;
  const crs = ctx.S.changeRequests?.change_requests || [];
  const applied = crs.filter((c) => c.decision === 'accept' && ['applied', 'confirmed', 'closed'].includes(c.status));
  // 시안은 최신 리뷰 묶음 화면(버전을 맞춤) — 없으면 고른 방향의 초기 디자인(그렇게 표시)
  const lastShot = last ? reviewShot(ctx, last) : null;
  const shown = lastShot ? im.add(lastShot, `고객 검토 ${lastRev.round}차 화면`) : R.ch ? im.add(R.ch.shots?.desktop, `${R.ch.name} — 초기 디자인(방향 선택)`) : null;
  add({ id: 'cover', type: 'cover', kicker: '고객 제안 발표', title: D.project.name, sub: R.ch ? `${josa(R.ch.leads_with, '을', '를')} 먼저 보여 주는 ${lastShot ? `${lastRev.round}차 ` : ''}시안입니다.` : '', meta: `${D.project.client} · 기준일 ${ctx.today}${shown ? ` · ${shown.alt}` : ''}`, image: shown, refs: [] }, ['04-proposal/']);
  // 그림과 설명의 버전을 맞춘다: 최신 리뷰 화면이면 제목은 그 판을 말하고, 보는 순서는 ‘방향을 정할 때의 기준’임을 밝힌다(이후 수정으로 바뀌었을 수 있음)
  if (shown) add({ id: 'screen', part: '제안의 중심', type: 'hero', title: lastShot ? `고객 검토 ${lastRev.round}차 시안의 첫 화면입니다` : R.ch ? `첫 화면에서 ${josa(R.ch.leads_with, '을', '를')} 먼저 보도록 구성했습니다` : '시안', body: lastShot ? '' : '고른 방향의 초기 디자인입니다. 고객 검토 시안과는 버전이 다릅니다.', main: shown, legend: (R.V.hierarchy || []).map(txt).filter(Boolean), legendTitle: lastShot ? '방향을 정할 때의 보는 순서(초기 기준 — 이후 수정은 반영한 의견 참고)' : '화면에서 보는 순서', link: link ? `직접 확인: ${link}` : '', refs: [] }, ['04-proposal/', '03-design/direction.yaml']);
  // 변경 전후: 같은 화면·같은 범위(같은 창 크기 캡처)
  for (const c of applied) {
    // 전: 의견을 받기 전(같은 시각 포함) 마지막 리뷰, 후: 반영 뒤(같은 시각 포함) 첫 리뷰 — 반영 시각 기록이 없으면 전후를 단정하지 않음
    const at = appliedAt(c);
    const before = [...revs].reverse().find((x) => String(x.m.created_at) <= String(c.received_at)); const after = at ? revs.find((x) => String(x.m.created_at) >= String(at) && x !== before) : null;
    const w = c.where || 'full'; // 바뀐 곳으로 스크롤한 그림, 위치 기록이 없으면 전체 페이지 축소본(첫 화면만 찍으면 바뀐 곳이 안 보임)
    const pb = before ? reviewShot(ctx, before, w) : null; const pa = after ? reviewShot(ctx, after, w) : null; const what = appliedWhat(c);
    const decided = (D.cr.items || []).find((x) => x.id === c.id);
    const body = [`받은 의견: “${norm(c.text)}”`, decided ? `처리: ${decided.category} · ${decided.decision}` : ''].filter(Boolean).join('\n\n');
    if (pb && pa) add({ id: `change-${c.id}`, part: '반영한 의견', type: 'versus', mode: 'ba', title: `받은 의견을 ${after.m.round}차 시안에 반영했습니다`, body, options: [{ ...im.add(pb, `고객 검토 ${before.m.round}차`), label: `변경 전 · 고객 검토 ${before.m.round}차`, badge: '전', text: '' }, { ...im.add(pa, `고객 검토 ${after.m.round}차`), label: `변경 후 · 고객 검토 ${after.m.round}차`, badge: '후', chosen: true, text: what }], refs: [c.id] }, ['change-requests.yaml', `04-proposal/${before.dir}/manifest.yaml`, `04-proposal/${after.dir}/manifest.yaml`]);
    else add({ id: `change-${c.id}`, part: '반영한 의견', type: 'lead', title: '받은 의견을 이렇게 반영했습니다', body: [body, what ? `반영: ${what}` : '', !at ? '반영 시점 기록이 없어 어느 시안에 들었는지 화면으로 비교하지 않았습니다.' : ''].filter(Boolean).join('\n\n'), refs: [c.id] }, ['change-requests.yaml']);
  }
  if (R.ch) {
    const hide = hiddenDirections(ctx); hide.delete(R.ch.id);
    const opts = R.ds.filter((x) => x.shots?.desktop && !hide.has(x.id)); // 요청 양식에서 “보이지 않음”으로 정한 탈락안은 빼고
    if (opts.length >= 2) add({ id: 'basis', part: '방향을 고른 이유', type: 'versus', title: `기준 ${(R.B.criteria || []).length}가지에 대어 ‘${R.ch.name}’ 방향을 골랐습니다`, body: (R.Dd.recommendation?.risks || []).length ? dot(`감수한 점: ${R.Dd.recommendation.risks.join(' / ')}`) : '',
      options: opts.map((x) => ({ ...im.add(x.shots.desktop, `${x.name} — 초기 디자인`), label: `${x.id.replace(/^DIR-/, '')} · ${x.name}`, badge: x.id === R.ch.id ? '선택안' : '비교안', chosen: x.id === R.ch.id, text: '' })), criteria: criteriaTable(R, opts), refs: uniq([R.ch.decision]) }, ['03-design/directions.yaml', 'briefs/03-design.yaml']);
  }
  const RANK_ = { gap: 0, redo: 1, wait: 2, ok: 3, none: 4 }; const FIT_ROWS = 7; // 한 장에 넣을 만큼 — 넘치면 확인이 필요한 행을 앞에 두고 나머지는 한 줄 요약(작은 글씨로 줄이지 않음)
  const must = RS.filter((x) => x.priority === 'must'); const mustShown = must.length > FIT_ROWS ? [...must].sort((a, b) => (RANK_[a.kind] ?? 9) - (RANK_[b.kind] ?? 9)).slice(0, FIT_ROWS) : must; const mustRest = must.filter((x) => !mustShown.includes(x));
  if (must.length) add({ id: 'reqs', part: '필수 요구의 현재 상태', type: 'table', title: '시안 확인과 구현 완료는 구분합니다', head: ['요구사항', '필수 항목', '현재 상태', '남은 확인'], rows: mustShown.map((x) => [x.id, x.title, tagCell(x), x.next]),
    foot2: [mustRest.length ? `그 밖의 필수 요구 ${mustRest.length}건: ${mustRest.map((x) => `${x.id} ${x.tag}`).join(' · ')}` : '', must.some((x) => x.kind === 'gap') ? '미구현과 범위 제외는 구분합니다. 범위 변경 승인 기록이 확인되기 전에는 제외로 표시하지 않습니다.' : ''].filter(Boolean).join('\n'), refs: must.map((x) => x.id) }, ['requirements.yaml', 'verification.yaml']);
  const G = checkGroups(ctx, RS);
  if (G.length) add({ id: 'checks', part: '공개까지 남은 확인', type: 'flow', groupable: true, title: '공개 전에 남은 확인을 상태별로 묶었습니다', items: G, foot2: '담당자와 기한은 기록에서 확인되지 않아 정하지 않았습니다(미정).', refs: G.flatMap((g) => g.refs) }, ['requirements.yaml', 'verification.yaml']);
  const asks = [...(lastRev?.asks || []).map((x) => ({ title: norm(x), text: '', due: lastRev.due ? `${lastRev.due}까지` : '회신 기한 미정', dueKnown: !!lastRev.due })),
    ...(D.cr.items || []).filter((c) => ['보류', '별도 견적'].includes(c.decision)).map((c) => ({ title: `“${norm(c.text)}”`, text: `${c.decision} — 진행 여부를 따로 정해 주세요. 기본 시안 확인과 구분해 처리합니다.`, due: '회신 기한 미정', dueKnown: false }))];
  if (asks.length) add({ id: 'asks', part: '이번에 정해 주실 것', type: 'decision', say: true, title: '확인 부탁드립니다', items: asks, foot2: '이번 회신은 시안의 방향과 표현에 관한 확인입니다. 최종 납품·공개 완료 판정과 구분합니다.', refs: [] }, ['04-proposal/', 'change-requests.yaml']);
  return finish(ctx, 'proposal', d, { client: true, images: im.images, question: cfg.question, reader: cfg.reader, action: cfg.action, basis: ['03-design/directions.yaml', '03-design/direction.yaml', 'requirements.yaml', 'verification.yaml', 'change-requests.yaml', ...(last ? [`04-proposal/${last.dir}/manifest.yaml`] : [])],
    factText: JSON.stringify({ revs: revs.map((x) => x.m), cr: D.cr, crit: R.B.criteria, ins: (ctx.ins || []).map((i) => i.outcome || ''), rs: RS.map((x) => [x.tag, x.next]) }) });
}

// ---------- 2. 완료 보고서(읽는 문서) — 현재 판단 → 요구사항 → 검증 범위 → 남은 조치 → 산출물·인계 → 부록 ----------
const EV_KO = { screen: '화면', test: '시험', document: '문서', 'manual-check': '수동 확인', 'automated-check': '자동 점검', measure: '측정', guide: '안내서', training: '교육', handover: '인수인계', review: '검토', analytics: '분석', config: '설정', policy: '정책 문구', approval: '고객 승인' };
const RES_KO = { pass: '통과', fail: '실패', unverified: '확인 못함', na: '해당 없음' };
const DST = { ok: 'done', redo: 'doing', gap: 'doing', wait: 'plan', none: 'drop' };
// 고객 제출용: 내부 파일 경로·도구 이름 대신 쉬운 말
const fileWhat = (loc) => { const l = String(loc || '').replace(/\\/g, '/'); const b = l.split('/').pop();
  if (/\.(png|jpe?g|webp)$/i.test(b)) return /mobile/i.test(b) ? '화면 캡처(모바일)' : /desktop|pc/i.test(b) ? '화면 캡처(데스크톱)' : '화면 캡처';
  if (/^browser|browser-/.test(b)) return '화면 점검 도구 결과'; if (/\.(mjs|js)$/i.test(b)) return '자동 시험 스크립트'; if (/test|check/i.test(b) && /\.(json|txt)$/i.test(b)) return '자동 시험 결과';
  if (/^sources\/approvals\//.test(l)) return '고객 회신'; if (/^briefs\//.test(l)) return '요청 양식'; if (/\.html?$/i.test(b)) return /05-dev/.test(l) ? '구현 화면' : '화면 시안';
  if (/\.md$/i.test(b)) return '문서'; return '기록 파일'; };
const PATHISH = /(?:[\w.-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|json|mjs|js|html?|ya?ml|md|txt|css)\b/g;
const plain = (s) => (typeof s !== 'string' ? s : s.replace(/browser-check/gi, '화면 점검 도구').replace(/헤드리스\s*크롬|크롬\s*헤드리스|headless\s*chrome/gi, '자동 브라우저').replace(/\bnode\s+(?=[\w./-]+\.m?js\b)/g, '').replace(PATHISH, (m) => fileWhat(m)).replace(/\bpaxis\b/gi, ''));
const plainDeep = (v, k = '') => (typeof v === 'string' ? (['src', 'href', 'num'].includes(k) ? v : plain(v)) : Array.isArray(v) ? v.map((x) => plainDeep(x, k)) : v && typeof v === 'object' && v.keep ? v : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, plainDeep(x, kk)])) : v);
// 납품 목록의 데이터 파일은 쉬운 이름으로(문서·화면·그림은 파일 이름 그대로), 내부 기록은 목록에서 뺀다(deliver pack과 같은 원칙)
const DATA_KO = [[/^requirements\.yaml$/, '요구사항 목록'], [/^screens\.yaml$/, '화면 목록'], [/^verification\.yaml$/, '검증 기록'], [/\.tokens\.json$/, '디자인 토큰'], [/^exceptions\.yaml$/, '토큰 예외 목록'], [/^components\.yaml$/, '컴포넌트 목록'], [/^compliance\.yaml$/, 'KRDS 적용·검증표'], [/^manifest\.yaml$/, '묶음 지문 목록'], [/\.m?js$/, '자동 시험 스크립트'], [/\.json$/, '자동 점검 결과'], [/\.ya?ml$/, '데이터 파일']];
const INTERNAL_FILE = /^briefs\/|^project\.yaml$|^qa\.yaml$|^(decisions|outputs|change-requests)\.yaml$|^(runs|approvals|sources)\/|^03-design\/(directions?\.yaml|lineage\.yaml|handoff\.md)$|\.sources\.json$|^06-ops\/delivery-\d+\/|^06-ops\/browser-[\w-]+\.json$/;
const fileLabel = (f) => { const p = String(f).replace(/\\/g, '/').split('/'); const b = p.pop(); const dk = DATA_KO.find(([re]) => re.test(b)); if (dk) { const up = p.length ? p[p.length - 1] : ''; return /^review-\d+$/.test(up) && b === 'manifest.yaml' ? `고객 리뷰 ${Number(up.slice(7))}차 지문 목록` : dk[1]; } return b === 'index.html' && p.length ? `${p.pop()}/index.html` : b; };
const USE = [[/^0?1-rfp|^requirements|^screens|^02-planning|^project\.yaml/, '기획·요구사항', '요구사항, 화면 목록, 기능 정의, 구조 검토 기록'], [/^0?3-design|^tokens|^0?4-proposal/, '디자인·고객 검토', '핵심 시안, 토큰·컴포넌트·스타일 가이드, 고객 리뷰와 의견 기록'], [/^0?5-dev|^verification/, '구현·검증', '구현 화면, 자동 검사, 화면 캡처, 요구사항별 검증 기록'], [/^0?6-ops/, '운영·인계', '운영가이드·인수인계서 등 운영 문서']];
export function buildCompletion(ctx) {
  const { D, S } = ctx; const V = ctx.V || []; const RS = reqStates(ctx); const im = imager(ctx);
  const ops = ['operation-guide.md', 'handover.md', 'training-record.md', 'verification-report.md'].map((f) => [f, fs.existsSync(path.join(ctx.dir, '06-ops', f))]);
  const DOC_KO = { 'operation-guide.md': '운영가이드', 'handover.md': '인수인계서', 'training-record.md': '교육 실시 기록', 'verification-report.md': '최종 검증 리포트' };
  const delDir = D.delivery ? path.join(ctx.dir, D.delivery.rel) : null;
  const man = delDir ? ctx.readYaml(path.join(delDir, 'manifest.yaml'), {}) : null;
  const rawCr = ctx.S.changeRequests?.change_requests || [];
  const openCr = (D.cr.items || []).filter((c) => ['보류', '별도 견적', '결정 전'].includes(c.decision));
  const conds = D.stages.filter((x) => x.approval && (x.approval.conditions || []).length);
  const final6 = D.stages.find((x) => x.stage === '06-ops')?.approval;
  const openQ = (S.requirements.questions || []).filter((q) => !q.answer);
  const nA = D.kpis.stages_approved; const live = RS.filter((x) => x.kind !== 'none'); const done = RS.filter((x) => x.kind === 'ok'); const redo = RS.filter((x) => x.kind === 'redo'); const gaps = RS.filter((x) => x.kind === 'gap'); const rest = RS.filter((x) => !['ok', 'redo', 'none'].includes(x.kind));
  const builtWait = RS.filter((x) => x.built);
  const judgment = [
    `기록상 단계 승인은 ${nA}/6입니다. 요구사항 ${live.length}건 중 검증 근거가 확인된 것은 ${done.length}건입니다.${builtWait.length ? ` ${builtWait.length}건은 구현했고 확인이 남았습니다(고객 자료·답을 받은 뒤 확인하는 것 포함).` : ''}`,
    ...redo.map((x) => `다시 확인할 것: ${x.title} — ${x.next.replace(/\.+$/, '')}.`),
    ...(done.length < live.length ? ['단계 승인과 요구사항 검증은 다른 축입니다. 이 기록만으로 전체 완료를 확정하지 않습니다.'] : ['요구사항 전부에 검증 근거가 있습니다.']),
  ];
  ctx.hypotheses ||= hypotheses(ctx);
  const plan = loadPlan(ctx, 'completion'); const warns = []; const warn = (m) => warns.push(m); if (plan) staleCheck(ctx, plan, warn);
  const review = reviewState(plan) !== 'final';
  const passNotes = uniq(V.filter((e) => e.result === 'pass').map((e) => clean(e.note)));
  const limits = uniq(RS.filter((x) => x.kind === 'ok' && x.limit).map((x) => x.limit)); // 근거가 확인된 항목의 한계 문장만(확인한 내용 자체는 넣지 않음)
  const devShots = uniq(V.filter((e) => e.result === 'pass' && IMG.test(e.locator || '')).map((e) => e.locator)).slice(0, 4).map((l) => im.add(l, `실제 구현 ${fileWhat(l)}`)).filter(Boolean);
  const G = checkGroups(ctx, RS);
  const groups = Array.isArray(plan?.groups) && plan.groups.length ? plan.groups.map((g) => ({ kicker: g.kicker || '', title: g.title, text: g.text || '', roles: g.roles || '', refs: [...(g.questions || []), ...(g.reqs || [])] })) : G.map((g) => ({ ...g, roles: '' }));
  // 고객에게 보이지 않기로 한 탈락안(버린 방향·요청 양식에서 숨긴 방향)은 목록에서 뺀다
  const DR = designRecords(ctx); const hideDir = new Set([...hiddenDirections(ctx), ...DR.ds.filter((x) => x.status === 'rejected' || (DR.ch && x.id !== DR.ch.id)).map((x) => x.id)]); if (DR.ch) hideDir.delete(DR.ch.id);
  const shown = (f) => ![...hideDir].some((d) => new RegExp(`\\b${d}\\b`).test(String(f)));
  const files = (man ? (man.items || []).map((x) => [x.file || x.path || x.locator, String(x.sha256 || '').slice(0, 12)]) : ctx.approved.flatMap((a) => (a.artifacts || []).map((x) => [x.locator, String(x.sha256 || '').slice(0, 12)]))).filter(([f]) => shown(f) && !INTERNAL_FILE.test(String(f).replace(/\\/g, '/')));
  const useOf = (f) => USE.find(([re]) => re.test(String(f).replace(/\\/g, '/'))) || null;
  const uses = USE.map(([, name, what]) => ({ name, what, n: files.filter(([f]) => useOf(f)?.[1] === name).length })).filter((x) => x.n);
  const sections = [
    { id: 'judgment', title: '현재 판단', lead: '숫자의 관계를 먼저 적습니다. 문장은 기록에서 계산한 것만 씁니다.', blocks: [
      { callout: judgment },
      { status: { big: `${done.length} / ${live.length}건`, label: '검증 근거가 확인된 요구사항', segs: [{ kind: 'ok', label: '근거 확인', n: done.length }, { kind: 'redo', label: '재검증', n: redo.length }, { kind: 'rest', label: '그 외', n: rest.length }], blocks: [
        ...(done.length ? [{ title: '확인한 것', text: `${done.map((x) => x.title).join(' · ')}.${limits.length ? ` 한계: ${limits.join(' / ')}.` : ''}` }] : []),
        ...(redo.length ? [{ title: '다시 확인할 것', text: redo.map((x) => `${x.title} — ${x.next}`).join('\n') }] : []),
        { title: '승인 기록과 별도로 판단할 것', text: `단계 승인 ${nA}/6은 기록돼 있지만, ${rest.map((x) => x.title).join(' · ') || '나머지 요구사항'}의 완료를 뜻하지는 않습니다.` },
      ] } },
      ...(gaps.length ? [{ alert: { title: '우선 협의할 사항', text: gaps.map((x) => `${x.id} ${x.title} — ${PRI[x.priority] || ''} 요구지만 구현되지 않았습니다. 기록: ${x.next.replace(/\.+$/, '')}. 미구현을 ‘범위 제외’로 바꾸어 표시하지 않고, 구현 방식 또는 승인된 범위 변경을 먼저 확인해야 합니다.`).join('\n') } }] : []),
    ] },
    { id: 'reqs', title: '요구사항별 결과', lead: '요구사항 상태, 검증 결과, 범위 결정, 일정을 구분했습니다. 기능이 없거나 확인하지 못했다는 이유만으로 범위에서 제외하지 않습니다.', blocks: [
      { table: { head: ['번호', '요구사항', '현재 상태', '판단 근거·남은 확인'], rows: RS.map((x) => [{ num: x.id }, x.title, { st: x.built ? 'doing' : DST[x.kind], text: x.tag }, x.next]) } },
      ...(rest.length > 1 ? [{ note: `‘그 외 ${rest.length}건’은 하나의 상태가 아닙니다 — ${uniq(rest.map((x) => x.tag)).join(', ')}. 상태마다 다음 행동이 다릅니다.` }] : []),
    ] },
    { id: 'verify', title: '검증 범위와 한계', blocks: [
      { two: [{ title: '확인한 것', text: passNotes.length ? passNotes.map((t) => dot(brief(t, 90))).join('\n') : '통과한 검증 근거가 없습니다.' }, { title: '확인하지 못한 것', text: [...limits.map(dot), ...RS.filter((x) => x.kind !== 'ok' && x.kind !== 'none').map((x) => `${x.title} — ${x.tag}`)].join('\n') }] },
      ...(devShots.length ? [{ figs: devShots.map((x) => ({ src: x.src, alt: x.alt, caption: `${x.caption} (누르면 원본)` })) }] : []),
      { note: '검증 결과 ‘해당 없음’은 그 요구사항을 범위에서 제외한다는 뜻이 아닙니다.' },
      { p: final6 ? `고객 검수 승인 기록: ${final6.approved_at}. 요구사항별 검증 상태와 별도로 보존합니다.` : '고객 검수: 아직 6단계 승인 전입니다.' },
    ] },
    { id: 'actions', title: '남은 조치', lead: `질문 ${openQ.length}건${openCr.length ? `, 결정이 남은 수정 요청 ${openCr.length}건` : ''}을 다음 행동으로 묶었습니다. 기록에 담당·기한이 없으면 ‘미정’입니다.`, blocks: [
      { groups: groups.map((g) => ({ kicker: g.kicker, title: g.title, text: g.text, src: g.refs.join(' · '), roles: g.roles })) },
      ...(openCr.length ? [{ note: `수정 요청: ${openCr.map((c) => `“${norm(c.text)}” — ${c.decision}(진행 여부 결정 필요)`).join(' / ')}` }] : []),
      ...(ctx.P.deadline ? [{ note: `프로젝트 마감일 ${ctx.P.deadline}을 모든 조치의 기한으로 자동 배정하지 않습니다.` }] : []),
    ] },
    { id: 'delivery', title: '산출물과 인계', lead: man ? `납품 묶음 ${Number(path.basename(delDir).replace(/\D/g, '')) || 1}차 — 파일은 쓰임새로 안내하고, 파일 이름·지문 전체 목록은 부록에 둡니다.` : '이 보고서는 납품 묶음에 함께 담아 전달합니다. 결과물은 단계별 승인 기준으로 쓰임새별로 안내합니다.', blocks: [
      { uses: uses.map((u) => ({ title: u.name, text: `${u.what} — ${u.n}개 파일` })) },
      { table: { head: ['인계 문서', '상태'], rows: ops.map(([f, okk]) => [DOC_KO[f], { st: okk ? 'done' : 'plan', text: okk ? '작성됨' : '작성 전' }]) } },
      { note: '‘파일이 작성됨’과 ‘고객에게 전달·교육·확인됨’은 같은 상태가 아닙니다. 계정·접속 정보는 이 보고서에 넣지 않습니다.' },
    ] },
    { id: 'appendix', title: '상세 근거(부록)', appendix: true, lead: '본문은 판단과 행동을 위한 요약입니다. 원문 기록은 재분류하지 않고 그대로 둡니다.', blocks: [
      { h3: '단계별 승인 기록' }, { table: { head: ['단계', '상태', '승인일'], rows: D.stages.map((x) => [x.label, { st: x.approval ? 'done' : 'plan', text: x.approval ? '승인' : '승인 전' }, { num: x.approval?.approved_at || '-' }]) } },
      ...(conds.length ? [{ list: conds.map((x) => `${x.label} 승인 조건 — ${x.approval.conditions.join(' / ')}`) }] : []),
      { h3: '요구사항 검증 메모 원문' }, { table: { head: ['번호', '요구사항', '중요도', '근거', '메모 원문'], rows: RS.map((x) => [{ num: x.id }, x.title, PRI[x.priority] || '-', uniq(V.filter((e) => e.req === x.id).map((e) => `${EV_KO[e.type] || e.type}(${RES_KO[e.result] || e.result})`)).join(', ') || '-', x.note || '-']) } },
      { h3: '검증·검수 상세' }, { table: { head: ['요구사항', '방법', '결과', '근거'], rows: V.map((e) => [{ num: e.req }, EV_KO[e.type] || e.type, { st: e.result === 'pass' ? 'done' : e.result === 'na' ? 'drop' : e.result === 'unverified' ? 'plan' : 'doing', text: RES_KO[e.result] || e.result }, e.locator ? fileWhat(e.locator) : '-']), empty: '검증 근거가 아직 없습니다.' } },
      { h3: '답을 기다리는 질문' }, { table: { head: ['번호', '질문', '담당', '기한'], rows: openQ.map((q) => [{ num: q.id }, norm(q.text || q.question), { text: '미정', cls: 'dim' }, { text: '미정', cls: 'dim' }]), empty: '답을 기다리는 질문이 없습니다.' } },
      { h3: '납품 파일·지문 전체 목록' }, { table: { head: ['쓰임새', '파일', '지문(앞 12자리)'], rows: files.map(([f, h]) => [useOf(f)?.[1] || '기타', { text: fileLabel(f), keep: true }, { num: h }]) } },
    ] },
  ];
  if (plan) {
    const pseudo = (plan.sections || []).map((x) => ({ id: x.id, planned: true, title: x.lead || '', body: x.body || '', by: x.by || '', refs: x.refs || [] }));
    pseudo.push(...(plan.groups || []).map((g, i) => ({ id: `groups-${i + 1}`, planned: true, title: g.title || '', body: `${g.kicker || ''} ${g.text || ''} ${g.roles || ''}`, refs: [...(g.questions || []), ...(g.reqs || [])] })));
    const recFacts = JSON.stringify({ judgment, RS: RS.map((x) => [x.id, x.title, x.tag, x.next, x.note]), G, openQ, openCr, files, uses, kpis: D.kpis, deadline: ctx.P.deadline || null }); // 계획 groups를 넣기 전의 기록 사실만
    checkPlan(ctx, pseudo, { client: true, factText: recFacts, claims: ctx.claims || [], warn });
    for (const s of sections) { const p = (plan.sections || []).find((x) => x.id === s.id); if (!p) continue; if (p.lead) s.lead = String(p.lead); if (p.body) s.blocks.splice(1, 0, { human: String(p.body), by: p.by || '담당자 설명' }); }
  }
  for (const s of sections) for (const b of s.blocks) { if (b.table) b.table.rows = b.table.rows.map((r) => r.map((c) => (typeof c === 'string' ? clean(c) : c))); if (b.callout) b.callout = b.callout.map(clean); }
  for (const s of sections) s.blocks = plainDeep(s.blocks); // 고객 제출용: 경로·도구 이름을 쉬운 말로
  const sources = { requirements: 'requirements.yaml', verification: 'verification.yaml', delivery: man ? path.relative(ctx.dir, path.join(delDir, 'manifest.yaml')).replace(/\\/g, '/') : null, approvals: ctx.approved.map((a) => ({ stage: a.stage, approved_at: a.approved_at, artifacts: (a.artifacts || []).map((x) => ({ locator: x.locator, sha256: x.sha256 })) })), plan: plan ? { file: plan.file, sha256: plan.sha256, edited_by: plan.edited_by || null, reviewed_by: plan.reviewed_by || null } : null, review: review ? 'review' : 'final', warnings: warns };
  const planDraft = () => ({ kind: 'completion', ...REPORTS(ctx, 'completion'), based_on: draftPlan(ctx, 'completion', [], ['requirements.yaml', 'verification.yaml', 'change-requests.yaml']).based_on, drafted_by: 'paxis', edited_by: null, reviewed_by: null, sections: sections.filter((s) => !s.appendix).map((s) => ({ id: s.id, lead: s.lead || undefined, body: undefined })), groups: G.map((g) => ({ kicker: g.kicker, title: g.title, text: g.text, questions: g.refs.filter((r) => /^Q-/.test(r)), reqs: g.refs.filter((r) => /^REQ-/.test(r)), roles: undefined })) });
  const NSd = nameScrub(ctx); const scrubbedSections = NSd.deep(sections); sections.splice(0, sections.length, ...scrubbedSections);
  return { names: NSd.names, doc: { kicker: '완료 보고서', title: `${D.project.name}\n완료 확인과 남은 조치`, sub: '구축 결과, 확인 범위와 후속 조치를 기록에서 정리했습니다.', meta: [['고객', D.project.client], ['기간', `${D.period.from || '-'} ~ ${D.period.to || '-'}`], ['기준일', ctx.today]], review, sections, foot: `${D.project.name} · 완료 보고서${review ? ' · 검토본' : ''}`, images: im.images }, sources, warnings: warns, planDraft };
}
