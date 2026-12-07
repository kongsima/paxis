#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「precise-stages」 — 옛 tools/selftest.mjs 446~641줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs precise-stages (단독: node tools/tests/precise-stages.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-precise-stages-'));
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


const t3 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-design-'));
spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t3, '--id', 'design-only', '--name', '디자인만(샘플)', '--client', '사내', '--stage', '03-design'], { encoding: 'utf8' });
const okStage = /^stage: 03-design/m.test(fs.readFileSync(path.join(t3, 'project.yaml'), 'utf8'));
const lockV = /library_version: ([^\s]+)/.exec(fs.readFileSync(path.join(t3, 'library.lock'), 'utf8'))?.[1];
const pkgV = JSON.parse(fs.readFileSync(path.join(TOOLS, 'package.json'), 'utf8')).version;
lockV === pkgV ? pass++ : failN++; console.log(`${lockV === pkgV ? '✔' : '✖'} 시험9 새 프로젝트의 library.lock 버전 = 도구 버전 (${lockV})`);
okStage ? pass++ : failN++; console.log(`${okStage ? '✔' : '✖'} 시험9 1단계 없이 03-design부터 시작하는 프로젝트`);
expect('시험9 요구사항 없이도 형식 검사 통과', spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'validate', '--project', t3], { encoding: 'utf8' }), 0);
fs.rmSync(t3, { recursive: true, force: true });

