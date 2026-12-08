// P.AXIS 읽는 보고서(완료 보고서 등) 그리기 — templates/doc/doc.html에 절을 채운다.
// 발표(ptdeck)와 같은 플립 레드 토큰·글꼴·회사 표기, 정보 밀도는 보고서용(목차·표·본문 폭 제한). 사실은 호출 쪽이 기록에서만 넘긴다.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { esc, lockup, findChrome, headless } from './ptdeck.mjs';
import { assertOutlineSafe } from './lib/outline-guard.mjs';

const br = (s) => esc(s).replace(/\n/g, '<br>');
const ST = { done: ['st-done', '완료'], doing: ['st-doing', '진행 중'], plan: ['st-plan', '계획'], drop: ['st-drop', '제외'] };
const cell = (c) => (c && typeof c === 'object' ? (c.st ? `<span class="st ${ST[c.st]?.[0] || ''}">${esc(c.text || ST[c.st]?.[1] || c.st)}</span>` : c.num !== undefined ? esc(c.num) : c.cls ? `<span class="${esc(c.cls)}">${esc(c.text ?? '')}</span>` : esc(c.text ?? '')) : esc(c ?? ''));
function block(b) {
  if (b.p) return `<p>${br(b.p)}</p>`;
  // 결과·검증 상태: 핵심 수치 + 막대 + 그 뜻(승인과 검증은 다른 축)
  if (b.status) { const t = b.status; const tot = t.segs.reduce((a, g) => a + g.n, 0) || 1; return `<div class="dstatus"><div class="ds-big"><strong>${esc(t.big)}</strong><span>${esc(t.label)}</span><div class="bar" role="img" aria-label="${esc(t.segs.map((g) => `${g.label} ${g.n}`).join(', '))}">${t.segs.filter((g) => g.n).map((g) => `<i class="seg-${g.kind}" style="width:${((g.n / tot) * 100).toFixed(2)}%"></i>`).join('')}</div><ul class="seg-l">${t.segs.map((g) => `<li class="k-${g.kind}">${esc(g.label)} <b>${g.n}</b></li>`).join('')}</ul></div><div class="ds-blocks">${t.blocks.map((x) => `<div><b>${esc(x.title)}</b><p>${br(x.text)}</p></div>`).join('')}</div></div>`; }
  if (b.alert) return `<div class="alert"><b>${esc(b.alert.title)}</b>${String(b.alert.text).split('\n').map((x) => `<p>${br(x)}</p>`).join('')}</div>`;
  if (b.two) return `<div class="two">${b.two.map((x) => `<div><b>${esc(x.title)}</b><ul>${String(x.text).split('\n').filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}</div>`;
  // 협의 주제: 회신을 받으면 할 수 있는 일과 연결(역할은 제안, 담당·기한은 기록에 없으면 미정)
  if (b.groups) return `<ol class="groups">${b.groups.map((g) => `<li>${g.kicker ? `<p class="gk">${esc(g.kicker)}</p>` : ''}<b>${esc(g.title)}</b>${g.text ? String(g.text).split('\n').map((x) => `<p>${br(x)}</p>`).join('') : ''}<p class="gmeta">${g.src ? `<span>${esc(g.src)}</span>` : ''}${g.roles ? `<span>협의할 역할(제안): ${esc(g.roles)}</span>` : ''}<span>담당·기한: 미정</span></p></li>`).join('')}</ol>`;
  if (b.uses) return `<ul class="uses">${b.uses.map((u) => `<li><b>${esc(u.title)}</b><span>${esc(u.text)}</span></li>`).join('')}</ul>`;
  // 종합 판단: 숫자의 관계를 읽어 주는 문장(기록에서 계산)
  if (b.callout) return b.callout.length ? `<div class="callout">${b.callout.map((x) => `<p>${br(x)}</p>`).join('')}</div>` : '';
  // 사람(또는 Claude)이 쓴 설명 칸 — 편집 계획 reports/plans/completion.yaml
  if (b.human) return `<div class="human"><b>${esc(b.by || '담당자 설명')}</b>${String(b.human).split(/\n{2,}/).map((x) => `<p>${br(x.trim())}</p>`).join('')}</div>`;
  if (b.h3) return `<h3>${esc(b.h3)}</h3>`;
  if (b.note) return `<p class="note">${br(b.note)}</p>`;
  if (b.list) return b.list.length ? `<ul class="list">${b.list.map((x) => `<li>${br(x)}</li>`).join('')}</ul>` : '';
  if (b.kpis) return `<ul class="kpis">${b.kpis.map((k) => `<li><b>${esc(k.value)}</b><span>${esc(k.name)}</span>${k.how ? `<small>${esc(k.how)}</small>` : ''}</li>`).join('')}</ul>`;
  if (b.table) { const t = b.table; return t.rows.length ? `<div class="tbl"><table><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => `<td${typeof c === 'object' && c?.num !== undefined ? ' class="num"' : ''}>${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : (t.empty ? `<p class="note">${esc(t.empty)}</p>` : ''); }
  if (b.figs) return b.figs.length ? `<div class="figs">${b.figs.map((f) => `<figure><a href="${esc(f.src)}" target="_blank" rel="noopener"><img src="${esc(f.src)}" alt="${esc(f.alt || f.caption || '')}" loading="lazy"></a>${f.caption ? `<figcaption>${esc(f.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : '';
  // 기획 문서 도구(2026-12-04 설계안 2차 4-1): IA 나무(1~3단계, 추정 관계는 점선)와 로우파이 와이어프레임(흑백 영역 상자 + 번호 설명)
  if (b.tree) { const node = (n) => `<li${n.estimated ? ' class="est"' : ''}><span class="nd">${esc(n.name)}${n.screen ? ` <small>${esc(n.screen)}</small>` : ''}</span>${(n.children || []).length ? `<ul>${n.children.map(node).join('')}</ul>` : ''}</li>`;
    return b.tree.length ? `<div class="iatree" role="group" aria-label="${esc(b.label || '정보 구조도')}"><ul>${b.tree.map(node).join('')}</ul></div>${b.tree.some(function est(n) { return n.estimated || (n.children || []).some(est); }) ? '<p class="iatree-key">점선 상자는 자료에 없어 추정한 메뉴·관계입니다.</p>' : ''}` : ''; }
  if (b.wire) return b.wire.length ? `<div class="wires">${b.wire.map((s) => `<figure class="wire"><figcaption class="wire-h"><b>${esc(s.name)}</b><small>${esc(s.id)}${s.purpose ? ` · ${esc(s.purpose)}` : ''}</small></figcaption><div class="wire-frame" role="img" aria-label="${esc(`${s.name} 화면 영역 배치: ${s.regions.map((r) => r.name).join(', ')}`)}">${s.regions.map((r) => `<div class="wf wf-${esc(r.kind)}" data-no="${esc(r.no)}"><b>${esc(r.name)}</b></div>`).join('')}</div><ol class="wire-key">${s.regions.map((r) => `<li><span>${esc(r.no)}</span><div><b>${esc(r.name)}</b>${r.note ? ` — ${esc(r.note)}` : ''}${(r.to || []).length ? ` <small class="wire-to" aria-label="이동하는 화면">→ ${r.to.map((x) => esc(x)).join(', ')}</small>` : ''}</div></li>`).join('')}</ol></figure>`).join('')}</div>` : ''; // 영역 이동처(기획 보강 A3, 2026-12-07)
  if (b.chain) return `<ol class="chain">${b.chain.map((c) => `<li data-step="${esc(c.step)}"><b>${esc(c.label)}</b>${br(c.text)}${c.src ? `<span class="src">${esc(c.src)}</span>` : ''}</li>`).join('')}</ol>`;
  return '';
}
// doc = { title, kicker, sub, meta: [[이름, 값]], scope, exampleTag, brand, headerSmall, sections: [{ title, lead, blocks }], foot }
export function renderDoc(doc) {
  const secs = doc.sections.filter((s) => (s.blocks || []).some((b) => block(b)));
  const cover = `${doc.exampleTag ? `<p class="example">[${esc(doc.exampleTag)}] 예시 자료로 만든 문서입니다</p>` : ''}${doc.review ? '<p class="example review">검토본 — 설명 문장은 담당자 확인 전입니다. 공식 제출본이 아닙니다.</p>' : ''}<header class="cover"><div class="cover-top">${lockup(doc.brand)}<small>${br(doc.headerSmall || '')}</small></div>`
    + `${doc.kicker ? `<p class="kicker">${esc(doc.kicker)}</p>` : ''}<h1>${br(doc.title)}</h1>${doc.sub ? `<p class="sub">${br(doc.sub)}</p>` : ''}`
    + `<ul class="meta">${(doc.meta || []).map(([k, v]) => `<li><b>${esc(k)}</b>${esc(v)}</li>`).join('')}${doc.scope ? `<li><span class="pill">${esc(doc.scope)}</span></li>` : ''}</ul></header>`;
  const toc = secs.map((s, i) => `<li><a href="#sec-${i + 1}"><span>${String(i + 1).padStart(2, '0')}</span>${esc(s.title)}</a></li>`).join('');
  const body = secs.map((s, i) => `<section class="sec rise${s.appendix ? ' apx' : ''}" id="sec-${i + 1}" aria-labelledby="sec-${i + 1}-h"><div class="sec-head"><span class="sec-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h2 id="sec-${i + 1}-h">${esc(s.title)}</h2></div>${s.lead ? `<p class="lead">${br(s.lead)}</p>` : ''}${s.blocks.map(block).join('')}</section>`).join('\n');
  const foot = `<footer class="foot"><span>${esc(doc.foot || '')}</span><span>${esc(doc.brand?.wordmark || 'P.AXIS')}${doc.brand?.by ? ` by ${esc(doc.brand.by)}` : ''}</span></footer>`;
  return { cover, toc, body, foot, count: secs.length };
}
export function writeDoc(lib, outDir, doc) {
  const tplDir = path.join(lib, 'templates', 'doc');
  const tpl = fs.readFileSync(path.join(tplDir, 'doc.html'), 'utf8');
  const tokens = fs.readFileSync(path.join(lib, 'templates', 'pt', 'pt-tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\//g, '');
  const r = renderDoc(doc);
  const html = tpl.replace('/*__PT_TOKENS__*/', () => tokens).replace('<!--__TITLE__-->', () => esc(doc.title.replace(/\n/g, ' ')))
    .replace('<!--__COVER__-->', () => r.cover).replace('<!--__TOC__-->', () => r.toc).replace('<!--__BODY__-->', () => r.body).replace('<!--__FOOT__-->', () => r.foot);
  assertOutlineSafe(html, '문서'); // K-06
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(lib, 'templates', 'pt', 'assets', 'pretendard.woff2'), path.join(outDir, 'assets', 'pretendard.woff2'));
  for (const im of doc.images || []) { fs.mkdirSync(path.dirname(path.join(outDir, im.to)), { recursive: true }); fs.copyFileSync(im.from, path.join(outDir, im.to)); }
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  return { file: path.join(outDir, 'index.html'), sections: r.count };
}
// 정적 PDF(A4 세로) — 모션은 인쇄에서 끝난 모습으로
export function exportDocPdf(outDir) {
  const bin = findChrome(); if (!bin) throw new Error('크롬(또는 엣지)을 찾지 못했습니다 — CHROME_PATH 환경 변수에 실행 파일 경로를 적으세요.');
  const f = path.join(outDir, `${path.basename(outDir)}.pdf`); try { fs.rmSync(f, { force: true }); } catch { /* 없음 */ }
  headless(bin, [`--print-to-pdf=${f}`, '--no-pdf-header-footer', pathToFileURL(path.join(outDir, 'index.html')).href]);
  if (!fs.existsSync(f) || fs.statSync(f).size < 1000) throw new Error('PDF를 만들지 못했습니다(크롬 헤드리스 인쇄 실패).');
  return f;
}
