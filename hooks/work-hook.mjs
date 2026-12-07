// P.AXIS 작업 기록 훅(2차 — 실행 전후 파일 비교 자동 등록). 플러그인 hooks.json이 부른다.
//   node work-hook.mjs prompt   ← UserPromptSubmit(요청할 때)
//   node work-hook.mjs stop     ← Stop(응답이 끝날 때)
// P.AXIS 기본 모드 프로젝트 폴더에서만 paxis work hook-*로 넘기고, 그 밖에서는 아무것도 하지 않는다.
// 어떤 오류가 나도 대화를 막지 않고 아무것도 출력하지 않는다(요청 훅의 출력은 Claude 입력에 붙기 때문).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const which = process.argv[2] === 'stop' ? 'hook-stop' : 'hook-prompt';
try {
  let raw = ''; try { raw = fs.readFileSync(0, 'utf8'); } catch { raw = ''; }
  let inp = {}; try { inp = JSON.parse(raw || '{}'); } catch { inp = {}; }
  // 1) 가벼운 확인: 프로젝트 폴더(project.yaml)가 아니면 바로 끝
  let d = path.resolve(inp.cwd || process.cwd()); let proj = null;
  for (let i = 0; i < 6; i++) { if (fs.existsSync(path.join(d, 'project.yaml'))) { proj = d; break; } const up = path.dirname(d); if (up === d) break; d = up; }
  if (!proj) process.exit(0);
  const y = fs.readFileSync(path.join(proj, 'project.yaml'), 'utf8');
  if (!/^mode:\s*basic\s*$/m.test(y)) process.exit(0); // 기본 모드만(정밀 모드는 run start/finish가 기록)
  // 2) 쓸 수 있는 도구 찾기: 이 플러그인 폴더 → PAXIS_LIB → 담당자 PC 기본 위치
  const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  // PAXIS_HOOK_STRICT=1(상태 점검)이면 이 플러그인 폴더만 — 다른 위치의 도구로 대신 돌아 “통과”로 보이지 않게
  const cands = process.env.PAXIS_HOOK_STRICT ? [here] : [here, process.env.PAXIS_LIB, 'C:/P.AXIS/agency-library'].filter(Boolean);
  const lib = cands.find((c) => fs.existsSync(path.join(c, 'tools', 'paxis.mjs')) && fs.existsSync(path.join(c, 'tools', 'node_modules', 'yaml')));
  if (!lib) process.exit(0);
  spawnSync(process.execPath, [path.join(lib, 'tools', 'paxis.mjs'), 'work', which, '--project', proj], { input: raw, stdio: ['pipe', 'ignore', 'ignore'], timeout: 15000 });
} catch { /* 대화를 막지 않음 */ }
process.exit(0);
