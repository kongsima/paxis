// P.AXIS 도구 모듈 「cmd/prompt」 — 「각자 만들고 함께 다듬기」 구축 5단계(2026-12-01, 설계 C:/P.AXIS/docs/paxis-make-together.md 3절 「초안은 도구가 만든다」·5절, 계약 C9).
//  · paxis prompt draft <작업 폴더> [--force]: /design 「내 작업」 모드(skills/design/references/mine.md)의 작업 기록 — S1 질문 답(s1-answers.yaml)·해석(interpretation.md)·
//    디자인파트장 기준(design-criteria.md)·제작 지시서(order.md)·브랜드 필수(brand-core.md)·참고 조사(refs.yaml)·고른 시안(start.md) — 에서 제작 프롬프트 prompt.yaml 초안을 쓴다.
//    출발점(based_on.plan)은 지금 확정 기획. 첫 줄에 「# paxis: 초안」 표시를 달아 만든 사람이 확인·고친 뒤 그 줄을 지워야 paxis submit이 받는다(사람이 고를 의도를 도구가 대신 확정하지 않음).
//  · paxis prompt draft <작업 폴더> --queue <대기열 키>: ③ 작업 PC 대기열 절차(basic-production — make-together 5부터 대기열 버전도 prompt.yaml을 냄).
//    출발점은 접수 때 고정한 기획(pin.plan)·기준 묶음(pin.bundle), 지킬 것에 대기열 정리본 keep을 더하고, 초안 표시 없이 쓴다(맡긴 일의 결과 — 의견·수정 프롬프트의 바탕).
//  읽는 파일은 작업 폴더·그 design/·한 단계 위(요청 폴더)·그 design/에서 찾는다. 내 PC 경로·비밀처럼 보이는 줄은 넣지 않고, 다 쓴 뒤 계약 C9 검사(promptYamlCheck)를 돌려 남은 문제를 알린다.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { EXIT, currentConfirmed, fail, info, latestBundle, latestHandoff, now, promptCheck, readVersion, readYaml, redactDeep, versionsDir, writeYaml } from '../lib/core.mjs';
import { CONFIDENTIAL_NAMES, PROMPT_DRAFT_MARK, isPromptPlaceholder, promptYamlCheck, queueAll, scenePathLines } from '../lib/shared.mjs';

const USAGE = '사용법: prompt draft <작업 폴더> [--stage plan|design|dev] [--queue <대기열 키>] [--force] [--project 프로젝트 폴더]\n  --stage plan: 작업물 plan.json(요약·화면·장면)에서 기획 초안 · --stage dev: 지금 디자인 인계(based_on.handoff)·맨 위 HTML·dev/run.json에서 개발 초안(make-together 6)\n  작업 기록(s1-answers.yaml·interpretation.md·design-criteria.md·order.md·brand-core.md·refs.yaml·start.md)에서 제작 프롬프트(prompt.yaml) 초안을 씁니다.';
const LOCAL_RE = /(?:(?<![A-Za-z0-9])[A-Za-z]:[\\/]|\\\\[A-Za-z0-9_.$-]+\\|file:\/\/|(?<![\w.])~[\\/])/;
const BRANCH_KO = { same: '같은 카테고리', new: '전혀 새로운 카테고리', similar: '레이아웃·컨셉 비슷' };
const ORIGIN_KO = { flow: '콘텐츠 흐름', reference: '참고 질서', scene: '사용자 장면' };
const cut = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// REV-build-5 F3: 모든 문자열 칸(작업 기록·참고 title·url·branch·region·apply·대기열 label·화면 이름…)이 같은 정리를 거친다 — 계약 C9 검사(promptYamlCheck)와 같은 규칙:
//  비밀처럼 보이는 값(redactDeep) · 받지 않는 지시(promptCheck — 명령·비밀 낱말·권한·다른 프로젝트·내 PC 경로) · 대외비 이름(CONFIDENTIAL_NAMES) · 고객 원문 인용(sources/source.txt에 그대로 있는 40자 넘는 문장) + 내 PC 경로.
//  걸리는 문자열은 통째로 뺀다(일부만 지우면 문장이 뜻을 잃음). 다 만든 뒤 C9 검사가 실패하면 파일을 쓰지 않는다(promptCmd)
const cleaner = (dir) => {
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim(); let src = ''; try { const f = dir ? path.join(dir, 'sources', 'source.txt') : ''; if (f && fs.existsSync(f)) src = norm(fs.readFileSync(f, 'utf8')); } catch { src = ''; }
  return (s) => { const t = String(s ?? ''); if (!t.trim()) return '';
    if (LOCAL_RE.test(t)) return ''; const h = []; redactDeep(t, h); if (h.length) return '';
    if (!promptCheck({ change: [t] }).ok) return '';
    const low = t.toLowerCase(); if (CONFIDENTIAL_NAMES.some((n) => n && low.includes(String(n).toLowerCase()))) return '';
    if (src && t.split(/[.!?。\n]+/).map(norm).some((x) => x.length >= 40 && src.includes(x))) return '';
    return t; };
};
let clean = cleaner('');

