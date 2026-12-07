#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「release」 — 옛 tools/selftest.mjs 시험76(공개 검사·공개 묶음·새 PC 상태 점검)을 그대로 옮김 — 저장소에 올라가는 거의 모든 파일을 훑으므로 무엇이 바뀌든 함께 돈다(Codex 1단계 검토 F5).
// 실행: node tools/test.mjs release (단독: node tools/tests/release.test.mjs [--keep <폴더>])
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawnSync as rawSpawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS_URL = pathToFileURL(path.join(TOOLS, 'selftest.mjs')).href; // 옛 한 파일 위치 기준 상대 경로(./ptdeck.mjs 등)를 그대로 쓰기 위함
// 기존 시험(1~38)은 git 없이 도는 임시 프로젝트를 쓴다. 새 프로젝트는 git 저장소로 만들어지고(paxis new),
// run start는 git 저장소가 아니면 멈추므로 — 시험용 호출에만 명시적 옵션을 붙인다:
//   new → --no-git(저장소를 만들지 않음) · run start → --no-git-check(저장소가 아닐 때만 효과, 실행 기록에 “커밋 확인 안 함”으로 남음)
// 실제 동작(저장소 생성·멈춤)은 시험39가 이 옵션 없이(rawSpawn) 확인한다.
function spawnSync(cmd, args, opts) {
  if (cmd === process.execPath && Array.isArray(args) && args[0] === path.join(TOOLS, 'paxis.mjs')) {
    if (args[1] === 'new' && !args.includes('--no-git')) args = [...args, '--no-git'];
    if (args[1] === 'run' && args[2] === 'start' && !args.includes('--no-git-check')) args = [...args, '--no-git-check'];
  }
  return rawSpawn(cmd, args, opts);
}
const LIB = path.resolve(TOOLS, '..');
const FIX = path.join(LIB, 'evals', 'rfp-analysis', 'sample-hanbit');
const keepIdx = process.argv.indexOf('--keep');
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-desk-sync-'));
process.env.PAXIS_TEAM_DIR = path.join(os.tmpdir(), 'paxis-selftest-no-team'); // 이 PC의 실제 팀 설정을 읽지 않게(시험 77번은 자기 팀 설정을 씀)
process.env.PAXIS_TRANSCRIPTS = fs.mkdtempSync(path.join(os.tmpdir(), "paxis-selftest-transcripts-")); // 2차: 동기화가 실제 대화 기록을 읽지 않게(시험 75번이 가짜 기록을 넣음)
if (fs.existsSync(target) && fs.readdirSync(target).length) { console.error(`비어 있지 않은 폴더입니다: ${target}`); process.exit(2); }

let pass = 0, failN = 0;
const px = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', target], { encoding: 'utf8' });
const expect = (name, res, code, contains) => {
  const ok = res.status === code && (!contains || (res.stdout + res.stderr).includes(contains));
  ok ? pass++ : failN++;
  console.log(`${ok ? '✔' : '✖'} ${name}${ok ? '' : `  (기대 ${code}, 실제 ${res.status})\n${res.stdout}${res.stderr}`}`);
  return res.stdout.trim().split('\n').pop();
};
const P = (f) => path.join(target, f);
const RUN = ['--skill', 'rfp-analysis@0.5.1'];

{
  const tS = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-sync-'));
  const SX = (f) => path.join(tS, f);
  {
    const PX = (...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { encoding: 'utf8' });
    // 시험76 팀 작업 “가. 공개와 설치”: 공개 검사 0건 · 공개 묶음(내부 기록·담당자 전용 파일 제외, 설치 스크립트 저장소 채움, 이력 없음) · 상태 점검이 패키지 없는 사본을 실패로 잡음
    {
      const rc = PX('release', 'check');
      const out = SX('release76'); const rx0 = PX('release', 'export', '--out', out + '-nofinal', '--repo', 'example-org/paxis'); // 2026-12-01: 전체 시험 기록 없으면 공개 묶음 거부(release ready·export가 확인)
const rx = PX('release', 'export', '--out', out, '--repo', 'example-org/paxis', '--allow-no-final', '시험 — 전체 시험 기록 없이 묶음 내용만 확인');
      const has = (p) => fs.existsSync(path.join(out, p));
      const setup = has('install/setup.ps1') ? fs.readFileSync(path.join(out, 'install/setup.ps1'), 'utf8') : '';
      const cp = SX('doctor76'); for (const d of ['tools', 'hooks', '.claude-plugin']) fs.cpSync(path.join(LIB, d), path.join(cp, d), { recursive: true, filter: (s) => !s.includes('node_modules') });
      const dr = spawnSync(process.execPath, [path.join(cp, 'tools', 'doctor.mjs')], { encoding: 'utf8', timeout: 120000 });
      const ok76 = rc.status === 0 && /0건/.test(rc.stdout) && rx0.status === 0 && /전체 시험 기록 없이 공개 묶음을 만듭니다/.test(rx0.stdout + rx0.stderr) && /알림만/.test(rx0.stdout + rx0.stderr) && /전체 시험 기록 없이 공개 묶음을 만듭니다/.test(rx.stdout) && rx.status === 0 && !has('evals/internal-test') && !fs.readdirSync(path.join(out, 'config')).some((f) => f.endsWith('.local.txt')) && !has('.git') && setup.includes('example-org/paxis') && !setup.includes('{{PAXIS_REPO}}')
        && dr.status === 1 && /도구 패키지 — 없음/.test(dr.stdout) && /작업 기록 훅 — 기록이 남지 않음/.test(dr.stdout);
      ok76 ? pass++ : failN++; console.log(`${ok76 ? '✔' : '✖'} 시험76 공개 검사 0건 · 공개 묶음(내부 기록·담당자 전용 파일 제외, 설치 스크립트 저장소 채움, 이력 없음) · 상태 점검이 패키지 없는 사본의 도구·훅 실패를 잡음${ok76 ? '' : `\n${rc.stdout}${rc.stderr}\n${rx.stdout}${rx.stderr}\n${dr.stdout}${dr.stderr}`}`);
    }
  }
  fs.rmSync(tS, { recursive: true, force: true });
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 release, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'release', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