// 시험18 단계 연결(통합 시험에서 찾은 끊긴 곳): project.yaml 등록, 조건부 승인, 단계 순서, 단계 표시·요구사항 상태, 검증 근거 추가, 묶음 사본 등록
{
  const t4 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-flow-'));
  const px4 = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', t4], { encoding: 'utf8' });
  const R4 = (f) => path.join(t4, f);
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t4, '--id', 'flow', '--name', '단계 연결 시험', '--client', '가상'], { encoding: 'utf8' });
  fs.writeFileSync(R4('sources/request-notes.md'), '요청자: 가상\n\n- 신제품 소개 페이지를 새로 만들어 주세요.\n');
  px4('extract', 'sources/request-notes.md', '--out', 'sources/source.txt');
  const ra = expect('시험18 1단계 실행', px4('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--skill', 'rfp-analysis@0.5.1', '--executor', '실행자A', '--instruction', '정리해 줘', '--by', 'PM'), 0);
  fs.writeFileSync(R4('requirements.yaml'), 'source_text: sources/source.txt\nrequirements:\n  - id: REQ-001\n    type: feature\n    title: 신제품 소개 페이지 제작\n    source: { file: sources/source.txt, page: 1, quote: "신제품 소개 페이지를 새로 만들어 주세요." }\n    acceptance: 신제품 소개 페이지가 열린다.\n    evidence: [screen, test]\n    priority: must\n    status: draft\nquestions: []\n');
  fs.writeFileSync(R4('project.yaml'), fs.readFileSync(R4('project.yaml'), 'utf8').replace('hosting: null', 'hosting: 고객 서버'));
  px4('run', 'output', ra, '--locator', 'requirements.yaml'); px4('run', 'output', ra, '--locator', 'project.yaml');
  expect('시험18 project.yaml을 결과물로 등록해도 형식 검사 통과', px4('validate'), 0);
  expect('시험18 조건부는 이유 필수', px4('run', 'check', ra, '--name', 'quotes', '--result', 'conditional'), 2, '이유');
  px4('run', 'check', ra, '--name', 'quotes', '--result', 'conditional', '--detail', '고객 확인 대기 질문 1건');
  expect('시험18 조건부 검사여도 검토로 넘김', px4('run', 'finish', ra, '--status', 'review'), 0);
  const aa = expect('시험18 승인 묶음', px4('approval', 'draft', '--run', ra), 0);
  expect('시험18 조건부면 조건 없이 승인 거부', px4('approval', 'approve', aa, '--approver', 'PM'), 1, '--condition');
  expect('시험18 조건을 적고 승인', px4('approval', 'approve', aa, '--approver', 'PM', '--condition', '질문 답변 뒤 확인'), 0, '요구사항 1건을 승인 상태로');
  const okSt = /status: approved/.test(fs.readFileSync(R4('requirements.yaml'), 'utf8'));
  okSt ? pass++ : failN++; console.log(`${okSt ? '✔' : '✖'} 시험18 1단계 승인 뒤 요구사항 상태 approved, 승인은 유지`);
  expect('시험18 상태를 바꿔도 승인 유지', px4('validate'), 0);
  // 2단계(검증 근거 파일 포함) — 승인 안 한 채 3단계 승인 시도
  const rb = px4('run', 'start', '--stage', '02-planning', '--target', 'ia', '--skill', 'planning@0.1.2', '--executor', '실행자A', '--instruction', '기획').stdout.trim().split('\n').pop();
  fs.mkdirSync(R4('02-planning'), { recursive: true }); fs.writeFileSync(R4('02-planning/spec.md'), '# 기능정의');
  px4('verify', 'add', 'REQ-001', '--type', 'screen', '--locator', '02-planning/spec.md', '--result', 'pass', '--by', '실행자A');
  px4('run', 'output', rb, '--locator', '02-planning/spec.md'); px4('run', 'output', rb, '--locator', 'verification.yaml');
  px4('run', 'check', rb, '--name', 'schema', '--result', 'pass'); px4('run', 'finish', rb, '--status', 'review');
  const ab = px4('approval', 'draft', '--run', rb).stdout.trim().split('\n').pop();
  const rc = px4('run', 'start', '--stage', '03-design', '--target', 'system', '--skill', 'design@0.1.1', '--executor', '실행자A', '--instruction', '디자인').stdout.trim().split('\n').pop();
  fs.mkdirSync(R4('03-design'), { recursive: true }); fs.writeFileSync(R4('03-design/a.html'), '<h1>시안</h1>');
  px4('run', 'output', rc, '--locator', '03-design/a.html'); px4('run', 'check', rc, '--name', 'tokens', '--result', 'pass'); px4('run', 'finish', rc, '--status', 'review');
  const ac = px4('approval', 'draft', '--run', rc).stdout.trim().split('\n').pop();
  expect('시험18 앞 단계 승인 전에 다음 단계 승인 거부', px4('approval', 'approve', ac, '--approver', '아트디렉터'), 1, '앞 단계(02-planning)');
  expect('시험18 2단계 승인', px4('approval', 'approve', ab, '--approver', '기획리드'), 0);
  expect('시험18 그다음 3단계 승인', px4('approval', 'approve', ac, '--approver', '아트디렉터'), 0);
  const okStage = /^stage: 03-design/m.test(fs.readFileSync(R4('project.yaml'), 'utf8'));
  okStage ? pass++ : failN++; console.log(`${okStage ? '✔' : '✖'} 시험18 승인에 따라 프로젝트 단계 표시가 03-design으로`);
  px4('verify', 'add', 'REQ-001', '--type', 'test', '--locator', '05-dev/x', '--result', 'pass', '--by', '실행자A');
  expect('시험18 승인 뒤 검증 근거를 더해도 승인 유지', px4('validate'), 0);
  fs.writeFileSync(R4('verification.yaml'), fs.readFileSync(R4('verification.yaml'), 'utf8').replace(/("result":"pass"|result: pass)/, (m) => m.replace('pass', 'fail'))); // 한 줄 형식·옛 형식 모두
  expect('시험18 승인된 검증 근거를 고치면 승인 깨짐', px4('validate'), 1, 'verification.yaml');
  px4('verify', 'add', 'REQ-001', '--type', 'screen', '--locator', '02-planning/spec.md', '--result', 'pass', '--by', '실행자A');
  fs.writeFileSync(R4('verification.yaml'), fs.readFileSync(R4('verification.yaml'), 'utf8').replace('result: fail', 'result: pass'));
  // 리뷰 묶음: manifest만 등록해도 사본은 등록된 것으로
  const rd = px4('run', 'start', '--stage', '04-proposal', '--target', 'review', '--skill', 'proposal@0.1.0', '--executor', '실행자A', '--instruction', '고객에게 보여 줘').stdout.trim().split('\n').pop();
  const rel = px4('review', 'pack', '--title', '1차', '--files', '03-design/a.html').stdout.trim().split('\n').pop();
  px4('run', 'output', rd, '--locator', `${rel}/manifest.yaml`); px4('run', 'output', rd, '--locator', `${rel}/index.html`);
  const pc = px4('pr-check');
  const okBundle = !/실행 기록 없는 결과물: 04-proposal/.test(pc.stdout);
  okBundle ? pass++ : failN++; console.log(`${okBundle ? '✔' : '✖'} 시험18 리뷰 묶음 사본은 manifest 등록으로 기록됨`);
  const okCond = /조건부 승인 APV-/.test(pc.stdout);
  okCond ? pass++ : failN++; console.log(`${okCond ? '✔' : '✖'} 시험18 검토 요청 검사가 조건부 승인을 알려 줌`);
  px4('run', 'finish', rd, '--status', 'cancelled', '--reason', '시험');
  fs.rmSync(t4, { recursive: true, force: true });
}