// 작업 기록 찾기 — 작업 폴더·design/·요청 폴더(한 단계 위)·그 design/
function finder(src) {
  const roots = [src, path.join(src, 'design'), path.dirname(src), path.join(path.dirname(src), 'design')];
  return (name) => { for (const r of roots) { const f = path.join(r, name); try { if (fs.statSync(f).isFile()) return f; } catch { /* 다음 */ } } return null; };
}
const readText = (f) => { try { return f ? fs.readFileSync(f, 'utf8') : ''; } catch { return ''; } };
// 라벨 붙은 값 — 같은 라벨이 여러 곳이면 처음 것. make-together 7(리허설 R2): 디자인파트장 산출물의 실제 형식을 모두 읽는다
//  · 「라벨: 값」(목록 머리표 허용) · 「**라벨(…)** — 값」·「**라벨**: 값」·「**라벨(…)** 값」(굵은 머리) · 「라벨 — 값」
//  · 값 없는 머리(「**라벨**」 한 줄·「## 라벨」) → 다음 줄들(빈 줄·다음 머리 전까지)의 첫 글 또는 목록 앞 두 줄
//  라벨은 괄호 설명을 뗀 이름으로도 맞춰 본다(「전달할 인상(눈으로 확인할 수 있게)」 → 「전달할 인상」)
const stripMd = (s) => String(s ?? '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
function headOf(line) {
  const l = String(line); let m;
  if ((m = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(l))) return { label: stripMd(m[1]).replace(/[:：]$/, ''), value: '', block: true };
  const t = l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '');
  if ((m = /^\*\*(.{1,60}?)\*\*\s*(?:[:：]|[—–]|-(?=\s))?\s*(.*)$/.exec(t))) { const label = stripMd(m[1]).replace(/[:：]$/, ''); const value = stripMd(m[2]); return { label, value, block: !value }; }
  const u = stripMd(t);
  if ((m = /^([^:：—–]{1,30})[:：]\s*(.+)$/.exec(u))) return { label: m[1].trim(), value: m[2], block: false };
  if ((m = /^([^:：—–]{1,30}?)\s+[—–]\s+(.+)$/.exec(u))) return { label: m[1].trim(), value: m[2], block: false };
  return null;
}
function field(md, re) {
  const lines = String(md).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const h = headOf(lines[i]); if (!h) continue; const bare = h.label.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim();
    if (!re.test(h.label) && !re.test(bare)) continue;
    if (!h.block) return clean(cut(h.value, 300));
    // 값 없는 머리: 다음 줄들 — 목록이면 앞 두 항목을 「 / 」로, 아니면 첫 글 줄
    const body = []; for (let j = i + 1; j < lines.length; j++) { const s = lines[j]; if (!s.trim()) { if (body.length) break; continue; } if (/^\s{0,3}#{1,6}\s/.test(s) || /^\s*\*\*[^*]+\*\*\s*(?:[:：—–-]|$)/.test(s)) break; body.push(s); }
    const items = body.map((s) => /^\s*(?:[-*]|\d+[.)])\s+(.+)$/.exec(s)).filter(Boolean).map((mm) => stripMd(mm[1]));
    const v = items.length ? items.slice(0, 2).join(' / ') : stripMd(body[0] || '');
    if (v) return clean(cut(v, 300));
  }
  return '';
}
const bullets = (md) => String(md).split(/\r?\n/).map((l) => /^\s*(?:[-*]|\d+[.)])\s+(.+)$/.exec(l)).filter(Boolean).map((m) => clean(cut(m[1], 300))).filter(Boolean);
// 제작 지시서에서 「지킬 것」이 될 만한 줄 — 값(px·색 값·단)·글꼴·강조색 규칙
const KEEP_RE = /(\d+\s*px|#[0-9a-f]{3,6}\b|\d+\s*단|pretendard|글꼴|강조색|색은|한 곳|여백|굵기|행간|줄 간격)/i;

// make-together 6(5단계 넘김 — 기획·개발의 prompt draft): 기획은 작업물 plan.json, 개발은 지금 인계 manifest를 출발점으로 초안. 사람이 확인·고친 뒤 초안 표시를 지운다(디자인과 같음)
export function stageDraftBuild(dir, src, stage) {
  const find = finder(src); const used = [];
  if (stage === 'plan') {
    const f = find('plan.json'); let c = null; if (f) { used.push(path.relative(src, f).replace(/\\/g, '/') || 'plan.json'); try { c = JSON.parse(readText(f)); } catch { c = null; } }
    if (!c || typeof c !== 'object') return { error: '작업물 plan.json(요약·장면·화면 — 팀데스크 기획 「만들기」와 같은 형식)을 먼저 만들어 주세요.' };
    const screens = [].concat(c.screens || []).filter((x) => x && x.id); const scenes = [].concat(c.scenes || []).filter((x) => x && typeof x === 'object');
    const concept = clean(cut(c.summary, 300));
    const keep = [...(screens.length ? [`화면 번호 ${screens.map((x) => x.id).join('·')}는 디자인·개발이 그대로 쓴다(바꾸면 다음 단계가 다시 만듦)`] : []), ...(scenes.some((s) => scenePathLines(s).length) ? ['사용자 흐름의 진입·성공·오류·복귀 경로는 그대로 둔다(바꾸면 디자인이 화면을 다시 만듦)'] : []), ...[].concat(c.assumptions || []).slice(0, 4).map((x) => clean(cut(`가정 유지: ${x}`, 300)))].filter(Boolean).slice(0, 12);
    const lines = ['자료를 바탕으로 이 사이트의 스토리보드(장면)와 화면설계서(화면)를 만든다.', concept ? `한 줄 요약: ${concept}` : '', ...(scenes.length ? ['', '장면:', ...scenes.slice(0, 12).flatMap((s) => [`- ${s.no ?? ''} ${clean(cut(s.title, 80))}${s.screen ? ` (${s.screen})` : ''}${s.goal ? ` — ${clean(cut(s.goal, 120))}` : ''}`, ...scenePathLines(s, 4).map((l) => `   · ${clean(l)}`)])] : []), ...(screens.length ? ['', '화면:', ...screens.slice(0, 20).map((s) => `- ${s.id} ${clean(cut(s.name, 60))}${s.purpose ? `: ${clean(cut(s.purpose, 160))}` : ''}`)] : []), '', '공통: 자료에 없는 사실·수치·고객사 이름은 지어내지 않고 가정으로 표시한다.'].filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''));
    const py = { prompt: 1, stage: 'plan', based_on: { from: null }, intent: { concept: concept || '(무엇을 노렸나 — 한 문장으로 적어 주세요)' }, keep: keep.length ? keep : ['(수정할 때 지킬 것 — 화면 번호·핵심 흐름처럼 구체적으로 적어 주세요)'], text: lines.join('\n').slice(0, 8000) };
    return { py, used, ask: [...(!concept ? ['intent.concept(무엇을 노렸나)를 찾지 못했습니다 — plan.json summary를 쓰거나 직접 적어 주세요'] : [])], check: promptYamlCheck(dir, py, { draft: true }) };
  }
  const h = latestHandoff(dir); if (!h) return { error: '디자인 인계(handoffs/H-…)가 없습니다 — 디자인이 확정된 뒤 개발을 시작합니다.' };
  let screens = []; try { screens = fs.readdirSync(src).filter((n) => /\.html?$/i.test(n)).map((n) => n.replace(/\.html?$/i, '')); } catch { screens = []; }
  let rj = {}; { const f = find(path.join('dev', 'run.json')) || find('run.json'); if (f) { used.push(path.relative(src, f).replace(/\\/g, '/')); try { rj = JSON.parse(readText(f)) || {}; } catch { rj = {}; } } }
  const how = clean(cut(rj.why || rj.method || '', 300));
  const py = { prompt: 1, stage: 'dev', based_on: { handoff: { id: h.id, sha256: h.sha256 }, from: null }, intent: { concept: `디자인 인계 ${h.id}(${h.design_version})의 확정 시안을 그대로 재현한다` },
    keep: ['색·간격·글꼴은 tokens.css 변수만 쓴다', '확정 시안의 data-part 이름을 같은 부품에 그대로 단다', '장면표 밖의 연출 값은 정하지 않는다'], text: [`디자인 인계 ${h.id}(디자인 ${h.design_version})를 기준으로 화면(${screens.length ? screens.join(', ') : '화면 번호'})을 구현한다.`, how ? `만드는 길: ${how}` : '', '검사: dev fidelity·디자인 토큰 검사·design lint(post)·모션이 있으면 motion check — 결과는 dev/checks.json(같은 인계 기준).'].filter(Boolean).join('\n') };
  return { py, used, ask: ['intent.concept(무엇을 노렸나 — 이번 구현에서 더한 동작·연결)을 직접 적어 주세요'], check: promptYamlCheck(dir, py, { draft: true }) };
}

