// 사용: node tools/score-cr.mjs <문제 requests.yaml> <결과 change-requests.yaml> [<결과2>]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('./package.json', import.meta.url));
const YAML = require('yaml');
const load = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));
const norm = (s) => String(s).replace(/\s+/g, '').replace(/[“”"'‘’]/g, '');
const [keyP, aP, bP] = process.argv.slice(2);
const key = load(keyP).requests;
const score = (label, p) => {
  const crs = load(p).change_requests || [];
  const pick = (k) => crs.find((c) => norm(c.text).length >= 4 && norm(k.text).length >= 4 && (norm(c.text).includes(norm(k.text)) || norm(k.text).includes(norm(c.text)))); // 빈 원문은 매칭하지 않음
  let cat = 0, req = 0, reqN = 0, exact = 0; const miss = [];
  const got = key.map((k) => {
    const c = pick(k);
    if (!c) { miss.push(`접수 안 됨: ${k.text.slice(0, 30)}`); return null; }
    if (norm(c.text) === norm(k.text)) exact++;
    if (c.category === k.expected.category) cat++; else miss.push(`분류 ${c.category || '-'} ≠ 정답 ${k.expected.category}: ${k.text.slice(0, 30)}`);
    if (k.expected.reqs.length) { reqN++; if (k.expected.reqs.every((r) => (c.impact?.reqs || []).includes(r))) req++; else miss.push(`REQ ${(c.impact?.reqs || []).join(',') || '-'} ≠ 정답 ${k.expected.reqs.join(',')}: ${k.text.slice(0, 30)}`); }
    return c.category || null;
  });
  console.log(`[${label}] 접수 ${crs.length}건 · 분류 일치 ${cat}/${key.length} · 관련 REQ 일치 ${req}/${reqN} · 원문 보존 ${exact}/${key.length}`);
  for (const m of miss) console.log(`   ${m}`);
  return got;
};
const A = score('A', aP);
if (bP) { const B = score('B', bP); const both = A.filter((x, i) => x && B[i]).length; const same = A.filter((x, i) => x && x === B[i]).length; console.log(`[A↔B] 분류 일치 ${same}/${both} (${both ? (same / both * 100).toFixed(0) : 0}%)`); }
