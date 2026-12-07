// 채점 합산(protocol.md 6·7절): node tally.mjs <작업 폴더> [--out results.md]
//  blind/scores.json + sealed/key.json + runs/*/run.json(시간) → 방식별 최저값 먼저·평균·분포·수용률·선호·시간, 판단 규칙. 결과 표에는 점수만(고객 기획·캡처 없음)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WS = path.resolve(process.argv[2] || '.'); const oi = process.argv.indexOf('--out'); const OUT = oi > 0 ? path.resolve(process.argv[oi + 1]) : path.join(HERE, `results-${path.basename(WS)}.md`); // 회차별 파일 — 쌓아 둔 results.md를 덮어쓰지 않음
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const SJ = J(path.join(WS, 'blind', 'scores.json')); const scores = SJ.sets; const NOPICK = !!SJ.no_pick; const key = J(path.join(WS, 'sealed', 'key.json')).key;
const C = [['type', '타이포 구성'], ['layout', '레이아웃'], ['image', '사진·그래픽'], ['unique', '브랜드 표현'], ['finish', '완성도']];
const rows = Object.entries(key).map(([n, k]) => { const s = scores[n] || {}; const fail = k.failed;
  const v = Object.fromEntries(C.map(([c]) => [c, fail ? 1 : Number(s[c]) || null])); const sum = C.every(([c]) => v[c]) ? C.reduce((t, [c]) => t + v[c], 0) : null;
  let minutes = null; try { minutes = J(path.join(WS, 'runs', k.run, 'run.json')).minutes ?? null; } catch { /* 없음 */ }
  return { set: Number(n), run: k.run, method: k.run[0], fail, missing: k.missing || [], ...v, sum, accept: s.accept || null, rank: Number(s.rank) || null, minutes }; });
const empty = rows.filter((r) => r.sum == null); if (empty.length) { console.error(`✖ 점수가 빈 세트가 있습니다: ${empty.map((r) => `세트 ${r.set}`).join(', ')}`); process.exit(2); }
const by = (m) => rows.filter((r) => r.method === m);
const stat = (m) => { const xs = by(m); const sums = xs.map((r) => r.sum); return { n: xs.length, min: Math.min(...sums), mean: +(sums.reduce((a, b) => a + b, 0) / xs.length).toFixed(1), sums: sums.join(' · '),
  cmin: Object.fromEntries(C.map(([c]) => [c, Math.min(...xs.map((r) => r[c]))])), accept: `${xs.filter((r) => r.accept === 'yes').length}/${xs.length}`, acceptN: xs.filter((r) => r.accept === 'yes').length,
  picks: xs.filter((r) => r.rank === 1).length, minutes: xs.every((r) => r.minutes != null) ? +(xs.reduce((a, r) => a + r.minutes, 0) / xs.length).toFixed(0) : null, fails: xs.filter((r) => r.fail).length }; };
const LABEL = { A: '방식 A(기존)', B: '방식 B(3판)', C: '방식 C(선택·뼈대)', D: '대조: 3회차 방식 C(브랜드 없음)', E: '방식 E(파트장 지침)', F: '방식 F(파트장 지휘)' };
const ms = [...new Set(rows.map((r) => r.method))].sort(); const S = Object.fromEntries(ms.map((m) => [m, stat(m)]));
const A = S.A, B = S.B;
let verdict = !(A && B) ? '' : A.mean < 10 && B.mean < 10 ? '바닥 효과 — 방식 A·B 평균이 모두 10 미만(항목 평균 2 미만)이라 비교가 안 됨: 확장하지 말고 보완 후 1단계 다시(protocol 7절)'
  : B.min - A.min >= 3 && B.acceptN >= A.acceptN ? '3판 기본값 유지(방식 B 최저값이 3점 이상 높고 수용률이 낮지 않음)'
  : B.min < A.min ? '방식 B가 낮음 — 기본값 유지 여부를 담당자가 판단, 원인(질문·조사·비평)을 실행 기록으로 찾기'
  : '차이 3점 미만 — 2단계(성격이 다른 기획 2개 추가)로 확장';
if (S.C && B) verdict += `\n방식 C vs B: 최저 합계 ${S.C.min} vs ${B.min}(차이 ${S.C.min - B.min}) · 평균 ${S.C.mean} vs ${B.mean} · 수용 ${S.C.accept} vs ${B.accept} — ${S.C.min - B.min >= 3 && S.C.acceptN >= B.acceptN ? '방식 C를 기본 흐름 후보로(담당자 판단)' : '방식 C의 뚜렷한 이득 없음(차이 3점 미만 또는 수용률 낮음)'}`;
const col = (f) => ms.map((m) => f(S[m])).join(' | ');
const md = `# 디자인 편차 평가 — 결과 (${path.basename(WS)}, ${new Date().toISOString().slice(0, 10)})

규칙: \`protocol.md\` · 채점: 담당자 블라인드 · 점수만 기록(고객 기획·캡처는 작업 폴더에만)

## 방식별 (최저값 먼저)
| 지표 | ${ms.map((m) => LABEL[m] || m).join(' | ')} |
|---|${ms.map(() => '---').join('|')}|
| 최저 합계(25점 만점) | ${col((x) => x.min)} |
| 평균 합계 | ${col((x) => x.mean)} |
| 실행별 합계 | ${col((x) => x.sums)} |
${C.map(([c, l]) => `| 최저 ${l} | ${col((x) => x.cmin[c])} |`).join('\n')}
| 첫 제출 수용 | ${col((x) => x.accept)} |
| 그나마 나은 3개에 뽑힌 수 | ${NOPICK ? col(() => '고를 것 없음') : col((x) => x.picks)} |
| 실행 시간 평균(분) | ${col((x) => x.minutes ?? '-')} |
| 실패 | ${col((x) => x.fails)} |

## 세트별
| 세트 | 실행 | ${C.map(([, l]) => l).join(' | ')} | 합계 | 수용 | 3개에 뽑힘 |
|---|---|${C.map(() => '---').join('|')}|---|---|---|
${rows.sort((a, b) => a.set - b.set).map((r) => `| ${r.set} | ${r.run}${r.fail ? ' (실패)' : r.missing.length ? ` (일부 없음: ${r.missing.map((m) => m.replace(/\.png$/, '')).join(', ')})` : ''} | ${C.map(([c]) => r[c]).join(' | ')} | ${r.sum} | ${r.accept === 'yes' ? '예' : r.accept === 'not_yet' ? '아직' : '-'} | ${r.rank === 1 ? '★' : ''} |`).join('\n')}

## 판단(protocol 7절)
${verdict}

수정 부담·좋은 부분 훼손(protocol 5절)은 수정 과제를 돈 뒤 아래에 덧붙인다.
`;
fs.writeFileSync(OUT, md); console.log(`✔ 결과 → ${OUT}\n  ${verdict}`);
