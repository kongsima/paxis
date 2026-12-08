// 과정 발표 정리본(2026-12-04 담당자 승인 — C:/P.AXIS/docs/process-deck-redesign.md)
// 「어떻게 결정됐고, 어떻게 만들었고, 어떤 규칙을 따랐고, 어떻게 시키면 되나」를 단계(기획·디자인·개발)마다 Claude가 정제해 쓴 글.
// 도구는 쓰지 않고 검사만 한다: 출처 없는 문장·없는 출처·원문 그대로 붙인 문장·확정 버전과 맞지 않는(낡은) 정리본·고객용 누설을 막는다.
// 파일: <프로젝트>/process/digest-<stage_plan|stage_design|stage_dev>.yaml
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';
import { STAGE_KINDS, STAGE_ORDER, currentConfirmed, listVersions, readConfirmations, readYaml, versionsDir } from './core.mjs';

export const DIGEST_SPEC = 'process-digest-1';
export const digestFile = (dir, stage) => path.join(dir, 'process', `digest-${stage}.yaml`);
const LIM = { summary: 120, title: 70, text: 200, item: 160 };
const RAW_WINDOW = 40; // 이만큼 이어진 글이 출처 원문에 그대로 있으면 「정제하지 않음」
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const arr = (x) => [].concat(x ?? []).filter((v) => v !== null && v !== undefined && v !== '');

// 단계마다 정리본이 기준으로 삼을 버전: 확정된 것(없으면 마지막)
export function digestTargets(dir) {
  const vs = listVersions(dir);
  return STAGE_ORDER.map((stage) => {
    const ks = vs.filter((m) => m.kind === stage).sort((a, b) => a.n - b.n); if (!ks.length) return null;
    const cur = currentConfirmed(dir, stage); const m = (cur && ks.find((x) => x.id === cur.version)) || ks[ks.length - 1];
    return { stage, label: STAGE_KINDS[stage], version: m, confirm: cur && cur.version === m.id ? cur : null, all: ks };
  }).filter(Boolean);
}

