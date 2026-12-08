// 과정 문서 — 정리본으로 그리는 쉬운 보고서(2026-12-07 보고서 정리 설계안 2차, docs/paxis-report-plain.md)
//  과정 발표와 같은 정리본(process/digest-<단계>.yaml)을 읽어, 같은 내용을 문서로 그린다. 버전 나열은 내부용 부록으로만.
//  대상별로 쓸 칸을 한 곳(pickFor)에서 고르고, 그린 글 전체에 고객용 누설 검사를 한 번 더 한다(Codex F1).
import { digestTargets, loadDigests } from './process-digest.mjs';
import { uiTokensCss } from './core.mjs';

const arr = (x) => [].concat(x ?? []).filter((v) => v !== null && v !== undefined && v !== '');
const T = (x) => String((x && typeof x === 'object' ? x.text : x) ?? '').replace(/\s+/g, ' ').trim();
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 대상별 칸 고르기 — 발표(publish.mjs process)와 같은 규칙: 고객용은 지킨 것·피한 것과 프롬프트 지시(출발점·지킬 것·피할 것·확인 방법)를 싣지 않음
export function pickFor(d, client) {
  return {
    summary: T(d.summary), result: { title: T(d.result?.title), body: T(d.result?.body) },
    decided: { title: T(d.decided?.title), why: arr(d.decided?.why).map(T).filter(Boolean), candidates: arr(d.decided?.candidates).map((c) => ({ label: T(c.label), text: T(c.text), chosen: !!c.chosen })), feedback: d.decided?.feedback ? T(d.decided.feedback) : '' },
    made: { title: T(d.made?.title), steps: arr(d.made?.steps).slice(0, 6).map((s) => ({ label: T(s.label), text: T(s.text) })) },
    rules: client ? null : { keep: arr(d.rules?.keep).map(T).filter(Boolean), avoid: arr(d.rules?.avoid).map(T).filter(Boolean) },
    next: arr(d.next).slice(0, 3).map(T).filter(Boolean),
  };
}

// 정리본이 하나라도 있으면 이 길로. 반환: { html } | { errors } | null(정리본 없음 — 예전 기록 나열로)
export function plainProcessReport(dir, { client = false, scrub = null, project = {}, appendix = '' } = {}) {
  const ts = digestTargets(dir); if (!ts.length) return null;
  const DG = loadDigests(dir, { scrub: client ? scrub : null });
  if (!DG.some((r) => r.d)) return null;
  const bad = DG.filter((r) => r.errors.length);
  if (bad.length) return { errors: bad.flatMap((r) => r.errors.slice(0, 5).map((x) => `${r.t.label}: ${x}`)) };
  const S = DG.map((r) => ({ t: r.t, g: pickFor(r.d, client) }));
  const status = (t) => (t.confirm ? `확정 ${String(t.confirm.at || '').slice(0, 10)}` : '진행 중');
  const nextAll = S.flatMap((x) => x.g.next.map((n) => [x.t.label, n])).slice(0, 3);
  const li = (xs) => (xs.length ? `<ul>${xs.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : '');
  const glance = `<section class="glance" aria-labelledby="h-glance"><h2 id="h-glance">한눈에 보기</h2><table><thead><tr><th>단계</th><th>상태</th><th>핵심</th></tr></thead><tbody>${S.map(({ t, g }) => `<tr><th scope="row">${e(t.label)}</th><td>${e(status(t))}</td><td>${e(g.summary)}</td></tr>`).join('')}</tbody></table>`
    + (nextAll.length ? `<h3>남은 일</h3><ol>${nextAll.map(([l, n]) => `<li><b>${e(l)}</b> — ${e(n)}</li>`).join('')}</ol>` : '') + '</section>';
  const body = S.map(({ t, g }) => `<section aria-labelledby="h-${t.stage}"><h2 id="h-${t.stage}">${e(t.label)} <small>${e(status(t))}</small></h2>`
    + `<h3>무엇이 정해졌나</h3><p class="lead">${e(g.result.title)}</p>${g.result.body ? `<p>${e(g.result.body)}</p>` : ''}`
    + `<h3>어떻게 정했나</h3><p class="lead">${e(g.decided.title)}</p>${li(g.decided.why)}${g.decided.candidates.length ? `<ul class="cands">${g.decided.candidates.map((c) => `<li${c.chosen ? ' class="on"' : ''}><b>${e(c.label)}${c.chosen ? ' (고름)' : ''}</b>${c.text ? ` — ${e(c.text)}` : ''}</li>`).join('')}</ul>` : ''}${g.decided.feedback ? `<p>${e(g.decided.feedback)}</p>` : ''}`
    + `<h3>어떻게 만들었나</h3>${g.made.title ? `<p class="lead">${e(g.made.title)}</p>` : ''}<ol>${g.made.steps.map((s) => `<li><b>${e(s.label)}</b>${s.text ? ` — ${e(s.text)}` : ''}</li>`).join('')}</ol>`
    + (g.rules ? `<h3>지킨 것과 피한 것</h3><div class="two"><div><h4>지킨 것</h4>${li(g.rules.keep)}</div><div><h4>피한 것</h4>${li(g.rules.avoid)}</div></div>` : '')
    + (g.next.length ? `<h3>남은 일</h3>${li(g.next)}` : '') + '</section>').join('');
  const title = `${project.name || project.id || '프로젝트'} — 지금까지 한 일`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><style>${uiTokensCss()}
body{margin:0;background:var(--color-background);color:var(--color-text-primary);font:16px/1.75 var(--font-family-base);word-break:keep-all}main{max-width:820px;margin:0 auto;padding:40px 20px 96px}
h1{font-size:30px;line-height:1.3;margin:0 0 6px}h2{font-size:22px;margin:48px 0 8px;padding-top:12px;border-top:2px solid var(--color-border)}h2 small{font-size:14px;font-weight:500;color:var(--color-text-secondary);margin-left:8px}
h3{font-size:16px;margin:24px 0 6px;color:var(--color-text-secondary)}h4{font-size:15px;margin:0 0 4px}.sub{color:var(--color-text-secondary);margin:0}.lead{font-size:18px;font-weight:600;margin:0 0 6px}
ul,ol{margin:0;padding-left:22px}li{margin:4px 0}.cands li.on{font-weight:600}.two{display:grid;gap:16px}@media (min-width:640px){.two{grid-template-columns:1fr 1fr}}
table{width:100%;border-collapse:collapse;margin:8px 0}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--color-border);vertical-align:top}thead th{font-size:13px;color:var(--color-text-secondary)}
.glance{background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(--radius-card,12px);padding:4px 20px 16px}.glance h2{border:0;margin-top:12px}
details{margin-top:48px;border-top:2px solid var(--color-border);padding-top:12px}summary{cursor:pointer;font-weight:600}
</style></head><body><main><h1>${e(title)}</h1><p class="sub">${client ? '고객 공유용' : '내부용'} · 쉬운 말로 정리한 보고서입니다. 발표와 같은 내용입니다.</p>${glance}${body}${!client && appendix ? `<details><summary>부록 — 버전 흐름(기록 그대로)</summary>${appendix}</details>` : ''}</main></body></html>`;
  // 그린 글 전체 누설 검사(고객용) — 칸마다 본 검사에 더해, 고른 칸을 이어 붙인 결과에서도 한 번 더(Codex F1)
  if (client && scrub) { const text = html.replace(/<style[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' '); if (scrub.hit(text)) return { errors: ['고객용 문서 글에 내부 정보(이름·비밀·내부 용어)가 남았습니다 — 정리본을 고쳐 주세요.'] }; }
  return { html, stages: S.length };
}
