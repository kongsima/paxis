// 기획 문서 검사·절 만들기·조립(순수 — node 모듈을 쓰지 않음). 담당자 PC(plandocs.mjs)와 팀데스크 화면(팀원 탭에서 바로 문서로, 2026-12-08)이 같은 코드를 쓴다.
//  팀데스크 빌드가 docrender.mjs·outline-guard.mjs와 함께 이 파일 본문을 화면에 그대로 싣는다(import 줄은 빼고) — 다른 import·node 모듈을 더하지 않는다.
import { renderDoc, esc } from './docrender.mjs';
import { assertOutlineSafe } from './outline-guard.mjs';

export const DOC_KINDS = {
  proposal: { job: 'doc_proposal', label: '제안서' },
  ia: { job: 'doc_ia', label: 'IA(정보 구조도)' },
  wire: { job: 'doc_wire', label: '와이어프레임' },
  spec: { job: 'doc_spec', label: '화면설계서' }, // 2026-12-07 검토안 P1 — 기획 화면 구성(parts)·흐름을 문서로
  story: { job: 'doc_story', label: '스토리보드' }, // 2026-12-07 검토안 P1 — 기획 장면(scenes)을 문서로
  kickoff: { job: 'doc_kickoff', label: '착수보고서' },
};
export const SCR_RE = /^SCR-[0-9]{2,3}$/;
// 문서·발표에서 내부 기록 번호(RUN·INS·DEC 등)를 걷어냄 — 원래 shared.mjs(그대로 다시 내보냄)
export const ID_RE_SRC = '(?:RUN|INS|APV|DEC|CR|EV|REF)-\\d+(?:-[A-Za-z0-9]+)*';
export function scrubIds(t) {
  if (typeof t !== 'string' || !new RegExp(ID_RE_SRC).test(t)) return t;
  let s = t;
  s = s.replace(new RegExp(`\\s*[(（\\[]\\s*(?:${ID_RE_SRC})(?:\\s*(?:[,·/、]|및|와|과)\\s*(?:${ID_RE_SRC}))*\\s*[)）\\]]`, 'g'), ''); // 괄호째
  s = s.replace(new RegExp(`(?:\\s*[,·/、]\\s*)?\\b${ID_RE_SRC}\\b:?`, 'g'), ' '); // 문장 속 번호와 그 앞 구분자
  s = s.replace(/[(（]\s*[,·/、]?\s*[)）]/g, '').replace(/[(（]\s*[,·/、]\s*/g, '(').replace(/\s*[,·/、]\s*[)）]/g, ')');
  s = s.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([.,!?:;)）\]])/g, '$1').replace(/([(（\[])[ \t]+/g, '$1').replace(/^[ \t]*[,·/、:][ \t]*/gm, '').replace(/[ \t]*[,·/、:][ \t]*$/gm, '');
  return s.trim() === '' ? '' : s.replace(/^[ \t]+|[ \t]+$/gm, '');
}

const walk = (nodes, f, depth = 1) => { for (const n of nodes || []) { f(n, depth); walk(n.children, f, depth + 1); } };
// schemaErrs: 형식(JSON Schema) 검사 결과 — 담당자 PC는 Ajv, 팀데스크 화면은 빌드 때 만든 검사 함수(같은 스키마)
export function checkDocContentCore(kind, c, tpl, shared, schemaErrs = []) {
  const errs = [...schemaErrs]; if (errs.length) return errs;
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
// tpl = { name, version, html(template.html 본문) } · files = { tokens(pt-tokens.css 본문), font(글꼴 주소 — data: 또는 /_blob/) }
export function renderPlanDocHtml(kind, content, tpl, shared, meta = {}, files = {}) {
  const c = scrubDeep(content, meta.scrub || ((s) => s));
  const SF = { plan: `기획 ${shared?.plan?.version || ''}`.trim(), draft: '화면 목록 초안', none: '화면 목록 없음' };
  const r = renderDoc({ title: c.title, kicker: DOC_KINDS[kind].label, sub: c.summary || '', brand: meta.brand, headerSmall: `${meta.client || ''}\n${DOC_KINDS[kind].label}`.trim(),
    meta: [['문서', `${DOC_KINDS[kind].label} ${meta.no ? `${meta.no}차` : ''}`.trim()], ['기준', SF[shared?.from || 'none']], ['만든 날', meta.date || new Date().toLocaleDateString('sv-SE')]],
    scope: meta.scope || '검토본', sections: docSections(kind, c, shared), foot: `${DOC_KINDS[kind].label} · 템플릿 ${tpl.name} ${tpl.version}` });
  const tokens = String(files.tokens || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\//g, ''); const font = String(files.font || '');
  if (!tpl.html || !tokens || !font) throw new Error('문서 템플릿·토큰·글꼴이 없습니다.');
  const html = String(tpl.html).replace('/*__PT_TOKENS__*/', () => tokens).replace('<!--__TITLE__-->', () => esc(String(c.title).replace(/\n/g, ' ')))
    .replace('<!--__COVER__-->', () => r.cover).replace('<!--__TOC__-->', () => r.toc).replace('<!--__BODY__-->', () => r.body).replace('<!--__FOOT__-->', () => r.foot).replace('url("__FONT_URL__")', () => `url("${font}")`); // 주석 속 같은 글자가 아니라 @font-face 선언 자리만
  if (!html.includes(font.slice(0, 60))) throw new Error('템플릿에 글꼴 칸 url("__FONT_URL__")이 없습니다.');
  assertOutlineSafe(html, `${DOC_KINDS[kind].label} 문서`); // K-06
  return { html, sections: r.count };
}
