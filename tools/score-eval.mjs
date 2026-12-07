// 사용: node tools/score-eval.mjs <정답 yaml> <결과 yaml> [<결과2 yaml>]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('./package.json', import.meta.url));
const YAML = require('yaml');
const load = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));
const norm = (s) => String(s).replace(/\s+/g, '');
const same = (a, b) => { const x = norm(a), y = norm(b); if (x.length < 4 || y.length < 4) return false; return x.includes(y) || y.includes(x); }; // 빈·너무 짧은 인용은 어떤 정답과도 맞추지 않는다(누락이 0%로 보이는 것 방지)
const [keyP, aP, bP] = process.argv.slice(2);
const key = load(keyP).requirements;
const score = (label, p) => {
  const r = load(p).requirements;
  const missed = key.filter((k) => !r.some((x) => same(x.source.quote, k.source.quote)));
  const typeMatch = key.filter((k) => r.some((x) => same(x.source.quote, k.source.quote) && x.type === k.type)).length;
  const extra = r.filter((x) => !key.some((k) => same(k.source.quote, x.source.quote)));
  console.log(`[${label}] 요구사항 ${r.length}건 · 누락 ${missed.length}/${key.length} (${(missed.length / key.length * 100).toFixed(0)}%) · 유형 일치 ${typeMatch}/${key.length} · 정답에 없는 인용 ${extra.length}건`);
  for (const m of missed) console.log(`   누락: ${m.id} ${m.title}`);
  for (const e of extra) console.log(`   추가: ${e.id} ${e.title} (p${e.source.page})`);
  return r;
};
const A = score('A', aP);
if (bP) {
  const B = score('B', bP);
  const quotes = [...new Set([...A, ...B].map((x) => norm(x.source.quote)))];
  let both = 0, same = 0; const diff = [];
  for (const q of quotes) {
    const ta = [...new Set(A.filter((x) => norm(x.source.quote) === q).map((x) => x.type))].sort().join('+');
    const tb = [...new Set(B.filter((x) => norm(x.source.quote) === q).map((x) => x.type))].sort().join('+');
    if (ta && tb) { both++; if (ta === tb) same++; else diff.push(`${ta} ≠ ${tb}: ${q.slice(0, 30)}…`); }
  }
  console.log(`[A↔B] 같은 인용 ${both}개 중 유형 일치 ${same}개 (${(same / both * 100).toFixed(0)}%)`);
  for (const d of diff) console.log(`   ${d}`);
}
