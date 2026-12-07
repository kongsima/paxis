// P.AXIS 발표 자료(/pt) 슬라이드 그리기 — templates/pt/deck.html에 슬라이드를 채운다.
// 슬라이드 유형: cover · toc · section · message · compare · process · evidence · decision · closing (+ shots: 승인된 화면)
// 내용의 관계에 맞춘 유형: lead(결론+설명) · hero(큰 시안+설명 표시) · versus(같은 크기 비교·변경 전후) · quote(원문+해석+화면 확대) · excerpt(기록 발췌, 내부용) · trace(말→해석→결과 추적, 내부용)
// 본문 장은 위에 작은 부분 이름(part)을 단다 — 구분 장은 한 부분이 길 때만(호출 쪽 compose).
// 원칙: 한 장에 핵심 메시지 하나, 많으면 글씨를 줄이지 않고 장을 나눔(chunk), 자료가 없는 유형은 만들지 않음(호출 쪽에서 거름).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { assertOutlineSafe } from './lib/outline-guard.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const br = (s) => esc(s).replace(/\n/g, '<br>');
const rise = (i) => `data-rise style="--i:${i}"`;

// 선 아이콘(샘플 pulip-red의 SVG + 추가분) — viewBox 32
const ICON = {
  doc: 'M7 4h13l5 5v19H7ZM20 4v6h5M11 15h10M11 20h10M11 25h6',
  plan: 'M12 4h8v7h-8ZM3 22h8v7H3ZM21 22h8v7h-8ZM16 11v6M7 22v-5h18v5',
  design: 'M4 5h24v22H4ZM4 11h24M12 11v16M8 8h.1M11 8h.1',
  share: 'M4 5h24v18H16l-7 6v-6H4ZM9 11h14M9 16h10',
  build: 'M11 7 3 16l8 9M21 7l8 9-8 9M18 4l-4 24',
  deliver: 'M4 8l12-5 12 5v17l-12 5-12-5ZM4 8l12 5 12-5M16 13v17M10 6l12 5',
  folder: 'M5 11h9l4 4h9v12H5ZM5 11V6h9l4 5',
  person: 'M16 4a5 5 0 1 1 0 10a5 5 0 1 1 0-10ZM6 29v-3a10 10 0 0 1 20 0v3',
  check: 'M5 17l7 7L27 8',
  flag: 'M7 29V4M7 5h17l-4 6 4 6H7',
  clock: 'M16 4a12 12 0 1 1 0 24a12 12 0 1 1 0-24ZM16 9v8l5 3',
  alert: 'M16 4 29 27H3ZM16 12v7M16 23h.1',
  list: 'M11 8h17M11 16h17M11 24h17M5 8h.1M5 16h.1M5 24h.1',
};
export const STAGE_ICON = { '01-rfp': 'doc', '02-planning': 'plan', '03-design': 'design', '04-proposal': 'share', '05-dev': 'build', '06-ops': 'deliver' };
export const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 32 32" aria-hidden="true"><path d="${ICON[name] || ICON.doc}"/></svg>`;

// 회사 표기(팍스지오 사이트와 같은 방식): 워드마크(강조 부분은 브랜드 색) │ by [심볼] — config/publishing.yaml brand
export function lockup(b = {}) {
  const w = String(b.wordmark || 'P.AXIS'); const ac = String(b.accent || ''); const i = ac ? w.lastIndexOf(ac) : -1;
  const mark = i >= 0 ? `${esc(w.slice(0, i))}<i>${esc(ac)}</i>${esc(w.slice(i + ac.length))}` : esc(w);
  const sym = b.symbol?.path ? `<svg viewBox="${esc(b.symbol.viewBox || '0 0 172 172')}" focusable="false"><path d="${esc(b.symbol.path)}"/></svg>` : esc(b.by || '');
  return `<span class="brand" role="img" aria-label="${esc(w)}${b.by ? ` by ${esc(b.by)}` : ''}">${mark}${b.by ? `<span class="by" aria-hidden="true">by ${sym}</span>` : ''}</span>`;
}
const head = (s, o) => `<header>${o.lockup || `<span class="brand">${esc(o.brand)}</span>`}<small>${br(s.headerSmall || o.headerSmall || '')}</small></header>`;
const foot = (s, n, total, o) => `<footer class="foot${s.tone === 'light' && s.type === 'cover' ? ' rule' : ''}"><span>${esc(s.foot || o.foot || '')}</span><span>${String(n).padStart(2, '0')} / ${esc(s.label)}</span></footer>`;

