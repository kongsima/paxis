#!/usr/bin/env node
// P.AXIS 자가 시험 — 전체 실행 입구(예전 명령 그대로 쓰도록 남김).
// 2026-11-27 효율화 1단계: 시험 본문은 tools/tests/<영역>.test.mjs로 나뉘었고, 실행은 tools/test.mjs가 맡는다.
//   node tools/selftest.mjs            = node tools/test.mjs --all --final   (더 고칠 것이 없을 때 main 합치기·게시 직전 맨 마지막에 한 번)
//   작은 수정은                         node tools/test.mjs           (바뀐 파일에 맞는 영역만 — 영향 지도 tools/tests/map.yaml)
//   정밀 흐름 시험 프로젝트를 남기려면    node tools/tests/precise-flow.test.mjs --keep <폴더>
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--keep')) { console.error('--keep은 이제 영역 하나에만 씁니다: node tools/tests/precise-flow.test.mjs --keep <폴더>'); process.exit(2); }
const r = spawnSync(process.execPath, [path.join(TOOLS, 'test.mjs'), '--all', '--final', ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