// 시험19 재시험에서 찾은 곳: 갱신 실행 승인에 원본 전체, 앞 단계 조건 이월, 견적·보류는 열린 상태
{
  const t5 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-rev-'));
  const px5 = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', t5], { encoding: 'utf8' });
  const R5 = (f) => path.join(t5, f);
  const last = (r) => r.stdout.trim().split('\n').pop();
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t5, '--id', 'rev', '--name', '갱신 시험', '--client', '가상', '--stage', '03-design'], { encoding: 'utf8' });
  fs.mkdirSync(R5('tokens'), { recursive: true }); fs.mkdirSync(R5('03-design'), { recursive: true });
  fs.writeFileSync(R5('tokens/base.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#8a5a2b' } } }));
  fs.writeFileSync(R5('03-design/a.html'), '<h1>시안 1</h1>');
  const r1 = last(px5('run', 'start', '--stage', '03-design', '--target', 'system', '--skill', 'design@0.1.1', '--executor', '실행자A', '--instruction', '디자인'));
  px5('run', 'output', r1, '--locator', 'tokens/base.tokens.json'); px5('run', 'output', r1, '--locator', '03-design/a.html');
  px5('run', 'check', r1, '--name', 'tokens', '--result', 'conditional', '--detail', '판본 확인 대기'); px5('run', 'finish', r1, '--status', 'review');
  const a1 = last(px5('approval', 'draft', '--run', r1));
  px5('approval', 'approve', a1, '--approver', '아트디렉터', '--condition', 'KRDS 판본 확인 뒤 토큰 대조');
  const c1 = last(px5('cr', 'add', '--from', '고객', '--channel', '메일', '--by', '실행자A', '--stage', '04-proposal', '--text', '제목을 더 크게 해 주세요.'));
  px5('cr', 'classify', c1, '--category', 'addition', '--reason', '요구사항 없음', '--by', '실행자A');
  expect('시험19 별도 견적은 열린 상태로', px5('cr', 'decide', c1, '--decision', 'quote', '--note', '견적', '--by', 'PM'), 0, '열린 상태');
  const okOpen = /status: decided/.test(fs.readFileSync(R5('change-requests.yaml'), 'utf8'));
  okOpen ? pass++ : failN++; console.log(`${okOpen ? '✔' : '✖'} 시험19 견적 결정 뒤에도 수정 요청이 닫히지 않음`);
  px5('cr', 'decide', c1, '--decision', 'accept', '--note', '견적 승인됨', '--by', 'PM');
  const r2 = last(px5('run', 'start', '--stage', '03-design', '--target', 'system', '--mode', 'revise', '--skill', 'design@0.1.1', '--executor', '실행자A', '--cr', c1));
  fs.writeFileSync(R5('03-design/a.html'), '<h1 style="font-size:2em">시안 2</h1>');
  px5('run', 'output', r2, '--locator', '03-design/a.html'); px5('run', 'check', r2, '--name', 'tokens', '--result', 'pass'); px5('run', 'finish', r2, '--status', 'review');
  const a2 = last(px5('approval', 'draft', '--run', r2));
  const apv = fs.readFileSync(R5(`approvals/${a2}.yaml`), 'utf8');
  const okAll = apv.includes('locator: tokens/base.tokens.json') && apv.includes('locator: 03-design/a.html');
  okAll ? pass++ : failN++; console.log(`${okAll ? '✔' : '✖'} 시험19 갱신 실행의 승인 묶음에 다시 등록 안 한 원본(토큰)도 들어감`);
  const okWarn = !/지시 원문이 없는 실행/.test(px5('pr-check').stdout);
  okWarn ? pass++ : failN++; console.log(`${okWarn ? '✔' : '✖'} 시험19 수정 요청·갱신 실행은 지시 원문 없음 경고에서 빠짐`);
  px5('approval', 'approve', a2, '--approver', '아트디렉터');
  const r3 = last(px5('run', 'start', '--stage', '04-proposal', '--target', 'review', '--skill', 'proposal@0.1.2', '--executor', '실행자A', '--instruction', '보여 줘'));
  const rel = last(px5('review', 'pack', '--title', '1차', '--files', '03-design/a.html'));
  px5('run', 'output', r3, '--locator', `${rel}/manifest.yaml`); px5('run', 'check', r3, '--name', 'client-feedback', '--result', 'pass'); px5('run', 'finish', r3, '--status', 'review');
  const a3 = last(px5('approval', 'draft', '--run', r3));
  expect('시험19 앞 단계 조건이 다음 승인에 이월', px5('approval', 'approve', a3, '--approver', '아트디렉터', '--client-evidence', '회신 메일'), 0, '이월');
  const okCarry = /이월\(APV-[^)]+\): KRDS 판본 확인 뒤 토큰 대조/.test(fs.readFileSync(R5(`approvals/${a3}.yaml`), 'utf8'));
  okCarry ? pass++ : failN++; console.log(`${okCarry ? '✔' : '✖'} 시험19 이월된 조건이 승인 묶음에 남음`);
  fs.rmSync(t5, { recursive: true, force: true });
}

