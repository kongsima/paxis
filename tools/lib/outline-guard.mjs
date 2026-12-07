// K-06 아웃라인 글자 단속(2026-12-04 「있던 없던 저 문제가 발생하지 않게 단속해」)
// 속이 빈(채움 투명) 아웃라인 글자는 글꼴의 윤곽선이 서로 겹치는 곳(한글 받침·획 교차, 대체 글꼴로 바뀐 글자, 붙은 글자)마다
// 안쪽 선이 그대로 보인다. 글꼴과 상관없이 막는 길은 하나 — 채움을 바탕색으로 두고 획을 먼저 그려(paint-order: stroke fill)
// 겹친 안쪽 선을 채움이 덮게 하는 것. 이 검사는 HTML 안의 CSS(스타일 블록·style 속성)에서
// 「획 있음 + 채움 투명 + 획 먼저 그리기 없음」인 선택자를 찾아낸다.
const STROKE_RE = /(?:-webkit-)?text-stroke(?:-width)?\s*:\s*([^;}{]+)/i;
const TRANSPARENT_RE = /(?:^|;|\s)(?:-webkit-text-fill-color|color)\s*:\s*(?:transparent|rgba?\([^)]*,\s*0(?:\.0+)?\s*\)|#[0-9a-f]{6}00|#[0-9a-f]{3}0)\s*(?:!important)?\s*(?:;|$)/i;
const PAINT_RE = /paint-order\s*:\s*stroke\b/i;
const zeroStroke = (v) => /^\s*(?:0(?:px|em|rem|cqw)?|none|initial|unset)\b/i.test(v);

function decls(css) {
  // 맨 안쪽 규칙(선택자{선언})만 — @media 안의 규칙도 같은 선택자로 모인다
  const out = []; const s = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of s.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim(); if (!sel || sel.startsWith('@')) continue;
    for (const one of sel.split(',')) out.push({ sel: one.trim().replace(/\s+/g, ' '), body: m[2] });
  }
  return out;
}

export function outlineTextRisks(html) {
  const text = String(html || '');
  const by = new Map(); const add = (sel, body) => { const r = by.get(sel) || { stroke: false, transparent: false, paint: false }; const st = body.match(STROKE_RE);
    if (st && !zeroStroke(st[1])) r.stroke = true; if (TRANSPARENT_RE.test(`;${body};`)) r.transparent = true; if (PAINT_RE.test(body)) r.paint = true; by.set(sel, r); };
  for (const m of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) for (const d of decls(m[1])) add(d.sel, d.body);
  let i = 0; for (const m of text.matchAll(/\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi)) add(`[style 속성 #${(i += 1)}]`, m[2] ?? m[3] ?? '');
  return [...by.entries()].filter(([, r]) => r.stroke && r.transparent && !r.paint).map(([sel]) => sel);
}

export const OUTLINE_RULE = 'K-06 아웃라인 글자';
export function outlineMessage(risks, where = '') {
  return `${OUTLINE_RULE}: 속이 빈 아웃라인 글자${where ? `(${where})` : ''}는 겹친 윤곽선이 그대로 보입니다 — ${risks.slice(0, 6).join(', ')}${risks.length > 6 ? ` 외 ${risks.length - 6}개` : ''}. `
    + '채움을 바탕색으로(color: <바탕색>) 두고 paint-order: stroke fill과 두 배 두께의 획으로 바꾸세요.';
}
// 만들어 쓰기 직전에 부른다 — 위험한 아웃라인이 있으면 파일을 쓰지 않고 멈춘다
export function assertOutlineSafe(html, where = '') {
  const risks = outlineTextRisks(html);
  if (risks.length) throw new Error(outlineMessage(risks, where));
  return true;
}
