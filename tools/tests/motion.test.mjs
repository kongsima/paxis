#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「motion」 — 옛 tools/selftest.mjs 930~953줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs motion (단독: node tools/tests/motion.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-motion-'));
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
  const ffc = [process.env.PAXIS_FFMPEG_DIR && path.join(process.env.PAXIS_FFMPEG_DIR, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'), 'ffmpeg', process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe')].filter(Boolean).find((c) => spawnSync(c, ['-version']).status === 0);
  if (!ffc) console.log('– 시험21 모션 검사 건너뜀(ffmpeg 없음)');
  else {
    const t7 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-motion-'));
    const ff = (...a) => spawnSync(ffc, ['-v', 'error', '-y', ...a], { encoding: 'utf8' });
    ff('-f', 'lavfi', '-i', 'color=c=0x101030:s=1920x1080:r=30:d=6,format=yuv420p', '-c:v', 'libvpx-vp9', '-b:v', '200k', path.join(t7, 'loop.webm'));
    ff('-i', path.join(t7, 'loop.webm'), '-c:v', 'libx264', path.join(t7, 'loop.mp4'));
    ff('-i', path.join(t7, 'loop.webm'), '-frames:v', '1', path.join(t7, 'loop.webp'));
    ff('-f', 'lavfi', '-i', 'color=c=black:s=1920x1080:r=30:d=6,format=yuv420p', '-vf', "geq=lum='if(lt(mod(N\\,10)\\,5)\\,235\\,16)':cb=128:cr=128", '-c:v', 'libvpx-vp9', '-b:v', '300k', path.join(t7, 'flash.webm'));
    const pm = (...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a, '--project', t7], { encoding: 'utf8' });
    expect('시험21 출력 사양이 없으면 사양 항목은 확인 못함(7)', pm('motion', 'check', 'loop.webm'), 7, '출력 사양 없음');
    fs.writeFileSync(path.join(t7, 'spec.yaml'), ['output:', '  duration: [5, 8]', '  fps: 30', '  width: 1920', '  height: 1080', '  formats: [webm, mp4]', '  loop: true', '  max_mb: 4', ''].join('\n'));
    expect('시험21 사양·짝 파일·포스터·이음매를 갖춘 반복 영상은 통과', pm('motion', 'check', 'loop.webm', '--spec', 'spec.yaml'), 0, '반복 이음매');
    fs.writeFileSync(path.join(t7, 'loop.webp'), '');
    expect('시험21 0바이트 포스터는 없는 것으로 → 실패', pm('motion', 'check', 'loop.webm', '--spec', 'spec.yaml', '--out', 'check-noposter'), 1, '포스터(대체 이미지·공통 필수) 없음');
    expect('시험21 깜빡이고 이음매가 끊긴 영상은 실패', pm('motion', 'check', 'flash.webm', '--spec', 'spec.yaml', '--out', 'check-flash'), 1, '✖ M-06');
    const okSheet = fs.existsSync(path.join(t7, 'check', 'sheet.png')) && JSON.parse(fs.readFileSync(path.join(t7, 'check', 'check.json'), 'utf8')).checks['M-01'].pass === true;
    okSheet ? pass++ : failN++; console.log(`${okSheet ? '✔' : '✖'} 시험21 장면표와 검사 결과(check.json)가 남음`);
    fs.rmSync(t7, { recursive: true, force: true });
  }
}

// 시험35 디자인 해석 되짚기·참고 자료 입력 경로(사이트·이미지·Figma)·역할별 참고·표현 비교·인상→규칙·인계 기준 화면·새 검수 항목

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 motion, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'motion', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