const bt = (s, extra = '') => `<div class="body-title${extra}" ${rise(0)}><div>${s.part ? `<p class="part">${esc(s.part)}</p>` : ''}<h2>${br(s.title)}</h2></div>${s.sub ? `<p>${br(s.sub)}</p>` : ''}</div>`;
// 그림 틀: 비율(--r)을 알아 설명 표시(%)가 그림 위 같은 자리에 오게 한다
function frame(im, { marks = [], cls = '', caption = true } = {}) {
  if (!im) return '';
  const r = im.w && im.h ? im.w / im.h : 1.6;
  const mk = marks.map((m) => `<span class="mk" style="left:${Math.max(0, Math.min(100, m.x))}%;top:${Math.max(0, Math.min(100, m.y))}%" aria-hidden="true">${m.n}</span>`).join('');
  return `<figure class="frame ${cls}" style="--r:${r.toFixed(4)}"><a class="pic" href="${esc(im.src)}" target="_blank" rel="noopener" aria-label="${esc(`${im.alt || im.caption || '그림'} — 원본 크게 보기`)}"><img src="${esc(im.src)}" alt="${esc(im.alt || im.caption || '')}">${mk}</a>${caption && (im.caption || im.alt) ? `<figcaption>${esc(im.caption || im.alt)}</figcaption>` : ''}</figure>`;
}
// 화면 일부 확대: focus {x,y,w,h}는 그림 안의 %(0~100)
function crop(im, f) {
  if (!im) return '';
  if (!f || !(f.w > 0 && f.h > 0)) return frame(im, { cls: 'q-pic' });
  const R0 = im.w && im.h ? im.w / im.h : 1.6; const fx = f.x / 100, fy = f.y / 100, fw = f.w / 100, fh = f.h / 100;
  const ar = (fw * R0) / fh;
  return `<figure class="frame q-pic crop" style="--r:${ar.toFixed(4)}"><a class="pic" href="${esc(im.src)}" target="_blank" rel="noopener" aria-label="${esc(`${im.alt || '그림'} — 원본 전체 보기`)}"><img src="${esc(im.src)}" alt="${esc(im.alt || '')}" style="width:${(100 / fw).toFixed(3)}%;left:${(-(fx / fw) * 100).toFixed(3)}%;top:${(-(fy / fh) * 100).toFixed(3)}%"></a>${im.caption || im.alt ? `<figcaption>${esc(im.caption || im.alt)} — 부분 확대(누르면 원본)</figcaption>` : ''}</figure>`;
}
const paras = (t) => String(t || '').split(/\n{2,}/).filter((x) => x.trim()).map((x) => `<p class="lede">${br(x.trim())}</p>`).join('');
const R = {
  cover(s) {
    // 결과 먼저 보는 표지: 큰 결론 + 실제 화면(외곽선 글자 없음)
    if (s.image) { const ls = String(s.title).split('\n'); return `<div class="rcover"><div class="rc-text">${s.kicker ? `<p class="part">${esc(s.kicker)}</p>` : ''}<h1 ${rise(0)}>${ls.map((l, i) => (i === ls.length - 1 && ls.length > 1 ? `<em>${esc(l)}</em>` : esc(l))).join('<br>')}</h1>${s.sub ? `<p class="rc-sub" ${rise(1)}>${br(s.sub)}</p>` : ''}${s.meta ? `<p class="rc-meta" ${rise(2)}>${br(s.meta)}</p>` : ''}</div><div class="rc-pic" ${rise(1)}>${frame(s.image)}</div></div>`; }
    if (s.tone === 'red') return `<div class="title"><h1 ${rise(0)}>${br(s.title)}</h1>${s.pill ? `<span class="axis-pill" ${rise(1)}>${esc(s.pill)}</span>` : ''}${s.sub ? `<p ${rise(2)}>${br(s.sub)}</p>` : ''}</div>${ribbon()}`;
    const len = [...String(s.title)].length; const klen = [...String(s.kicker || '')].length;
    return `<div class="type-composition"><h1><span class="outline-word${klen > 12 ? ' long' : klen > 9 ? ' mid' : ''}">${esc(s.kicker || '')}</span><span class="solid-word${len > 22 ? ' xlong' : len > 12 ? ' long' : ''}" ${rise(1)}>${br(s.title)}</span></h1><div class="cover-subrow" ${rise(3)}>${s.pill ? `<span class="pill">${br(s.pill)}</span>` : ''}${s.sub ? `<p>${br(s.sub)}</p>` : ''}<svg class="line-symbol ico" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35"/><path d="M20 40h40M40 20v40M26 26l28 28M26 54l28-28"/></svg></div></div>`;
  },
  toc(s) {
    return `<div class="body-title" ${rise(0)}><h2>${br(s.title || '순서')}</h2>${s.sub ? `<p>${br(s.sub)}</p>` : ''}</div><ol class="toc">${s.items.map((it, i) => `<li ${rise(i + 1)}><span class="num">${String(i + 1).padStart(2, '0')}</span><b>${esc(it.title)}</b><span>${esc(it.sub || '')}</span></li>`).join('')}</ol>`;
  },
  section(s) {
    return `<div class="sec"><span class="sec-num">${esc(s.num)}</span><h2 ${rise(1)}>${br(s.title)}</h2>${s.sub ? `<p ${rise(2)}>${br(s.sub)}</p>` : ''}</div>`;
  },
  message(s) {
    return `<div class="msg">${s.part ? `<p class="part">${esc(s.part)}</p>` : ''}<h2 ${rise(0)}>${br(s.title)}</h2>${s.sub ? `<p ${rise(1)}>${br(s.sub)}</p>` : ''}${(s.figures || []).length ? `<div class="figures" style="--n:${s.figures.length}">${s.figures.map((f, i) => `<div class="figure" ${rise(i + 2)}><strong>${esc(f.value)}</strong><b>${esc(f.name)}</b>${f.how ? `<small>${esc(f.how)}</small>` : ''}</div>`).join('')}</div>` : ''}</div>`;
  },
  compare(s) {
    return `${bt(s)}<div class="panels${s.dense ? ' dense' : ''}" style="--n:${s.panels.length}">${s.panels.map((p, i) => `<article class="panel" ${rise(i + 1)}><h3 class="panel-title">${icon(p.icon || 'folder')}${esc(p.title)}</h3><div class="panel-content">${p.text ? `<p>${br(p.text)}</p>` : ''}${(p.rows || []).length ? `<ul class="judgments">${p.rows.map((r) => (r.label ? `<li><b>${esc(r.label)}</b><span>${esc(r.text)}</span></li>` : `<li class="solo"><span>${esc(r.text)}</span></li>`)).join('')}</ul>` : ''}${(p.trace || []).length ? `<div class="trace">${p.trace.map((t) => `<span>${esc(t)}</span>`).join('<b aria-hidden="true">→</b>')}</div>` : ''}</div></article>`).join('')}</div>`;
  },
  process(s) {
    return `${bt(s)}<div class="steps">${s.steps.map((st, i) => `<article class="step${st.wait ? ' wait' : ''}" ${rise(i + 1)}>${icon(st.icon || 'doc')}<div><small>${esc(st.small || '')}</small><h3>${esc(st.title)}</h3><p>${br(st.text || '')}</p></div></article>`).join('')}</div>`;
  },
  evidence(s) {
    return `${bt(s)}<ul class="ledger">${s.rows.map((r, i) => `<li ${rise(i + 1)}><b>${esc(r.name)}</b><span class="meta">${esc(r.meta || '')}</span><span class="state${r.done ? ' done' : ''}">${esc(r.state || '')}</span></li>`).join('')}</ul>`;
  },
  decision(s) {
    return `${bt(s, s.say ? ' say' : '')}<ol class="asks${s.items.some((it) => it.due) ? ' has-due' : ''}">${s.items.map((it, i) => `<li ${rise(i + 1)}><b>${esc(it.title)}</b><span>${esc(it.text || '')}${it.who ? `<br><span class="who">${esc(it.who)}</span>` : ''}</span>${it.due !== undefined ? `<em class="due${it.dueKnown ? '' : ' unknown'}">${esc(it.due)}</em>` : ''}</li>`).join('')}</ol>${s.foot2 ? `<p class="ask-band" ${rise(s.items.length + 1)}>${br(s.foot2)}</p>` : ''}`;
  },
  shots(s) {
    return `${bt(s)}<div class="shots">${s.images.map((im, i) => `<figure ${rise(i + 1)}><img src="${esc(im.src)}" alt="${esc(im.alt)}"><figcaption>${esc(im.caption || im.alt)}</figcaption></figure>`).join('')}</div>`;
  },
  // 디자인 도출 과정: ① 팀원의 말 → ② P.AXIS 해석·전달 → ③ Claude 해석 → ④ 결과 (한 요소 = 한 장)
  chain(s) {
    return `${bt(s)}<ol class="chain4">${s.steps.map((st, i) => `<li ${rise(i + 1)}><span class="cn">${i + 1}</span><b>${esc(st.label)}</b>${(st.lines || []).map((l) => `<p>${br(l)}</p>`).join('')}${st.src ? `<small>${esc(st.src)}</small>` : ''}</li>`).join('')}</ol>`;
  },
  // 결론 + 완결된 설명 + (숫자 또는 요점)
  lead(s) {
    const pts = (s.points || []).length ? `<ul class="points">${s.points.map((p, i) => `<li ${rise(i + 2)}>${p.label ? `<b>${esc(p.label)}</b>` : ''}<span>${br(p.text || '')}</span></li>`).join('')}</ul>` : '';
    const figs = (s.figures || []).length ? `<div class="figures" style="--n:${s.figures.length}">${s.figures.map((f, i) => `<div class="figure" ${rise(i + 2)}><strong>${esc(f.value)}</strong><b>${esc(f.name)}</b>${f.how ? `<small>${esc(f.how)}</small>` : ''}</div>`).join('')}</div>` : '';
    return `<div class="lead">${s.part ? `<p class="part">${esc(s.part)}</p>` : ''}<h2 ${rise(0)}>${br(s.title)}</h2><div ${rise(1)}>${paras(s.body)}</div>${figs}${pts}</div>`;
  },
  // 큰 시안 한 장(+ 좁은 보조 화면) + 번호 설명 표시
  hero(s) {
    const marks = (s.marks || []).map((m, i) => ({ ...m, n: i + 1 }));
    const legend = marks.length ? `<ol class="marks">${marks.map((m) => `<li><span class="mk-n">${m.n}</span><span>${esc(m.text)}</span></li>`).join('')}</ol>`
      : (s.legend || []).length ? `${s.legendTitle ? `<p class="legend-t">${esc(s.legendTitle)}</p>` : ''}<ol class="legend">${s.legend.map((x) => `<li>${esc(typeof x === 'string' ? x : x.text)}</li>`).join('')}</ol>` : '';
    return `<div class="hero"><div class="hero-text" ${rise(0)}>${s.part ? `<p class="part">${esc(s.part)}</p>` : ''}<h2>${br(s.title)}</h2>${paras(s.body)}${legend}${s.link ? `<p class="link">${esc(s.link)}</p>` : ''}</div><div class="hero-pics${s.side ? ' two' : ''}" ${rise(1)}>${frame(s.main, { marks: marks.filter((m) => m.on !== 'side'), cls: 'main' })}${s.side ? frame(s.side, { marks: marks.filter((m) => m.on === 'side'), cls: 'side' }) : ''}</div></div>`;
  },
  // 같은 크기·같은 영역으로 나란히(후보 비교) — mode 'ba'는 변경 전 → 후
  versus(s) {
    const ba = s.mode === 'ba';
    const opt = (o, i) => `<article class="opt${o.chosen ? ' chosen' : ''}" ${rise(i + 1)}>${o.src ? (o.focus ? crop(o, o.focus) : frame(o, { caption: false })) : ''}<div class="opt-text"><b>${o.badge ? `<span class="badge">${esc(o.badge)}</span>` : ''}${esc(o.label)}</b>${o.text ? `<p>${br(o.text)}</p>` : ''}${(o.rows || []).length ? `<ul class="judgments">${o.rows.map((r) => `<li><b>${esc(r.label)}</b><span>${esc(r.text)}</span></li>`).join('')}</ul>` : ''}</div></article>`;
    const os = s.options || [];
    const body = ba ? `${opt(os[0], 0)}<span class="ba-arrow" aria-hidden="true">→</span>${opt(os[1], 1)}` : os.map(opt).join('');
    // 공통 판단 기준 표: 행 = 기준, 열 = 후보(같은 순서). 평가가 없는 칸은 「자료에 평가 없음」 그대로
    const crit = (s.criteria || []).length ? `<div class="rtw" ${rise(os.length + 1)}><table class="crit"><thead><tr><th scope="col">${esc(s.critHead || '같은 기준으로 비교')}</th>${os.map((o) => `<th scope="col" class="${o.chosen ? 'on' : ''}">${esc(o.label)}</th>`).join('')}</tr></thead><tbody>${s.criteria.map((c) => `<tr><th scope="row">${esc(c.name)}</th>${c.cells.map((v, i) => `<td class="${os[i]?.chosen ? 'on' : ''}${v.none ? ' none' : ''}">${esc(v.text)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const chips = (s.chips || []).length ? `<ul class="chips" ${rise(os.length + 1)}>${s.chips.map((c) => `<li class="${c.on ? 'on' : ''}">${esc(c.text)}</li>`).join('')}</ul>` : '';
    return `${bt(s, ' say')}${s.body ? `<div class="vs-lede" ${rise(1)}>${paras(s.body)}</div>` : ''}<div class="vs${ba ? ' ba' : ''}${crit ? ' with-crit' : ''}" style="--n:${os.length}">${body}</div>${crit}${chips}${s.foot2 ? `<p class="flow-note">${br(s.foot2)}</p>` : ''}`;
  },
  // 짧은 원문 인용 + 해석 문단 + 규칙 + 화면의 해당 부분(확대)
  quote(s) {
    const qs = (s.quotes || []).map((q) => `<blockquote><p>${br(q.text)}</p>${q.who ? `<cite>${esc(q.who)}</cite>` : ''}</blockquote>`).join('');
    const rows = (s.rows || []).length ? `<ul class="judgments">${s.rows.map((r) => `<li><b>${esc(r.label)}</b><span>${esc(r.text)}</span></li>`).join('')}</ul>` : '';
    // 관찰 가능한 규칙마다 확인 상태(확인됨 / 확인 전) — 가설을 확정처럼 보이지 않게
    const rules = (s.rules || []).length ? `<ul class="rules">${s.rules.map((r) => `<li><span class="tag tag-${r.kind || 'none'}">${esc(r.tag)}</span><span>${esc(r.text)}</span></li>`).join('')}</ul>` : '';
    const roles = s.roles ? `<p class="roles">${br(s.roles)}</p>` : '';
    return `<div class="quote-wrap"><div class="q-text" ${rise(0)}>${s.part ? `<p class="part">${esc(s.part)}</p>` : ''}<h2>${br(s.title)}</h2>${qs}${paras(s.body)}${rows}${roles}</div><div class="q-side" ${rise(1)}>${s.image ? crop(s.image, s.focus) : ''}${rules}</div></div>`;
  },
  // 기록 발췌(전달본·프롬프트) + 그 내용이 바꾼 것 — 내부용
  excerpt(s) {
    const code = (s.code || []).map((l) => `<span class="ln${l.hl ? ' hl' : ''}">${esc(l.text)}</span>`).join('\n');
    return `${bt(s, ' say')}${s.body ? `<div class="vs-lede" ${rise(1)}>${paras(s.body)}</div>` : ''}<div class="excerpt"><figure class="code" ${rise(1)}><figcaption>${esc(s.codeLabel || '')}</figcaption><pre><code>${code}</code></pre></figure><div class="ex-side" ${rise(2)}><b>${esc(s.sideLabel || '')}</b><ul>${(s.side || []).map((x) => `<li>${br(x)}</li>`).join('')}</ul></div></div>`;
  },
  // 제작 프롬프트 카드(2026-12-04 과정 발표 다시 설계): 다음 사람이 그대로 쓰는 정제된 지시 — 목적·대상·인상·출발점·지킬 것·피할 것·확인 방법. 내부용은 복사 버튼
  prompt(s) {
    const row = (r) => `<div class="pc-row"><dt>${esc(r.label)}</dt><dd>${Array.isArray(r.value) ? `<ul>${r.value.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>` : br(r.value)}</dd></div>`;
    const cols = [(s.rows || []).filter((r) => !Array.isArray(r.value)), (s.rows || []).filter((r) => Array.isArray(r.value))].filter((c) => c.length);
    return `${bt(s, ' say')}<figure class="pcard" ${rise(1)}><figcaption><span>${esc(s.cardLabel || '제작 프롬프트')}</span>${s.copy ? `<button type="button" class="pc-copy" data-copy="${esc(s.copy)}">복사</button>` : ''}</figcaption><div class="pc-cols" style="--n:${cols.length}">${cols.map((c) => `<dl>${c.map(row).join('')}</dl>`).join('')}</div></figure>`;
  },
  // 말 → 해석 → 결과 추적(전문, 내부용) — 행으로 읽는다
  trace(s) {
    return `${bt(s, ' say')}<ol class="trace4">${s.steps.map((st, i) => `<li ${rise(i + 1)}><span class="cn">${st.n || i + 1}</span><b>${esc(st.label)}</b><div>${(st.lines || []).map((l) => `<p>${br(l)}</p>`).join('')}${st.src ? `<small>${esc(st.src)}</small>` : ''}</div></li>`).join('')}</ol>`;
  },
  // 흐름: 사용자 흐름(화면 역할·구현 상태) · 버전 흐름(방향 → 검토 → 반영) · 확인 순서 — 연결선으로 순서를 보인다
  flow(s) {
    return `${bt(s, ' say')}${s.body ? `<div class="vs-lede" ${rise(1)}>${paras(s.body)}</div>` : ''}<ol class="flow${s.items.length > 3 ? ' many' : ''}" style="--n:${s.items.length}">${s.items.map((it, i) => `<li class="${it.on ? 'on' : ''}" ${rise(i + 1)}><p class="fk">${esc(it.kicker || '')}</p><b>${esc(it.title)}</b>${it.text ? `<p>${br(it.text)}</p>` : ''}${it.tag ? `<span class="tag tag-${it.kind || 'none'}">${esc(it.tag)}</span>` : ''}${it.src ? `<small>${esc(it.src)}</small>` : ''}</li>`).join('')}</ol>${s.foot2 ? `<p class="flow-note" ${rise(s.items.length + 1)}>${br(s.foot2)}</p>` : ''}`;
  },
  // 결과·검증 상태: 핵심 수치 + 그 수치가 뜻하는 범위·한계(승인과 검증은 다른 축)
  status(s) {
    const tot = s.segs.reduce((a, g) => a + g.n, 0) || 1;
    return `${bt(s, ' say')}<div class="status"><div class="st-big" ${rise(1)}><strong>${esc(s.big.value)}</strong><span>${esc(s.big.label)}</span><div class="bar" role="img" aria-label="${esc(s.segs.map((g) => `${g.label} ${g.n}`).join(', '))}">${s.segs.filter((g) => g.n).map((g) => `<i class="seg-${g.kind}" style="width:${((g.n / tot) * 100).toFixed(2)}%"></i>`).join('')}</div><ul class="seg-l">${s.segs.map((g) => `<li class="k-${g.kind}">${esc(g.label)} <b>${g.n}</b></li>`).join('')}</ul></div><div class="st-blocks">${s.blocks.map((b, i) => `<div ${rise(i + 2)}><b>${esc(b.title)}</b><p>${br(b.text)}</p></div>`).join('')}</div></div>`;
  },
  // 상태 표: 항목마다 현재 상태(축을 섞지 않음)와 남은 확인
  table(s) {
    const cell = (c) => (c && typeof c === 'object' ? (c.tag ? `<span class="tag tag-${c.kind || 'none'}">${esc(c.tag)}</span>` : esc(c.text ?? '')) : esc(c ?? ''));
    return `${bt(s, ' say')}${s.body ? `<div class="vs-lede" ${rise(1)}>${paras(s.body)}</div>` : ''}<div class="rtw" ${rise(2)}><table class="rt"><thead><tr>${s.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${cell(c)}</th>` : `<td>${cell(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>${s.foot2 ? `<p class="flow-note">${br(s.foot2)}</p>` : ''}`;
  },
  closing(s) {
    return `<div class="title"><h1 ${rise(0)}>${br(s.title)}</h1>${s.pill ? `<span class="axis-pill" ${rise(1)}>${esc(s.pill)}</span>` : ''}${s.sub ? `<p ${rise(2)}>${br(s.sub)}</p>` : ''}</div>${ribbon()}`;
  },
};
const ribbon = () => '<svg class="ribbon-line" viewBox="0 0 1200 130" preserveAspectRatio="none" aria-hidden="true"><path d="M0 110C200 110 180 10 380 10S580 110 780 110 1000 10 1200 10"/><path d="M0 125C200 125 180 25 380 25S580 125 780 125 1000 25 1200 25"/></svg>';
const TONE = { cover: 'light', toc: 'light', section: 'red', message: 'light', compare: 'light', process: 'deep', evidence: 'light', decision: 'light', shots: 'light', chain: 'light', closing: 'red', lead: 'light', hero: 'light', versus: 'light', quote: 'light', excerpt: 'light', prompt: 'light', trace: 'light', flow: 'light', status: 'light', table: 'light' };

/** 슬라이드 목록 → HTML. 각 슬라이드: { type, tone?, label, title, sub, note, caption, headerSmall, foot, ...유형별 } */
export function renderSlides(slides, o) {
  return slides.map((s, i) => {
    if (!R[s.type]) throw new Error(`없는 슬라이드 유형: ${s.type}`);
    s.tone ||= TONE[s.type];
    const aria = String(s.ariaLabel || s.title || s.label).replace(/\n/g, ' ');
    return `<section class="slide s-${s.type} tone-${s.tone}${i === 0 ? ' active' : ''}" id="slide-${i + 1}"${i ? ' hidden' : ''} aria-label="${esc(aria)}" data-note="${esc(s.note || '')}" data-caption="${esc(s.caption || '')}">\n${head(s, o)}${R[s.type](s)}${foot(s, i + 1, slides.length, o)}</section>`;
  }).join('\n');
}

/** 목록을 n개씩 나눠 같은 유형의 장으로(글씨를 줄이지 않고 장을 나눔) */
export function chunk(xs, n) { const out = []; for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n)); return out; }

/** 부록 — 발표 장 수에 들지 않는 읽는 영역(긴 추적·원문·번호). HTML·PDF에 들어가고 pptx(장면 캡처)에는 들어가지 않는다. */
export function renderAppendix(ap = []) {
  if (!ap.length) return '';
  const blk = (b) => {
    if (b.p) return `<p>${br(b.p)}</p>`;
    if (b.code) return `<pre class="apx-code"><code>${esc(b.code)}</code></pre>`;
    if (b.steps) return `<ol class="apx-trace">${b.steps.map((st, i) => `<li><span class="cn">${st.n || i + 1}</span><div><b>${esc(st.label)}</b>${(st.lines || []).map((l) => `<p>${br(l)}</p>`).join('')}${st.src ? `<small>${esc(st.src)}</small>` : ''}</div></li>`).join('')}</ol>`;
    if (b.rows) return `<div class="apx-tbl"><table><thead><tr>${b.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return '';
  };
  return `<section class="appendix" aria-labelledby="apx-h"><h2 id="apx-h">부록 — 근거 원문</h2><p class="apx-lead">핵심 판단은 본문 장에, 긴 원문 기록(말·전달본·해석·결과의 전체 추적, 기록 번호)은 여기에 둡니다. 발표 장 수에 들지 않고, PDF에는 들어가며 pptx에는 들어가지 않습니다.</p>${ap.map((a, i) => `<article class="apx" id="apx-${i + 1}"><h3>${esc(a.title)}</h3>${a.sub ? `<p class="apx-sub">${esc(a.sub)}</p>` : ''}${(a.blocks || []).map(blk).join('')}</article>`).join('')}</section>`;
}

/** 발표 묶음 쓰기: <outDir>/index.html + assets/pretendard.woff2 (+ 이미지) */
export function writeDeck(lib, outDir, { title, toolbarTitle, toolbarSub, slides, brand, brandCfg = null, headerSmall, foot, images = [], appendix = [] }) {
  const tplDir = path.join(lib, 'templates', 'pt');
  const tpl = fs.readFileSync(path.join(tplDir, 'deck.html'), 'utf8');
  const tokens = fs.readFileSync(path.join(tplDir, 'pt-tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\//g, ''); // 설명 주석(로컬 경로 포함)은 결과물에 넣지 않음
  const html = tpl.replace('/*__PT_TOKENS__*/', () => tokens).replace('<!--__TITLE__-->', () => esc(title))
    .replace('<!--__TOOLBAR_TITLE__-->', () => esc(toolbarTitle)).replace('<!--__TOOLBAR_SUB__-->', () => esc(toolbarSub))
    .replace('<!--__SLIDES__-->', () => renderSlides(slides, { brand, lockup: brandCfg ? lockup(brandCfg) : null, headerSmall, foot }))
    .replace('<!--__APPENDIX__-->', () => renderAppendix(appendix));
  assertOutlineSafe(html, '발표 자료'); // K-06: 속이 빈 아웃라인 글자는 쓰기 전에 막음
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(tplDir, 'assets', 'pretendard.woff2'), path.join(outDir, 'assets', 'pretendard.woff2'));
  for (const im of images) { fs.mkdirSync(path.dirname(path.join(outDir, im.to)), { recursive: true }); fs.copyFileSync(im.from, path.join(outDir, im.to)); }
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  return path.join(outDir, 'index.html');
}

// ---------- 내보내기: 효과가 있는 HTML이 원본, PDF(정적)·pptx(이미지형 + 발표자 노트)는 그 HTML에서 만든다 ----------
// 무료: 이미 설치된 크롬(또는 엣지)의 헤드리스 모드로 인쇄·캡처, pptx는 pptxgenjs(MIT).
export function findChrome() {
  const L = process.env.LOCALAPPDATA;
  const c = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', L && path.join(L, 'Google/Chrome/Application/chrome.exe'),
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
  return c.find((p) => fs.existsSync(p)) || null;
}
export function headless(bin, args) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-chrome-'));
  const r = spawnSync(bin, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--virtual-time-budget=6000', `--user-data-dir=${prof}`, ...args], { encoding: 'utf8', timeout: 90000 });
  try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* 크롬이 늦게 놓아도 무시 */ }
  return r;
}
const unesc = (s) => String(s).replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k]));
// 반환: { pdf, pptx, slides } — 파일 경로(만든 것만)
export async function exportDeck(outDir, { pdf = false, pptx = false, title = '', author = 'P.AXIS' } = {}) {
  const index = path.join(outDir, 'index.html');
  const html = fs.readFileSync(index, 'utf8');
  const slides = [...html.matchAll(/<section class="slide[^"]*" id="(slide-\d+)"[^>]*?aria-label="([^"]*)" data-note="([^"]*)"/g)].map((m) => ({ id: m[1], label: unesc(m[2]), note: unesc(m[3]) }));
  if (!slides.length) throw new Error('발표 HTML에서 장면을 찾지 못했습니다.');
  const bin = findChrome(); if (!bin) throw new Error('크롬(또는 엣지)을 찾지 못했습니다 — CHROME_PATH 환경 변수에 실행 파일 경로를 적으세요.');
  const base = path.basename(outDir); const url = pathToFileURL(index).href; const out = { slides: slides.length };
  if (pdf) {
    const f = path.join(outDir, `${base}.pdf`); try { fs.rmSync(f, { force: true }); } catch { /* 없음 */ }
    headless(bin, [`--print-to-pdf=${f}`, '--no-pdf-header-footer', url]);
    if (!fs.existsSync(f) || fs.statSync(f).size < 1000) throw new Error('PDF를 만들지 못했습니다(크롬 헤드리스 인쇄 실패).');
    out.pdf = f;
  }
  if (pptx) {
    let Pptx; try { Pptx = (await import('pptxgenjs')).default; } catch { throw new Error('pptx 도구가 없습니다 — 라이브러리 tools 폴더에서 npm install을 실행하세요(pptxgenjs, 무료 MIT).'); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-pt-shots-'));
    try {
      const p = new Pptx(); p.layout = 'LAYOUT_WIDE'; p.title = title; p.author = author; p.company = author;
      for (const [i, s] of slides.entries()) {
        const png = path.join(tmp, `${i + 1}.png`);
        headless(bin, [`--screenshot=${png}`, '--window-size=1920,1080', `${url}?export#${s.id}`]);
        if (!fs.existsSync(png)) throw new Error(`${i + 1}번째 장면을 캡처하지 못했습니다.`);
        const sl = p.addSlide();
        sl.addImage({ data: `image/png;base64,${fs.readFileSync(png).toString('base64')}`, x: 0, y: 0, w: 13.333, h: 7.5, altText: s.label });
        if (s.note) sl.addNotes(s.note);
      }
      const f = path.join(outDir, `${base}.pptx`);
      await p.writeFile({ fileName: f });
      out.pptx = f;
    } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 무시 */ } }
  }
  return out;
}
