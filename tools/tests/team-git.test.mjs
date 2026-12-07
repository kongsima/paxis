#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「team-git」 — 옛 tools/selftest.mjs 745~780줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs team-git (단독: node tools/tests/team-git.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-team-git-'));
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
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-team-'));
  const g = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=시험', '-c', 'user.email=t@example.invalid', '-c', 'core.autocrlf=false', ...a], { cwd, encoding: 'utf8' });
  const pt = (proj, ...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', proj], { encoding: 'utf8' });
  const seed = path.join(base, 'seed');
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', seed, '--id', 'team', '--name', '팀 협업 시험', '--client', '가상'], { encoding: 'utf8' });
  g(seed, 'init', '-q', '-b', 'main'); g(seed, 'add', '-A'); g(seed, 'commit', '-q', '-m', '시작');
  g(base, 'clone', '-q', '--bare', seed, 'remote.git');
  const A = path.join(base, 'pcA'); const B = path.join(base, 'pcB');
  g(base, 'clone', '-q', 'remote.git', 'pcA'); g(base, 'clone', '-q', 'remote.git', 'pcB');
  const decA = pt(A, 'decision', 'add', '--decision', 'A안 방향', '--reason', '첫 화면 강조', '--by', 'PM').stdout.trim().split('\n').pop();
  g(A, 'add', '-A'); g(A, 'commit', '-q', '-m', 'A 결정'); g(A, 'push', '-q');
  expect('시험24 다른 PC의 새 기록이 있으면 기록 전에 멈춤', pt(B, 'decision', 'add', '--decision', 'B 결정', '--reason', '시험', '--by', 'PM'), 4, '새 기록이 1건');
  const decB = pt(B, 'decision', 'add', '--decision', 'B 결정(받기 전)', '--reason', '오프라인 작업', '--by', 'PM', '--allow-behind').stdout.trim().split('\n').pop();
  g(B, 'add', '-A'); g(B, 'commit', '-q', '-m', 'B 결정');
  const pull = g(B, 'pull', '-q', '--no-rebase', '--no-edit');
  const dY = fs.readFileSync(path.join(B, 'decisions.yaml'), 'utf8');
  const okMerge = pull.status === 0 && dY.includes(decA) && dY.includes(decB) && decA !== decB && /^DEC-001-[a-z0-9]{6}$/.test(decA) && /^DEC-001-[a-z0-9]{6}$/.test(decB);
  okMerge ? pass++ : failN++; console.log(`${okMerge ? '✔' : '✖'} 시험24 두 PC가 같은 순번(001)으로 결정해도 번호가 다르고, 병합 뒤 둘 다 남음${okMerge ? '' : `\n${pull.stdout}${pull.stderr}\n${dY}`}`);
  expect('시험24 병합 뒤 형식 검사 통과', pt(B, 'validate'), 0);
  // 참여 창구 의견 가져오기: 원본 의견 ID로 중복 방지(같은 파일 두 번, 파일 안 중복 포함)
  const rB = pt(B, 'run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--skill', 'rfp-analysis@0.5.2', '--executor', '담당자', '--instruction', '요청 분석 시작', '--by', 'PM', '--allow-behind').stdout.trim().split('\n').pop();
  const posts = [{ uuid: '7f1c2d3e-0000-4000-8000-000000000001', kind: 'opinion', text: '검토 대기를 첫 화면에', author: '김기획', createdAt: '2026-11-19T01:00:00Z' }, { uuid: '7f1c2d3e-0000-4000-8000-000000000002', kind: 'reply', replyTo: '7f1c2d3e-0000-4000-8000-000000000001', text: '좋아요, 카드 위로', author: '박디자인' }, { uuid: '7f1c2d3e-0000-4000-8000-000000000001', kind: 'opinion', text: '검토 대기를 첫 화면에', author: '김기획' }];
  fs.writeFileSync(path.join(B, 'posts.json'), JSON.stringify(posts));
  expect('시험24 의견에 원본 ID가 없으면 거부', (fs.writeFileSync(path.join(B, 'bad.json'), JSON.stringify([{ text: '원본 ID 없음' }])), pt(B, 'inbox', 'import', '--file', 'bad.json')), 1, '원본 ID');
  const i1 = pt(B, 'inbox', 'import', '--file', 'posts.json', '--out', 'res1.json');
  const i2 = pt(B, 'inbox', 'import', '--file', 'posts.json', '--out', 'res2.json');
  const res1 = JSON.parse(fs.readFileSync(path.join(B, 'res1.json'), 'utf8')); const res2 = JSON.parse(fs.readFileSync(path.join(B, 'res2.json'), 'utf8'));
  const runY = fs.readFileSync(path.join(B, 'runs', `${rB}.yaml`), 'utf8');
  const okInbox = i1.status === 0 && i2.status === 0 && res1.filter((r) => r.status === 'recorded').length === 2 && res2.every((r) => r.status === 'duplicate') && res2[0].ins === res1[0].ins
    && (runY.match(/source_uid:/g) || []).length === 2 && runY.includes('channel: 팀데스크') && runY.includes('[답변 → 7f1c2d3e-0000-4000-8000-000000000001] 좋아요');
  okInbox ? pass++ : failN++; console.log(`${okInbox ? '✔' : '✖'} 시험24 참여 창구 의견을 두 번 가져와도 한 번만 기록(원본 ID가 지시 기록에 남음)${okInbox ? '' : `\n${i1.stdout}${i1.stderr}${i2.stdout}`}`);
  fs.rmSync(base, { recursive: true, force: true });
}

// 시험32 디자인 디렉팅 보조 — 추천 칸·적합도·캡처, 보드 의견(영역·반응) 가져오기, 선택·조절값·조절 화면, 제작 요청 묶음, 보드 공유 자료

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 team-git, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'team-git', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
