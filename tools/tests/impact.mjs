// 도구 수정의 영향 범위(함수 단위) — tools/test.mjs가 씀(2026-11-27 효율화 3단계).
//   바뀐 줄 → 그 줄을 품은 최상위 선언(lib/core.mjs·lib/shared.mjs·cmd/*.mjs의 `export …`) → 그 선언을 직·간접으로 쓰는 선언(역방향 닫힘)
//   → 영향받는 명령(입구 paxis.mjs의 switch case가 그 선언을 씀) → 그 명령 이름이 나오는 시험 영역.
// 보수적으로: 선언 밖 줄(불러오기·머리 주석)이 바뀌면 그 파일 전체, 이름 겹침은 쓴다고 봄(가려진 같은 이름도 포함), 명령 이름이 문자열로 나오면 그 영역이 쓴다고 봄.
// 판단할 수 없으면 null을 돌려주고, 실행기는 전체로 떨어진다.
import fs from 'node:fs';
import path from 'node:path';

// git diff -U0 본문 → 새 파일 기준 바뀐 줄 범위. 선언 줄(export …)을 지운 변경이 있으면 'all'(지운 함수를 쓰던 명령을 놓치지 않게 — Codex 3단계 검토 F1)
export function rangesFromDiff(text) {
  if (/^-export /m.test(text)) return 'all';
  const r = []; for (const m of text.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) { const a = Number(m[1]); const n = m[2] == null ? 1 : Number(m[2]); r.push([a, a + Math.max(n, 1) - 1]); }
  return r.length ? r : 'all';
}

const DECL = /^export (?:async function|function|const|let|class) ([A-Za-z_$][\w$]*)/;
const MORE = /(?:^|[;\s])export (?:async function|function|const|let|class) ([A-Za-z_$][\w$]*)/g;

function loadModules(TOOLS) {
  const files = ['lib/core.mjs', 'lib/shared.mjs', ...fs.readdirSync(path.join(TOOLS, 'cmd')).filter((f) => f.endsWith('.mjs')).map((f) => `cmd/${f}`)];
  const decls = []; // { file, name(s), from, to, text }
  for (const f of files) {
    const L = fs.readFileSync(path.join(TOOLS, f), 'utf8').split('\n'); const starts = [];
    L.forEach((l, i) => { if (DECL.test(l)) starts.push(i); });
    starts.forEach((s, k) => {
      const to = k + 1 < starts.length ? starts[k + 1] - 1 : L.length - 1;
      const names = [...L[s].matchAll(MORE)].map((m) => m[1]);
      decls.push({ file: f, names, from: s + 1, to: to + 1, text: L.slice(s, to + 1).join('\n') });
    });
    decls.push({ file: f, names: [], from: 1, to: starts.length ? starts[0] : L.length, text: '', head: true }); // 머리(불러오기·주석)
  }
  return decls;
}

// changes: Map<'tools/lib/core.mjs' 등, Array<[from,to]> | 'all'>
export function toolImpact(LIB, changes, areas) {
  const TOOLS = path.join(LIB, 'tools');
  const decls = loadModules(TOOLS); const byName = new Map(); for (const d of decls) for (const n of d.names) byName.set(n, d);
  const names = [...byName.keys()]; const tokenRe = /[A-Za-z_$][\w$]*/g;
  for (const d of decls) { d.uses = new Set(); if (d.head) continue; for (const m of d.text.matchAll(tokenRe)) if (byName.has(m[0]) && !d.names.includes(m[0])) d.uses.add(m[0]); }
  const changed = new Set(); const why = [];
  for (const [file, ranges] of changes) {
    const rel = file.replace(/^tools\//, ''); const ds = decls.filter((d) => d.file === rel);
    if (!ds.length) return null;
    const whole = ranges === 'all' || ranges.some(([a, b]) => ds.some((d) => d.head && a <= d.to));
    if (whole) { for (const d of ds) if (!d.head) changed.add(d); why.push(`${file} 전체(머리·불러오기 줄 바뀜 또는 줄 정보 없음)`); continue; }
    for (const [a, b] of ranges) for (const d of ds) if (!d.head && a <= d.to && b >= d.from) changed.add(d);
    why.push(`${file} — 바뀐 선언: ${[...changed].filter((d) => d.file === rel).map((d) => d.names[0]).join(', ') || '(없음)'}`);
  }
  // 역방향 닫힘: 바뀐 선언을 쓰는 선언
  const affected = new Set(changed); for (let grew = true; grew;) { grew = false; for (const d of decls) if (!affected.has(d) && [...d.uses].some((u) => affected.has(byName.get(u)))) { affected.add(d); grew = true; } }
  const affNames = new Set([...affected].flatMap((d) => d.names));
  // 입구: switch 앞부분(argv·dir 등)이 영향받는 이름을 쓰면 전체, case마다 영향받는 이름을 쓰면 그 명령
  const entry = fs.readFileSync(path.join(TOOLS, 'paxis.mjs'), 'utf8');
  const swAt = entry.indexOf('switch (cmd) {'); if (swAt < 0) return null;
  const loadAt = entry.indexOf('const LOADED = '); if (loadAt < 0) return null;
  const pre = entry.slice(entry.indexOf('const argv = '), loadAt); // 인자 해석(argv·cmd·dir) — 모듈 불러오기 줄(모든 명령 이름을 받음)은 제외
  if ([...pre.matchAll(tokenRe)].some((m) => affNames.has(m[0]))) return { areas: null, why: [...why, '입구(인자 해석 등)가 영향받는 이름을 씀 → 전체'] };
  const body = entry.slice(swAt); const caseRe = /\n\s*case '([^']+)':|\n\s*default:/g; const marks = [...body.matchAll(caseRe)];
  const cmds = new Set(); let def = false;
  marks.forEach((m, i) => { const seg = body.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : body.length); if ([...seg.matchAll(tokenRe)].some((t) => affNames.has(t[0]))) { if (m[1]) cmds.add(m[1]); else def = true; } });
  if (def) return { areas: null, why: [...why, '알 수 없는 명령 처리(default)가 영향받음 → 전체'] };
  // 영역: 명령 이름이 문자열로 나오면 씀. 도구 원본 글자를 읽는 영역(ui-tokens·desk-sync·basic-mode-2)은 도구가 바뀌면 늘 포함
  const SOURCE_READERS = ['ui-tokens', 'desk-sync', 'basic-mode-2'];
  const pick = new Set(SOURCE_READERS.filter((a) => areas.includes(a)));
  for (const a of areas) { const t = fs.readFileSync(path.join(TOOLS, 'tests', `${a}.test.mjs`), 'utf8'); if ([...cmds].some((c) => new RegExp(`['"]${c.replace(/[-]/g, '\\-')}['"]`).test(t))) pick.add(a); }
  return { areas: [...pick], why: [...why, `영향받는 선언 ${affected.size}개 → 명령 ${[...cmds].sort().join(', ') || '없음'}`] };
}
