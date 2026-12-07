#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「four-docs」 — 옛 tools/selftest.mjs 1091~1178줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs four-docs (단독: node tools/tests/four-docs.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-four-docs-'));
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
  const tE = path.join(os.tmpdir(), `paxis-selftest-example-${process.pid}`); fs.rmSync(tE, { recursive: true, force: true });
  const pE = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args, '--project', tE], { encoding: 'utf8' });
  const rB = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'example', '--out', tE, '--build'], { encoding: 'utf8' });
  const E = (f) => path.join(tE, f); const rd = (f) => (fs.existsSync(E(f)) ? fs.readFileSync(E(f), 'utf8') : '');
  const okB = rB.status === 0 && ['reports/pt-overview/index.html', 'reports/doc-completion/index.html', 'reports/pt-process/index.html', 'reports/pt-process-client/index.html', '04-proposal/deck-01/index.html', '03-design/lineage.yaml'].every((f) => fs.existsSync(E(f)));
  okB ? pass++ : failN++; console.log(`${okB ? '✔' : '✖'} 시험37 예시 프로젝트에서 네 가지 자료를 한 번에(고객 제안은 04-proposal/deck-01)${okB ? '' : '\n' + rB.stdout + rB.stderr}`);
  expect('시험37 비어 있지 않은 폴더로는 예시를 꺼내지 않음', spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'example', '--out', tE], { encoding: 'utf8' }), 1, '비어 있지 않은');
  const strip = (h) => h.replace(/<!--[\s\S]*?-->/g, '');
  const pc = strip(rd('reports/pt-process-client/index.html')); const pi = rd('reports/pt-process/index.html');
  const okPc = pc.includes('지금 카드 구성이 딱딱해 보여 개선이 필요합니다') && !/ㅅㅂ|진짜 별로임/.test(pc) && !/박디자인|김기획|이개발/.test(pc) && !/\b(paxis|RUN-\d+|INS-\d+|APV-\d+|DEC-\d+)\b/i.test(pc) && pc.includes('class="slide s-quote');
  okPc ? pass++ : failN++; console.log(`${okPc ? '✔' : '✖'} 시험37 고객용 도출 과정: 정제된 공개 표기만, 거친 원문·이름·기록 번호 없음`);
  const okPi = pi.includes('진짜 별로임') && pi.includes('박디자인') && pi.includes('P.AXIS가 해석해 넘긴 것') && pi.includes('Claude의 해석') && pi.includes('읽은 뜻:') && pi.includes('넘길 때 가설 → 뒤에 확인됨');
  okPi ? pass++ : failN++; console.log(`${okPi ? '✔' : '✖'} 시험37 내부용 도출 과정: 원문·전달본(그때의 가설)·Claude 해석 한 줄까지`);
  const lin = rd('03-design/lineage.yaml');
  const okL = /direction:[\s\S]*DIR-B/.test(lin) && /elements:/.test(lin) && /carry_forward:[\s\S]*confirmed:/.test(lin) && /rejected:[\s\S]*DIR-A/.test(lin) && /context_from_run: RUN-/.test(lin);
  okL ? pass++ : failN++; console.log(`${okL ? '✔' : '✖'} 시험37 이어 쓸 기록(lineage.yaml): 확정 방향·요소별 사슬·확정된 해석·버린 대안·전달본 실행`);
  const ov = rd('reports/pt-overview/index.html'); const cp = rd('reports/doc-completion/index.html'); const pr = strip(rd('04-proposal/deck-01/index.html'));
  const okBr = [ov, cp, pr, pi].every((h) => h.includes('aria-label="P.AXIS by PULIP"') && h.includes('<i>AXIS</i>') && h.includes('class="by"')) && ov.includes('예시 데이터');
  okBr ? pass++ : failN++; console.log(`${okBr ? '✔' : '✖'} 시험37 회사 표기 P.AXIS │ by PULIP(팍스지오 방식)과 예시 표시가 모든 자료에`);
  const okCp = cp.includes('완료 보고서') && cp.includes('요구사항별 결과') && cp.includes('st-done') && cp.includes('st-doing') && cp.includes('단계 승인과 요구사항 검증은 다른 축') && !/\b(paxis|RUN-\d+|INS-\d+|APV-\d+|DEC-\d+)\b/i.test(strip(cp)) && fs.existsSync(E('reports/doc-completion.sources.json'));
  okCp ? pass++ : failN++; console.log(`${okCp ? '✔' : '✖'} 시험37 완료 보고서: 완료(근거)·진행·계획 구분, 내부 표기 없음, 근거 목록`);
  const okPr = pr.includes('고객 제안 발표') && pr.includes('이번에 정해 주실 것') && pr.includes('방향을 고른 이유') && pr.includes('최종 납품·공개 완료 판정과 구분') && !/\b(paxis|RUN-\d+|INS-\d+|APV-\d+|DEC-\d+)\b/i.test(pr);
  okPr ? pass++ : failN++; console.log(`${okPr ? '✔' : '✖'} 시험37 고객 제안 발표: 시안 → 변경 전후 → 선택 근거 → … → 회신 요청(시안 확인 ≠ 납품·공개), 내부 표기 없음`);
  // 시험38 편집 계획·내용 구성: 계획 문장 반영, 글자 수 절단 없음, 구분 장 최소, 내용에 맞는 배치, lineage 전문, 계획 검사
  {
    const decks = { ov: rd('reports/pt-overview/index.html'), pi, pc, pr };
    const h2s = Object.values(decks).flatMap((h) => [...h.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/g)].map((m) => m[1]));
    const secN = (h) => (h.match(/class="slide s-section/g) || []).length; const slidesN = (h) => (h.match(/class="slide s-/g) || []).length;
    const okT = !h2s.some((t) => t.includes('…') || /\(\d+\/\d+\)/.test(t)) && Object.values(decks).every((h) => secN(h) * 4 <= slidesN(h) && !h.includes('class="slide s-closing') && !h.includes('class="slide s-toc'));
    okT ? pass++ : failN++; console.log(`${okT ? '✔' : '✖'} 시험38 제목을 글자 수로 자르지 않음(… 없음), (n/m) 잔여 장 없음, 상투적 목차·마무리 장 없음, 구분 장은 1/4 이하${okT ? '' : `\n구분 장: ${Object.entries(decks).map(([k, h]) => `${k} ${secN(h)}/${slidesN(h)}`).join(' · ')}`}`);
    const okL2 = decks.ov.includes('한눈에 만나는 페이지') && pr.includes('class="vs ba"') && pr.includes('class="crit"') && pr.includes('자료에 평가 없음') && pr.includes('미구현 · 조정 필요') && pi.includes('class="slide s-quote') && pi.includes('frame q-pic crop') && pi.includes('class="appendix"') && pi.includes('class="slide s-excerpt') && pi.includes('class="slide s-flow') && !pc.includes('s-excerpt') && !pc.includes('class="appendix"') && decks.ov.includes('class="mk"') && decks.ov.includes('class="slide s-flow') && ![decks.ov, pr, pc, cp].some((h) => h.includes('이번 범위 밖')) && [decks.ov, pr, pc].every((h) => h.includes('검토본'));
    okL2 ? pass++ : failN++; console.log(`${okL2 ? '✔' : '✖'} 시험38 편집 계획 반영, 관계에 맞는 배치(변경 전후·공통 기준 표·제목 확대·해석 상태·흐름·설명 표시), 상태 축 분리(‘범위 밖’ 없음), 추적·원문은 내부용 부록, 계획 미확인은 검토본`);
    const lin2 = rd('03-design/lineage.yaml');
    const okLin = lin2.includes('색을 연하게 하는 것이 아니라 넓은 여백·둥근 모서리·완만한 그림자로 부드러움을 주고, 브랜드 주황은 선명하게 유지') && !lin2.includes('…') && /screen:/.test(lin2) && /context:/.test(lin2);
    okLin ? pass++ : failN++; console.log(`${okLin ? '✔' : '✖'} 시험38 lineage.yaml은 전문 보존(잘림 없음) + 화면용 요약(screen)·전달본(context) 따로`);
    const sj = JSON.parse(rd('reports/pt-overview.sources.json') || '{}');
    const okS = sj.plan?.file === 'reports/plans/overview.yaml' && /^[0-9a-f]{64}$/.test(sj.plan?.sha256 || '') && cp.includes('현재 판단') && cp.includes('class="alert"') && cp.includes('class="callout"') && cp.includes('class="dim">미정') && cp.includes('class="human"');
    okS ? pass++ : failN++; console.log(`${okS ? '✔' : '✖'} 시험38 근거 목록에 계획 지문, 완료 보고서 현재 판단·우선 협의·설명 칸·「미정」`);
    // 계획 검사: 지어낸 숫자·성과 표현·고객용 이름·없는 근거 → 거부
    const pf = E('reports/plans/overview.yaml'); const keepP = fs.readFileSync(pf, 'utf8');
    const tamper = (from, to) => fs.writeFileSync(pf, keepP.replace(from, to));
    tamper('say: 제품의 첫인상이 먼저 보이도록', 'say: 방문자가 30% 늘어난 화면');
    expect('시험38 계획에 기록에 없는 숫자 → 거부', pE('pt', '--audience', 'overview'), 1, '기록에 없는 숫자');
    tamper('say: 제품의 첫인상이 먼저 보이도록', 'say: 전환율을 높인 화면');
    expect('시험38 계획에 측정 근거 없는 성과 표현 → 거부', pE('pt', '--audience', 'overview'), 1, '전환율');
    tamper('say: 제품의 첫인상이 먼저 보이도록', 'say: 박디자인이 정리한 화면');
    expect('시험38 고객용 계획에 사람 이름 → 거부', pE('pt', '--audience', 'overview'), 1, '사람 이름');
    tamper('    refs:\n      - project.yaml', '    refs:\n      - REQ-999');
    expect('시험38 계획에 없는 근거 번호 → 거부', pE('pt', '--audience', 'overview'), 1, '없는 근거');
    fs.writeFileSync(pf, keepP);
    // 계획이 없어도 동작(도구 초안), 초안 쓰기는 덮어쓰지 않음
    fs.rmSync(E('reports/plans/overview.yaml'));
    expect('시험38 편집 계획 없이도 만든다(도구 초안)', pE('pt', '--audience', 'overview', '--draft-plan'), 0, '편집 계획 초안');
    expect('시험38 초안이 이미 있으면 .draft.yaml로(덮어쓰지 않음)', pE('pt', '--audience', 'overview', '--draft-plan'), 0, 'overview.draft.yaml');
    fs.rmSync(E('reports/plans/overview.draft.yaml'), { force: true }); fs.writeFileSync(pf, keepP);
    // 시험65 코덱스 검토 반영: 상태 판정(부정문·필수 미구현 우선), 계획 검사 구멍(자기 근거 숫자·새 칸의 이름), 고객용 실명
    const pubM = await import(new URL('./publish.mjs', TOOLS_URL).href);
    const fake = (note, result = 'unverified', type = 'feature') => pubM.reqStates({ S: { requirements: { requirements: [{ id: 'REQ-1', title: 't', priority: 'must', type }], questions: [] } }, V: [{ req: 'REQ-1', type: 'screen', result, note }], verifiedIds: new Set() })[0].tag;
    const t1 = fake('관리자 기능 미구현'); const t2 = fake('미구현. 다음 달 구현 예정', 'na'); const t3 = fake('12월 3일 공개 예정', 'na', 'delivery');
    const okS1 = !t1.startsWith('구현함') && t2 === '미구현 · 조정 필요' && t3 === '일정 도래 전';
    okS1 ? pass++ : failN++; console.log(`${okS1 ? '✔' : '✖'} 시험65 상태 판정: ‘미구현’ 메모를 구현으로 보지 않음, 필수 미구현은 ‘예정’이 있어도 조정 필요, 납품 일정은 일정 도래 전${okS1 ? '' : `\n${t1} / ${t2} / ${t3}`}`);
    const ppf = E('reports/plans/proposal.yaml'); const keepPP = fs.readFileSync(ppf, 'utf8');
    fs.writeFileSync(pf, keepP.replace(/cover_sub: .*/, 'cover_sub: 신제품 987654321건을 소개합니다'));
    expect('시험65 표지 부제의 지어낸 숫자 → 거부(편집한 칸이 자기 근거가 되지 않음)', pE('pt', '--audience', 'overview'), 1, '기록에 없는 숫자');
    fs.writeFileSync(pf, keepP);
    fs.writeFileSync(ppf, keepPP.replace(/kicker: 콘텐츠/, 'kicker: 박디자인 담당'));
    expect('시험65 협의 주제 kicker의 사람 이름 → 거부', pE('pt', '--audience', 'client', '--focus', 'proposal'), 1, '사람 이름');
    fs.writeFileSync(ppf, keepPP.replace(/(\n  - id: screen\n)/, '$1    note: 박디자인 확인\n'));
    expect('시험65 note의 사람 이름 → 거부', pE('pt', '--audience', 'client', '--focus', 'proposal'), 1, '사람 이름');
    fs.writeFileSync(ppf, keepPP);
    const vf = E('verification.yaml'); const keepV = fs.readFileSync(vf, 'utf8');
    fs.writeFileSync(vf, keepV.replace('실행자가 캡처를 눈으로 확인', '박디자인이 캡처를 눈으로 확인'));
    const rN = pE('pt', '--audience', 'overview'); const ovN = rd('reports/pt-overview/index.html'); const rC = pE('doc', 'completion'); const cpN = rd('reports/doc-completion/index.html');
    const okN = rN.status === 0 && rC.status === 0 && !ovN.includes('박디자인') && !cpN.includes('박디자인');
    okN ? pass++ : failN++; console.log(`${okN ? '✔' : '✖'} 시험65 검증 메모 속 실명은 고객용 발표·완료 보고서에서 역할로 바뀜${okN ? '' : '\n' + rN.stdout + rN.stderr + rC.stdout + rC.stderr}`);
    fs.writeFileSync(vf, keepV);
  }
  // 공개 표기: 정제되지 않은 표현·내부 표기 거부
  const { createRequire } = await import('node:module'); const Y = createRequire(TOOLS_URL)('yaml');
  const insAny = fs.readdirSync(E('runs')).flatMap((f) => ((Y.parse(fs.readFileSync(E('runs/' + f), 'utf8')) || {}).instructions || [])).find((i) => /진짜 별로임/.test(i.text))?.id;
  expect('시험37 공개 표기에 거친 표현 → 거부', pE('instruction', 'share', insAny, '--public', '카드 진짜 별로임 ㅅㅂ', '--by', '박디자인'), 1, '정제되지 않은');
  expect('시험37 공개 표기에 내부 표기 → 거부', pE('instruction', 'share', insAny, '--public', 'INS-001 의견 반영 요청', '--by', '박디자인'), 1, '내부 표기');
  expect('시험37 예시 프로젝트 형식 검사', pE('validate'), 0);
  fs.rmSync(tE, { recursive: true, force: true });
}

// 시험38 팀데스크 동기화(desk sync): 새 프로젝트 요청 → 생성(중복 없음), 의견 → 지시 기록, 처리 결과·현황 쓰기 목록, share에서 빠진 문서 삭제, share에 없는 프로젝트는 올리지 않음

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 four-docs, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'four-docs', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
