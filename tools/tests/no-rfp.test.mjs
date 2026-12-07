#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「no-rfp」 — 옛 tools/selftest.mjs 349~445줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs no-rfp (단독: node tools/tests/no-rfp.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-no-rfp-'));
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


const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-norfp-'));
const px2 = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', t2], { encoding: 'utf8' });
const Q = (f) => path.join(t2, f);
expect('시험9 없는 단계로 새 프로젝트 → 거부', spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', path.join(t2, 'x'), '--stage', '07-x'], { encoding: 'utf8' }), 2, '단계는');
spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', t2, '--id', 'quick-fix', '--name', '문서 없는 의뢰(샘플)', '--client', '사내'], { encoding: 'utf8' });
fs.writeFileSync(Q('sources/request-notes.md'), '요청자: 마케팅팀 김가상 · 전달 경로: 회의 · 받은 날짜: 2026-11-19\n\n- 이벤트 신청 페이지를 새로 만들어 주세요.\n- 신청은 12월 10일까지 열려 있어야 합니다.\n- 신청자에게 확인 메일이 가면 좋겠습니다.\n');
fs.writeFileSync(Q('sources/request-mail.txt'), '안녕하세요.\r\n모바일에서도 신청할 수 있어야 합니다.\r\n감사합니다.\r\n');
fs.writeFileSync(Q('sources/spec.docx'), 'x');
expect('시험9 Word 원문 → PDF·텍스트로 바꾸라고 안내', px2('extract', 'sources/spec.docx'), 1, 'PDF로 저장');
expect('시험9 메모·메일 텍스트 추출(쪽 번호 이어 붙임)', px2('extract', 'sources/request-notes.md', 'sources/request-mail.txt'), 0, '2개 파일 2쪽 추출 → sources/source.txt');
const src = fs.readFileSync(Q('sources/source.txt'), 'utf8');
const okSrc = src.includes('=== 페이지 2 ===\n안녕하세요.\n모바일에서도') && src.includes('request-notes.md · 1쪽');
okSrc ? pass++ : failN++; console.log(`${okSrc ? '✔' : '✖'} 시험9 추출본에 파일별 쪽 범위·줄바꿈 정리`);
const reqY = (q2) => `source_text: sources/source.txt
requirements:
  - id: REQ-001
    type: feature
    title: 이벤트 신청 페이지 신규 제작
    source: { file: sources/source.txt, page: 1, quote: "이벤트 신청 페이지를 새로 만들어 주세요." }
    acceptance: 이벤트 신청 페이지에서 신청이 접수된다.
    evidence: [screen, test]
    priority: must
    status: draft
  - id: REQ-002
    type: design
    title: 모바일 신청 지원
    source: { file: sources/source.txt, page: ${q2}, quote: "모바일에서도 신청할 수 있어야 합니다." }
    acceptance: 모바일 화면에서 신청을 마칠 수 있다.
    evidence: [screen, manual-check]
    priority: must
    status: draft
`;
const r9 = expect('시험9 문서 없는 의뢰로 1단계 실행 시작', px2('run', 'start', '--stage', '01-rfp', '--target', 'requirements', '--skill', 'rfp-analysis@0.5.1', '--executor', '실행자A', '--inputs', 'sources/request-notes.md,sources/request-mail.txt,sources/source.txt'), 0);
fs.writeFileSync(Q('requirements.yaml'), reqY(1));
expect('시험9 메일 인용의 쪽 번호가 틀리면 차단', px2('verify-quotes'), 1, '2쪽');
fs.writeFileSync(Q('requirements.yaml'), reqY(2));
px2('run', 'output', r9, '--locator', 'requirements.yaml');
expect('시험9 메모·메일 인용 검사 통과', px2('verify-quotes'), 0);
fs.writeFileSync(Q('sources/brochure.txt'), '모아노트는 회의록을 자동으로 정리할 수 있습니다.\n');
expect('시험10 참고 자료 추출본 따로 만들기', px2('extract', 'sources/brochure.txt', '--out', 'sources/reference.txt'), 0, 'sources/reference.txt');
const goodReq = fs.readFileSync(Q('requirements.yaml'), 'utf8');
fs.writeFileSync(Q('requirements.yaml'), goodReq + `  - id: REQ-003
    type: feature
    title: 회의록 자동 정리
    source: { file: sources/reference.txt, page: 1, quote: "모아노트는 회의록을 자동으로 정리할 수 있습니다." }
    acceptance: 회의록이 자동으로 정리된다.
    evidence: [test]
    priority: must
    status: draft
`);
expect('시험10 참고 자료를 근거로 한 요구사항 → 차단', px2('verify-quotes'), 1, '원문 추출본');
fs.writeFileSync(Q('requirements.yaml'), goodReq.replace('source_text: sources/source.txt', 'source_text: sources/reference.txt'));
expect('시험10 source_text가 참고 자료면 → 차단', px2('verify-quotes'), 1, '참고 자료는 요구사항의 근거');
fs.writeFileSync(Q('requirements.yaml'), goodReq);
// 시험11 지시 원문 · 결정 · 이력
expect('시험11 지시 원문 없이 기록 → 거부', px2('run', 'note', r9), 2, '필수');
const ins1 = expect('시험11 수정 지시 원문 기록', px2('run', 'note', r9, '--kind', 'revise', '--by', '김팀원', '--text', '모바일 요청은 디자인 유형으로 따로 나눠 줘, 공개일은 12월 3일 기준'), 0, '지시 기록(revise)');
fs.writeFileSync(Q('sources/feedback.txt'), '첫 줄 의견\n둘째 줄: 질문은 줄여 주세요\n');
expect('시험11 긴 의견은 파일로 기록', px2('run', 'note', r9, '--file', 'sources/feedback.txt', '--by', '박검토'), 0, '지시 기록(feedback)');
const rnY = fs.readFileSync(Q(`runs/${r9}.yaml`), 'utf8');
const okNote = rnY.includes('by: 김팀원') && rnY.includes('kind: revise') && rnY.includes('둘째 줄: 질문은 줄여 주세요');
okNote ? pass++ : failN++; console.log(`${okNote ? '✔' : '✖'} 시험11 지시 원문이 고쳐지지 않고 실행 기록에 남음`);
expect('시험11 결정 기록 필수 항목 빠짐 → 거부', px2('decision', 'add', '--decision', '원문 종류 none'), 2, '필수');
const dec = expect('시험11 결정 기록', px2('decision', 'add', '--decision', '원문 종류를 none으로 정함', '--reason', '전화로 받은 요청이라 문서가 없음', '--by', 'PM', '--stage', '01-rfp', '--run', r9, '--about', `REQ-001,${ins1}`, '--alternatives', 'document'), 0, 'DEC-001');
expect('시험11 결정 번호 이어 붙임', px2('decision', 'add', '--decision', '공개일 12월 3일 기준', '--reason', '추가 메일', '--by', 'PM'), 0, 'DEC-002');
expect('시험11 참고 번호(REF)를 가리키는 결정(참고 자유도)', px2('decision', 'add', '--decision', '참고 REF-01 자유도 재해석형', '--reason', '담당자 답', '--by', 'PM', '--about', 'REF-01'), 0, 'DEC-003');
expect('시험11 결정 기록 형식 검사 통과(참고 번호 포함)', px2('validate'), 0);
expect('시험11 작업 이력 생성', px2('history'), 0, 'HISTORY.md');
const hist = fs.readFileSync(Q('HISTORY.md'), 'utf8');
const okHist = /^DEC-001-[a-z0-9]{6}$/.test(dec) && hist.includes('수정 지시') && hist.includes('모바일 요청은 디자인 유형으로') && hist.includes(`${dec} 원문 종류를 none으로 정함`) && hist.includes('실행 시작') && hist.indexOf('실행 시작') < hist.indexOf('DEC-001');
okHist ? pass++ : failN++; console.log(`${okHist ? '✔' : '✖'} 시험11 이력에 지시 원문·결정·실행이 시간순으로`);
// 시험12 지시의 실제 반영 기록 · 프롬프트 기록 문서 · 학습용 내보내기
expect('시험12 없는 지시 번호 → 거부', px2('instruction', 'result', 'INS-099', '--result', 'applied', '--outcome', 'x'), 1, '지시 기록이 없습니다');
expect('시험12 반영 내용 없이 → 거부', px2('instruction', 'result', ins1, '--result', 'applied'), 2, '--outcome');
expect('시험12 수정 지시 반영 기록', px2('instruction', 'result', ins1, '--result', 'partial', '--outcome', '모바일을 design 유형 REQ-002로 나눔, 공개일은 메일 기준으로 질문 처리', '--outputs', 'requirements.yaml,REQ-002'), 0, '일부 반영');
expect('시험12 프롬프트 기록 + 학습용 내보내기', px2('prompts', '--jsonl', 'exports/prompts.jsonl'), 0, '반영 결과 미기록 1건');
const pm = fs.readFileSync(Q('PROMPTS.md'), 'utf8');
const jl = fs.readFileSync(Q('exports/prompts.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const okPm = pm.includes(`## ${ins1} · 수정 지시 · 김팀원`) && pm.includes('> 모바일 요청은 디자인 유형으로') && pm.includes('반영 결과: **일부 반영**') && pm.includes('반영 결과: 미기록')
  && jl.length === 2 && jl[0].id === ins1 && jl[0].result === 'partial' && jl[1].text.includes('둘째 줄');
okPm ? pass++ : failN++; console.log(`${okPm ? '✔' : '✖'} 시험12 PROMPTS.md에 지시 원문·반영 결과, jsonl 2줄`);
expect('시험12 반영 기록 후 형식 검사 통과', px2('validate'), 0);
expect('시험12 답변이 아닌데 물은 말 → 거부', px2('run', 'note', r9, '--kind', 'feedback', '--question', 'x', '--text', 'y'), 2, 'answer');
expect('시험12 답변은 물은 말과 함께', px2('run', 'note', r9, '--kind', 'answer', '--by', '김팀원', '--question', '사진 일정을 질문에 넣으시겠습니까?', '--text', '사진 일정은 꼭 물어봐.'), 0, 'INS-003');
px2('prompts');
const pm2 = fs.readFileSync(Q('PROMPTS.md'), 'utf8');
const okAsk = pm2.includes('물은 말:') && pm2.includes('> 사진 일정을 질문에 넣으시겠습니까?') && pm2.includes('답변 원문:');
okAsk ? pass++ : failN++; console.log(`${okAsk ? '✔' : '✖'} 시험12 답변은 물은 말과 답을 함께 문서화`);
const r9b = expect('시험12 시작 지시에 지시한 사람', px2('run', 'start', '--stage', '01-rfp', '--target', 'notes', '--skill', 'rfp-analysis@0.5.1', '--executor', '실행자A', '--by', '김팀원', '--instruction', '메모 정리해 줘'), 0);
const r9bY = fs.readFileSync(Q(`runs/${r9b}.yaml`), 'utf8');
const okBy = r9bY.includes('by: 김팀원') && r9bY.includes('kind: start') && r9bY.includes('text: 메모 정리해 줘');
okBy ? pass++ : failN++; console.log(`${okBy ? '✔' : '✖'} 시험12 시작 지시가 지시한 사람 이름으로 기록`);
px2('run', 'finish', r9b, '--status', 'cancelled', '--reason', '시험');
px2('run', 'check', r9, '--name', 'quotes', '--result', 'pass');
expect('시험9 검토 대기로 전환', px2('run', 'finish', r9, '--status', 'review'), 0);
expect('시험9 문서 없는 의뢰도 검토 요청 검사 통과', px2('pr-check'), 0);
fs.rmSync(t2, { recursive: true, force: true });

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 no-rfp, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'no-rfp', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
