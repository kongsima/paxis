// 사용: node tools/score-planning.mjs <A 프로젝트 폴더> [<B 프로젝트 폴더>]
// 정답 목록 대신 규칙으로 채점: 형식 검사, feature·content 연결률, 요구사항 무변경, 기능정의·아키텍처 문서, 실행자 간 비교.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(new URL('./package.json', import.meta.url));
const YAML = require('yaml');
const TOOL = new URL('./paxis.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const load = (p) => YAML.parse(fs.readFileSync(p, 'utf8'));
const score = (label, dir) => {
  const v = spawnSync(process.execPath, [TOOL, 'validate', '--project', dir], { encoding: 'utf8' });
  const reqs = load(path.join(dir, 'requirements.yaml')).requirements;
  const scr = (load(path.join(dir, 'screens.yaml')) || {}).screens || [];
  const need = reqs.filter((r) => ['feature', 'content'].includes(r.type)).map((r) => r.id);
  const linked = need.filter((id) => scr.some((s) => s.reqs.includes(id)));
  const forced = scr.flatMap((s) => s.reqs).filter((id) => !need.includes(id));
  const spec = fs.existsSync(path.join(dir, '02-planning/functional-spec.md')) ? fs.readFileSync(path.join(dir, '02-planning/functional-spec.md'), 'utf8') : '';
  const specCov = scr.filter((s) => spec.includes(s.id)).length;
  const arch = fs.existsSync(path.join(dir, '02-planning/architecture.md'));
  const noReq = scr.filter((s) => !s.reqs.length);
  const noReqWhy = noReq.filter((s) => s.notes).length;
  const kinds = Object.entries(scr.reduce((m, s) => ((m[s.kind || '-'] = (m[s.kind || '-'] || 0) + 1), m), {})).map(([k, n]) => `${k} ${n}`).join(', ');
  console.log(`[${label}] 형식 ${v.status === 0 ? '통과' : '실패'} · 화면 ${scr.length}개(${kinds}) · feature·content 연결 ${linked.length}/${need.length} · 그 밖 유형 연결 ${forced.length}건 · 기능정의에 화면 ${specCov}/${scr.length} · 아키텍처 ${arch ? '있음' : '없음'} · 요구사항 없는 화면 ${noReq.length}(이유 ${noReqWhy})`);
  if (v.status !== 0) console.log(v.stdout.split('\n').filter((l) => l.includes('-')).slice(0, 5).join('\n'));
  return Object.fromEntries(need.map((id) => [id, scr.filter((s) => s.reqs.includes(id)).length]));
};
const [aP, bP] = process.argv.slice(2);
const A = score('A', aP);
if (bP) {
  const B = score('B', bP);
  const ids = Object.keys(A); const same = ids.filter((id) => (A[id] > 1) === (B[id] > 1)).length;
  console.log(`[A↔B] 요구사항별 “여러 화면에 걸침” 판단 일치 ${same}/${ids.length}`);
}
