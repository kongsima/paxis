#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「design-interp」 — 옛 tools/selftest.mjs 954~1053줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs design-interp (단독: node tools/tests/design-interp.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-design-interp-'));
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
  const { createRequire } = await import('node:module');
  const YAML = createRequire(TOOLS_URL)('yaml');
  const tB = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-interp-'));
  const pb = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', tB], { encoding: 'utf8' });
  const RB = (f) => path.join(tB, f); const lastB = (r) => r.stdout.trim().split('\n').pop();
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'new', tB, '--id', 'interp-test', '--name', '해석 시험', '--client', '가상', '--stage', '03-design'], { encoding: 'utf8' });
  const rd = lastB(pb('run', 'start', '--stage', '03-design', '--target', 'system', '--skill', 'design@0.4.0', '--executor', '실행자A', '--instruction', '고객 발표니까 과하지 않게, 부드럽고 감성 있게', '--by', '박디자인'));
  fs.mkdirSync(RB('03-design/directions'), { recursive: true });
  for (const f of ['DIR-A.html', 'DIR-B.html', 'V1-a.html', 'V1-b.html']) fs.writeFileSync(RB('03-design/directions/' + f), '<html><body><h1>x</h1></body></html>');
  for (const f of ['b-desk.png', 'b-mob.png', 'v1a.png', 'v1b.png']) fs.writeFileSync(RB('03-design/directions/' + f), png);
  for (const f of ['ref-local.png', 'site-cap.png', 'fig-cap.png']) fs.writeFileSync(RB(f), png);
  fs.writeFileSync(RB('briefs/03-design.yaml'), 'screens: [SCR-001 표지]\ncriteria: [첫 화면에서 핵심 메시지가 바로 읽힌다]\nbrand:\n  want: []\n  avoid: []\nreferences: []\n');
  // 참고 자료가 들어오는 세 길
  expect('시험35 사이트 주소만으로 봤다고 표시 → 거부(본 화면 캡처 필요)', pb('design', 'ref', 'https://example.com/work/a', '--seen'), 1, '캡처');
  expect('시험35 사이트 주소 + 본 화면 캡처', pb('design', 'ref', 'https://example.com/work/a', '--label', 'DIA 사례', '--capture', 'site-cap.png', '--seen'), 0, 'REF-01 사이트 추가');
  expect('시험35 이미지 파일 참고', pb('design', 'ref', 'ref-local.png', '--label', '팀원 캡처'), 0, 'REF-02 이미지 추가');
  expect('시험35 Figma 프레임 참고(주소의 node-id)', pb('design', 'ref', 'https://www.figma.com/design/AbC123/ref?node-id=12-34', '--capture', 'fig-cap.png', '--seen'), 0, 'REF-03 Figma 추가');
  expect('시험35 같은 출처를 다시 넣으면 갱신', pb('design', 'ref', 'https://example.com/work/a', '--label', 'DIA TV 사례'), 0, 'REF-01 사이트 갱신');
  const B = YAML.parse(fs.readFileSync(RB('briefs/03-design.yaml'), 'utf8'));
  const [r1, r2, r3] = B.references;
  const okRef = B.references.length === 3 && r1.kind === 'url' && r1.label === 'DIA TV 사례' && r1.seen === 'viewed' && r1.captures[0] === '03-design/refs/REF-01-cap1.png' && r2.kind === 'image' && r2.source === '03-design/refs/REF-02-source.png' && r2.seen === 'viewed' && r3.kind === 'figma' && String(r3.node) === '12:34' && fs.existsSync(RB('03-design/refs/REF-03-cap1.png'));
  okRef ? pass++ : failN++; console.log(`${okRef ? '✔' : '✖'} 시험35 세 길 모두 같은 형식(번호·종류·캡처 복사·확인 표시·Figma 프레임)${okRef ? '' : '\n' + JSON.stringify(B.references)}`);
  // 브리프에 적힌 참고 캡처는 입력(실행 전에 넣는 것이 정상) — pr-check가 ‘실행 기록 없는 결과물’로 잡지 않음. 브리프에 없는 파일은 여전히 잡음
  fs.writeFileSync(RB('03-design/refs/stray.png'), png);
  { const o = pb('pr-check'); const out = `${o.stdout}${o.stderr}`; const okPr = !/실행 기록 없는 결과물: 03-design[\\/]refs[\\/]REF-0/.test(out) && /실행 기록 없는 결과물: 03-design[\\/]refs[\\/]stray\.png/.test(out);
    okPr ? pass++ : failN++; console.log(`${okPr ? '✔' : '✖'} 시험35 브리프 참고 캡처는 pr-check에서 입력으로 인정, 브리프에 없는 refs 파일은 잡음${okPr ? '' : '\n' + out}`); }
  fs.rmSync(RB('03-design/refs/stray.png'));
  // 방향 후보(고를 방향 B에 기준 화면)
  const dirs = (vars = '') => `directions:\n  - { id: DIR-A, name: 메시지 먼저, leads_with: 핵심 메시지, structure: 한 화면 한 메시지, solves: [메시지], tradeoffs: [리듬 약함], previews: [03-design/directions/DIR-A.html], status: candidate }\n  - { id: DIR-B, name: 색면 리듬, leads_with: 넓은 색면, structure: 색면 장면 + 설명 장면, solves: [장면 리듬], tradeoffs: [정보량 적음], previews: [03-design/directions/DIR-B.html], shots: { desktop: 03-design/directions/b-desk.png, mobile: 03-design/directions/b-mob.png }, status: candidate }\n${vars}`;
  fs.writeFileSync(RB('03-design/directions.yaml'), dirs());
  const wb = (fn) => { const b = YAML.parse(fs.readFileSync(RB('briefs/03-design.yaml'), 'utf8')); fn(b); fs.writeFileSync(RB('briefs/03-design.yaml'), YAML.stringify(b)); };
  // 감성어 되짚기: 답 없이 확인됨 → 거부
  wb((b) => { b.brand.want = [{ word: '부드럽게', observable: '색을 연하게가 아니라 여백·행간·라운드·전환 흐름, 브랜드 색은 선명하게', status: 'confirmed' }]; });
  expect('시험35 사람의 답 없이 인상 해석을 확인됨으로 → 거부', pb('design', 'check'), 1, '사람의 답(ins)');
  const noteR = pb('run', 'note', rd, '--kind', 'answer', '--question', '부드러움은 여백·행간·라운드·전환 흐름으로, 브랜드 색은 선명하게 해석했습니다', '--text', '네 맞습니다, 색은 선명하게', '--by', '박디자인');
  const insId = ((noteR.stdout + noteR.stderr).match(/INS-\d+(-[a-z0-9]{6})?/g) || []).pop();
  // 역할: 없는 역할 → 거부, 역할 없는 섞기·같은 역할 장면 미정 → 경고
  wb((b) => { b.brand.want[0].ins = insId; b.brand.avoid = [{ word: '딱딱한 보고서', observable: '작은 글씨로 밀어 넣거나 모든 내용을 같은 카드로 반복', status: 'proposed' }]; b.references[0].take = [{ what: '큰 글자와 채움·아웃라인 대비', role: 'typo' }]; b.references[0].leave = ['브랜드 색·로고']; b.references[2].take = ['넓은 색면', { what: '제목 크기', role: 'typography' }]; });
  expect('시험35 없는 역할 → 거부', pb('design', 'check'), 1, '역할(role) typo');
  wb((b) => { b.references[0].take[0].role = 'typography'; b.references[0].take[0].scene = '표지'; });
  const cR = pb('design', 'check'); const oR = cR.stdout + cR.stderr;
  const okRole = cR.status === 0 && !!insId && oR.includes('가져올 것(take)마다 역할') && oR.includes('장면별로') && !oR.includes('사람의 답(ins)');
  okRole ? pass++ : failN++; console.log(`${okRole ? '✔' : '✖'} 시험35 답을 연결하면 확인됨, 역할 없는 섞기·같은 역할의 장면 미정은 경고${okRole ? '' : '\n' + insId + '\n' + oR}`);
  // 표현 비교
  const V1 = (extra = '') => `variants:\n  - { id: V1, direction: DIR-B, about: 제목 표현, options: [{ key: a, label: 굵게, preview: 03-design/directions/V1-a.html, shot: 03-design/directions/v1a.png }, { key: b, label: 크고 가볍게, preview: 03-design/directions/V1-x.html }]${extra} }\n`;
  fs.writeFileSync(RB('03-design/directions.yaml'), dirs(V1()));
  const cV = pb('design', 'check'); const oV = cV.stdout + cV.stderr;
  const okV = cV.status === 1 && oV.includes('V1-b: 미리보기 파일이 없습니다') && oV.includes('고정한 것(fixed') && oV.includes('Claude 추천') && oV.includes('아직 고른 방향이 아닙니다');
  okV ? pass++ : failN++; console.log(`${okV ? '✔' : '✖'} 시험35 표현 비교: 없는 미리보기는 오류, 고정한 것·추천 없음·고르지 않은 방향은 경고(방향 후보 차이 검사는 받지 않음)${okV ? '' : '\n' + oV}`);
  fs.writeFileSync(RB('03-design/directions.yaml'), dirs(V1(', fixed: [구조, 콘텐츠], recommendation: { pick: a, why: [첫 화면에서 핵심 메시지가 바로 읽힌다] }').replace('V1-x.html', 'V1-b.html')));
  expect('시험35 AD가 방향 선택', pb('design', 'choose', 'DIR-B', '--reason', '장면 리듬', '--by', '최AD', '--reject-others'), 0, '방향 선택: DIR-B');
  expect('시험35 표현 비교 고르기에는 이유·사람 필수', pb('design', 'variant', 'V1', '--pick', 'b'), 2, '사용법');
  expect('시험35 표현 비교에서 고른 보기 → 결정', pb('design', 'variant', 'V1', '--pick', 'b', '--reason', '본문 읽는 힘', '--by', '최AD'), 0, '표현 비교 V1: b');
  const decY = fs.readFileSync(RB('decisions.yaml'), 'utf8');
  expect('시험35 이미 고른 표현 비교를 조용히 바꾸지 않음', pb('design', 'variant', 'V1', '--pick', 'a', '--reason', '다시', '--by', '최AD'), 1, '이미 b');
  // 인상 → 규칙, 조절값 반영
  fs.writeFileSync(RB('03-design/direction.yaml'), 'chosen: DIR-B\nwhy: 장면 리듬\nhierarchy: [메시지, 설명]\ntypography: [표지는 큰 타이포]\nlayout:\n  - { rule: "설명 장면은 제목을 줄이고 읽는 순서를 분명히", level: default, scope: 설명 장면, reason: 큰 타이포와 정보량 충돌, want: 없는인상 }\nmotion:\n  - { rule: "장면마다 읽는 순서대로 올라옴", level: default, scope: 전 장면, reason: 설명 순서 }\n');
  pb('design', 'params', 'DIR-B', '--values', 'speed=0.6', '--by', '최AD');
  fs.writeFileSync(RB('03-design/SCR-001-cover.html'), '<html><body style="--speed:1"><h1>x</h1></body></html>');
  const cW = pb('design', 'check'); const oW = cW.stdout + cW.stderr;
  const okW = cW.status === 0 && decY.includes('(추천 a과 다름)') && oW.includes('“없는인상”이(가) 브리프') && oW.includes('“부드럽게”이(가) 승인 방향 규칙 어디에도') && oW.includes('확인 전 인상 해석 1건') && oW.includes('--speed: 0.6이(가) 시안·tokens.css 어디에도 없습니다');
  okW ? pass++ : failN++; console.log(`${okW ? '✔' : '✖'} 시험35 규칙이 가리키는 인상·연결 안 된 확인된 인상·확인 전 해석으로 선택·시안에 없는 조절값은 경고${okW ? '' : '\n' + decY + oW}`);
  fs.writeFileSync(RB('03-design/direction.yaml'), fs.readFileSync(RB('03-design/direction.yaml'), 'utf8').replace('want: 없는인상', 'want: 부드럽게'));
  fs.writeFileSync(RB('03-design/SCR-001-cover.html'), '<html><body style="--speed:0.6"><h1>x</h1></body></html>');
  const cW2 = pb('design', 'check'); const oW2 = cW2.stdout + cW2.stderr;
  const okW2 = cW2.status === 0 && !oW2.includes('어디에도 연결되지') && !oW2.includes('시안·tokens.css 어디에도');
  okW2 ? pass++ : failN++; console.log(`${okW2 ? '✔' : '✖'} 시험35 규칙에 인상을 잇고 시안에 조절값이 들어가면 경고 없음${okW2 ? '' : '\n' + oW2}`);
  // 보드: 브리프 참고(REF-01) 캡처에 짚은 의견 → 참고 번호로 이어짐
  fs.writeFileSync(RB('board.json'), JSON.stringify([{ uuid: '9b000000-0000-4000-8000-000000000001', kind: 'ref-note', text: '채움·아웃라인 대비가 좋다', project: 'interp-test', image: '/_blob/cap001', label: 'REF-01 DIA TV 사례', ref: 'REF-01', rect: [5, 5, 50, 30], author: '김기획', createdAt: '2026-11-20T02:00:00Z' }]));
  const imp = pb('inbox', 'import', '--file', 'board.json', '--run', rd, '--out', 'board-res.json');
  const runY = fs.readFileSync(RB(`runs/${rd}.yaml`), 'utf8');
  const okImp = imp.status === 0 && /ref: REF-01/.test(runY);
  okImp ? pass++ : failN++; console.log(`${okImp ? '✔' : '✖'} 시험35 보드 의견이 브리프 참고 번호(ref)를 지시 기록에 남김${okImp ? '' : '\n' + imp.stdout + imp.stderr}`);
  expect('시험35 새 칸(표현 비교·규칙 인상·영역 참고 번호)이 스키마에 맞음', pb('validate'), 0);
  // 제작 요청 묶음: 기준 화면·고른 표현·인상→규칙·본 화면·조절값 반영·모션 확인·다음 작업 요청
  expect('시험35 제작 요청 묶음', pb('design', 'handoff'), 0, '기준 화면 3건');
  const ho = fs.readFileSync(RB('03-design/handoff.md'), 'utf8');
  const need = ['이 화면을 기준으로', '### 기준 화면', '](directions/DIR-B.html) — 승인 전', '![DIR-B desktop](directions/b-desk.png)', '**V1 제목 표현: b 크고 가볍게**', '추천 a(다름)', '“부드럽게” — 색을 연하게가 아니라', `확인됨(${insId})`, '→ 규칙: 설명 장면은 제목을', 'REF-01 DIA TV 사례 — 사이트', '![DIA TV 사례 1](refs/REF-01-cap1.png)', '[타이포] 큰 글자와 채움·아웃라인 대비 (장면: 표지)', '짚은 영역', '프레임 12:34', '`--speed`: 0.6 — 반영됨(03-design/SCR-001-cover.html)', '## 5. 모션 확인', 'M-08', '## 9. 다음 작업 요청', '--order-file', 'C-09', 'V1 제목 표현: 크고 가볍게'];
  const miss = need.filter((x) => !ho.includes(x));
  const okHo = !miss.length && !ho.includes('정리되지 않은 영역 의견');
  okHo ? pass++ : failN++; console.log(`${okHo ? '✔' : '✖'} 시험35 묶음에 기준 화면·고른 표현·인상→규칙·본 화면 캡처·참고 번호로 이어진 영역·조절값 반영·모션 확인·다음 요청 초안${okHo ? '' : '\n빠짐: ' + miss.join(' | ') + '\n' + ho}`);
  // 보드 공유 자료: 브리프 참고 자료와 표현 비교(내 컴퓨터 경로 없음)
  pb('desk', '--share-dir', 'share', '--share-design');
  const ds = JSON.parse(fs.readFileSync(RB('share/design/interp-test.json'), 'utf8'));
  const dsT = JSON.stringify(ds);
  const okSh = ds.references.length === 3 && ds.references[0].link === 'https://example.com/work/a' && ds.references[1].link === null && ds.references[1].label === '팀원 캡처' && ds.references[2].kind === 'figma' && ds.variants[0].chosen === 'b' && !dsT.includes(tB.replace(/\\/g, '/')) && !dsT.includes(tB.replace(/\\/g, '\\\\'));
  okSh ? pass++ : failN++; console.log(`${okSh ? '✔' : '✖'} 시험35 보드 자료에 브리프 참고(종류·원본 주소, 이미지는 경로 없이)와 표현 비교 — 내 컴퓨터 경로 없음${okSh ? '' : '\n' + dsT}`);
  const td = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const okTd = td.includes('id="brd-refs"') && td.includes('data-bref') && td.includes('...(BD.ref ? { ref: BD.ref } : {})') && td.includes('id="brd-var"') && td.includes('rel="noopener noreferrer"');
  okTd ? pass++ : failN++; console.log(`${okTd ? '✔' : '✖'} 시험35 팀데스크 보드: 브리프 참고 목록·그 화면에 짚기(참고 번호)·표현 비교`);
  // 새 검수 항목: 화면 모션은 조작 근거, 아웃라인 글자는 캡처 근거
  fs.writeFileSync(RB('03-design/x.html'), '<html></html>');
  expect('시험35 화면 모션(M-08)은 캡처만으로 통과 아님', pb('qa', 'add', '03-design/x.html', '--check', 'M-08', '--result', 'pass', '--evidence', 'x.png', '--evidence-kind', 'screenshot', '--by', '실행자A'), 1, 'interaction');
  expect('시험35 아웃라인 글자(K-06) 확인 기록', pb('qa', 'add', '03-design/x.html', '--check', 'K-06', '--result', 'pass', '--evidence', '확대 캡처', '--evidence-kind', 'screenshot', '--by', '실행자A'), 0, 'K-06');
  fs.rmSync(tB, { recursive: true, force: true });
}

// 시험36 발표 내보내기(HTML 원본 → 정적 PDF·이미지형 pptx + 발표자 노트), 참고 원리(라이선스 없는 사이트는 원리만 우리 말로)

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 design-interp, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'design-interp', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
