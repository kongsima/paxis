#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「precise-flow」 — 옛 tools/selftest.mjs 43~348, 901~929, 1054~1090줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs precise-flow (단독: node tools/tests/precise-flow.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-precise-flow-'));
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


spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', target, '--id', 'hanbit-foundation', '--name', '한빛문화재단 누리집 개편(샘플)', '--client', '한빛문화재단(가상)', '--profile', 'krds'], { encoding: 'utf8' });
fs.copyFileSync(path.join(FIX, 'rfp.pdf'), P('sources/rfp.pdf'));
fs.copyFileSync(path.join(FIX, 'brief.yaml'), P('briefs/01-rfp.yaml'));
expect('원문 PDF 추출', px('extract', 'sources/rfp.pdf', '--out', 'sources/rfp.txt'), 0, '5쪽 추출');

// 1단계 정상 흐름
const r1 = expect('실행 시작', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', ...RUN, '--executor', '실행자A', '--inputs', 'sources/rfp.pdf,sources/rfp.txt,briefs/01-rfp.yaml', '--brief', 'briefs/01-rfp.yaml'), 0);
expect('같은 작업 동시 실행 차단', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', ...RUN, '--executor', '실행자B'), 4, '이미 작업 중');
fs.copyFileSync(path.join(FIX, 'expected-requirements.yaml'), P('requirements.yaml'));
fs.mkdirSync(P('01-rfp'), { recursive: true });
fs.copyFileSync(path.join(FIX, 'analysis.md'), P('01-rfp/analysis.md'));
px('run', 'output', r1, '--locator', 'requirements.yaml'); px('run', 'output', r1, '--locator', '01-rfp/analysis.md');
expect('형식·참조 검사', px('validate'), 0);
expect('원문 인용·쪽 번호 검사', px('verify-quotes'), 0);
px('run', 'check', r1, '--name', 'schema', '--result', 'pass'); px('run', 'check', r1, '--name', 'quotes', '--result', 'pass');
expect('검토 대기로 전환', px('run', 'finish', r1, '--status', 'review'), 0);
const a1 = expect('승인 묶음 초안', px('approval', 'draft', '--run', r1), 0);
expect('지정 검토자 외 승인 차단', px('approval', 'approve', a1, '--approver', '실행자A'), 1, '지정 검토자가 아닙니다');
expect('지정 검토자 승인', px('approval', 'approve', a1, '--approver', 'PM'), 0);
// 시험30 채점표 채점·다시 생성 한도·모범 답안
{
  process.env.PAXIS_EXEMPLAR_LIB = path.join(target, '_exlib');
  expect('시험30 채점 안 한 실행은 모범 답안 아님', px('exemplar', 'promote', '--approval', a1, '--locator', 'requirements.yaml', '--why', '시험', '--checked'), 1, '채점');
  expect('시험30 채점표 항목이 빠지면 거부', px('run', 'score', r1, '--scores', 'missing=3'), 2, '빠짐');
  const low = 'missing=3,evidence=3,acceptance=1,classify=3,questions=3,format=3';
  expect('시험30 미달 → 다시 생성 1/2', px('run', 'score', r1, '--scores', low), 1, '1/2');
  expect('시험30 미달 → 다시 생성 2/2', px('run', 'score', r1, '--scores', low), 1, '2/2');
  expect('시험30 두 번 다시 만들어도 미달 → 사람에게', px('run', 'score', r1, '--scores', low), 3, '사람');
  const ok = /rubric:escalated/.test(fs.readFileSync(fs.readdirSync(P('runs')).map((f) => P(`runs/${f}`)).find((f) => f.includes(r1)), 'utf8'));
  ok ? pass++ : failN++; console.log(`${ok ? '✔' : '✖'} 시험30 사람에게 넘긴 기록이 실행에 남음`);
  expect('시험30 채점 통과', px('run', 'score', r1, '--scores', 'missing=3,evidence=3,acceptance=2,classify=3,questions=3,format=3'), 0, '채점 통과');
  expect('시험30 모범 답안은 고객 정보 확인 필요', px('exemplar', 'promote', '--approval', a1, '--locator', 'requirements.yaml', '--why', '시험'), 3, '--checked');
  expect('시험30 시험 문제와 같은 사업이면 모범 답안 거부', px('exemplar', 'promote', '--approval', a1, '--locator', 'requirements.yaml', '--why', '시험', '--checked'), 1, '시험 문제');
  delete process.env.PAXIS_EXEMPLAR_LIB;
}
expect('검토 요청 검사 통과', px('pr-check'), 0);

// 의도적 시험
expect('시험1 방식 없이 재실행 → 멈추고 질문', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', ...RUN, '--executor', '실행자B'), 3, '실행 방식을 정해');
const bak = fs.readFileSync(P('01-rfp/analysis.md'));
fs.appendFileSync(P('01-rfp/analysis.md'), '\n- 직접 추가한 메모\n');
expect('시험2 직접 수정 흔적 → 덮어쓰지 않음', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--mode', 'revise', ...RUN, '--executor', '실행자B'), 5, '직접 고친');
fs.writeFileSync(P('01-rfp/analysis.md'), bak);
fs.writeFileSync(P('01-rfp/memo.md'), '기록 없이 만든 파일');
expect('시험3 기록 없는 결과물 → 검토 요청 차단', px('pr-check'), 1, '실행 기록 없는 결과물');
fs.rmSync(P('01-rfp/memo.md'));
const req = fs.readFileSync(P('requirements.yaml'), 'utf8');
fs.writeFileSync(P('requirements.yaml'), req.replace('웹 접근성 품질인증 기준을 충족하여야 한다.', '웹 접근성 인증을 반드시 받아야 한다.'));
expect('시험4 원문에 없는 인용 → 차단', px('verify-quotes'), 1, '찾을 수 없습니다');
fs.writeFileSync(P('requirements.yaml'), req);

// 승인 후 변경: 갱신 실행 → 중간 실패 → 이어서 → 재검토 → 새 승인
const r2 = expect('시험5 갱신 실행 시작', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--mode', 'revise', ...RUN, '--executor', '실행자B', '--inputs', 'sources/rfp.txt'), 0);
fs.writeFileSync(P('requirements.yaml'), req.replace('측정 조건(질의서 Q-001 답변 기준)에서 주요 페이지 응답 시간이 3초 이내다.', '메인·검색·신청 페이지가 동시 사용자 100명에서 3초 이내로 응답한다.'));
px('run', 'output', r2, '--locator', 'requirements.yaml');
expect('시험5 실행 중 실패 기록', px('run', 'finish', r2, '--status', 'failed', '--reason', '세션 연결 끊김'), 0);
expect('시험5 이어서 실행 → 기존 결과물 이어받기', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--mode', 'resume', ...RUN, '--executor', '실행자B', '--inputs', 'sources/rfp.txt,requirements.yaml'), 0, '이어서 처리');
const runs = fs.readdirSync(P('runs')).filter((f) => f.startsWith('RUN-')).sort();
const r3 = runs[runs.length - 1].replace('.yaml', '');
px('run', 'output', r3, '--locator', 'requirements.yaml');
px('run', 'check', r3, '--name', 'schema', '--result', 'pass'); px('run', 'check', r3, '--name', 'quotes', '--result', 'pass');
expect('시험5 이어서 실행 완료', px('run', 'finish', r3, '--status', 'review'), 0);
const outY = fs.readFileSync(P('outputs.yaml'), 'utf8');
const dup = (outY.match(/locator: requirements.yaml/g) || []).length;
dup === 1 ? pass++ : failN++; console.log(`${dup === 1 ? '✔' : '✖'} 시험5 재실행 후 결과물 중복 없음 (requirements.yaml ${dup}건)`);
expect('시험6 승인 후 요구사항 변경 → 재검토 필요', px('approval', 'recheck'), 0, 'REQ-008 변경');
expect('시험6 재검토 필요 상태면 검토 요청 차단', px('pr-check'), 1, '재검토 필요');
const a2 = expect('시험6 새 승인 묶음', px('approval', 'draft', '--run', r3), 0);
expect('시험6 새 승인 → 이전 승인 대체', px('approval', 'approve', a2, '--approver', 'PM'), 0, '대체되었습니다');
expect('시험6 검토 요청 검사 다시 통과', px('pr-check'), 0);
// 시험16 승인 뒤 질문을 더하거나 답을 적어도 요구사항 승인은 유지, 요구사항을 바꾸면 재검토
const reqNow = fs.readFileSync(P('requirements.yaml'), 'utf8');
fs.writeFileSync(P('requirements.yaml'), reqNow.replace('questions:\n', () => 'questions:\n  - id: Q-099\n    question: 2단계에서 생긴 질문입니다. 알려 주실 수 있습니까?\n    answer: null\n'));
expect('시험16 승인 뒤 질문 추가 → 형식 검사 통과', px('validate'), 0);
expect('시험16 질문 추가는 재검토 대상 아님', px('approval', 'recheck'), 0, '다시 검토할 것이 없습니다');
fs.writeFileSync(P('requirements.yaml'), reqNow);
const okIns = /ℹ 시작 지시 기록: INS-\d{3}/.test(px('run', 'start', '--stage', '02-planning', '--target', 'ia', ...RUN, '--executor', '실행자A', '--instruction', '기획 시작').stdout);
okIns ? pass++ : failN++; console.log(`${okIns ? '✔' : '✖'} 시험16 실행 시작 때 시작 지시 번호를 알려 줌`);
const lastRun = fs.readdirSync(P('runs')).filter((f) => f.startsWith('RUN-')).sort().pop().replace('.yaml', '');
px('run', 'finish', lastRun, '--status', 'cancelled', '--reason', '시험');


// 중단 의심
const r4 = expect('시험7 다른 작업 시작', px('run', 'start', '--stage', '01-rfp', '--target', 'questions', ...RUN, '--executor', '실행자A'), 0);
const rf = P(`runs/${r4}.yaml`);
fs.writeFileSync(rf, fs.readFileSync(rf, 'utf8').replace(/^updated_at: .*$/m, 'updated_at: 2026-01-01T00:00:00.000Z'));
expect('시험7 멈춘 실행 → 중단 의심 표시', px('run', 'stale'), 0, '중단 의심');
expect('시험7 작업 중 실행이 남으면 검토 요청 차단', px('pr-check'), 1, '작업 중인 실행');
px('run', 'finish', r4, '--status', 'failed', '--reason', '중단 의심 확인 후 실패 처리');
// 커밋되지 않은 입력 (git이 있을 때만)
const g = (...args) => spawnSync('git', ['-C', target, '-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', ...args], { encoding: 'utf8' });
if (g('init', '-q').status === 0) {
  g('add', '-A'); g('commit', '-q', '-m', 'selftest');
  fs.appendFileSync(P('briefs/01-rfp.yaml'), '\n# 커밋 전 수정\n');
  expect('시험8 커밋 안 된 입력 → 실행 시작 차단', px('run', 'start', '--stage', '01-rfp', '--target', 'notes', ...RUN, '--executor', '실행자A', '--inputs', 'sources/rfp.txt,briefs/01-rfp.yaml'), 6, 'briefs/01-rfp.yaml');
  const r5 = expect('시험8 --allow-uncommitted → 진행', px('run', 'start', '--stage', '01-rfp', '--target', 'notes', ...RUN, '--executor', '실행자A', '--inputs', 'sources/rfp.txt,briefs/01-rfp.yaml', '--allow-uncommitted'), 0);
  const ry = fs.readFileSync(P(`runs/${r5}.yaml`), 'utf8');
  const okNull = /path: briefs\/01-rfp\.yaml\n\s+commit: null/.test(ry) && /path: sources\/rfp\.txt\n\s+commit: [0-9a-f]{40}/.test(ry);
  okNull ? pass++ : failN++; console.log(`${okNull ? '✔' : '✖'} 시험8 커밋 안 된 입력은 commit: null, 커밋된 입력은 커밋 번호`);
  px('run', 'finish', r5, '--status', 'cancelled', '--reason', '시험 종료');
} else console.log('- 시험8 건너뜀 (git 없음)');
// 시험13 고객 수정 요청: 접수 → 분류·영향 범위 → PM 결정 → 반영 실행 연결 → 반영 → 고객 확인
expect('시험13 원문 없이 접수 → 거부', px('cr', 'add', '--from', '홍길동', '--channel', '메일', '--by', '실행자A'), 2, '사용법');
const cr1 = expect('시험13 수정 요청 접수', px('cr', 'add', '--from', '홍길동 주무관', '--channel', '메일', '--by', '실행자A', '--stage', '04-proposal', '--text', '주요 페이지 응답 시간 기준을 메인·검색·신청 페이지로 한정해 주세요.'), 0, 'CR-001');
const okCrFile = fs.existsSync(P(`sources/cr/${cr1}.txt`)) && fs.readFileSync(P(`sources/cr/${cr1}.txt`), 'utf8').includes('메인·검색·신청 페이지로 한정');
okCrFile ? pass++ : failN++; console.log(`${okCrFile ? '✔' : '✖'} 시험13 요청 원문을 파일로 보관`);
expect('시험13 결함인데 관련 요구사항 없음 → 거부', px('cr', 'classify', cr1, '--category', 'defect', '--reason', 'x', '--by', '실행자A'), 1, '추가 요청(addition)');
expect('시험13 없는 질문 연결 → 거부', px('cr', 'classify', cr1, '--category', 'in_scope', '--reason', 'x', '--reqs', 'REQ-008', '--questions', 'Q-099', '--by', '실행자A'), 1, '없는 질문');
expect('시험13 분류와 영향 범위', px('cr', 'classify', cr1, '--category', 'in_scope', '--reason', 'REQ-008 범위를 좁히는 요청', '--reqs', 'REQ-008', '--questions', 'Q-001', '--by', '실행자A'), 0, '승인 묶음 APV-');
expect('시험13 PM이 아니면 결정 거부', px('cr', 'decide', cr1, '--decision', 'accept', '--note', 'x', '--by', '실행자A'), 1, 'PM');
expect('시험13 PM 결정', px('cr', 'decide', cr1, '--decision', 'accept', '--note', '범위 내 수정, 일정 영향 없음', '--due', '2026-12-10', '--by', 'PM'), 0, '반영');
const cr2 = expect('시험13 두 번째 요청 접수', px('cr', 'add', '--from', '홍길동 주무관', '--channel', '회의', '--by', '실행자A', '--text', '챗봇 상담 기능도 넣어 주세요.'), 0, 'CR-002');
px('cr', 'classify', cr2, '--category', 'addition', '--reason', '관련 요구사항 없음', '--by', '실행자A');
expect('시험13 말로 받은 요청 원문 확인 기록', px('cr', 'verify-text', cr2, '--confirmed-by', '회의 직후 홍길동 확인', '--by', '실행자A'), 0, '원문 확인');
expect('시험13 별도 견적 결정 → 종료', px('cr', 'decide', cr2, '--decision', 'quote', '--note', '사업 범위 밖, 별도 견적', '--by', 'PM'), 0, '별도 견적');
expect('시험13 반영 결정 없는 요청으로 실행 → 거부', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--mode', 'revise', ...RUN, '--executor', '실행자A', '--cr', cr2), 1, '반영 결정');
const r13 = expect('시험13 반영 실행을 요청에 연결', px('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--mode', 'revise', ...RUN, '--executor', '실행자A', '--cr', cr1, '--instruction', 'CR-001 반영해 줘'), 0);
expect('시험13 실행 끝나기 전 반영 완료 → 거부', px('cr', 'apply', cr1, '--note', 'x', '--by', '실행자A'), 1, '검토 대기');
px('run', 'output', r13, '--locator', 'requirements.yaml'); px('run', 'check', r13, '--name', 'schema', '--result', 'pass');
px('run', 'finish', r13, '--status', 'review');
expect('시험13 반영 완료', px('cr', 'apply', cr1, '--note', 'REQ-008 합격 조건의 측정 대상을 질의서 답변으로 연결', '--by', '실행자A'), 0, '반영 완료');
expect('시험13 고객 확인', px('cr', 'confirm', cr1, '--evidence', '2026-12-08 홍길동 회신 메일', '--by', 'PM'), 0, '고객 확인');
expect('시험13 수정 요청 형식 검사 통과', px('validate'), 0);
const crY = fs.readFileSync(P('change-requests.yaml'), 'utf8');
const okCr = /id: CR-001[\s\S]*status: confirmed/.test(crY) && crY.includes(r13) && /id: CR-002[\s\S]*status: decided/.test(crY);
okCr ? pass++ : failN++; console.log(`${okCr ? '✔' : '✖'} 시험13 요청 상태·연결 실행이 원본에 남음`);
expect('시험13 수정 요청 목록', px('cr', 'list'), 0, `${cr2} [결정됨] 추가 요청 · 별도 견적`);
// 시험14 디자인 토큰 이탈 검사
fs.mkdirSync(P('tokens'), { recursive: true }); fs.mkdirSync(P('03-design'), { recursive: true });
fs.writeFileSync(P('tokens/base.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#1D4ED8' }, text: { $value: '#111' }, link: { $value: '{color.primary}' } }, space: { $type: 'dimension', md: { $value: '16px' }, lg: { $value: '1.5rem' } } }));
fs.writeFileSync(P('03-design/style.css'), `.a{color:#1d4ed8;background:rgb(17,17,17);padding:16px;margin:24px}
.b{color:#ff0000;gap:13px}
`);
expect('시험14 토큰에 없는 색·길이 → 이탈', px('tokens', 'check', '--files', '03-design/style.css', '--dims'), 1, '이탈 2건');
fs.writeFileSync(P('tokens/exceptions.yaml'), `exceptions:
  - value: "#ff0000"
    reason: 오류 표시
  - value: 13px
    reason: 외부 위젯
`);
expect('시험14 예외로 적으면 통과', px('tokens', 'check', '--files', '03-design/style.css', '--dims'), 0, '통과');
fs.writeFileSync(P('tokens/bad.tokens.json'), JSON.stringify({ x: { $value: '#fff' } }));
expect('시험14 $type 없는 토큰 → 형식 오류', px('tokens', 'check', '--files', '03-design/style.css'), 1, '$type이 없습니다');
// 시험15 디자인 스타일 가이드 자동 생성
fs.rmSync(P('tokens/bad.tokens.json'));
fs.copyFileSync(path.join(LIB, 'skills/design/references/example.tokens.json'), P('tokens/base.tokens.json'));
fs.copyFileSync(path.join(LIB, 'skills/design/references/example-components.yaml'), P('03-design/components.yaml'));
expect('시험15 스타일 가이드 생성', px('styleguide'), 0, '토큰 22개 · 컴포넌트 2개 · 오류 0건');
const sg = fs.readFileSync(P('03-design/styleguide.html'), 'utf8'); const sgCss = fs.readFileSync(P('03-design/tokens.css'), 'utf8');
const sgd = JSON.parse(sg.split('id="sg-data">')[1].split('</script>')[0]);
const okSg = !sg.includes('/*__DATA__*/') && sgCss.includes('--color-link: #1f4fb8') && sgd.tokens.find((t) => t.name === 'color.primary').contrast.white === 7.32 && !sg.includes('{font.family.base}') && sgd.components.some((c) => c.origin === 'custom');
okSg ? pass++ : failN++; console.log(`${okSg ? '✔' : '✖'} 시험15 참조 토큰 풀림·명도 대비 계산·CSS 변수·컴포넌트 3구분`);
// 시험15-모션: DTCG 감속 곡선([x1,y1,x2,y2])·시간 토큰은 CSS에서 바로 쓰는 값으로(리허설 C3에서 [0.22,1,0.36,1]로 나오던 문제)
fs.writeFileSync(P('tokens/motion.tokens.json'), JSON.stringify({ motion: { duration: { $type: 'duration', base: { $value: '700ms' }, step: { $value: { value: 160, unit: 'ms' } } }, easing: { $type: 'cubicBezier', out: { $value: [0.22, 1, 0.36, 1] } } } }));
expect('시험15-모션 스타일 가이드 생성', px('styleguide'), 0, '오류 0건');
{ const mc = fs.readFileSync(P('03-design/tokens.css'), 'utf8'); const okM = mc.includes('--motion-easing-out: cubic-bezier(0.22, 1, 0.36, 1);') && mc.includes('--motion-duration-step: 160ms;') && mc.includes('--motion-duration-base: 700ms;');
  okM ? pass++ : failN++; console.log(`${okM ? '✔' : '✖'} 시험15-모션 감속 곡선은 cubic-bezier(…), 시간 객체는 160ms로${okM ? '' : `\n${mc}`}`); }
fs.rmSync(P('tokens/motion.tokens.json')); px('styleguide');
// 시험15-지문: styleguide --check는 파일을 쓰지 않고, 같은 원본으로 다시 만들면 생성 시각만 바뀐 파일을 새로 쓰지 않음(리허설 C3에서 승인 묶음이 ‘바뀜’으로 뜨던 문제)
{ const before = fs.readFileSync(P('03-design/styleguide.html'), 'utf8'); const marked = before.replace(/"generated":"[^"]*"/, '"generated":"2000-01-01 00:00"'); fs.writeFileSync(P('03-design/styleguide.html'), marked);
  px('styleguide', '--check'); const afterCheck = fs.readFileSync(P('03-design/styleguide.html'), 'utf8');
  px('styleguide'); const afterRun = fs.readFileSync(P('03-design/styleguide.html'), 'utf8');
  const okFp = afterCheck === marked && afterRun === marked;
  okFp ? pass++ : failN++; console.log(`${okFp ? '✔' : '✖'} 시험15-지문 styleguide --check는 파일을 쓰지 않고, 내용이 같으면 재실행도 파일을 그대로 둠`);
  fs.writeFileSync(P('03-design/styleguide.html'), before); }
fs.writeFileSync(P('03-design/components.yaml'), fs.readFileSync(P('03-design/components.yaml'), 'utf8').split('\n').filter((l) => !l.startsWith('    change_reason: ')).join('\n'));
expect('시험15 프로젝트 전용인데 이유 없음 → 오류', px('styleguide'), 1, '바꾼·만든 이유');
fs.rmSync(P('tokens'), { recursive: true }); fs.rmSync(P('03-design'), { recursive: true });
// 시험17 4~6단계·보고: 고객 리뷰 묶음 → 피드백 분류표 → 검증 근거 → 납품 묶음 → 종합 보고서, project.yaml 변경은 앞 단계 승인을 깨지 않음
{
  const pyBefore = fs.readFileSync(P('project.yaml'), 'utf8');
  fs.writeFileSync(P('project.yaml'), pyBefore.replace(/^design_path: .*$/m, 'design_path: B'));
  expect('시험17 project.yaml의 디자인 경로를 바꿔도 앞 단계 승인 유지', px('validate'), 0);
  fs.writeFileSync(P('project.yaml'), pyBefore);
  fs.mkdirSync(P('03-design'), { recursive: true });
  fs.writeFileSync(P('03-design/tokens.css'), ':root{--color-primary:#1f4fb8}');
  fs.writeFileSync(P('03-design/SCR-005-apply.html'), '<link rel="stylesheet" href="tokens.css"><h1>수강 신청</h1>');
  const rv = expect('시험17 고객 리뷰 묶음', px('review', 'pack', '--title', '1차 시안 검토', '--files', '03-design/SCR-005-apply.html', '--asks', '색 느낌|신청 순서', '--due', '2026-12-01', '--contact', '김기획'), 0, '1회차');
  const okRv = rv === '04-proposal/review-01' && fs.existsSync(P('04-proposal/review-01/tokens.css')) && fs.readFileSync(P('04-proposal/review-01/manifest.yaml'), 'utf8').includes('SCR-005-apply.html') && fs.readFileSync(P('04-proposal/review-01/index.html'), 'utf8').includes('신청 순서');
  okRv ? pass++ : failN++; console.log(`${okRv ? '✔' : '✖'} 시험17 리뷰 묶음에 시안 사본·딸린 CSS·지문·안내 페이지`);
  px('cr', 'add', '--from', '홍길동', '--channel', '메일', '--by', '실행자A', '--stage', '04-proposal', '--text', '신청 버튼을 더 크게 해 주세요.');
  px('cr', 'add', '--from', '홍길동', '--channel', '회의', '--by', '실행자A', '--stage', '04-proposal', '--text', '첫 화면에 행사 배너를 넣어 주세요.');
  expect('시험17 피드백 분류표', px('cr', 'report', '--stage', '04-proposal', '--out', '04-proposal/review-01/feedback.md'), 0, '3건');
  const fb = fs.readFileSync(P('04-proposal/review-01/feedback.md'), 'utf8');
  const okFb = fb.includes('홍길동 · 메일 |') && fb.includes('홍길동 · 회의 (원문 미확인)');
  okFb ? pass++ : failN++; console.log(`${okFb ? '✔' : '✖'} 시험17 원문 미확인 표시는 말로 받은 요청에만`);
  expect('시험17 없는 요구사항 근거 → 거부', px('verify', 'add', 'REQ-999', '--type', 'test', '--locator', 'x', '--result', 'pass', '--by', '실행자A'), 1, '없는 요구사항');
  expect('시험17 해당 없음은 이유 필수', px('verify', 'add', 'REQ-002', '--type', 'test', '--locator', 'x', '--result', 'na', '--by', '실행자A'), 1, '이유');
  fs.mkdirSync(P('05-dev/evidence'), { recursive: true });
  fs.writeFileSync(P('05-dev/evidence/search.txt'), '통합 검색 테스트 통과');
  px('verify', 'add', 'REQ-002', '--type', 'test', '--locator', '05-dev/evidence/search.txt', '--result', 'pass', '--by', '실행자A');
  expect('시험17 없는 파일을 근거로 통과 기록 → 거부', px('verify', 'add', 'REQ-011', '--type', 'automated-check', '--locator', '05-dev/evidence/a11y-auto.txt', '--result', 'pass', '--by', '실행자A'), 1, '근거 파일이 없습니다');
  fs.writeFileSync(P('05-dev/evidence/a11y-auto.txt'), '자동 접근성 검사 결과');
  px('verify', 'add', 'REQ-011', '--type', 'automated-check', '--locator', '05-dev/evidence/a11y-auto.txt', '--result', 'pass', '--by', '실행자A');
  expect('시험17 근거가 모자라면 검증 미완료', px('verify', 'report'), 1, '검증 미완료');
  const vr = fs.readFileSync(P('05-dev/verification-report.md'), 'utf8');
  const okVr = /REQ-002[^\n]*✅ 완료/.test(vr) && /REQ-011[^\n]*필요: manual-check/.test(vr);
  okVr ? pass++ : failN++; console.log(`${okVr ? '✔' : '✖'} 시험17 접근성은 자동 검사와 수동 검수 둘 다 있어야 완료`);
  fs.writeFileSync(P('05-dev/evidence/search.txt'), '테스트 결과가 바뀜');
  const vr2 = (px('verify', 'report'), fs.readFileSync(P('05-dev/verification-report.md'), 'utf8'));
  const okCh = /REQ-002[^\n]*근거 파일 바뀜/.test(vr2);
  okCh ? pass++ : failN++; console.log(`${okCh ? '✔' : '✖'} 시험17 근거 파일이 바뀌면 다시 검증 필요`);
  expect('시험17 검증 근거 형식 검사', px('validate'), 0);
  fs.mkdirSync(P('06-ops'), { recursive: true });
  fs.writeFileSync(P('06-ops/handover.md'), '# 인수인계서');
  // 시험31 KRDS 적용·검증표와 HTML 자동 점검, 납품 기준
  {
    expect('시험31 KRDS 프로젝트는 적용·검증표 없이 납품 불가', px('deliver', 'pack', '--files', '06-ops/handover.md'), 1, 'compliance.yaml');
    expect('시험31 적용·검증표 만들기', px('krds', 'init'), 0, '미검토 15');
    expect('시험31 미검토는 평소엔 경고만', px('krds', 'check'), 0, '통과');
    expect('시험31 납품 기준에선 미검토·판본 미확정이 실패', px('krds', 'check', '--delivery'), 1, '납품 전에');
    fs.writeFileSync(P('06-ops/bad.html'), '<html><head><meta name="viewport" content="width=device-width, maximum-scale=1"><title>신청</title></head><body><img src="a.png"><input id="n"></body></html>');
    const kb = px('krds', 'check', '--files', '06-ops/bad.html');
    const okScan = kb.status === 1 && /KR-05/.test(kb.stderr) && /KR-07/.test(kb.stderr) && /KR-08/.test(kb.stderr) && /KR-03[^\n]*판본 대조 전/.test(kb.stdout);
    okScan ? pass++ : failN++; console.log(`${okScan ? '✔' : '✖'} 시험31 HTML 자동 점검: 확대 막음·대체 텍스트·레이블은 실패, 판본 대조 전 항목은 경고`);
    const items = fs.readFileSync(P('compliance.yaml'), 'utf8').match(/KR-\d{2}/g);
    const comp = (ex) => 'edition: "2025-08"\nkit: null\nitems:\n' + items.map((id) => id === 'KR-05' && ex ? `  - { check: ${id}, status: exception, reason: 기관 요청 }` : `  - { check: ${id}, status: na, reason: 시험 }`).join('\n') + '\n';
    fs.writeFileSync(P('compliance.yaml'), comp(true));
    expect('시험31 승인 결정 없는 예외 → 거부', px('krds', 'check', '--delivery'), 1, '고객 승인만으로');
    fs.writeFileSync(P('compliance.yaml'), comp(false));
    expect('시험31 모든 기준 정리 → 납품 기준 통과', px('krds', 'check', '--delivery'), 0, '납품 기준');
  }
  const dl = expect('시험17 납품 묶음', px('deliver', 'pack', '--files', '06-ops/handover.md,05-dev/verification-report.md'), 0, '납품 묶음 1차');
  const man = fs.readFileSync(P(`${dl}/manifest.yaml`), 'utf8');
  // 0.19.1: 고객용 manifest에는 승인 번호 대신 근거 승인의 작업 이름표·역할, 승인 번호는 묶음 밖 내부 기록(delivery-NN.record.yaml)에
  const rec17 = fs.existsSync(P(`${dl}.record.yaml`)) ? fs.readFileSync(P(`${dl}.record.yaml`), 'utf8') : '';
  const okDl = man.includes('requirements.yaml') && man.includes('06-ops/handover.md') && /task_key: 01-rfp:/.test(man) && !/APV-/.test(man) && rec17.includes('approval_id: APV-');
  okDl ? pass++ : failN++; console.log(`${okDl ? '✔' : '✖'} 시험17 납품 묶음에 승인 결과물·인계 문서·근거 승인(번호는 내부 기록에)`);
  expect('시험17 내부용 보고서', px('report'), 0, '내부용 보고서');
  expect('시험17 고객용 보고서', px('report', '--audience', 'client'), 0, '고객용 보고서');
  const rin = fs.readFileSync(P('reports/report-internal.html'), 'utf8'); const rcl = fs.readFileSync(P('reports/report-client.html'), 'utf8');
  const dIn = JSON.parse(rin.split('id="rp-data">')[1].split('</script>')[0]); const dCl = JSON.parse(rcl.split('id="rp-data">')[1].split('</script>')[0]);
  const okRp = dIn.prompts && dIn.prompts.total > 0 && Array.isArray(dIn.decisions) && dIn.quality.length > 0 && dCl.quality.length === 0 && dCl.prompts === null && dCl.decisions.length === 0 && !rcl.includes('CR-001 반영해 줘') && dIn.kpis.reqs === 15 && dCl.cr.items.every((c) => c.decision !== '결정 전');
  okRp ? pass++ : failN++; console.log(`${okRp ? '✔' : '✖'} 시험17 고객용은 지시 원문·결정·결정 전 요청을 빼고 승인된 정보만`);
  // 시험29 /pt sales(영업·제안용 사례): 사용 조건 기록 필수, 익명이면 고객사·프로젝트 이름이 없음 / /pt internal 줄어든 기간
  {
    const prjY = fs.readFileSync(P('project.yaml'), 'utf8');
    expect('시험29 사례 사용 조건 없이 → 멈춤', px('report', '--audience', 'sales'), 3, 'case_study');
    fs.writeFileSync(P('project.yaml'), prjY + '\ncase_study:\n  consent: anonymous\n  basis: 계약서 포트폴리오 활용 조항(시험)\n  alias: 공공 예약 통합 사이트\n  client_label: 문화 분야 공공기관\nbaseline:\n  days: 120\n  basis: 2025년 같은 규모 프로젝트 평균(시험)\n');
    expect('시험29 익명 사례 만들기', px('report', '--audience', 'sales'), 0, '익명');
    const rs = fs.readFileSync(P('reports/report-sales.html'), 'utf8'); const dS = JSON.parse(rs.split('id="rp-data">')[1].split('</script>')[0]);
    const prj = Object.fromEntries(prjY.split(/\r?\n/).map((l) => l.match(/^(name|client):\s*(.+?)\s*(#.*)?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
    const okS = dS.project.name === '공공 예약 통합 사이트' && !rs.includes(prj.client) && !rs.includes(prj.name) && dS.cr.items.length === 0 && dS.prompts === null && dS.highlights.length >= 4 && dS.stages.every((s) => !s.approval || s.approval.approver === null);
    okS ? pass++ : failN++; console.log(`${okS ? '✔' : '✖'} 시험29 익명 사례: 고객사·프로젝트 이름·승인자·요청 원문 없음, 핵심 지표만`);
    expect('시험29 내부용에 줄어든 기간', px('report'), 0, '내부용');
    const dI2 = JSON.parse(fs.readFileSync(P('reports/report-internal.html'), 'utf8').split('id="rp-data">')[1].split('</script>')[0]);
    const okB = dI2.quality.some((q) => q.name === '줄어든 기간' && /일\(/.test(q.value));
    okB ? pass++ : failN++; console.log(`${okB ? '✔' : '✖'} 시험29 기준 기간이 있으면 줄어든 기간 계산`);
    expect('시험29 사례 조건도 형식 검사', px('validate'), 0);
    fs.writeFileSync(P('project.yaml'), prjY);
  }
  fs.rmSync(P('04-proposal'), { recursive: true }); fs.rmSync(P('05-dev'), { recursive: true }); fs.rmSync(P('06-ops'), { recursive: true }); fs.rmSync(P('03-design'), { recursive: true }); fs.rmSync(P('reports'), { recursive: true });
  fs.rmSync(P('verification.yaml'));
}
expect('설계 노트 생성', px('brain'), 0);
const okCrHist = fs.readFileSync(P('HISTORY.md'), 'utf8').includes('수정 요청 접수') && fs.readFileSync(P('HISTORY.md'), 'utf8').includes(`${cr1}: 범위 내 수정`);
okCrHist ? pass++ : failN++; console.log(`${okCrHist ? '✔' : '✖'} 시험13 작업 이력에 수정 요청 접수·분류·결정·반영·확인`);
expect('팀데스크 생성', px('desk', '--out', 'teamdesk.html'), 0, '1개 프로젝트');
const dh = fs.readFileSync(P('teamdesk.html'), 'utf8');
const dj = JSON.parse(dh.split('id="desk-data">')[1].split('</script>')[0]);
const okDesk = dj.projects.length === 1 && dj.projects[0].reqs.length === 15 && dj.projects[0].approvals.length >= 2 && !dh.includes('/*__DATA__*/');
okDesk ? pass++ : failN++; console.log(`${okDesk ? '✔' : '✖'} 팀데스크에 프로젝트 데이터가 들어감(요구사항 ${dj.projects[0].reqs.length}건)`);
// 시험27 팀데스크를 아티팩트로: 공유 자료는 수·상태만(경로·요구사항 원문 없음), 아티팩트용 화면은 외부 글꼴 CSS 없이 자산 글꼴
expect('시험27 팀데스크 공유 자료 만들기', px('desk', '--share-dir', 'share'), 0, '수·상태만');
{
  const key = fs.readdirSync(P('share/desk')).find((f) => f !== '_meta.json');
  const sj = JSON.parse(fs.readFileSync(P(`share/desk/${key}`), 'utf8'));
  const ok = !('path' in sj) && sj.reqs.length === 15 && sj.reqs.every((r) => !('title' in r) && !('acceptance' in r)) && sj.instructions.every((i) => !('text' in i)) && fs.existsSync(P(`share/projects/${key}`)) && fs.existsSync(P('share/desk/_meta.json'));
  ok ? pass++ : failN++; console.log(`${ok ? '✔' : '✖'} 시험27 공유 자료에 내 컴퓨터 경로·요구사항·지시 원문이 없음(수·상태만)`);
  const dd = JSON.parse(fs.readFileSync(P('share/desk/_meta.json'), 'utf8'));
  expect('시험27 원문 포함은 따로 지정', px('desk', '--share-dir', 'share2', '--share-detail'), 0, '원문 포함');
  const sj2 = JSON.parse(fs.readFileSync(P(`share2/desk/${key}`), 'utf8'));
  const ok2 = dd.detail === false && sj2.reqs.every((r) => 'title' in r) && !('path' in sj2);
  ok2 ? pass++ : failN++; console.log(`${ok2 ? '✔' : '✖'} 시험27 --share-detail일 때만 원문이 들어감(경로는 여전히 없음)`);
  expect('시험27 아티팩트용 팀데스크', px('desk', '--artifact', '--font-url', '/_blob/abc', '--out', 'desk-art.html'), 0, '아티팩트용');
expect('시험27 Git Bash가 바꾼 글꼴 주소(C:/Program Files/Git/_blob/…) → 거부', px('desk', '--artifact', '--font-url', 'C:/Program Files/Git/_blob/abc', '--out', 'desk-bad.html'), 2, '자산 주소');
  const ah = fs.readFileSync(P('desk-art.html'), 'utf8');
  const ok3 = !ah.includes('cdn.jsdelivr') && ah.includes('url("/_blob/abc")') && !/<!doctype|<head>/i.test(ah) && ah.includes('/*__DATA__*/null') && ah.includes('data-nav="log"');
  ok3 ? pass++ : failN++; console.log(`${ok3 ? '✔' : '✖'} 시험27 아티팩트용 화면: 외부 글꼴 CSS 없음·자산 글꼴·자료 비움·기록 메뉴(2026-11-24 개편)`);
}
// 시험28 고객 공유 링크(deploy): 점검 통과 실행만, 비밀 내용 차단, 고객사-단계-v번호, 사람 확인, 버전 보관·승인 버전 따로 보관
{
  process.env.PAXIS_DEPLOY_DRY = '1';
  fs.mkdirSync(P('site'), { recursive: true }); fs.writeFileSync(P('site/index.html'), '<h1>시안</h1>');
  expect('시험28 실행 지정 없이 → 거부', px('deploy', 'plan', '--dir', 'site', '--slug', 'nuri'), 1, '--run');
  fs.writeFileSync(P('site/app.js'), 'const apiKey = "abcd1234efgh";'); // release-ok: 배포 검사 시험용 가짜 값
  expect('시험28 비밀 값이 들어간 파일 → 거부', px('deploy', 'plan', '--dir', 'site', '--slug', 'nuri', '--run', r1), 1, '공개하면 안 되는');
  fs.rmSync(P('site/app.js'));
  expect('시험28 점검 통과 실행 → 게시 계획(고객사-단계-v번호)', px('deploy', 'plan', '--dir', 'site', '--slug', 'nuri', '--run', r1), 0, 'nuri-proposal-v1.surge.sh');
  expect('시험28 확인(--yes) 없이 게시 → 멈춤', px('deploy', 'publish', '--dir', 'site', '--slug', 'nuri', '--run', r1), 3, '--yes');
  expect('시험28 공개 허용 미정 → 담당자 확인 필요', px('deploy', 'publish', '--dir', 'site', '--slug', 'nuri', '--run', r1, '--yes'), 3, '--public-ok');
  const d1 = expect('시험28 게시(시험 모드)', px('deploy', 'publish', '--dir', 'site', '--slug', 'nuri', '--run', r1, '--yes', '--public-ok'), 0, 'nuri-proposal-v1');
  fs.writeFileSync(P('site/index.html'), '<h1>시안 2</h1>');
  expect('시험28 고친 뒤 계획 없이 게시 → 거부(계획한 내용만 올림 — REV-flow-first-delivery F4)', px('deploy', 'publish', '--dir', 'site', '--slug', 'nuri', '--run', r1, '--yes', '--public-ok'), 3, '게시 계획이 없습니다');
  expect('시험28 고친 뒤 다시 점검 → 새 버전 계획', px('deploy', 'plan', '--dir', 'site', '--slug', 'nuri', '--run', r1), 0, 'nuri-proposal-v2');
  expect('시험28 다음 게시는 새 버전 주소', px('deploy', 'publish', '--dir', 'site', '--slug', 'nuri', '--run', r1, '--yes', '--public-ok'), 0, 'nuri-proposal-v2');
  const depId = (String(d1).match(/DEP-\d{3}-[a-z0-9]{6}/) || [])[0];
  expect('시험28 승인 버전 따로 보관', px('deploy', 'approve', depId, '--by', '박PM'), 0, 'deploys/approved/nuri-proposal-v1');
  const v1 = fs.readFileSync(P('deploys/approved/nuri-proposal-v1.surge.sh/index.html'), 'utf8');
  const recs = fs.readFileSync(P('deployments.yaml'), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('  - {')).map((l) => JSON.parse(l.slice(4)));
  const ok = v1.includes('<h1>시안</h1>') && fs.existsSync(P('deploys/nuri-proposal-v2.surge.sh/index.html')) && recs.length === 2 && recs[0].status === 'approved';
  ok ? pass++ : failN++; console.log(`${ok ? '✔' : '✖'} 시험28 이전 버전 보관본 유지·승인 버전 별도 보관·기록 2건`);
  expect('시험28 승인 버전은 함부로 내리지 않음', px('deploy', 'retire', depId, '--yes'), 1, '--force');
  delete process.env.PAXIS_DEPLOY_DRY;
}
expect('최종 검토 요청 검사', px('pr-check'), 0);

// 시험9 RFP 없이 시작: 요청 메모·메일 텍스트로 1단계, 1단계 없이 다른 단계부터

{
  const ptOut = (aud, extra = []) => px('pt', '--audience', aud, ...extra);
  const r1 = ptOut('internal');
  const deck = P('reports/pt-internal/index.html'); const srcJ = P('reports/pt-internal.sources.json');
  const html = fs.existsSync(deck) ? fs.readFileSync(deck, 'utf8') : '';
  const src = fs.existsSync(srcJ) ? JSON.parse(fs.readFileSync(srcJ, 'utf8')) : null;
  const okI = r1.status === 0 && fs.existsSync(P('reports/pt-internal/assets/pretendard.woff2')) && /--pt-red:\s*#FF2266/i.test(html) && html.includes('class="slide s-cover') && html.includes('진행 현황') && html.includes('문제와 원인') && html.includes('개선 행동') && src && src.slides.length === src.slides_total && src.deck_sha256;
  okI ? pass++ : failN++; console.log(`${okI ? '✔' : '✖'} 시험34 내부 발표: PULIP 템플릿·글꼴 묶음·순서(진행 현황→문제와 원인→개선 행동)·근거 목록${okI ? '' : '\n' + r1.stdout + r1.stderr}`);
  const r2 = ptOut('client');
  const ch = fs.existsSync(P('reports/pt-client/index.html')) ? fs.readFileSync(P('reports/pt-client/index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '') : '';
  const okC = r2.status === 0 && ch.includes('핵심 결론') && !/\b(paxis|RUN-\d+|INS-\d+|APV-\d+|DEC-\d+)\b/i.test(ch) && !fs.existsSync(P('reports/pt-client/sources.json'));
  okC ? pass++ : failN++; console.log(`${okC ? '✔' : '✖'} 시험34 고객 발표: 핵심 결론부터, 내부 표기 없음, 근거 목록은 묶음 바깥${okC ? '' : '\n' + r2.stdout + r2.stderr}`);
  const ys = fs.readFileSync(P('project.yaml'), 'utf8');
  if (!/^case_study:/m.test(ys)) {
    expect('시험34 사례 사용 조건 없으면 영업 발표 거부', ptOut('sales'), 3, 'case_study');
    fs.writeFileSync(P('project.yaml'), ys + 'case_study:\n  consent: anonymous\n  basis: "시험 — 익명 사용"\n  alias: 문화재단 누리집 개편\n  client_label: 공공 문화기관(익명)\n');
    const r3 = ptOut('sales');
    const sh = fs.existsSync(P('reports/pt-sales/index.html')) ? fs.readFileSync(P('reports/pt-sales/index.html'), 'utf8') : '';
    const okS = r3.status === 0 && sh.includes('[담당자 작성]') && !sh.includes('한빛문화재단');
    okS ? pass++ : failN++; console.log(`${okS ? '✔' : '✖'} 시험34 영업 발표: 익명(이름 없음)·제안은 담당자 작성 자리 표시${okS ? '' : '\n' + r3.stdout + r3.stderr}`);
    fs.writeFileSync(P('project.yaml'), ys);
  }
  const tpl = fs.readFileSync(path.join(LIB, 'templates', 'pt', 'deck.html'), 'utf8');
  const okT = /prefers-reduced-motion:reduce/.test(tpl) && /id="replay"/.test(tpl) && /id="fullscreen"/.test(tpl) && /ArrowRight/.test(tpl) && !/setInterval|animation-iteration-count:\s*infinite|\binfinite\b/.test(tpl)
    && !/pt-tokens|--pt-red/.test(fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8') + fs.readFileSync(path.join(LIB, 'templates', 'report', 'report.html'), 'utf8'));
  okT ? pass++ : failN++; console.log(`${okT ? '✔' : '✖'} 시험34 발표 템플릿: 움직임 줄이기·다시보기·전체 화면·방향키, 자동 넘김·무한 반복 없음, 다른 화면으로 번지지 않음`);
}

// 시험21 모션 검사(ffmpeg가 있을 때만 — 없으면 건너뜀을 표시)


// ↓ 옛 tools/selftest.mjs 1054~1090줄(시험36 발표 내보내기) — 정밀 흐름의 시험 프로젝트를 그대로 써야 해서 이 영역에 둠(Codex 1단계 검토 F4)


{
  // 내보내기: 크롬(또는 엣지)이 있을 때만 — 없으면 건너뜀으로 표시
  const { findChrome } = await import(new URL('./ptdeck.mjs', TOOLS_URL).href);
  if (findChrome()) {
    const rE = px('pt', '--audience', 'internal', '--pdf', '--pptx');
    const dir = P('reports/pt-internal'); const pdf = path.join(dir, 'pt-internal.pdf'); const ppt = path.join(dir, 'pt-internal.pptx');
    const sj = fs.existsSync(P('reports/pt-internal.sources.json')) ? JSON.parse(fs.readFileSync(P('reports/pt-internal.sources.json'), 'utf8')) : {};
    const pdfB = fs.existsSync(pdf) ? fs.readFileSync(pdf) : Buffer.alloc(0); const pptB = fs.existsSync(ppt) ? fs.readFileSync(ppt) : Buffer.alloc(0);
    let pages = 0;
    if (pdfB.length) { const pdfjs = await import(new URL('./node_modules/pdfjs-dist/legacy/build/pdf.mjs', TOOLS_URL).href); pages = (await pdfjs.getDocument({ data: new Uint8Array(pdfB), verbosity: 0 }).promise).numPages; }
    const okE = rE.status === 0 && pdfB.subarray(0, 4).toString() === '%PDF' && pages === sj.slides_total && pptB.subarray(0, 2).toString() === 'PK' && pptB.includes(Buffer.from('ppt/notesSlides/')) && (sj.exports || []).map((x) => x.kind).join(',') === 'pdf,pptx' && sj.exports.every((x) => /^[0-9a-f]{64}$/.test(x.sha256));
    okE ? pass++ : failN++; console.log(`${okE ? '✔' : '✖'} 시험36 HTML에서 PDF(장면 수와 같은 쪽수)·pptx(발표자 노트) 생성, 근거 목록에 지문${okE ? '' : `\n쪽 ${pages} / 장면 ${sj.slides_total}\n` + rE.stdout + rE.stderr}`);
  } else { pass++; console.log('✔ 시험36 내보내기 — 크롬·엣지가 없어 건너뜀(CHROME_PATH로 지정하면 시험)'); }
  // 참고 원리: 시험용 원리 파일(실제 라이브러리를 건드리지 않음)
  const prnF = path.join(os.tmpdir(), `paxis-prn-${process.pid}.yaml`);
  const pe = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', target], { encoding: 'utf8', env: { ...process.env, PAXIS_PRINCIPLES: prnF } });
  const base = ['principle', 'add', '--title', '큰 제목은 장면 구분에만', '--role', 'typography', '--seen-url', 'https://example.com/site', '--seen-name', '예시 사이트', '--by', '박디자인'];
  expect('시험36 원리에 색 값 → 거부(구체 값은 토큰에서)', pe(...base, '--principle', '표지는 #FF2266 큰 제목으로 힘을 준다'), 1, '색 값');
  expect('시험36 원리에 이미지·파일 경로 → 거부(본 곳은 링크로만)', pe(...base, '--principle', '표지 구성은 hero.png처럼 큰 제목을 쓴다'), 1, '화면·이미지');
  expect('시험36 본 곳이 https가 아니면 거부', pe('principle', 'add', '--title', 'x 원리', '--role', 'layout', '--principle', '정보 묶음 사이 여백을 묶음 안 여백의 두 배로', '--seen-url', 'http://example.com', '--by', '박디자인'), 1);
  expect('시험36 참고 원리 추가', pe(...base, '--principle', '화면을 채우는 큰 제목은 장면이 바뀌는 곳에만 써야 힘이 생긴다. 설명 장면까지 크게 쓰면 위계가 평평해진다', '--take', '표지·구분 장면만 큰 제목;설명 장면은 제목을 줄임', '--leave', '본 사이트의 색·사진·문구'), 0, 'PRN-001');
  expect('시험36 참고 원리 검사', pe('principle', 'check'), 0, '통과');
  expect('시험36 역할로 찾기', pe('principle', 'list', '--role', 'typography'), 0, 'PRN-001 [타이포]');
  fs.mkdirSync(P('briefs'), { recursive: true });
  const bp = P('briefs/03-design.yaml'); const hadBrief = fs.existsSync(bp); const keep = hadBrief ? fs.readFileSync(bp, 'utf8') : null;
  if (!hadBrief) fs.writeFileSync(bp, 'references: []\n');
  expect('시험36 없는 원리 번호 → 거부', pe('design', 'ref', 'PRN-999'), 1, '없는 번호');
  expect('시험36 원리에는 캡처를 붙이지 않음', pe('design', 'ref', 'PRN-001', '--capture', 'x.png'), 1, '캡처를 붙이지');
  expect('시험36 브리프에서 원리 번호로 참고', pe('design', 'ref', 'PRN-001'), 0, '참고 원리 추가');
  const bY = fs.readFileSync(bp, 'utf8');
  const okP = /kind: principle/.test(bY) && /source: PRN-001/.test(bY) && /role: typography/.test(bY) && bY.includes('본 사이트의 색·사진·문구') && /seen: viewed/.test(bY);
  okP ? pass++ : failN++; console.log(`${okP ? '✔' : '✖'} 시험36 원리의 가져올 것(역할 포함)·안 가져올 것이 브리프 참고의 출발점으로${okP ? '' : '\n' + bY}`);
  if (keep !== null) fs.writeFileSync(bp, keep); else fs.rmSync(bp, { force: true });
  try { fs.rmSync(prnF, { force: true }); } catch { /* 무시 */ }
}

// 시험37 네 가지 자료(발표 자료·완료 보고서·디자인 도출 과정·고객 제안 발표) — 예시 프로젝트, 회사 표기, 공개 표기, 이어 쓸 기록

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 precise-flow, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'precise-flow', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