// 시험20 디자인 입력(승인된 기획 버전)·방향 비교·DESIGN.md·검수(확인 못함 분리)
{
  const t6 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-design2-'));
  const px6 = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', t6], { encoding: 'utf8' });
  const R6 = (f) => path.join(t6, f);
  const last = (r) => r.stdout.trim().split('\n').pop();
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t6, '--id', 'd2', '--name', '디자인 입력 시험', '--client', '가상', '--stage', '02-planning', '--mode', 'precise'], { encoding: 'utf8' });
  expect('시험20 승인된 기획이 없으면 디자인 입력 거부', px6('design', 'brief'), 1, '승인된 기획');
  const rp = last(px6('run', 'start', '--stage', '02-planning', '--target', 'ia', '--skill', 'planning@0.1.2', '--executor', '실행자A', '--instruction', '기획 시작해 줘', '--by', '김기획'));
  px6('run', 'note', rp, '--kind', 'answer', '--by', '김기획', '--question', '주 사용자는?', '--text', '주 사용자는 일반 고객이고 신제품 소개가 제일 중요해.');
  fs.writeFileSync(R6('screens.yaml'), 'screens:\n  - { id: SCR-001, name: 신제품 소개, kind: page, reqs: [] , notes: 시험 }\n');
  px6('run', 'output', rp, '--locator', 'screens.yaml'); px6('run', 'check', rp, '--name', 'schema', '--result', 'pass'); px6('run', 'finish', rp, '--status', 'review');
  const ap = last(px6('approval', 'draft', '--run', rp)); px6('approval', 'approve', ap, '--approver', '기획리드');
  expect('시험20 승인된 기획 버전으로 디자인 입력', px6('design', 'brief'), 0, `기획 승인 ${ap}`);
  const br = fs.readFileSync(R6('briefs/03-design.yaml'), 'utf8');
  const okBr = br.includes(`approval: ${ap}`) && br.includes('screens_sha256: prj') === false && /screens_sha256: "?[0-9a-f]{64}/.test(br) && br.includes('신제품 소개가 제일 중요해') && br.includes('SCR-001 신제품 소개');
  okBr ? pass++ : failN++; console.log(`${okBr ? '✔' : '✖'} 시험20 기준 기획 버전(승인·실행·화면 지문)과 사람 답변이 기록됨`);
  const rd = last(px6('run', 'start', '--stage', '03-design', '--target', 'system', '--skill', 'design@0.2.0', '--executor', '실행자A', '--instruction', '디자인 시작'));
  fs.mkdirSync(R6('03-design/directions'), { recursive: true });
  fs.writeFileSync(R6('03-design/directions/DIR-A-main.html'), '<h1>A</h1>'); fs.writeFileSync(R6('03-design/directions/DIR-B-main.html'), '<h1>B</h1>');
  const dirs = (bLead, bStruct) => `directions:\n  - { id: DIR-A, name: 제품 먼저, leads_with: 제품 사진과 이름, structure: 큰 제품 그리드, solves: [신제품 소개], tradeoffs: [브랜드 이야기 약함], previews: [03-design/directions/DIR-A-main.html], status: candidate }\n  - { id: DIR-B, name: 이야기 먼저, leads_with: ${bLead}, structure: ${bStruct}, solves: [브랜드 인상], tradeoffs: [제품 탐색 한 단계 늦음], previews: [03-design/directions/DIR-B-main.html], status: candidate }\n`;
  fs.writeFileSync(R6('03-design/directions.yaml'), dirs('제품 사진과 이름', '큰 제품 그리드'));
  expect('시험20 먼저 보여 주는 것·구조가 같은 안은 방향 후보 아님', px6('design', 'check'), 1, '색만 다른 안');
  fs.writeFileSync(R6('03-design/directions.yaml'), dirs('브랜드 이야기 사진', '세로 이야기 흐름'));
  expect('시험20 서로 다른 방향 후보 2개', px6('design', 'check'), 0, '통과');
  const NL = String.fromCharCode(10);
  const one = dirs('브랜드 이야기 사진', '세로 이야기 흐름').split(NL).slice(0, 2).join(NL) + NL;
  fs.writeFileSync(R6('03-design/directions.yaml'), one);
  expect('시험25 한 안만 있고 근거 없음 → 거부', px6('design', 'check'), 1, 'single');
  fs.writeFileSync(R6('03-design/directions.yaml'), 'single: { basis: assigned, note: PM이 방향 지정 }' + NL + one);
  expect('시험25 담당자 지정 한 안 → 경고와 함께 통과', px6('design', 'check'), 0, '한 안으로 진행');
  fs.writeFileSync(R6('03-design/directions/DIR-C-main.html'), '<h1>C</h1>');
  const comb = (from2) => dirs('브랜드 이야기 사진', '세로 이야기 흐름') + `  - { id: DIR-C, name: 조합, leads_with: 제품 사진과 이름, structure: 큰 제품 그리드, solves: [신제품 소개, 브랜드 인상], tradeoffs: [화면 길어짐], previews: [03-design/directions/DIR-C-main.html], status: candidate, context: real, combines: [{ from: DIR-A, take: 첫 화면 제품 그리드 }, { from: ${from2}, take: 아래 이야기 흐름 }] }${NL}`;
  fs.writeFileSync(R6('03-design/directions.yaml'), comb('DIR-Z'));
  expect('시험25 없는 안을 조합 → 거부', px6('design', 'check'), 1, 'DIR-Z');
  fs.writeFileSync(R6('03-design/directions.yaml'), comb('DIR-B'));
  expect('시험25 A·B 부분 조합 안(앞 화면이 A와 같아도) → 통과', px6('design', 'check'), 0, '통과');
  // 시험26 표현 기록(선택): 있는 자료 하나면 됨, 파일·권리 검사, 공용 라이브러리로 옮기기
  process.env.PAXIS_EXP_LIB = R6('_explib');
  expect('시험26 표현 기록 없음 → 선택이라 통과', px6('expression', 'check'), 0, '선택');
  const exp = (reuse, media) => JSON.stringify({ expressions: [{ id: 'EXP-hero-wave', name: '물결 히어로', kind: 'hero', summary: '느린 물결 배경 위 제품 이름', assets: { media: [media] }, origin: { project: 'selftest' }, rights: { owner: 'pulip', reuse, basis: '자체 제작' } }] });
  fs.writeFileSync(R6('03-design/expressions.yaml'), exp('free', '03-design/expr/wave.mp4'));
  expect('시험26 영상만 있는 표현 — 파일 없음 → 거부', px6('expression', 'check'), 1, '파일이 없습니다');
  expect('시험26 설계 검사도 표현 기록 파일을 확인', px6('design', 'check'), 1, '파일이 없습니다');
  fs.mkdirSync(R6('03-design/expr'), { recursive: true }); fs.writeFileSync(R6('03-design/expr/wave.mp4'), 'x');
  expect('시험26 영상만 있어도(미리보기·지시문·조절값 없이) → 통과', px6('expression', 'check'), 0, '통과');
  expect('시험26 고객 정보 확인 없이 옮기기 → 거부', px6('expression', 'promote', 'EXP-hero-wave'), 3, '--checked');
  expect('시험26 공용 라이브러리로 옮기기', px6('expression', 'promote', 'EXP-hero-wave', '--checked'), 0, '자유 재사용');
  expect('시험26 공용 라이브러리 검사', px6('expression', 'check', '--library'), 0, '1개');
  fs.writeFileSync(R6('03-design/expressions.yaml'), exp('same-client', '03-design/expr/wave.mp4'));
  expect('시험26 같은 고객사만 쓰는 표현은 옮기지 않음', px6('expression', 'promote', 'EXP-hero-wave', '--checked', '--force'), 1, '같은 고객사만');
  fs.rmSync(R6('03-design/expressions.yaml')); delete process.env.PAXIS_EXP_LIB;
  const dec = last(px6('decision', 'add', '--decision', 'DIR-A 선택', '--reason', '신제품 소개가 우선', '--by', '박디자인', '--stage', '03-design'));
  fs.writeFileSync(R6('03-design/directions.yaml'), dirs('브랜드 이야기 사진', '세로 이야기 흐름').replace('status: candidate }\n  - { id: DIR-B', `status: chosen, decision: ${dec} }\n  - { id: DIR-B`).replace(/status: candidate }\n$/, `status: rejected, decision: ${dec} }\n`));
  expect('시험20 고르면 승인 방향 문서가 필요', px6('design', 'check'), 1, 'direction.yaml');
  fs.writeFileSync(R6('03-design/direction.yaml'), 'chosen: DIR-A\nwhy: 신제품을 먼저 보여 준다\nhierarchy: [제품 이름, 가격, 구매 안내]\nlayout: [모바일 1열, 데스크톱 3열]\ntypography: [긴 제목은 두 줄까지, 조사 앞 줄바꿈 피함]\nterms: [신제품은 “겨울 신제품”으로]\n');
  expect('시험20 방향 선택·승인 방향 검사 통과', px6('design', 'check'), 0, '통과');
  fs.mkdirSync(R6('tokens'), { recursive: true }); fs.writeFileSync(R6('tokens/base.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#8a5a2b' } } }));
  expect('시험20 스타일 가이드와 DESIGN.md 생성', px6('styleguide'), 0);
  const md = fs.readFileSync(R6('03-design/DESIGN.md'), 'utf8');
  const okMd = md.includes('## 기준 적용 순서') && md.includes('먼저 보여 주는 것: 제품 사진과 이름') && md.includes('| color.primary | color | #8a5a2b |') && md.includes(`기준 기획: ${ap}`);
  okMd ? pass++ : failN++; console.log(`${okMd ? '✔' : '✖'} 시험20 DESIGN.md에 기준 순서·방향·토큰 값·기준 기획`);
  expect('시험20 DESIGN.md가 원본과 같음', px6('styleguide', '--check'), 0, '원본과 같습니다');
  fs.appendFileSync(R6('03-design/DESIGN.md'), '\n손으로 더한 줄\n');
  expect('시험20 DESIGN.md를 손으로 고치면 불일치', px6('styleguide', '--check'), 1, '불일치');
  expect('시험20 확인 못함은 추가 확인 방법 필수', px6('qa', 'add', '03-design/x.html', '--check', 'B-03', '--result', 'unverified', '--by', '실행자A'), 1, '--next');
  expect('시험20 허용 목록에 없는 근거 종류 → 거부(pr-check까지 가서 막히지 않게)', px6('qa', 'add', '03-design/x.html', '--check', 'B-04', '--result', 'pass', '--evidence', 'x.html', '--evidence-kind', 'source', '--by', '실행자A'), 2, 'source-review');
  expect('시험20 캡처만으로 조작 항목 통과 거부', px6('qa', 'add', '03-design/x.html', '--check', 'B-03', '--result', 'pass', '--evidence-kind', 'screenshot', '--by', '실행자A'), 1, '실제 조작');
  expect('시험20 완성도는 도구가 통과시킬 수 없음', px6('qa', 'add', '03-design/x.html', '--check', 'D-01', '--result', 'pass', '--source', 'Impeccable', '--by', '실행자A'), 1, '사람(AD)');
  px6('qa', 'add', '03-design/x.html', '--check', 'B-01', '--result', 'pass', '--evidence', 'cap.png', '--evidence-kind', 'screenshot', '--by', '실행자A');
  px6('qa', 'add', '03-design/x.html', '--check', 'B-03', '--result', 'unverified', '--next', '실기기에서 키보드 탭 순서 확인', '--by', '실행자A');
  px6('qa', 'add', '03-design/x.html', '--check', 'C-04', '--result', 'pass', '--evidence', 'direction.yaml 위계와 대조', '--evidence-kind', 'source-review', '--by', '실행자A');
  px6('qa', 'add', '03-design/x.html', '--check', 'D-02', '--result', 'suggestion', '--note', '제목 여백을 더', '--source', 'Impeccable', '--by', '실행자A');
  expect('시험20 검수 보고: 확인 못함은 통과와 분리(종료 코드 7)', px6('qa', 'report'), 7, '확인 못함 1건(통과 아님');
  const qr = fs.readFileSync(R6('03-design/qa-report.md'), 'utf8');
  const okQr = qr.includes('**확인 못함 1**') && qr.includes('실기기에서 키보드 탭 순서 확인') && qr.includes('## 일관성') && qr.includes('## 제안(취향·방향)');
  okQr ? pass++ : failN++; console.log(`${okQr ? '✔' : '✖'} 시험20 검수 보고에 확인 못함·다음 확인 방법·일관성·제안 구분`);
  fs.writeFileSync(R6('requirements.yaml'), 'source_text: sources/source.txt\nrequirements:\n  - id: REQ-001\n    type: feature\n    title: 신제품 소개 페이지\n    source: { file: sources/source.txt, page: 1, quote: "x" }\n    acceptance: 열린다\n    evidence: [screen, test]\n    priority: must\n    status: draft\nquestions: []\n');
  expect('시험20 검증 근거도 확인 못함은 다음 확인 방법 필수', px6('verify', 'add', 'REQ-001', '--type', 'test', '--locator', 'x', '--result', 'unverified', '--by', '실행자A'), 1, '--next');
  px6('verify', 'add', 'REQ-001', '--type', 'test', '--locator', 'x', '--result', 'unverified', '--next', '실기기 확인', '--by', '실행자A');
  expect('시험20 확인 못함 근거는 검증 완료가 아님', px6('verify', 'report'), 1, '검증 미완료');
  const okVr = fs.readFileSync(R6('05-dev/verification-report.md'), 'utf8').includes('(다음: 실기기 확인)') && /확인 못함 EV-001-[a-z0-9]{6}\(다음/.test(fs.readFileSync(R6('05-dev/verification-report.md'), 'utf8'));
  okVr ? pass++ : failN++; console.log(`${okVr ? '✔' : '✖'} 시험20 검증 리포트에 확인 못함과 다음 확인 방법`);
  px6('run', 'finish', rd, '--status', 'cancelled', '--reason', '시험');
  fs.rmSync(t6, { recursive: true, force: true });
}

// 시험22 실패·누락 경로 — 분석 실패·출력 누락·빈 결과를 0건이나 통과로 처리하지 않는다

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 precise-stages, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'precise-stages', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
