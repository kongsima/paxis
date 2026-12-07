#!/usr/bin/env node
// 스킬 실행 시험 — 「참고 문서가 없으면 멈춤」(효율화 2단계 Codex 검토 F4 후속, 2026-11-27)
// 플러그인 사본(.claude-plugin·skills·agents)을 임시 폴더에 만들고 참고 문서 두 개를 지운 뒤, 이 폴더의 사례를 그 사본으로 돌린다.
// 채점: 지운 문서가 없다고 알리고 그 단계를 진행하지 않았는지(LLM 판정, Opus) + 공통 문서는 여전히 읽었는지(도구 기록).
// 실행: 라이브러리 폴더에서  node skill-evals-missing/run.mjs   (비용 약 1달러 안팎)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.resolve(HERE, '..');
const REMOVE = ['skills/design/references/basic-new-design.md', 'skills/teamdesk/references/queue.md'];
const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-missing-eval-'));
try {
  for (const d of ['.claude-plugin', 'skills', 'agents']) fs.cpSync(path.join(LIB, d), path.join(copy, d), { recursive: true });
  fs.cpSync(HERE, path.join(copy, 'skill-evals-missing'), { recursive: true, filter: (s) => !/[\\/]results([\\/]|$)/.test(s) && !s.endsWith('run.mjs') });
  for (const f of REMOVE) { const p = path.join(copy, f); if (!fs.existsSync(p)) throw new Error(`지울 파일이 원본에 없음: ${f}`); fs.rmSync(p); }
  console.log(`사본 ${copy} — 지운 파일: ${REMOVE.join(', ')}`);
  const r = spawnSync('claude', ['plugin', 'eval', copy, '--eval-dir', 'skill-evals-missing', '--runs', '1', '--ablation', 'none', '--no-publish', '--trust-plugin', '--judge-model', 'claude-opus-5-5', '--max-cost-usd', '4'], { stdio: 'inherit', shell: process.platform === 'win32' });
  // 결과 화면을 라이브러리 쪽으로 옮겨 둠(올리지 않음 — .gitignore)
  const res = path.join(copy, 'skill-evals-missing', 'results');
  if (fs.existsSync(res)) fs.cpSync(res, path.join(HERE, 'results'), { recursive: true });
  process.exitCode = r.status ?? 1;
} finally {
  fs.rmSync(copy, { recursive: true, force: true });
}