// 출처 풀기: 버전 번호 · 확정 기록 번호 · 「버전:파일 경로」 · 프로젝트 안 파일 경로
export function resolveFrom(dir, ref, cards = null) {
  const r = norm(ref); if (!r) return null;
  // 카드 출처(2026-12-07 보고서 정리 설계안 2차 — Codex F2): 정리본을 만들 때 찍어 둔 그 단계 카드(sources.cards)에서만 푼다
  if (/^card:/.test(r)) { const c = (cards || []).find((x) => `card:${x.id}` === r); return c ? { kind: 'card', ref: r, text: `${c.title || ''}\n${c.text || ''}` } : null; }
  const vs = listVersions(dir);
  const ver = vs.find((m) => m.id === r); if (ver) return { kind: 'version', ref: r, text: YAML.stringify({ note: ver.note, line: ver.line, run: ver.run || null }) };
  if (/^CF-/.test(r)) { const c = readConfirmations(dir).find((x) => x.id === r); return c ? { kind: 'confirm', ref: r, text: '' } : null; }
  const m = r.match(/^(stage_[a-z]+-v\d+):(.+)$/);
  if (m) { const v = vs.find((x) => x.id === m[1]); if (!v) return null; const f = (v.files || []).find((x) => x.path === m[2] || x.path.endsWith(`/${m[2]}`)); if (!f) return null;
    const abs = path.join(versionsDir(dir), v.id, 'files', f.stored); return { kind: 'file', ref: r, abs, text: /\.(md|ya?ml|json|txt|html?)$/i.test(f.path) ? safeRead(abs) : '' }; }
  const abs = path.resolve(dir, r); if (!abs.startsWith(path.resolve(dir)) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
  return { kind: 'file', ref: r, abs, text: /\.(md|ya?ml|json|txt|html?)$/i.test(r) ? safeRead(abs) : '' };
}
const safeRead = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

// 정리본 안의 글 항목을 모두 훑음: { at, text, from[], max }
function items(d) {
  const out = []; const it = (at, x, max = LIM.item, needFrom = true) => { if (x === undefined || x === null) return; const o = typeof x === 'object' && !Array.isArray(x) ? x : { text: x }; out.push({ at, text: norm(o.text), from: arr(o.from), max, needFrom }); };
  it('summary', d.summary, LIM.summary);
  it('result.title', { text: d.result?.title, from: d.result?.from }, LIM.title); it('result.body', { text: d.result?.body, from: d.result?.from }, LIM.text);
  it('decided.title', { text: d.decided?.title, from: arr(d.decided?.why).flatMap((w) => arr(w?.from)) }, LIM.title);
  arr(d.decided?.why).forEach((w, i) => it(`decided.why[${i}]`, w));
  arr(d.decided?.candidates).forEach((c, i) => it(`decided.candidates[${i}]`, { text: [c.label, c.text].filter(Boolean).join(' — '), from: c.from }, LIM.text));
  if (d.decided?.feedback) it('decided.feedback', d.decided.feedback);
  it('made.title', { text: d.made?.title, from: arr(d.made?.steps).flatMap((w) => arr(w?.from)) }, LIM.title);
  arr(d.made?.steps).forEach((s, i) => it(`made.steps[${i}]`, { text: [s.label, s.text].filter(Boolean).join(' — '), from: s.from }));
  it('rules.title', { text: d.rules?.title, from: [...arr(d.rules?.keep), ...arr(d.rules?.avoid)].flatMap((w) => arr(w?.from)) }, LIM.title);
  arr(d.rules?.keep).forEach((s, i) => it(`rules.keep[${i}]`, s)); arr(d.rules?.avoid).forEach((s, i) => it(`rules.avoid[${i}]`, s));
  arr(d.next).forEach((s, i) => it(`next[${i}]`, s)); // 남은 일(Codex F6) — 문서·발표 끝과 앞장 「한눈에 보기」가 함께 씀
  const P = d.prompt || {}; const pf = arr(P.from);
  for (const k of ['title', 'purpose', 'audience', 'impression', 'start']) if (P[k]) it(`prompt.${k}`, { text: P[k], from: pf }, k === 'title' ? LIM.title : LIM.text);
  for (const k of ['keep', 'avoid', 'check']) arr(P[k]).forEach((s, i) => it(`prompt.${k}[${i}]`, { text: typeof s === 'object' ? s.text : s, from: pf }));
  return out;
}

// 검사: 오류 목록(빈 목록이면 통과). client=true면 고객용 누설도 본다(scrub: { hit(s) })
export function checkDigest(dir, t, d, { scrub = null } = {}) {
  const E = []; const err = (m) => E.push(m);
  if (!d || typeof d !== 'object') return [`${t.label} 정리본이 비었습니다.`];
  if (d.stage !== t.stage) err(`stage가 ${t.stage}가 아닙니다.`);
  if (d.version !== t.version.id || d.sha256 !== t.version.sha256) err(`낡은 정리본 — 기준 버전이 ${t.version.id}(${String(t.version.sha256).slice(0, 12)})로 바뀌었습니다. 새 버전 기록으로 다시 정리하세요.`);
  if (!norm(d.summary?.text ?? d.summary)) err('summary(한 줄 요약)가 없습니다.');
  if (!norm(d.result?.title)) err('result.title(무엇이 확정됐나)이 없습니다.');
  if (!norm(d.decided?.title) || !arr(d.decided?.why).length) err('decided(어떻게 결정됐나)의 title·why가 없습니다.');
  if (!norm(d.made?.title) || arr(d.made?.steps).length < 2) err('made(어떻게 만들었나)는 title과 단계 둘 이상이 필요합니다.');
  if (!arr(d.rules?.keep).length || !arr(d.rules?.avoid).length) err('rules(어떤 규칙)는 keep·avoid가 하나 이상 필요합니다.');
  if (!norm(d.prompt?.purpose) || !arr(d.prompt?.keep).length || !arr(d.prompt?.from).length) err('prompt(프롬프트 카드)는 purpose·keep·from이 필요합니다.');
  // 모르는 칸: YAML 한 줄 표기 { text: 가, 나 }에서 쉼표가 값을 끊으면 「나」가 칸 이름이 된다(12-04 클베 정리본) — 글이 잘린 채 통과하지 않게
  const OK = new Set(['text', 'from', 'label', 'shot', 'chosen']); const walkK = (at, o) => { if (o && typeof o === 'object' && !Array.isArray(o)) { const bad = Object.keys(o).filter((k) => !OK.has(k)); if (bad.length) err(`${at}: 모르는 칸 ${bad.join(', ')} — 글 안의 쉼표·콜론 때문에 잘렸을 수 있습니다(값을 따옴표로 감싸세요).`); } };
  walkK('summary', d.summary); if (d.decided?.feedback) walkK('decided.feedback', d.decided.feedback);
  for (const [at, xs] of [['decided.why', d.decided?.why], ['decided.candidates', d.decided?.candidates], ['made.steps', d.made?.steps], ['rules.keep', d.rules?.keep], ['rules.avoid', d.rules?.avoid]]) arr(xs).forEach((o, i) => walkK(`${at}[${i}]`, o));
  for (const k of ['keep', 'avoid', 'check']) arr(d.prompt?.[k]).forEach((s, i) => { if (s && typeof s === 'object') err(`prompt.${k}[${i}]: 글 한 줄이어야 합니다 — 쉼표·콜론이 있으면 따옴표로 감싸세요.`); });
  if (arr(d.next).length > 3) err('next(남은 일)는 3개까지입니다.');
  arr(d.next).forEach((o, i) => walkK(`next[${i}]`, o));
  const cards = arr(d.sources?.cards); for (const c of cards) if (c && c.sha256 && c.sha256 !== cardSha(c)) err(`sources.cards의 ${c.id} 내용이 찍어 둔 지문과 다릅니다 — 카드 값을 손으로 고치지 말고 pt digest init --force로 다시 받으세요.`);
  const cache = new Map(); const res = (r) => { if (!cache.has(r)) cache.set(r, resolveFrom(dir, r, cards)); return cache.get(r); };
  for (const x of items(d)) {
    if (!x.text) continue;
    if (x.text.length > x.max) err(`${x.at}: ${x.text.length}자 — ${x.max}자 이하로 정제하세요.`);
    if (x.needFrom && !x.from.length) err(`${x.at}: 출처(from)가 없습니다 — 「${x.text.slice(0, 30)}…」`);
    for (const r of x.from) {
      const s = res(r); if (!s) { err(`${x.at}: 없는 출처 ${r}`); continue; }
      if (x.text.length >= RAW_WINDOW && s.text) { const flat = norm(s.text); for (let i = 0; i + RAW_WINDOW <= x.text.length; i += 10) { if (flat.includes(x.text.slice(i, i + RAW_WINDOW))) { err(`${x.at}: 출처 ${r}의 원문을 그대로 붙였습니다 — 뜻을 정리해 다시 쓰세요.`); break; } } }
    }
    // 숫자·날짜는 출처 글에 있어야 함(Codex F7) — 출처가 카드·글 파일이고 그 글에 같은 숫자가 없으면 지어낸 것으로 봄
    { const got = x.from.map((r) => res(r)).filter((z) => z && (z.kind === 'card' || z.kind === 'file') && z.text); if (got.length) { const have = numbersIn(got.map((z) => z.text).join('\n'));
      for (const n of numbersIn(x.text)) if (!have.has(n)) { err(`${x.at}: 숫자 「${n}」이(가) 출처 글에 없습니다 — 자료에 있는 숫자만 씁니다.`); break; } } }
    if (INTERNAL_ID_RE.test(x.text)) err(`${x.at}: 내부 기록 번호(INS-·DEC-·stage_… 같은 것)는 글에 쓰지 않습니다 — 출처는 from 칸에만 적습니다.`);
    if (scrub && scrub.hit(x.text)) err(`${x.at}: 고객용에 내부 정보(이름·비밀·내부 용어)가 있습니다 — 「${x.text.slice(0, 30)}…」`);
  }
  for (const k of ['result', 'decided']) { const shots = k === 'result' ? arr(d.result?.shot) : arr(d.decided?.candidates).map((c) => c.shot).filter(Boolean); for (const sh of shots) { const s = res(sh); if (!s || !s.abs || !/\.(png|jpe?g|webp)$/i.test(s.abs)) err(`${k}: 그림 ${sh}이(가) 없거나 그림 파일이 아닙니다.`); } }
  return E;
}

// 카드 지문 — 뼈대가 찍고 검사가 대조(손으로 고친 카드 값이 출처 행세를 하지 않게)
export const cardSha = (c) => crypto.createHash('sha256').update(`${c.id}\n${c.title || ''}\n${c.text || ''}`).digest('hex').slice(0, 16);
const INTERNAL_ID_RE = /\b(?:INS|DEC|CR|APV|RUN|REQ|CF)-[0-9A-Za-z]|\bstage_(?:plan|design|dev)\b|\bsha256\b/;
// 두 자리 이상 숫자(날짜·금액·개수) — 「1차」「3개」 같은 한 자리 숫자는 보지 않음
const numbersIn = (t) => new Set((String(t || '').match(/\d[\d,.]*\d/g) || []).map((n) => n.replace(/,/g, '')));

// ── 문체(쉬운 표준어 보고 문체 — templates/doc/writing-style.md): 막지 않고 알림만(Codex F8). 길이 상한·출처·누설·내부 번호는 위 검사가 오류로 막음
export const PLAIN_SWAP = [['함에 있어', '할 때'], ['제고', '높임'], ['고도화', '더 낫게 만듦'], ['니즈', '바람'], ['인터랙션', '반응·움직임'], ['프로세스', '과정'], ['솔루션', '해결 방법'], ['활용하여', '써서'], ['기반으로', '바탕으로'], ['최적화', '알맞게 맞춤'], ['레퍼런스', '참고 사례'], ['이슈', '문제'], ['피드백', '의견'], ['진행하였', '했'], ['하였습니다', '했습니다'], ['상기', '위'], ['익일', '다음 날'], ['금번', '이번']];
const SENT_MAX = 60; const ENDS = { formal: /(습니다|입니다|합니다|됩니다)[.!?]?$/, polite: /(어요|아요|해요|예요|이에요|지요|죠)[.!?]?$/, plain: /(한다|이다|된다|었다|았다|했다)[.!?]?$/ };
export function digestStyleNotes(d) {
  const N = []; const ends = new Set();
  for (const x of items(d || {})) { if (!x.text || /\.title$/.test(x.at)) continue;
    for (const sent of x.text.split(/(?<=[.!?])\s+/)) { const t = sent.trim(); if (t.length > SENT_MAX) N.push(`${x.at}: 문장이 ${t.length}자 — ${SENT_MAX}자 안쪽으로 나누면 읽기 쉽습니다(「${t.slice(0, 24)}…」).`);
      for (const [k, v] of Object.entries(ENDS)) if (v.test(t)) ends.add(k); }
    for (const [w, to] of PLAIN_SWAP) if (x.text.includes(w)) N.push(`${x.at}: 「${w}」 → 「${to}」처럼 쉬운 말로.`); }
  if (ends.size > 1) N.push(`끝맺음이 섞였습니다(${[...ends].map((k) => ({ formal: '~습니다', polite: '~해요', plain: '~한다' }[k])).join('·')}) — 서술문은 「~습니다」로 맞춥니다.`);
  return [...new Set(N)];
}

// 발표에 쓰려고 읽기: 단계마다 { t, d, errors } — 없으면 d=null
export function loadDigests(dir, { scrub = null } = {}) {
  return digestTargets(dir).map((t) => { const f = digestFile(dir, t.stage); if (!fs.existsSync(f)) return { t, d: null, errors: [`정리본이 없습니다: process/digest-${t.stage}.yaml`] };
    let d = null; try { d = readYaml(f, null); } catch (e) { return { t, d: null, errors: [`정리본을 읽지 못했습니다: ${e.message}`] }; }
    return { t, d, errors: checkDigest(dir, t, d, { scrub }) }; });
}
export const shotPath = (dir, ref) => { const s = resolveFrom(dir, ref); return s && s.abs ? s.abs : null; };

// 뼈대: 기준 버전·지문을 채우고, 쓸 수 있는 출처 목록을 주석 대신 sources 칸으로(Claude가 읽고 정리). 이미 있으면 덮지 않음
export function digestSkeleton(dir, t, cards = []) {
  const v = t.version; const apl = arr(v.applied).filter((x) => x && x.feedback);
  const sources = {
    version: v.id, confirm: t.confirm ? t.confirm.id : null, confirmed_by: t.confirm ? t.confirm.by : null, confirmed_at: t.confirm ? String(t.confirm.at || '').slice(0, 10) : null,
    note: v.note || null, line: v.line || null, based_on: v.based_on || null, other_versions: t.all.filter((m) => m.id !== v.id).map((m) => `${m.id} — ${m.note || m.line || ''}`),
    files: arr(v.files).map((f) => `${v.id}:${f.path}`), feedback: apl.map((x) => `${x.feedback} — ${x.status}${x.note ? `: ${x.note}` : ''}`),
    // 그 단계 보드 카드의 지금 값(보고서 요청에 실려 온 것 — Codex F2): 출처는 card:<id>, 지문은 검사가 대조
    cards: arr(cards).filter((c) => c && c.id && (!c.stage || c.stage === t.stage)).map((c) => ({ id: String(c.id), title: String(c.title || ''), text: String(c.text || ''), col: String(c.col_name || ''), sha256: cardSha(c) })),
    run: v.run ? { skill: v.run.skill || null, picked: v.run.picked || null, rounds: arr(v.run.rounds).map((r) => ({ n: r.n, scores: r.scores || null, fixes: r.fixes ?? null })), lint: v.run.lint ? { before: v.run.lint.before || null, after: v.run.lint.after || null } : null, refs: arr(v.run.refs) } : null,
  };
  const E = (x) => ({ text: '', from: [x] });
  return { spec: DIGEST_SPEC, stage: t.stage, version: v.id, sha256: v.sha256, written_by: 'Claude',
    summary: E(v.id),
    result: { title: '', body: '', shot: null, from: [v.id] },
    decided: { title: '', candidates: [], why: [E(t.confirm ? t.confirm.id : v.id)], feedback: null },
    made: { title: '', steps: [{ label: '', text: '', from: [v.id] }, { label: '', text: '', from: [v.id] }] },
    rules: { title: '', keep: [E(v.id)], avoid: [E(v.id)] },
    next: [],
    prompt: { title: '', purpose: '', audience: '', impression: '', start: '', keep: [], avoid: [], check: [], from: [v.id] },
    sources };
}
export const DIGEST_HEAD = '# 과정 발표 정리본(process-digest-1) — Claude가 sources를 읽고 정제해 쓴다. 문장마다 from(출처: 버전 번호·CF-…·「버전:파일 경로」·프로젝트 파일)을 단다.\n# 원문을 그대로 붙이지 않는다(40자 이상 같으면 검사가 막음). 버전·지문이 바뀌면 낡은 정리본으로 막힌다 — node PAXIS pt digest check';
