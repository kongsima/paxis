#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「fail-paths」 — 옛 tools/selftest.mjs 642~686줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs fail-paths (단독: node tools/tests/fail-paths.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-fail-paths-'));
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
  const t8 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-silent-'));
  const p8 = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', t8], { encoding: 'utf8' });
  const R8 = (f) => path.join(t8, f);
  const last = (r) => r.stdout.trim().split('\n').pop();
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t8, '--id', 'silent', '--name', '실패 경로 시험', '--client', '가상'], { encoding: 'utf8' });
  // 빈 원문 추출
  fs.writeFileSync(R8('sources/empty.txt'), '   \n');
  expect('시험22 빈 원문 추출 → 실패', p8('extract', 'sources/empty.txt'), 1, '추출한 글자가 없습니다');
  // 요구사항 0건 검증 보고
  expect('시험22 요구사항 0건 검증 보고 → 확인 못함(7)', p8('verify', 'report'), 7, '확인 못함');
  // 검수 기록 0건
  expect('시험22 검수 기록 0건 → 통과 아님', p8('qa', 'report'), 1, '검수 기록이 없습니다');
  // 승인 0건 납품
  expect('시험22 승인 0건 납품 묶음 → 거부', p8('deliver', 'pack'), 1, '승인된 결과물이 하나도 없습니다');
  // 보관본 없는 배포 결과물 승인 묶음
  const rd = last(p8('run', 'start', '--stage', '05-dev', '--target', 'site', '--skill', 'dev@0.1.2', '--executor', '실행자A', '--instruction', '배포해 줘', '--by', '김개발'));
  p8('run', 'output', rd, '--kind', 'deploy', '--locator', 'https://example.invalid/site'); p8('run', 'check', rd, '--name', 'schema', '--result', 'pass'); p8('run', 'finish', rd, '--status', 'review');
  expect('시험22 없는 보관본으로 승인 묶음 → 거부', p8('approval', 'draft', '--run', rd, '--archive', '05-dev/없는-보관본.zip'), 1, '지문을 만들 수 없습니다');
  // 지문 없는 승인 묶음은 재검토로(같다고 보지 않음)
  fs.mkdirSync(R8('approvals'), { recursive: true });
  fs.writeFileSync(R8('approvals/APV-20000101-001.yaml'), `approval_id: APV-20000101-001\ntask_key: 05-dev:site:main\nrun_id: ${rd}\nstage: 05-dev\ninputs: []\nsource_commit: null\nartifacts:\n  - { locator: README.md, archive: null, sha256: null, deploy_url: null }\nchecks: []\napprover: 개발리드\napproved_at: 2000-01-01T00:00:00Z\nconditions: []\nclient_evidence: null\nstatus: approved\ninvalidated_by: { requirements: [], req_hashes: {}, tokens: false }\n`);
  if (!fs.existsSync(R8('README.md'))) fs.writeFileSync(R8('README.md'), '시험');
  const rc = p8('approval', 'recheck');
  const okRc = rc.stdout.includes('재검토 필요');
  okRc ? pass++ : failN++; console.log(`${okRc ? '✔' : '✖'} 시험22 지문 없는 승인은 '같음'이 아니라 재검토 필요${okRc ? '' : '\n' + rc.stdout}`);
  // 토큰 검사: 이진 파일·판정 못 한 색 표기
  fs.mkdirSync(R8('tokens'), { recursive: true }); fs.mkdirSync(R8('03-design'), { recursive: true });
  fs.writeFileSync(R8('tokens/t.tokens.json'), JSON.stringify({ color: { $type: 'color', brand: { $value: '#1d4ed8' }, alias: { $value: '{color.nope}' } } }));
  fs.writeFileSync(R8('03-design/hsl.css'), '.a{color:hsl(220 80% 50%)}\n.b{background:red}\n');
  fs.writeFileSync(R8('03-design/bin.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]));
  expect('시험22 깨진 토큰 참조 → 실패', p8('tokens', 'check', '--files', '03-design/hsl.css'), 1, '참조를 찾을 수 없습니다');
  fs.writeFileSync(R8('tokens/t.tokens.json'), JSON.stringify({ color: { $type: 'color', brand: { $value: '#1d4ed8' } } }));
  expect('시험22 hsl·색 이름은 판정 못 함 → 확인 못함(7)', p8('tokens', 'check', '--files', '03-design/hsl.css'), 7, '판정 못 한 색 표기');
  expect('시험22 이진 파일 토큰 검사 → 실패', p8('tokens', 'check', '--files', '03-design/bin.png'), 1, '이진 파일');
  // 스타일 가이드 비교: 방향 문서가 없으면 '같음'이 아님
  expect('시험22 direction.yaml 없이 DESIGN.md 비교 → 확인 못함(7)', p8('styleguide', '--check'), 7, '확인 못함');
  // 빈 인용
  fs.writeFileSync(R8('sources/source.txt'), '=== 페이지 1 ===\n사이트를 만들어 주세요.\n');
  fs.writeFileSync(R8('requirements.yaml'), 'source_text: sources/source.txt\nrequirements:\n  - id: REQ-001\n    type: feature\n    title: 사이트\n    source: { file: sources/source.txt, page: 1, quote: "    " }\n    acceptance: 열린다\n    evidence: [screen, test]\n    priority: must\n    status: draft\nquestions: []\n');
  expect('시험22 빈 인용 → 실패', p8('verify-quotes'), 1, '비었거나 너무 짧습니다');
  fs.rmSync(t8, { recursive: true, force: true });
}

// 시험23 디자인 디렉팅(A안): 참고 자유도·의도 이탈·유지할 매력·가정·실행 밖 의견·탐색 입력 차단·반려 기록

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 fail-paths, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'fail-paths', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
