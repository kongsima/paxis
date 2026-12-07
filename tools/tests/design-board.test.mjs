#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「design-board」 — 옛 tools/selftest.mjs 781~856줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs design-board (단독: node tools/tests/design-board.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-design-board-'));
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
  const tA = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-board-'));
  const pa = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', tA], { encoding: 'utf8' });
  const RA = (f) => path.join(tA, f);
  const last = (r) => r.stdout.trim().split('\n').pop();
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', tA, '--id', 'board-test', '--name', '보드 시험', '--client', '가상', '--stage', '03-design'], { encoding: 'utf8' });
  const rd = last(pa('run', 'start', '--stage', '03-design', '--target', 'system', '--skill', 'design@0.3.5', '--executor', '실행자A', '--instruction', '방향 2안', '--by', '박디자인'));
  fs.mkdirSync(RA('03-design/directions'), { recursive: true });
  fs.writeFileSync(RA('03-design/directions/DIR-A.html'), '<html><body><h1>A</h1></body></html>');
  fs.writeFileSync(RA('03-design/directions/DIR-B.html'), '<html><body><section class="hero" data-paxis-param="speed:0.2:2:0.1;blur:0:40:1:px" style="--speed:1;--blur:8px"><h1>B</h1></section></body></html>');
  fs.writeFileSync(RA('03-design/directions/a-desk.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  fs.writeFileSync(RA('briefs/03-design.yaml'), 'screens: [SCR-001 메인]\ncriteria: [첫 화면에서 전시 일정을 바로 찾는다, 긴 전시 제목이 깨지지 않는다]\nreal_content: [가장 긴 전시 제목 38자]\nopen_areas: [히어로 구도]\n');
  const dirs = (rec, shots = '') => `directions:\n  - { id: DIR-A, name: 일정 먼저, leads_with: 이번 주 전시 일정, structure: 일정 목록 + 필터, solves: [일정 찾기], tradeoffs: [브랜드 인상 약함], previews: [03-design/directions/DIR-A.html], status: candidate, fit: [{ criterion: 첫 화면에서 전시 일정을 바로 찾는다, level: strong }]${shots} }\n  - { id: DIR-B, name: 대표 이미지 먼저, leads_with: 대표 전시 이미지, structure: 큰 이미지 + 아래 일정, solves: [브랜드 인상], tradeoffs: [일정이 한 화면 아래], previews: [03-design/directions/DIR-B.html], status: candidate }\n${rec}`;
  fs.writeFileSync(RA('03-design/directions.yaml'), dirs('recommendation: { pick: DIR-Z, why: [첫 화면에서 전시 일정을 바로 찾는다], risks: [브랜드 인상 약함] }\n'));
  expect('시험32 추천이 후보에 없으면 오류', pa('design', 'check'), 1, 'recommendation.pick');
  fs.writeFileSync(RA('03-design/directions.yaml'), dirs('recommendation: { pick: DIR-A, why: [요즘 유행이라서], risks: [브랜드 인상 약함] }\n', ', shots: { desktop: 03-design/directions/none.png }'));
  const cBad = pa('design', 'check');
  const okBad = cBad.status === 1 && (cBad.stdout + cBad.stderr).includes('비교 화면 캡처') && (cBad.stdout + cBad.stderr).includes('판단 기준(criteria)');
  okBad ? pass++ : failN++; console.log(`${okBad ? '✔' : '✖'} 시험32 없는 캡처는 오류, 기준과 이어지지 않는 추천 근거는 경고${okBad ? '' : '\n' + cBad.stdout + cBad.stderr}`);
  fs.writeFileSync(RA('03-design/directions.yaml'), dirs('recommendation: { pick: DIR-A, why: [첫 화면에서 전시 일정을 바로 찾는다], risks: [브랜드 인상 약함], ask: [브랜드 인상을 얼마나 우선할지] }\n', ', shots: { desktop: 03-design/directions/a-desk.png }'));
  expect('시험32 추천·적합도·캡처가 맞으면 통과', pa('design', 'check'), 0, '통과');
  // 보드 의견: 영역 표시·방향 반응 → 지시 기록(구조화 칸)
  fs.writeFileSync(RA('board.json'), JSON.stringify([
    { uuid: '9a000000-0000-4000-8000-000000000001', kind: 'ref-note', text: '상단 일정 띠의 밀도가 좋다', project: 'board-test', image: '/_blob/abc123', label: '○○미술관 메인', rect: [10, 5.55, 80, 20], author: '김기획', createdAt: '2026-11-20T01:00:00Z' },
    { uuid: '9a000000-0000-4000-8000-000000000002', kind: 'reaction', text: '일정이 한 화면 아래라 걱정', project: 'board-test', direction: 'DIR-B', stance: 'concern', author: '이개발', createdAt: '2026-11-20T01:01:00Z' }]));
  const imp = pa('inbox', 'import', '--file', 'board.json', '--run', rd, '--out', 'board-res.json');
  const res = JSON.parse(fs.readFileSync(RA('board-res.json'), 'utf8'));
  const runY = fs.readFileSync(RA(`runs/${rd}.yaml`), 'utf8');
  const okImp = imp.status === 0 && res.length === 2 && /region:[\s\S]*image: \/_blob\/abc123[\s\S]*rect:/.test(runY) && /reaction:[\s\S]*direction: DIR-B[\s\S]*stance: concern/.test(runY) && runY.includes('[참고 영역 · ○○미술관 메인 (10,5.6,80,20)');
  okImp ? pass++ : failN++; console.log(`${okImp ? '✔' : '✖'} 시험32 보드의 영역 표시·방향 반응이 지시 기록(영역·반응 칸)으로 들어옴${okImp ? '' : '\n' + imp.stdout + imp.stderr + runY}`);
  expect('시험32 영역·반응 칸이 실행 기록 스키마에 맞음', pa('validate'), 0);
  const insRef = res[0].ins;
  const decF = last(pa('decision', 'add', '--decision', '미술관 참고는 재해석형', '--reason', '일정 밀도만', '--by', '박디자인', '--stage', '03-design'));
  const briefRef = (ins) => `references:\n  - { source: ○○미술관 메인, fidelity: reinterpret, decision: ${decF}, seen: viewed, take: [일정 띠 밀도], regions: [{ ins: ${ins} }] }\n`;
  fs.appendFileSync(RA('briefs/03-design.yaml'), briefRef('INS-999'));
  expect('시험32 영역 표시가 없는 지시 번호를 가리키면 오류', pa('design', 'check'), 1, '없는 번호 INS-999');
  fs.writeFileSync(RA('briefs/03-design.yaml'), fs.readFileSync(RA('briefs/03-design.yaml'), 'utf8').replace('INS-999', insRef));
  expect('시험32 영역 표시를 브리프 참고에 연결하면 통과', pa('design', 'check'), 0, '통과');
  // AD 선택(추천과 다름) → 결정·상태, 경고만
  expect('시험32 선택에는 이유·고른 사람 필수', pa('design', 'choose', 'DIR-B', '--by', '최AD'), 2, '사용법');
  expect('시험32 AD가 추천과 다른 안을 고름 → 결정 기록', pa('design', 'choose', 'DIR-B', '--reason', '브랜드 인상을 우선', '--by', '최AD', '--reject-others'), 0, '방향 선택: DIR-B');
  const decY = fs.readFileSync(RA('decisions.yaml'), 'utf8'); const dirY = fs.readFileSync(RA('03-design/directions.yaml'), 'utf8');
  // 후보는 원래 형식 그대로(한 줄) 상태만 바뀜 — design choose는 파일을 다시 쓰지 않고 그 칸만 고친다(시험43)
  const okCh = decY.includes('(추천 DIR-A과 다름)') && /"?id"?: ?"?DIR-B"?[^\n]*"?status"?: ?"?chosen/.test(dirY) && /"?id"?: ?"?DIR-A"?[^\n]*"?status"?: ?"?rejected/.test(dirY) && dirY.includes('pick: DIR-A');
  okCh ? pass++ : failN++; console.log(`${okCh ? '✔' : '✖'} 시험32 선택 결정에 추천과 다름이 남고 후보 상태·추천 칸이 유지됨${okCh ? '' : '\n' + decY + dirY}`);
  // 조절값·조절 화면
  expect('시험32 조절값에 스크립트 같은 값 → 거부', pa('design', 'params', 'DIR-B', '--values', 'speed=<script>', '--by', '최AD'), 1, '조절값 형식');
  expect('시험32 조절할 곳 없는 미리보기는 조절 화면을 만들지 않음', pa('design', 'tune', '03-design/directions/DIR-A.html', '--direction', 'DIR-A'), 1, 'data-paxis-param');
  expect('시험32 고른 조절값 저장', pa('design', 'params', 'DIR-B', '--values', 'speed=0.6,blur=12px', '--by', '최AD'), 0, '조절값 2개');
  expect('시험32 조절 화면(사본) 만들기', pa('design', 'tune', '03-design/directions/DIR-B.html', '--direction', 'DIR-B'), 0, 'DIR-B.tune.html');
  const tune = fs.readFileSync(RA('03-design/directions/DIR-B.tune.html'), 'utf8');
  const okTune = tune.includes('id="paxis-tune"') && tune.includes('"speed":0.6') && tune.includes('design params DIR-B') && !fs.readFileSync(RA('03-design/directions/DIR-B.html'), 'utf8').includes('paxis-tune');
  okTune ? pass++ : failN++; console.log(`${okTune ? '✔' : '✖'} 시험32 조절 화면은 사본에만 패널을 붙이고 저장한 값을 불러옴`);
  // 제작 요청 묶음
  fs.writeFileSync(RA('03-design/direction.yaml'), 'chosen: DIR-B\nwhy: 브랜드 인상을 먼저\nhierarchy: [대표 이미지, 일정]\nlayout:\n  - { rule: "일정은 첫 스크롤 안", level: required, scope: 메인, reason: 우려 반영 }\ntypography: [긴 제목 두 줄]\n');
  expect('시험32 제작 요청 묶음', pa('design', 'handoff'), 0, '승인 전 초안');
  const ho = fs.readFileSync(RA('03-design/handoff.md'), 'utf8');
  const okHo = ho.includes('**DIR-B 대표 이미지 먼저**') && ho.includes(`짚은 영역 ${insRef}`) && ho.includes('`--speed`: 0.6') && ho.includes('[필수] 일정은 첫 스크롤 안') && ho.includes('우려 · 이개발') && ho.includes('가장 긴 전시 제목 38자') && ho.includes('히어로 구도') && ho.includes('고른 안과 다름');
  okHo ? pass++ : failN++; console.log(`${okHo ? '✔' : '✖'} 시험32 묶음에 승인 방향·짚은 영역·조절값·필수 규칙·팀 반응·실제 콘텐츠·열린 영역${okHo ? '' : '\n' + ho}`);
  // 보드 공유 자료: 기본 공유에는 없음, --share-design에서만. 캡처는 자산 지도가 없으면 올릴 목록으로
  pa('desk', '--share-dir', 'share1');
  const okNo = !fs.existsSync(RA('share1/design'));
  pa('desk', '--share-dir', 'share2', '--share-design');
  const ds2 = JSON.parse(fs.readFileSync(RA('share2/design/board-test.json'), 'utf8'));
  const up = JSON.parse(fs.readFileSync(RA('share2/design-assets/_upload.json'), 'utf8'));
  fs.writeFileSync(RA('amap.json'), JSON.stringify({ 'board-test': { '03-design/directions/a-desk.png': '/_blob/deadbeef' } }));
  pa('desk', '--share-dir', 'share3', '--share-design', '--asset-map', 'amap.json');
  const ds3 = JSON.parse(fs.readFileSync(RA('share3/design/board-test.json'), 'utf8'));
  pa('desk', '--out', 'desk-local.html');
  const loc = fs.readFileSync(RA('desk-local.html'), 'utf8');
  const okSh = okNo && ds2.recommendation.pick === 'DIR-A' && ds2.directions[0].shots.desktop === null && up[0].path === '03-design/directions/a-desk.png' && ds3.directions[0].shots.desktop === '/_blob/deadbeef' && !JSON.stringify(ds3).includes(tA.replace(/\\/g, '/')) && loc.includes('"design":{') && loc.includes('data-ptab="board"');
  okSh ? pass++ : failN++; console.log(`${okSh ? '✔' : '✖'} 시험32 보드 자료는 --share-design에서만, 캡처는 자산 주소로(내 컴퓨터 경로 없음), 내 컴퓨터용 화면에도 보드${okSh ? '' : '\n' + JSON.stringify({ okNo, ds2, up, ds3 })}`);
  fs.rmSync(tA, { recursive: true, force: true });
}

// 시험33 모든 P.AXIS 화면 틀이 팀데스크와 같은 토큰 원본을 쓰는지(2026-11-20 사용자 지시)

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 design-board, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'design-board', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