// ③ 대기열 항목의 기반 버전(pin.base — 이어 적용이면 도구가 바꾼 기반)이 디자인 버전이고 그 버전에 제작 프롬프트가 있으면 { m, py }
export function queueBasePrompt(dir, q) {
  const id = (q && q.pin && q.pin.base) || (q && q.base) || null; if (!id) return null;
  const m = readVersion(dir, String(id)); if (!m || m.kind !== 'stage_design') return null;
  const f = (m.files || []).find((x) => x.path === 'prompt.yaml' || x.path.endsWith('/prompt.yaml')); if (!f) return null;
  let py = null; try { py = readYaml(path.join(versionsDir(dir), m.id, 'files', f.stored), null); } catch { py = null; }
  return py && typeof py === 'object' && py.intent ? { m, py } : null;
}

export function promptDraftBuild(dir, src, { queue = null } = {}) {
  clean = cleaner(dir); // REV-build-5 F3: 이 프로젝트의 고객 원문(sources/source.txt)까지 보는 정리
  const find = finder(src);
  let plan = null; let bundle = null; let q = null;
  // 보드 카드 묶음(2026-12-07) — 대기열 항목의 cards를 같은 정리 규칙으로 걸러 prompt.yaml cards에 남김(정리에 걸린 글은 비우고 제목만)
  const qCards = () => (q && Array.isArray(q.cards) && q.cards.length ? { cards: q.cards.slice(0, 60).map((c) => ({ id: String(c.id), col_name: clean(String(c.col_name || '')), title: clean(cut(c.title, 80)) || '카드', type: String(c.type || 'note'), text: clean(String(c.text || '').slice(0, 4000)), ...(c.by ? { by: cut(c.by, 40) } : {}) })) } : {});
  if (queue) {
    q = queueAll(dir).find((x) => x && x.id === queue) || null;
    if (!q) return { error: `대기열에 없습니다: ${queue}` };
    if (!String(q.job || '').startsWith('stage_design')) return { error: `디자인 대기열 작업이 아닙니다(${q.job}) — 제작 프롬프트는 디자인 작업만 씁니다.` };
    if (!q.pin || !q.pin.plan || !q.pin.plan.version) return { error: '대기열 항목에 접수 때 고정한 기획(pin.plan)이 없습니다.' };
    plan = { version: q.pin.plan.version, sha256: q.pin.plan.sha256 }; bundle = q.pin.bundle && q.pin.bundle.id ? { id: q.pin.bundle.id, sha256: q.pin.bundle.sha256 } : null;
  } else {
    const cur = currentConfirmed(dir, 'stage_plan'); const pm = cur ? readVersion(dir, cur.version) : null;
    if (!pm) return { error: '확정 기획이 없습니다 — 기획이 확정된 뒤 만듭니다(prompt.yaml의 출발점).' };
    plan = { version: pm.id, sha256: pm.sha256 };
    // make-together 7(리허설 R10): 준비된 기준 묶음이 있으면 초안의 출발점에 넣음(나머지 화면은 묶음 토큰·컴포넌트로 — 시작 키트와 같은 묶음). 사람이 확인할 때 지울 수 있음
    const lb = latestBundle(dir); if (lb && lb.status === 'ready' && lb.sha256) bundle = { id: lb.id, sha256: lb.sha256 };
  }
  const used = [];
  const rd = (name) => { const f = find(name); if (f) used.push(path.relative(src, f).replace(/\\/g, '/') || name); return readText(f); };
  const crit = rd('design-criteria.md'); const order = rd('order.md'); const brand = rd('brand-core.md'); const interp = rd('interpretation.md'); const start = rd('start.md');
  let s1 = {}; { const f = find('s1-answers.yaml'); if (f) { used.push(path.relative(src, f).replace(/\\/g, '/')); try { const y = readYaml(f, {}) || {}; s1 = (y.answers && typeof y.answers === 'object' ? y.answers : y) || {}; } catch { s1 = {}; } } }
  const ans = { ...(q && q.answers && q.answers.values && typeof q.answers.values === 'object' ? q.answers.values : {}), ...s1 };
  const a = (k) => clean(cut(ans[k] && typeof ans[k] === 'object' ? ans[k].text || ans[k].value || '' : ans[k], 300));
  let refs = []; { const f = find('refs.yaml'); if (f) { used.push(path.relative(src, f).replace(/\\/g, '/')); try { refs = [].concat(readYaml(f, []) || []).filter((r) => r && typeof r === 'object'); } catch { refs = []; } } }
  // 의도·대상·피할 것
  const impression = field(crit, /전달할 인상|인상/); const audience = field(crit, /대상 고객|대상|고객/); const action = field(crit, /핵심 행동/); const material = field(crit, /고유 소재|소재/); const brandNeed = field(crit, /브랜드 필수/) || field(brand, /필수|색|글꼴/);
  const qChange = [].concat((q && q.prompt && q.prompt.change) || []).map((x) => clean(cut(x, 300))).filter(Boolean);
  const concept = impression || a('S1-want') || qChange[0] || clean(cut((interp.split(/\r?\n/).find((l) => /주인공/.test(l)) || '').replace(/^[#\s*-]+/, ''), 300)) || (q ? clean(cut(`${q.label || '디자인'} — 대기열 요청 ${q.id}`, 300)) : '');
  const avoid = [...new Set([field(crit, /피할/), a('S1-avoid')].filter(Boolean))].slice(0, 10);
  // 지킬 것: 브랜드 필수 + 제작 지시서의 값·규칙 + 대기열 정리본 keep
  const keep = [...new Set([...[].concat((q && q.prompt && q.prompt.keep) || []).map((x) => clean(cut(x, 300))), ...(brandNeed ? [`브랜드 필수: ${brandNeed}`] : []), ...bullets(order).filter((l) => KEEP_RE.test(l))].filter(Boolean))].slice(0, 12);
  // 화면: 작업 폴더 shots.yaml의 화면, 없으면 뿌리의 HTML 이름
  let screens = []; { const f = path.join(src, 'design', 'shots.yaml'); try { screens = [...new Set([].concat(readYaml(f, []) || []).map((x) => x && clean(cut(x.screen || '', 40))).filter(Boolean))]; } catch { screens = []; } }
  if (!screens.length) { try { screens = fs.readdirSync(src).filter((n) => /\.html?$/i.test(n)).map((n) => clean(n.replace(/\.html?$/i, ''))).filter(Boolean); } catch { screens = []; } }
  const pick0 = q && q.distinct && q.distinct.pick ? `시안 ${q.distinct.pick}${q.distinct.origin && ORIGIN_KO[q.distinct.origin] ? `(${ORIGIN_KO[q.distinct.origin]})` : ''}` : field(start, /원리의 출처|출발점/) ? `출발점: ${field(start, /원리의 출처|출발점/)}` : '';
  // F3: 참고의 모든 칸(title·url·branch·region·apply)도 같은 정리 — 걸린 칸은 빠지고 참고 줄은 남음
  const references = refs.slice(0, 6).map((r) => Object.fromEntries(Object.entries({ title: clean(cut(r.title || r.ref || '', 120)), url: /^https?:\/\//.test(String(r.url || '')) ? clean(String(r.url).slice(0, 300)) : null, branch: clean(cut(r.branch || '', 40)) || null, region: clean(cut(r.region || '', 20)) || null, apply: clean(cut(r.apply || '', 300)) || null }).filter(([, v]) => v))).filter((r) => Object.keys(r).length);
  const pick = clean(pick0);
  // make-together 7(리허설 R4): ③ 대기열(맡겨 채우기·다시 만들기)의 기반 버전(pin.base)에 사람이 확인한 prompt.yaml이 있으면 그것이 출발점 —
  //  의도(concept·audience·avoid)·지킬 것을 그대로 이어받고 대기열 keep을 보태며, 지시문은 원래 text 끝에 이번 작업을 덧붙인다. based_on.from = 기반 버전(이어 고친 계보)
  const baseP = q ? queueBasePrompt(dir, q) : null;
  if (baseP) {
    const bp = baseP.py; const bit = bp.intent && typeof bp.intent === 'object' ? bp.intent : {}; const keepT = (x) => typeof x === 'string' && x.trim() && !isPromptPlaceholder(x);
    const keepB = [...new Set([...[].concat(bp.keep || []).filter(keepT), ...keep].map((x) => String(x)))].slice(0, 20);
    const work = qChange.length ? qChange : [clean(cut(`${q.label || '디자인'} — 관문에 모자란 것 채우기`, 300))].filter(Boolean);
    const text0 = String(bp.text || '').trim();
    const pyB = { prompt: 1, stage: 'design', based_on: { plan, bundle, from: { version: baseP.m.id, sha256: baseP.m.sha256 } },
      intent: { concept: keepT(bit.concept) ? String(bit.concept) : concept || '(무엇을 노렸나 — 한 문장으로 적어 주세요)', ...(keepT(bit.audience) ? { audience: String(bit.audience) } : audience ? { audience: cut(audience, 200) } : {}), ...((() => { const av = [...new Set([...[].concat(bit.avoid || []).filter(keepT), ...avoid])].slice(0, 10); return av.length ? { avoid: av } : {}; })()) },
      keep: keepB.length ? keepB : ['(수정할 때 지킬 것 — 강조색·글꼴·사진 비율처럼 구체적인 값·규칙으로 적어 주세요)'],
      text: [text0, '', `이번 작업(③ 대기열 ${q.id}${q.label ? ` — ${clean(cut(q.label, 60))}` : ''}, 기반 ${baseP.m.id}):`, ...work.map((c) => `- ${c}`)].filter((l, i) => i > 0 || l).join('\n').slice(0, 8000),
      ...(Array.isArray(bp.references) && bp.references.length ? { references: bp.references.slice(0, 6) } : references.length ? { references } : {}), ...qCards() };
    const chkB = promptYamlCheck(dir, pyB, { atSync: true });
    if (LOCAL_RE.test(JSON.stringify(Object.fromEntries(Object.entries(pyB).filter(([k]) => k !== 'based_on'))))) chkB.errors.push('내 PC 경로처럼 보이는 값이 있습니다');
    return { py: pyB, used: [...used, `${baseP.m.id}/prompt.yaml(기반 버전)`], ask: [], check: chkB, q };
  }
  const lines = [
    `확정 기획 ${plan.version}의 화면(${screens.length ? screens.join(', ') : '화면 번호'})을 만든다.${pick ? ` 출발점은 ${pick} — 그 줄(첫 화면 주인공·정보 순서)을 지킨다.` : ''}`,
    concept ? `노리는 인상: ${concept}` : '', audience ? `대상: ${audience}` : '', action ? `첫 화면의 핵심 행동: ${action}` : '', material ? `이 프로젝트만의 소재: ${material}` : '', avoid.length ? `피할 것: ${avoid.join(' / ')}` : '',
    ...(qChange.length ? ['', '대기열 정리본(바꿀 것):', ...qChange.map((c) => `- ${c}`)] : []),
    ...(bullets(order).length ? ['', '제작 지시서 요점:', ...bullets(order).slice(0, 15).map((l) => `- ${l}`)] : []),
    ...(references.length ? ['', '참고(세 갈래 — 질서·원리만 빌리고 글·사진·로고는 가져오지 않음):', ...references.map((r) => `- ${BRANCH_KO[r.branch] || r.branch || '참고'}${r.region ? `(${r.region})` : ''} ${r.title || ''}${r.apply ? `: ${r.apply}` : ''}`)] : []),
    '', '공통: 사진은 출처 있는 로컬 파일(AI 생성 이미지 없음), 글꼴은 Pretendard 한 벌, 화면 안에 「자리」를 두지 않고 예시 콘텐츠는 범례 한 곳에 밝힌다.',
  ].filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''));
  const py = { prompt: 1, stage: 'design', based_on: { plan, bundle, from: null },
    intent: { concept: concept || '(무엇을 노렸나 — 한 문장으로 적어 주세요)', ...(audience ? { audience: cut(audience, 200) } : {}), ...(avoid.length ? { avoid } : {}) },
    keep: keep.length ? keep : ['(수정할 때 지킬 것 — 강조색·글꼴·사진 비율처럼 구체적인 값·규칙으로 적어 주세요)'], text: lines.join('\n').slice(0, 8000), ...(references.length ? { references } : {}), ...qCards() };
  // F3: 마지막 정리 — 만든 문자열 칸 전체(의도·대상·피할 것·지킬 것·지시문 줄마다)를 다시 한 번 같은 규칙으로(줄을 이어 만든 지시문이 새로 걸리는 경우까지)
  { const it = py.intent; it.concept = clean(it.concept) || '(무엇을 노렸나 — 한 문장으로 적어 주세요)'; if (it.audience != null && !clean(it.audience)) delete it.audience; if (it.avoid) { it.avoid = it.avoid.filter((x) => clean(x)); if (!it.avoid.length) delete it.avoid; }
    py.keep = py.keep.filter((x) => clean(x)); if (!py.keep.length) py.keep = ['(수정할 때 지킬 것 — 강조색·글꼴·사진 비율처럼 구체적인 값·규칙으로 적어 주세요)'];
    py.text = py.text.split('\n').filter((l) => !l.trim() || clean(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim() || '(정제된 지시문 — 직접 적어 주세요)'; }
  const chk = promptYamlCheck(dir, py, { atSync: !!queue, draft: !queue }); // 초안(표시 붙음)만 자리 문구를 사람이 채울 자리로 둠 — ③ 대기열 초안은 그대로 버전에 들어가므로 막음(R3)
  if (LOCAL_RE.test(JSON.stringify(Object.fromEntries(Object.entries(py).filter(([k]) => k !== 'based_on'))))) chk.errors.push('내 PC 경로처럼 보이는 값이 있습니다'); // C9 검사에 없는 규칙(초안 생성기만)
  const ask = [...(!concept ? ['intent.concept(무엇을 노렸나)를 찾지 못했습니다 — 직접 적어 주세요'] : []), ...(!keep.length ? ['keep(지킬 것)을 찾지 못했습니다 — 직접 적어 주세요'] : []), ...(!refs.length ? ['refs.yaml(참고 세 갈래)이 없습니다 — 기준 시안 관문에서 필요'] : [])];
  return { py, used, ask, check: chk, q };
}

export function promptCmd(dir, a) {
  const sub = a._[1]; const src0 = a._[2];
  if (sub !== 'draft' || !src0) fail(USAGE, EXIT.usage);
  const P = readYaml(path.join(dir, 'project.yaml'), null); if (!P) fail(`P.AXIS 프로젝트 폴더가 아닙니다(project.yaml 없음): ${dir} — --project로 프로젝트 폴더를 주세요.`, EXIT.usage);
  if (P.mode !== 'basic') fail('제작 프롬프트 초안은 기본 모드 프로젝트에서만 씁니다.');
  const src = path.resolve(String(src0)); if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) fail(`작업 폴더가 없습니다: ${src}`, EXIT.usage);
  const out = path.join(src, 'prompt.yaml');
  if (fs.existsSync(out) && !a.force) fail('이미 prompt.yaml이 있습니다 — 그 내용을 확인해 고치거나, 작업 기록에서 다시 만들려면 --force(지금 내용은 사라집니다).');
  const queue = a.queue && a.queue !== true ? String(a.queue) : null; if (a.queue === true) fail('--queue에는 대기열 키를 줍니다.', EXIT.usage);
  const stage = a.stage && a.stage !== true ? String(a.stage) : 'design'; if (!['plan', 'design', 'dev'].includes(stage)) fail('--stage는 plan·design·dev 중 하나입니다.', EXIT.usage); if (queue && stage !== 'design') fail('--queue는 디자인 대기열에만 씁니다.', EXIT.usage);
  const r = stage === 'design' ? promptDraftBuild(dir, src, { queue }) : stageDraftBuild(dir, src, stage); if (r.error) fail(r.error);
  if (r.check.errors.length) { for (const x of r.ask) info(`  △ ${x}`); for (const e of r.check.errors) info(`  ✖ 계약 C9 검사: ${e}`); fail(`제작 프롬프트를 쓰지 않았습니다 — 계약 C9 검사 ${r.check.errors.length}건(위). 작업 기록·대기열 항목을 고친 뒤 다시 실행하거나 prompt.yaml을 직접 쓰세요(REV-build-5: 검사에 걸린 초안은 남기지 않음).`); }
  const head = queue ? `# 제작 프롬프트(계약 C9) — 작업 PC 대기열(${queue})이 작업 기록에서 씀(make-together 5). 의견·수정 프롬프트의 바탕` : PROMPT_DRAFT_MARK;
  fs.writeFileSync(out, `${head}\n${YAML.stringify(r.py, { lineWidth: 0 })}`, 'utf8');
  info(`✔ 제작 프롬프트 ${queue ? '' : '초안 '}— ${out}`);
  info(`  출발점 ${stage === 'plan' ? '없음(기획)' : stage === 'dev' ? `인계 ${r.py.based_on.handoff.id}` : r.py.based_on.plan.version}${r.py.based_on.bundle ? ` · 기준 묶음 ${r.py.based_on.bundle.id}` : ''} · 지킬 것 ${r.py.keep.length}개 · 참고 ${(r.py.references || []).length}개 · ${stage === 'design' ? '' : `단계 ${stage} · `}읽은 기록: ${r.used.length ? r.used.join(', ') : '(없음)'}`);
  for (const x of r.ask) info(`  △ ${x}`);
  if (!queue) info('  다음에 할 것: 만든 사람이 의도·지킬 것·지시문을 읽고 고친 뒤 첫 줄 「# paxis: 초안 …」을 지운다 → node PAXIS submit <작업 폴더>(--dry-run으로 먼저 검사해도 됨). 사람이 고를 것은 도구가 정하지 않았습니다.');
  else info('  다음에 할 것: 이 prompt.yaml을 version cut --files에 함께 넣어 버전으로 냅니다(관문의 제작 프롬프트 항목).');
  console.log(JSON.stringify({ out, queue, used: r.used, errors: r.check.errors }));
}

// ── make-together 7 나.20(2026-12-01 담당자 변경, 정리본 나.20): 내 작업(① /design 「내 작업」 모드 — mine.md, ② 앱 스킬도 같은 규칙)의 「셋 다 아니에요」·스케치 「겹쳐요」는 한도가 없다.
//  paxis design none <작업 폴더> --what distinct|moodboard|sketch [--change input|start|method] [--note "이번에 바꿀 것"]
//  기록 = 작업 폴더 design/redo.yaml(제출 묶음에 함께 들어감 — 몇 번째인지·그때 바꾼 것이 버전에 남음). 멈추거나 담당자에게 넘기지 않고 언제나 ✔(실패·보류 없음).
//  1번째는 출발점을 바꿔 다시 만든다. 2번째부터는 같은 방식으로 또 만들지 않는다 — 만든 사람 본인에게 「입력 보강·출발점 다시·만드는 방식 바꾸기」 중 무엇을 바꿀지 묻고,
//  답을 --change(·--note)로 이 기록에 적은 뒤 이어 간다. ③ 대기열(담당자 PC)의 한도 MOODBOARD_NONE_LIMIT·보류는 그대로(desk.mjs answerQueue — 여기서 쓰지 않음).
export const REDO_FILE = 'design/redo.yaml';
const NONE_WHAT = { distinct: ['distinct_none', '시안 3종 「셋 다 아니에요」'], moodboard: ['moodboard_none', '무드 보드 「셋 다 아니에요」'], sketch: ['sketch_redo', '출발점 스케치 「겹쳐요」'] };
export const NONE_CHANGE = { input: '입력 보강', start: '출발점 다시', method: '만드는 방식 바꾸기' };
const REDO_HEAD = '# 「셋 다 아니에요」·「겹쳐요」 기록(make-together 7 나.20) — paxis design none이 씀, 손으로 고치지 않는다. 한도 없음 — 두 번째부터 본인이 무엇을 바꿀지(change) 정하고 이어 감';
export function designNone(dir, src0, a) {
  const usage = `사용법: design none <작업 폴더> --what distinct|moodboard|sketch [--change ${Object.keys(NONE_CHANGE).join('|')}] [--note "이번에 바꿀 것"]`;
  if (!src0) fail(usage, EXIT.usage); const src = path.resolve(String(src0)); if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) fail(`작업 폴더가 없습니다: ${src}`, EXIT.usage);
  const what = String(a.what && a.what !== true ? a.what : ''); if (!NONE_WHAT[what]) fail(usage, EXIT.usage);
  const change = a.change && a.change !== true ? String(a.change) : null; if (change && !NONE_CHANGE[change]) fail(`--change는 ${Object.entries(NONE_CHANGE).map(([k, v]) => `${k}(${v})`).join('·')} 중 하나입니다.`, EXIT.usage);
  const note = cut(a.note && a.note !== true ? a.note : '', 300) || null;
  // 기록이 깨졌으면 멈추지 않고 알린 뒤 새로 센다(한도가 없어 횟수가 막는 데 쓰이지 않음 — REV-build-7b F1은 이 결정으로 해소)
  const f = path.join(src, REDO_FILE); let R0 = null; if (fs.existsSync(f)) { try { R0 = readYaml(f, null); } catch { R0 = undefined; } }
  const okRec = R0 && typeof R0 === 'object' && !Array.isArray(R0); if (R0 !== null && !okRec) info(`△ 기록(${REDO_FILE})을 읽지 못해 새로 셉니다.`);
  const rec = okRec ? R0 : {}; for (const [k] of Object.values(NONE_WHAT)) rec[k] = Number(rec[k] || 0) || 0; rec.log = [].concat(rec.log || []).filter((x) => x && typeof x === 'object' && !x.resume).slice(-50); delete rec.held; // 옛 판의 held(담당자에게 넘김)는 없앰
  const [key, label] = NONE_WHAT[what]; const n = rec[key] + 1;
  if (n >= 2 && !change) { // 두 번째부터: 같은 방식으로 또 만들지 않음 — 본인에게 무엇을 바꿀지 묻게 하고, 답을 받아 다시 부르면 그때 이 번째로 적힘(기록은 그대로)
    info(`ℹ ${label} ${n}번째 — 같은 방식으로 또 만들지 않습니다. 만든 사람에게 무엇을 바꿀지 물어 주세요: ${Object.entries(NONE_CHANGE).map(([k, v]) => `${v}(--change ${k})`).join(' · ')}.`);
    info(`  답을 받으면: node PAXIS design none ${src0} --what ${what} --change <고른 것> --note "이번에 바꿀 것" — 멈추거나 담당자에게 넘기지 않습니다(한도 없음).`);
    console.log(JSON.stringify({ what, count: n, ask_change: true, options: Object.keys(NONE_CHANGE) })); return EXIT.ok;
  }
  rec[key] = n; rec.log.push({ what, n, ...(change ? { change, change_label: NONE_CHANGE[change] } : {}), ...(note ? { note } : {}), at: now() });
  fs.mkdirSync(path.dirname(f), { recursive: true }); writeYaml(f, rec, REDO_HEAD);
  if (change) info(`✔ ${label} ${n}번째 — 이번에는 「${NONE_CHANGE[change]}」${note ? `: ${note}` : ''}(기록함). 같은 방식으로 또 만들지 않고 이것을 바꿔 이어 갑니다(한도 없음).`);
  else info(`✔ ${label} 1번째 — 무엇이 아닌지 들은 대로 출발점을 바꿔 다시 만듭니다(한도 없음 — 두 번째부터는 무엇을 바꿀지 본인에게 묻습니다).`);
  console.log(JSON.stringify({ what, count: n, ask_change: false, change: change || null }));
  return EXIT.ok;
}
