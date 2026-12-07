#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「design-directing」 — 옛 tools/selftest.mjs 687~744줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs design-directing (단독: node tools/tests/design-directing.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-design-directing-'));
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
  const t9 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-direct-'));
  const p9 = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', t9], { encoding: 'utf8' });
  const R9 = (f) => path.join(t9, f);
  const last = (r) => r.stdout.trim().split('\n').pop();
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t9, '--id', 'direct', '--name', '디렉팅 시험', '--client', '가상', '--stage', '03-design'], { encoding: 'utf8' });
  const rd = last(p9('run', 'start', '--stage', '03-design', '--target', 'system', '--skill', 'design@0.3.0', '--executor', '실행자A', '--instruction', 'Kleon 느낌으로 대시보드', '--by', '박디자인'));
  const ins1 = p9('run', 'note', rd, '--kind', 'feedback', '--by', '김기획', '--text', '검토 대기가 첫 화면에 보였으면 해', '--channel', '메신저', '--received-at', '2026-11-18T09:00:00Z');
  const insId = ins1.stdout.trim().split('\n').pop();
  const decF = last(p9('decision', 'add', '--decision', 'Kleon은 참고 충실형', '--reason', '요청자가 카드 구성을 지정', '--by', '박디자인', '--stage', '03-design'));
  fs.mkdirSync(R9('03-design/directions'), { recursive: true });
  fs.writeFileSync(R9('03-design/directions/DIR-A.html'), '<h1>A</h1>'); fs.writeFileSync(R9('03-design/directions/DIR-B.html'), '<h1>B</h1>');
  fs.writeFileSync(R9('03-design/directions.yaml'), 'directions:\n  - { id: DIR-A, name: 카드 먼저, leads_with: 요약 카드, structure: 카드 격자, solves: [현황], tradeoffs: [밀도], previews: [03-design/directions/DIR-A.html], status: candidate }\n  - { id: DIR-B, name: 목록 먼저, leads_with: 검토 대기 목록, structure: 2단 목록, solves: [처리], tradeoffs: [개요 약함], previews: [03-design/directions/DIR-B.html], status: candidate }\n');
  const brief = (refs, extra = '') => `screens: [SCR-001 대시보드]\nreferences:\n${refs}\nproposals:\n  - { idea: 검토 대기 첫 화면, ins: ${insId}, by: 김기획, type: preference, relation: extends, status: proposed }\n${extra}`;
  fs.writeFileSync(R9('briefs/03-design.yaml'), brief('  - { source: kleon, fidelity: faithful, seen: url-only, take: [숫자·아이콘 카드] }'));
  expect('시험23 자유도는 사람의 결정 번호로만 정함', p9('design', 'check'), 1, '사람의 결정');
  fs.writeFileSync(R9('briefs/03-design.yaml'), brief(`  - { source: kleon, fidelity: faithful, decision: ${decF}, seen: url-only, take: [숫자·아이콘 카드] }`));
  expect('시험23 충실형인데 실제 이미지를 안 봄 → 오류', p9('design', 'check'), 1, 'seen: viewed');
  fs.writeFileSync(R9('briefs/03-design.yaml'), brief(`  - { source: kleon, fidelity: faithful, decision: ${decF}, seen: viewed, take: [숫자·아이콘 카드] }\n  - { source: dribbble-x, fidelity: free, decision: ${decF}, seen: viewed }`, 'assumptions:\n  - { text: 주 사용자는 PM, basis: 추정, impact: high, status: confirmed }\n'));
  expect('시험23 영향 큰 가정을 근거 없이 확정 → 오류', p9('design', 'check'), 1, '영향이 큰 가정');
  fs.writeFileSync(R9('briefs/03-design.yaml'), brief(`  - { source: kleon, fidelity: faithful, decision: ${decF}, seen: viewed, take: [숫자·아이콘 카드] }\n  - { source: dribbble-x, fidelity: free, decision: ${decF}, seen: viewed }`, `assumptions:\n  - { text: 주 사용자는 PM, basis: 추정, impact: high, status: confirmed, ins: ${insId} }\n`));
  expect('시험23 의견 연결·자유도·가정이 맞으면 통과', p9('design', 'check'), 0, '통과');
  // 규칙 강도: 필수 규칙은 범위·이유 필수, 문자열 규칙은 그대로 통과(호환)
  fs.writeFileSync(R9('03-design/direction.yaml'), 'chosen: DIR-A\nwhy: 카드\nhierarchy: [요약]\nlayout:\n  - { rule: "본문 최대 폭 없음", level: required }\ntypography: [두 줄까지]\n');
  expect('시험23 필수 규칙에 범위·이유 없음 → 스키마 오류', p9('validate'), 1, 'direction.yaml');
  fs.writeFileSync(R9('03-design/direction.yaml'), 'chosen: DIR-A\nwhy: 카드\nhierarchy: [요약]\nlayout:\n  - { rule: "포커스 표시 2px", level: required, scope: 버튼·링크·입력, reason: KRDS·접근성 }\n  - 카드는 그림자로 구분\ntypography: [두 줄까지]\ndont: [모든 영역을 상자로 감싸지 않는다]\nopen_areas: [구도, 이미지]\n');
  expect('시험23 강도 혼합 규칙 형식 통과', p9('validate'), 0);
  // 검수: 의도 이탈
  expect('시험23 의도 이탈은 기준·영향 필수', p9('qa', 'add', 'dash.html', '--area', 'consistency', '--result', 'deviation', '--by', '박디자인'), 1, '--basis');
  expect('시험23 자유 제안형 참고와 다른 것은 이탈 아님', p9('qa', 'add', 'dash.html', '--area', 'consistency', '--result', 'deviation', '--basis', 'ref:dribbble-x', '--impact', '느낌 다름', '--keep', '카드 리듬', '--fix', '-', '--by', '박디자인'), 1, '이탈이 아닙니다');
  expect('시험23 완성도 문제에 유지할 매력 없으면 거부', p9('qa', 'add', 'dash.html', '--area', 'craft', '--result', 'fail', '--note', '평범함', '--impact', '인상 약함', '--by', '박디자인'), 1, '--keep');
  p9('qa', 'add', 'dash.html', '--area', 'consistency', '--check', 'C-05', '--result', 'deviation', '--basis', 'ref:kleon', '--impact', '선택한 숫자·아이콘 카드가 빠져 현황 파악이 느림', '--keep', '왼쪽 메뉴 비례·여백', '--fix', '요약 카드에 아이콘 받침과 큰 숫자 복원', '--by', '박디자인');
  expect('시험23 해소 안 된 의도 이탈 → 검수 보고 실패', p9('qa', 'report'), 1, '의도 이탈 1건');
  const qrep = fs.readFileSync(R9('03-design/qa-report.md'), 'utf8');
  const okQ = qrep.includes('유지: 왼쪽 메뉴 비례·여백') && qrep.includes('## 판단 차이');
  okQ ? pass++ : failN++; console.log(`${okQ ? '✔' : '✖'} 시험23 검수 보고에 유지할 매력·판단 차이`);
  p9('qa', 'add', 'dash.html', '--area', 'consistency', '--check', 'C-05', '--result', 'pass', '--evidence', '카드 복원 확인', '--evidence-kind', 'reference-compare', '--by', '박디자인');
  expect('시험23 재검수 통과하면 이탈 해소', p9('qa', 'report'), 0);
  // 반려: 지정 검토자만, 이유 필수
  fs.writeFileSync(R9('03-design/out.html'), '<p>시안</p>'); p9('run', 'output', rd, '--locator', '03-design/out.html'); p9('run', 'check', rd, '--name', 'qa', '--result', 'pass'); p9('run', 'finish', rd, '--status', 'review');
  expect('시험23 지정 검토자가 아니면 반려 기록 거부', p9('run', 'finish', rd, '--status', 'changes_requested', '--by', '아무개', '--reason', '느낌 다름'), 1, '지정 검토자');
  const reviewer = (fs.readFileSync(R9('project.yaml'), 'utf8').match(/03-design:\s*\[([^\]\n]+)\]/) || [, '아트디렉터'])[1].split(',')[0].trim();
  expect('시험23 지정 검토자의 반려 기록', p9('run', 'finish', rd, '--status', 'changes_requested', '--by', reviewer, '--reason', '숫자 카드가 빠짐'), 0);
  // 실행이 끝난 뒤 받은 의견 → after_close, pr-check 경고
  const late = p9('run', 'note', rd, '--kind', 'feedback', '--by', '이개발', '--text', '목록 행 높이를 줄여 줘');
  const okLate = late.stdout.includes('다음 수정 실행') && fs.readFileSync(R9(`runs/${rd}.yaml`), 'utf8').includes('after_close: true');
  okLate ? pass++ : failN++; console.log(`${okLate ? '✔' : '✖'} 시험23 끝난 실행에 받은 의견은 기록만 하고 다음 회차로 표시${okLate ? '' : '\n' + late.stdout + late.stderr}`);
  // 탐색 미리보기는 개발 입력 아님
  expect('시험23 탐색 미리보기를 개발 입력으로 → 거부', p9('run', 'start', '--stage', '05-dev', '--target', 'site', '--skill', 'dev@0.1.2', '--executor', '실행자A', '--inputs', '03-design/directions/DIR-A.html', '--allow-uncommitted'), 1, '탐색 미리보기');
  // 작업 요청 양식: 기준 버전 자동 기록
  fs.writeFileSync(R9('order.yaml'), 'mode: build\nkeep: [카드 리듬]\nchange: [검토 대기 위로]\nfree: [아이콘 표현]\ntargets: [SCR-001]\ndone_when: [1280px 첫 화면에 검토 대기 보임]\n');
  const ro = last(p9('run', 'start', '--stage', '03-design', '--target', 'system', '--variant', 'b', '--skill', 'design@0.3.0', '--executor', '실행자A', '--instruction', '검토 대기를 위로', '--order-file', 'order.yaml', '--cause', 'direction'));
  const okO = /order:[\s\S]*direction_sha256: [0-9a-f]{64}[\s\S]*done_when/.test(fs.readFileSync(R9(`runs/${ro}.yaml`), 'utf8'));
  okO ? pass++ : failN++; console.log(`${okO ? '✔' : '✖'} 시험23 작업 요청에 기준 버전(direction.yaml 지문)·완료 근거가 지시 기록과 함께 남음`);
  fs.rmSync(t9, { recursive: true, force: true });
}

// 시험24 팀 협업 — 두 PC(복제본 둘)가 같은 원격에 기록: 번호 안 겹침, 새 기록 있으면 멈춤, 덧붙인 기록 병합, 참여 창구 의견 중복 방지

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 design-directing, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'design-directing', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
