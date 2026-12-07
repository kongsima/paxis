#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「rehearsal-fixes」 — 옛 tools/selftest.mjs 1979~2177줄을 그대로 옮김(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs rehearsal-fixes (단독: node tools/tests/rehearsal-fixes.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-rehearsal-fixes-'));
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
  const ok = (name, cond, more = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${more}`}`); };
  const PX = path.join(TOOLS, 'paxis.mjs'); const { pathToFileURL } = await import('node:url');
  const Y = (await import('yaml')).default; const { findChrome } = await import(new URL('./ptdeck.mjs', TOOLS_URL).href);
  const BR = await import(new URL('./browser.mjs', TOOLS_URL).href); const PUB = await import(new URL('./publish.mjs', TOOLS_URL).href);
  const tR = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-rh-')); const X = path.join(tR, 'ex');
  spawnSync(process.execPath, [PX, 'example', '--out', X], { encoding: 'utf8' });
  const px2 = (...a) => spawnSync(process.execPath, [PX, ...a, '--project', X], { encoding: 'utf8' });
  const out = (r) => `${r.stdout}${r.stderr}`;
  const R_ = (f) => (fs.existsSync(path.join(X, f)) ? fs.readFileSync(path.join(X, f), 'utf8') : '');
  const W_ = (f, s) => fs.writeFileSync(path.join(X, f), s, 'utf8');
  const editY = (f, fn) => { const d = Y.parse(R_(f)); fn(d); W_(f, Y.stringify(d, { lineWidth: 0 })); };
  const vis = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  const ID = /\b(?:RUN|INS|APV|DEC|CR|EV|REF)-\d+/;
  const chrome = !!findChrome() && typeof WebSocket !== 'undefined';
  // 시험49 capture: 빈 화면은 저장하지 않고 7, 구획(#id)은 그 요소로 스크롤해 찍음, 파일 이름은 3단계와 같은 -desktop(옛 이름 pc도 받음)
  if (chrome) {
    fs.writeFileSync(path.join(tR, 'blank.html'), '<!doctype html><html><body style="margin:0;background:#fff"></body></html>');
    fs.writeFileSync(path.join(tR, 'long.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>긴 화면</title></head><body style="margin:0;font:16px sans-serif"><h1>맨 위</h1><div style="height:2600px"></div><section id="contact" style="background:#cc0000;color:#fff;height:500px"><h2>문의</h2></section><div style="height:100px"></div></body></html>');
    const rb = px2('capture', path.join(tR, 'blank.html'), '--screen', 'SCR-090', '--sizes', 'mobile', '--out', 'caps');
    ok('시험49 빈 화면(거의 한 색) 캡처 → 저장하지 않고 종료 7 “빈 화면 — 다시 찍기 필요”', rb.status === 7 && /빈 화면.*다시 찍기 필요/.test(rb.stderr) && !fs.existsSync(path.join(X, 'caps', 'SCR-090-mobile.png')), out(rb));
    const rs = px2('capture', `${pathToFileURL(path.join(tR, 'long.html')).href}#contact`, '--screen', 'SCR-091', '--first-screen', '--sizes', 'pc', '--out', 'caps');
    const f = path.join(X, 'caps', 'SCR-091-desktop.png'); const px = fs.existsSync(f) ? BR.pngPixels(fs.readFileSync(f)) : null;
    let red = 0; if (px) for (let i = 0; i < px.width * px.height; i++) { const o = i * px.channels; if (px.data[o] > 170 && px.data[o + 1] < 60 && px.data[o + 2] < 60) red++; }
    ok('시험49 구획 주소(#contact)+첫 화면 → 그 구획으로 스크롤해 찍음(흰 화면 아님), 크기 pc는 desktop으로 저장(-desktop.png)', rs.status === 0 && px && red / (px.width * px.height) > 0.2 && !fs.existsSync(path.join(X, 'caps', 'SCR-091-pc.png')), `${out(rs)} red ${px ? red / (px.width * px.height) : '-'}`);
    const rx = px2('capture', `${pathToFileURL(path.join(tR, 'long.html')).href}#nothing`, '--screen', 'SCR-092', '--sizes', 'mobile', '--out', 'caps');
    ok('시험49 없는 구획은 찾지 못했다고 멈춤(빈 캡처를 남기지 않음)', rx.status === 1 && /구획 #nothing/.test(rx.stderr) && !fs.existsSync(path.join(X, 'caps', 'SCR-092-mobile.png')), out(rx));
  } else { pass += 3; console.log('✔ 시험49 빈 화면·구획 캡처 — 크롬·WebSocket이 없어 건너뜀(3)'); }
  // 시험50 막힌 생성물이 디스크에 남지 않음
  const pyOrig = R_('project.yaml');
  editY('project.yaml', (d) => { d.name = `${d.name} paxis 내부`; });
  const rB1 = px2('pt', '--audience', 'overview'); const rB2 = px2('doc', 'completion');
  ok('시험50 고객용 검사에 막히면 아무 파일도 남기지 않음(pt overview·doc completion — 임시 폴더에서 만들고 통과할 때만 옮김)', rB1.status === 1 && rB2.status === 1 && !fs.existsSync(path.join(X, 'reports', 'pt-overview')) && !fs.existsSync(path.join(X, 'reports', 'pt-overview.sources.json')) && !fs.existsSync(path.join(X, 'reports', 'doc-completion')) && /파일은 남기지 않았습니다/.test(rB1.stderr) && /위치: …/.test(rB1.stderr), out(rB1) + out(rB2));
  W_('project.yaml', pyOrig);
  // 시험51 고객용 자유 문장 속 내부 번호 자동 정리 + 시험53 [object Object]
  const dirOrig = R_('03-design/direction.yaml');
  editY('03-design/direction.yaml', (d) => { d.layout[0].rule = `${d.layout[0].rule}(INS-019-jl4sr1, DEC-005-d8allb) — CR-001-q7e62r 반영, EV-002 근거·REF-01 참고`; d.hierarchy = [...(d.hierarchy || []), { rule: '규칙 객체 시험 항목', level: 'required' }]; });
  const r51 = px2('pt', '--audience', 'process', '--client'); const pc1 = R_('reports/pt-process-client/index.html');
  ok('시험51 고객용 자유 문장 속 내부 번호(INS·DEC·CR·EV·REF)를 괄호째 걷어내고 생성 — 번호 0건, 나머지 문장은 유지', r51.status === 0 && !ID.test(pc1.replace(/<!--[\s\S]*?-->/g, '')) && vis(pc1).includes('첫 화면 아래에서만') && /반영[\s,]*근거[\s·]*참고/.test(vis(pc1)), out(r51) + vis(pc1).match(/.{0,80}첫 화면 아래에서만.{0,80}/)?.[0]);
  ok('시험53 규칙 객체({rule, level})가 [object Object]가 아니라 글로(화면에서 보는 순서)', r51.status === 0 && !pc1.includes('[object Object]') && vis(pc1).includes('규칙 객체 시험 항목'), '');
  W_('03-design/direction.yaml', dirOrig);
  // 시험52 고객용 “고른 이유”는 공개 표기만, 폴더 이름·요청 번호·파일 경로 없음
  const reason = '고객 요청(사진 크게)과 겨울 신제품 첫인상을 우선';
  const r52a = px2('pt', '--audience', 'process', '--client'); const pcA = R_('reports/pt-process-client/index.html');
  const r52b = px2('decision', 'share', 'DEC-005-d8allb', '--public', '제품 사진을 먼저 보여 주는 쪽이 요청에 맞아 골랐습니다', '--by', 'PM');
  const r52x = px2('decision', 'share', 'DEC-005-d8allb', '--public', 'DEC-001 참고', '--by', 'PM');
  const r52c = px2('pt', '--audience', 'process', '--client'); const pcB = R_('reports/pt-process-client/index.html');
  ok('시험52 고객용 “고른 이유”: 공개 표기가 없으면 빼고 경고, decision share 뒤에는 그 표기만(원문 이유 없음, 공개 표기에 번호는 거부)', r52a.status === 0 && !vis(pcA).includes(reason) && /decision share DEC-005/.test(r52a.stdout) && r52b.status === 0 && r52x.status === 1 && r52c.status === 0 && vis(pcB).includes('제품 사진을 먼저 보여 주는 쪽이') && !vis(pcB).includes(reason) && px2('validate').status === 0, out(r52a) + out(r52b) + out(r52c));
  ok('시험52 고객용 버전 흐름에 폴더 이름(review-NN)·수정 요청 번호 없음, 발표자 노트는 파일 경로 대신 말할 거리', !/review-\d{2}/.test(vis(pcB)) && !/data-note="[^"]*(\.ya?ml|04-proposal\/)/.test(pcB) && /data-note="[^"]+"/.test(pcB), '');
  // 시험54 pr-check: 발표 폴더 부속(assets·글꼴·근거 목록)은 등록된 index.html에 딸린 것, lineage.yaml은 파생 기록(지문이 같을 때만)
  const r54a = px2('pt', '--audience', 'client', '--focus', 'proposal'); const deckRel = (r54a.stdout.match(/04-proposal[\\/]deck-\d+/) || [''])[0].replace(/\\/g, '/');
  const pcBefore = out(px2('pr-check'));
  editY('outputs.yaml', (d) => { d.outputs['04-proposal:deck:main'] = { items: [{ kind: 'file', locator: `${deckRel}/index.html`, external_id: null, sha256: 'x' }], run_id: 'RUN-20261119-005', updated_at: '2026-11-21T00:00:00.000Z', pending: false }; });
  const pcAfter = out(px2('pr-check'));
  const deckRe = new RegExp(`실행 기록 없는 결과물: ${deckRel.replace('/', '[\\\\/]')}([\\\\/]assets|\\.sources\\.json)`);
  ok('시험54 pr-check: 등록된 발표 index.html의 부속 파일(assets·글꼴·그림)과 근거 목록(deck-NN.sources.json)은 실행 기록 없는 결과물로 잡지 않음', r54a.status === 0 && deckRe.test(pcBefore) && !deckRe.test(pcAfter), pcBefore.slice(0, 600) + '\n---\n' + pcAfter.slice(0, 600));
  const r54b = px2('pt', '--audience', 'process'); const pcL = out(px2('pr-check'));
  fs.appendFileSync(path.join(X, '03-design', 'lineage.yaml'), '\n# 손으로 고침\n'); const pcL2 = out(px2('pr-check'));
  ok('시험54 pr-check: pt --audience process가 만든 03-design/lineage.yaml(근거 목록 지문과 같음)은 인정, 손으로 고치면 잡음', r54b.status === 0 && !/lineage\.yaml/.test(pcL) && /lineage\.yaml이 pt --audience process가 만든 그대로가 아닙니다/.test(pcL2), pcL.slice(0, 500) + '\n---\n' + pcL2.slice(0, 500));
  // 시험55 발표 회차: 같은 입력이면 마지막 덱 폴더에 버전을 더함, --deck review는 최신 리뷰 묶음 회차와 같은 번호
  const decksN = () => fs.readdirSync(path.join(X, '04-proposal')).filter((x) => /^deck-\d+$/.test(x)).length;
  const n0 = decksN(); const r55 = px2('pt', '--audience', 'client', '--focus', 'proposal', ...(chrome ? ['--pdf'] : []));
  const dn = deckRel.split('/').pop();
  ok('시험55 HTML → --pdf를 따로 돌려도 같은 입력이면 같은 덱 폴더(새 번호 없음), 근거 목록에 입력 지문·리뷰 회차', r55.status === 0 && decksN() === n0 && /같은 입력/.test(r55.stdout) && (!chrome || fs.existsSync(path.join(X, deckRel, `${dn}.pdf`))) && fs.existsSync(path.join(X, deckRel, 'index.html')) && /"input_sha256"/.test(R_(`${deckRel}.sources.json`)) && /"review_round": 2/.test(R_(`${deckRel}.sources.json`)), out(r55));
  const r55b = px2('pt', '--audience', 'client', '--focus', 'proposal', '--deck', 'review');
  ok('시험55 --deck review → 최신 리뷰 묶음(review-02)과 같은 deck-02', r55b.status === 0 && fs.existsSync(path.join(X, '04-proposal', 'deck-02', 'index.html')), out(r55b));
  // 시험58 납품 묶음: 내부 기록·탈락안은 빼고(excluded에 이유), 발표 사본은 부속 파일까지
  const r58 = px2('deliver', 'pack', '--files', `06-ops/handover.md,${deckRel}/index.html`); const dRel = (r58.stdout.match(/06-ops\/delivery-\d+/g) || []).pop() || '';
  const man = Y.parse(R_(`${dRel}/manifest.yaml`) || '{}') || {}; const files = (man.items || []).map((x) => x.file);
  ok('시험58 납품 묶음: briefs/*·project.yaml·qa.yaml·탈락안(DIR-A) 없음, manifest excluded에 이유', r58.status === 0 && files.length && !files.some((x) => !x.startsWith(`${deckRel}/`) && /^briefs\/|^project\.yaml$|^qa\.yaml$|\.sources\.json$|^06-ops\/delivery-\d+\/|DIR-A|a-desk/.test(x)) && (man.excluded || []).some((x) => x.file === 'project.yaml' && /내부 기록/.test(x.why)), out(r58) + files.join('\n'));
  ok('시험58 납품 묶음의 발표 사본은 그림·글꼴(assets)까지 함께', files.some((x) => x === `${deckRel}/index.html`) && files.some((x) => x.startsWith(`${deckRel}/assets/`) && /\.woff2$/.test(x)), files.filter((x) => x.includes('deck')).join('\n'));
  // 시험56 변경 전후 그림·탈락안·발표자 노트
  W_('briefs/04-proposal.yaml', 'round: 2\nshow_scope: "고른 방향 DIR-B만. 탈락한 DIR-A는 보이지 않음"\n');
  const r56 = px2('pt', '--audience', 'client', '--focus', 'proposal', '--deck', '9'); const d9 = R_('04-proposal/deck-09/index.html');
  const shots9 = fs.existsSync(path.join(X, '04-proposal', 'deck-09', 'assets', 'shots')) ? fs.readdirSync(path.join(X, '04-proposal', 'deck-09', 'assets', 'shots')) : [];
  ok('시험56 요청 양식에서 “보이지 않음”으로 정한 탈락안(DIR-A) 캡처는 고객 제안 발표에서 뺌', r56.status === 0 && !shots9.some((x) => /a-desk/.test(x)), out(r56) + shots9.join(','));
  ok('시험56 변경 전후 장은 바뀐 곳(위치 기록) 또는 전체 페이지 그림(첫 화면 그림이 아님), 고객용 발표자 노트에 파일 이름 없음', (!chrome || (d9.includes('class="vs ba"') && shots9.some((x) => /review-shot-[0-9a-f]{16}\.png/.test(x)))) && !/data-note="[^"]*\.(ya?ml|html|png)/.test(d9), shots9.join(','));
  fs.rmSync(path.join(X, 'briefs', '04-proposal.yaml'), { force: true });
  // 시험57 완료 보고서: 상태 구분(구현함·자료 대기 ≠ 미구현), 한계 칸에 확인한 내용 없음, 경로·도구 이름 없음, 묶음 전 문구
  const RS = PUB.reqStates({ V: [{ req: 'R1', type: 'screen', result: 'pass', note: '웹 구축·운영·AI 검색 3가지 이름 게재' }, { req: 'R2', type: 'screen', result: 'pass', note: '자리 구현' }, { req: 'R2', type: 'screen', result: 'unverified', note: '문구 자리 표시', next: 'Q-012 원고 받은 뒤 반영' }, { req: 'R4', type: 'document', result: 'unverified', note: '공개일 미정', next: 'Q-008 답 뒤 확인' }],
    S: { requirements: { requirements: [{ id: 'R1', title: '하나', priority: 'must' }, { id: 'R2', title: '둘', priority: 'must' }, { id: 'R3', title: '셋', priority: 'must' }, { id: 'R4', title: '넷', priority: 'must', type: 'delivery' }], questions: [{ id: 'Q-012' }, { id: 'Q-008' }] } }, verifiedIds: new Set(['R1']) });
  const st = Object.fromEntries(RS.map((x) => [x.id, x]));
  ok('시험57 상태 구분: 근거 확인 항목의 한계 칸은 한계 문장만(확인한 내용 아님) · 화면 근거 통과+자료 대기 = “구현함 · 고객 자료 받은 뒤 확인” · 자료 대기만 = “확인 못함 · 자료 대기” · 근거 없음 = 미구현', st.R1.limit === null && st.R2.tag === '구현함 · 고객 자료 받은 뒤 확인' && st.R2.built && st.R2.qs.includes('Q-012') && st.R4.tag === '확인 못함 · 자료 대기' && st.R3.tag === '미구현 · 조정 필요', JSON.stringify(RS.map((x) => [x.id, x.tag, x.limit])));
  const verApproved = R_('verification.yaml'); // 시험63이 승인된 판으로 납품 묶음을 만들 때 씀
  px2('verify', 'add', 'REQ-007', '--type', 'screen', '--locator', '05-dev/site/index.html', '--result', 'unverified', '--note', '관리 화면 자리 구현', '--next', 'Q-004 원고 받은 뒤 확인', '--by', '실행자F');
  const delD = fs.readdirSync(path.join(X, '06-ops')).filter((x) => /^delivery-\d+$/.test(x)); for (const d of delD) fs.renameSync(path.join(X, '06-ops', d), path.join(X, '06-ops', `_${d}`));
  const r57 = px2('doc', 'completion'); const cp = R_('reports/doc-completion/index.html'); const cpv = vis(cp);
  for (const d of delD) fs.renameSync(path.join(X, '06-ops', `_${d}`), path.join(X, '06-ops', d));
  ok('시험57 완료 보고서: REQ-007 “구현함 · 고객 자료 받은 뒤 확인”(미구현 아님), 내부 경로·도구 이름(browser-check·헤드리스)·탈락안 없음, 묶음 전에는 “납품 묶음에 함께 담아 전달”', r57.status === 0 && /REQ-007[\s\S]{0,400}구현함 · 고객 자료 받은 뒤 확인/.test(cpv) && !/REQ-007[^\n]{0,200}구현되지 않았습니다/.test(cpv) && !/(?:0[1-6]-[a-z]+|briefs|sources|reports)\/[\w./-]+\.(?:png|json|html|ya?ml|txt|mjs)/.test(cpv) && !/browser-check|헤드리스/.test(cpv) && !/\b[\w-]+\.(?:ya?ml|mjs)\b/.test(cpv) && !/DIR-A|a-desk/.test(cpv) && cpv.includes('납품 묶음에 함께 담아 전달') && !cpv.includes('납품 묶음이 아직 없습니다'), out(r57));
  // 시험62 design handoff는 실행 밖에서 만들어도 파생 기록(머리 주석 지문이 본문과 같을 때만) — 손으로 고치면 pr-check가 잡음(0.19.1)
  {
    const rh = px2('design', 'handoff'); const pcH = out(px2('pr-check'));
    const hoTxt = R_('03-design/handoff.md');
    W_('03-design/handoff.md', hoTxt.replace(/\n/g, '\r\n')); const pcCrlf = out(px2('pr-check'));
    W_('03-design/handoff.md', hoTxt + '\n- 손으로 덧붙인 줄\n'); const pcH2 = out(px2('pr-check'));
    W_('03-design/handoff.md', hoTxt.replace(/ 지문 sha256:[0-9a-f]{64}/, '')); const pcH3 = out(px2('pr-check'));
    ok('시험62 design handoff가 만든 03-design/handoff.md(머리 주석 지문 = 본문)는 실행 기록 없이도 pr-check 통과, 줄바꿈(CRLF)만 바뀐 것도 인정', rh.status === 0 && /지문 sha256:[0-9a-f]{64} -->/.test(hoTxt.split('\n')[0]) && !/handoff\.md/.test(pcH) && !/handoff\.md/.test(pcCrlf), out(rh) + pcH.slice(-600));
    ok('시험62 손으로 고친 handoff.md·지문 없는 예전 판은 “design handoff가 만든 그대로가 아닙니다”로 잡음', /handoff\.md가 design handoff가 만든 그대로가 아닙니다/.test(pcH2) && /handoff\.md가 design handoff가 만든 그대로가 아닙니다/.test(pcH3), pcH2.slice(-400) + '\n---\n' + pcH3.slice(-400));
    W_('03-design/handoff.md', hoTxt);
  }
  // 시험63 납품 묶음 고객용 사본: manifest·verification.yaml에 사람 이름·내부 번호 없음(이름 → 역할, 지문 유지), 전체 기록은 묶음 밖 delivery-NN.record.yaml(0.19.1)
  {
    const verNow = R_('verification.yaml'); W_('verification.yaml', verApproved); // 승인 뒤 바뀐 판이면 납품이 멈추므로 승인된 판으로
    const byP = ((Y.parse(verApproved) || {}).evidence || []).map((e) => String(e.by || '')).find((b) => b && !/^claude/i.test(b)) || '실행자F';
    editY('project.yaml', (d) => { d.people = { ...(d.people || {}), 개발리드: [byP] }; });
    const r63 = px2('deliver', 'pack', '--files', 'verification.yaml,06-ops/handover.md'); const dR = (r63.stdout.match(/06-ops\/delivery-\d+/g) || []).pop() || '';
    const manT = R_(`${dR}/manifest.yaml`); const vT = R_(`${dR}/verification.yaml`); const recT = R_(`${dR}.record.yaml`);
    const man63 = Y.parse(manT || '{}') || {}; const rec = Y.parse(recT || '{}') || {}; const vSrc = (Y.parse(R_('verification.yaml')) || {}).evidence || []; const vOut = (Y.parse(vT || '{}') || {}).evidence || [];
    const names = [...new Set([...(rec.approvals || []).map((x) => String(x.approver || '').replace(/\([^()]*\)$/, '')), ...vSrc.map((e) => String(e.by || '').replace(/\([^()]*\)$/, ''))])].filter((n) => n && !/^claude$/i.test(n) && !(man63.approvals || []).some((x) => x.approver === n));
    const ID63 = /\b(?:RUN|INS|APV|DEC|CR|EV)-\d/;
    ok('시험63 납품 묶음 manifest·verification.yaml 사본에 내부 번호(RUN·INS·APV·DEC·CR·EV)·사람 이름 0건, 승인자·기록자는 역할로(사람 → 개발리드)', r63.status === 0 && manT && vT && !ID63.test(manT) && !ID63.test(vT) && names.length > 0 && !names.some((n) => manT.includes(n) || vT.includes(n)) && (!vSrc.some((e) => e.by === byP) || vOut.some((e) => e.by === '개발리드')) && vOut.every((e) => e.by && !('id' in e) && !('run' in e)) && (man63.approvals || []).every((x) => x.approver && !('approval_id' in x)), out(r63) + manT.slice(0, 800) + '\n---\n' + vT.slice(0, 400) + `\nnames ${names.join(',')}`);
    const vi = (man63.items || []).find((x) => x.file === 'verification.yaml') || {};
    ok('시험63 파일 지문(sha256)은 그대로 — 근거별 지문 같음, manifest의 verification.yaml은 승인 원본 지문 + 고객용 사본 지문(delivered_sha256)', vOut.length === vSrc.length && vOut.every((e, i) => e.sha256 === vSrc[i].sha256 && e.req === vSrc[i].req) && vi.sha256 === crypto.createHash('sha256').update(fs.readFileSync(path.join(X, 'verification.yaml'))).digest('hex') && vi.delivered_sha256 === crypto.createHash('sha256').update(fs.readFileSync(path.join(X, dR, 'verification.yaml'))).digest('hex'), JSON.stringify(vi));
    ok('시험63 전체 기록은 납품 폴더 밖 delivery-NN.record.yaml에(승인 번호·승인자 이름·고객용 manifest 지문), 묶음 안에는 없음', !!recT && (rec.approvals || []).length === (man63.approvals || []).length && (rec.approvals || []).every((x) => /^APV-/.test(x.approval_id)) && rec.client_manifest_sha256 === crypto.createHash('sha256').update(fs.readFileSync(path.join(X, dR, 'manifest.yaml'))).digest('hex') && !fs.readdirSync(path.join(X, dR)).some((x) => /record/.test(x)), recT.slice(0, 500));
    editY('outputs.yaml', (d) => { d.outputs['06-ops:delivery:selftest'] = { items: [{ kind: 'file', locator: `${dR}/manifest.yaml`, external_id: null, sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(X, dR, 'manifest.yaml'))).digest('hex') }], run_id: 'RUN-20261119-009', updated_at: '2026-11-21T00:00:00.000Z', pending: false }; });
    const recRe = new RegExp(`실행 기록 없는 결과물: ${dR.replace('/', '[\\\\/]')}|${dR.replace('/', '[\\\\/]')}\\.record\\.yaml`);
    const pcR = out(px2('pr-check')); W_(`${dR}.record.yaml`, recT.replace(/approver: .*/, 'approver: 바꾼사람')); const pcR2 = out(px2('pr-check'));
    ok('시험63 pr-check: 등록된 납품 묶음의 내부 기록은 인정, 손으로 고치면(고객용 manifest 지문과 안 맞음) 잡음', !recRe.test(pcR) && recRe.test(pcR2) && /납품 묶음 내부 기록이 묶음 manifest와 맞지 않습니다/.test(pcR2), (pcR.match(new RegExp(`.*${dR.split('/')[1]}.*`, 'g')) || []).join('\n') + '\n---\n' + pcR2.slice(-500));
    W_('project.yaml', pyOrig); W_('verification.yaml', verNow);
  }
  // 시험64 납품 묶음: 다른 승인 문서의 텍스트 사본(.md·.yaml·.json)도 내부 번호를 걷어내고 사람 이름은 역할로 — 원본은 그대로(지문 유지), 사본 지문은 delivered_sha256.
  // 검사 근거 없는 발표(예전 도구로 만든 판)·근거 목록에 없는 PPTX는 빼고 excluded에 “예전 판 — 다시 만들기 필요”, 걷어낸 뒤에도 남으면 파일:줄을 알리고 막음(0.19.2)
  {
    const verNow = R_('verification.yaml'); W_('verification.yaml', verApproved);
    editY('project.yaml', (d) => { d.people = { ...(d.people || {}), PM: ['홍길동'] }; });
    const walkAll = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(path.join(d, e.name)) : [path.join(d, e.name)]));
    const H = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(X, f))).digest('hex');
    const mdA = '# 시험 문서\n- 근거: 결정(DEC-006, INS-002) 반영 — 홍길동(PM) 확인\n- 기준 기획: APV-20261120-002-yr10c2 · 선택 방향: DIR-B\n  - 들여쓴 줄 EV-001-2tsd67 screen: REQ-005, SCR-001, Q-006 남김\n| CR-001-q7e62r | 요청 | REQ-005 |\n';
    W_('06-ops/scrub-a.md', mdA);
    W_('06-ops/scrub-b.yaml', 'note: 구성 결정 DEC-009-tvgowb(제안 A)\nitems:\n  - 근거 EV-001\n  - by: 홍길동\n    req: REQ-002\n');
    W_('06-ops/scrub-c.json', JSON.stringify({ note: '근거(INS-003) 확인', req: 'REQ-001' }, null, 2));
    fs.mkdirSync(path.join(X, '06-ops', 'olddeck'), { recursive: true });
    W_('06-ops/olddeck/index.html', '<html><body><p>바뀐 곳 CR-001-q7e62r</p></body></html>'); W_('06-ops/olddeck/olddeck.pptx', 'PK-가짜');
    W_('06-ops/olddeck.sources.json', JSON.stringify({ deck: '06-ops/olddeck/index.html', deck_sha256: H('06-ops/olddeck/index.html'), exports: [{ kind: 'pptx', file: '06-ops/olddeck/olddeck.pptx', sha256: H('06-ops/olddeck/olddeck.pptx'), from: 'deck' }] }));
    W_(`${deckRel}/stray.pptx`, 'PK-가짜'); // 지금 발표 폴더에 있지만 근거 목록 exports에 없는 판
    const r64 = px2('deliver', 'pack', '--files', `06-ops/scrub-a.md,06-ops/scrub-b.yaml,06-ops/scrub-c.json,06-ops/olddeck/index.html,06-ops/olddeck/olddeck.pptx,${deckRel}/index.html`); const dR = (r64.stdout.match(/06-ops\/delivery-\d+/g) || []).pop() || '';
    const aT = R_(`${dR}/06-ops/scrub-a.md`); const bT = R_(`${dR}/06-ops/scrub-b.yaml`); const cT = R_(`${dR}/06-ops/scrub-c.json`);
    const man64 = Y.parse(R_(`${dR}/manifest.yaml`) || '{}') || {}; const rec64 = Y.parse(R_(`${dR}.record.yaml`) || '{}') || {};
    const ID64 = /\b(?:RUN|INS|APV|DEC|CR|EV|REF)-\d/; let bY = null; try { bY = Y.parse(bT); } catch { /* 깨짐 */ } let cJ = null; try { cJ = JSON.parse(cT); } catch { /* 깨짐 */ }
    ok('시험64 승인 문서 텍스트 사본(.md·.yaml·.json)에서 내부 번호 걷어냄, REQ·SCR·Q·DIR 번호와 들여쓰기는 남김, 사람 이름은 역할로(홍길동 → PM), YAML·JSON은 그대로 읽힘', r64.status === 0 && aT && !ID64.test(aT) && !ID64.test(bT) && !ID64.test(cT) && ['REQ-005', 'SCR-001', 'Q-006', 'DIR-B', 'PM 확인', '\n  - 들여쓴 줄'].every((s) => aT.includes(s)) && !aT.includes('기준 기획') && !/홍길동/.test(aT + bT + cT) && bY?.items?.[1]?.by === 'PM' && bY?.items?.[1]?.req === 'REQ-002' && cJ?.note === '근거 확인' && cJ?.req === 'REQ-001', out(r64) + `\n${aT}\n---\n${bT}\n---\n${cT}`);
    const it64 = (man64.items || []).find((x) => x.file === '06-ops/scrub-a.md') || {};
    ok('시험64 원본은 그대로(승인 지문 유지) — manifest에 원본 지문 sha256 + 사본 지문 delivered_sha256, 내부 기록 sanitized에 대응', R_('06-ops/scrub-a.md') === mdA && it64.sha256 === H('06-ops/scrub-a.md') && it64.delivered_sha256 === H(`${dR}/06-ops/scrub-a.md`) && it64.sha256 !== it64.delivered_sha256 && (rec64.sanitized || []).some((x) => x.file === '06-ops/scrub-a.md' && x.original_sha256 === it64.sha256), JSON.stringify(it64));
    const ex64 = man64.excluded || []; const files64 = (man64.items || []).map((x) => x.file);
    ok('시험64 검사 근거 없는 발표(예전 판)·근거 목록에 없는 PPTX는 묶음에서 빼고 excluded에 “예전 판 — 다시 만들기 필요”, 검사 통과한 발표는 그대로', ['06-ops/olddeck/index.html', '06-ops/olddeck/olddeck.pptx', `${deckRel}/stray.pptx`].every((f) => ex64.some((x) => x.file === f && /^예전 판 — 다시 만들기 필요/.test(x.why)) && !files64.includes(f) && !fs.existsSync(path.join(X, dR, f))) && files64.includes(`${deckRel}/index.html`), JSON.stringify(ex64.filter((x) => /deck|pptx/.test(x.file))));
    const leak64 = dR ? walkAll(path.join(X, dR)).filter((f) => /\.(md|html?|ya?ml|txt|json|csv|xml|svg)$/i.test(f)).filter((f) => { const t = fs.readFileSync(f, 'utf8'); return ID64.test(t) || t.includes('홍길동'); }) : ['(묶음 없음)'];
    ok('시험64 납품 폴더 전체(텍스트 파일)에서 내부 번호·사람 이름 0건', leak64.length === 0, leak64.join('\n'));
    W_('06-ops/scrub-d.yaml', 'CR-001-q7e62r: 키에 남은 번호\n');
    const nDel = fs.readdirSync(path.join(X, '06-ops')).filter((x) => /^delivery-\d+$/.test(x)).length;
    const r64b = px2('deliver', 'pack', '--files', '06-ops/scrub-d.yaml');
    ok('시험64 걷어낸 뒤에도 남으면 묶음을 막고 파일·줄을 알림(납품 폴더를 남기지 않음)', r64b.status !== 0 && /06-ops\/scrub-d\.yaml:1/.test(out(r64b)) && /남았습니다/.test(out(r64b)) && fs.readdirSync(path.join(X, '06-ops')).filter((x) => /^delivery-\d+$/.test(x)).length === nDel, out(r64b));
    for (const f of ['06-ops/scrub-a.md', '06-ops/scrub-b.yaml', '06-ops/scrub-c.json', '06-ops/scrub-d.yaml', '06-ops/olddeck.sources.json', `${deckRel}/stray.pptx`]) fs.rmSync(path.join(X, f), { force: true });
    fs.rmSync(path.join(X, '06-ops', 'olddeck'), { recursive: true, force: true });
    W_('project.yaml', pyOrig); W_('verification.yaml', verNow);
  }
  // 시험59 cr: 결정자 확인은 승인과 같은 people 연결, 같은 요청 두 번 결정 막기, 영향 범위는 화면·요구사항 기준으로 좁힘, 바뀐 곳(--where)
  editY('project.yaml', (d) => { d.people = { ...(d.people || {}), PM: ['홍길동'] }; });
  const cid = (px2('cr', 'add', '--from', '고객(가상)', '--channel', '메일', '--by', '홍길동', '--text', '시험 요청: 제목을 조금 더 크게', '--where', 'hero').stdout.trim().split('\n').pop());
  const rc = px2('cr', 'classify', cid, '--category', 'in_scope', '--reason', '시험', '--by', '홍길동', '--screens', 'SCR-002');
  const crRec = () => (Y.parse(R_('change-requests.yaml')).change_requests || []).find((c) => c.id === cid) || {};
  const imp = crRec().impact || {};
  ok('시험59 cr classify 영향 범위 후보는 화면(SCR-002) 기준 — 그 화면 결과물만, 전부 나오지 않음 · 바뀐 곳 #hero 기록', rc.status === 0 && (imp.outputs || []).length > 0 && imp.outputs.every((x) => /SCR-002/.test(x)) && crRec().where === '#hero', out(rc) + JSON.stringify(imp));
  const rd1 = px2('cr', 'decide', cid, '--decision', 'accept', '--by', 'PM', '--note', '시험');
  const rd2 = px2('cr', 'decide', cid, '--decision', 'accept', '--by', '홍길동', '--note', '시험');
  const rd3 = px2('cr', 'decide', cid, '--decision', 'reject', '--by', '홍길동', '--note', '다시');
  ok('시험59 cr decide: people에 연결된 역할 이름(PM)은 거부, 사람 이름은 “홍길동(PM)”으로, 같은 요청을 두 번 결정하면 막음', rd1.status === 1 && /역할 이름/.test(rd1.stderr) && rd2.status === 0 && crRec().decided_by === '홍길동(PM)' && rd3.status === 1 && /이미 결정/.test(rd3.stderr) && crRec().decision === 'accept', out(rd1) + out(rd2) + out(rd3));
  W_('project.yaml', pyOrig);
  // 시험60 승인 조건 쉼표·대체된 승인으로 이월 안 함·승인 메모(HISTORY·BRAIN)
  {
    const tC = path.join(tR, 'c'); const pc = (...a) => spawnSync(process.execPath, [PX, ...a, '--project', tC], { encoding: 'utf8' }); const lastL = (r) => r.stdout.trim().split('\n').pop();
    spawnSync(process.execPath, [PX, 'new', tC, '--id', 'cond-test', '--name', '조건 시험(가상)', '--client', '가상', '--profile', 'krds'], { encoding: 'utf8' });
    fs.copyFileSync(path.join(FIX, 'rfp.pdf'), path.join(tC, 'sources', 'rfp.pdf')); fs.copyFileSync(path.join(FIX, 'brief.yaml'), path.join(tC, 'briefs', '01-rfp.yaml')); pc('extract', 'sources/rfp.pdf', '--out', 'sources/rfp.txt');
    const flow = (mode) => {
      const r = lastL(pc('run', 'start', '--stage', '01-rfp', '--target', 'requirements', ...RUN, '--executor', '실행자A', ...(mode ? ['--mode', mode] : []), '--inputs', 'sources/rfp.pdf,sources/rfp.txt,briefs/01-rfp.yaml', '--brief', 'briefs/01-rfp.yaml'));
      fs.copyFileSync(path.join(FIX, 'expected-requirements.yaml'), path.join(tC, 'requirements.yaml')); fs.mkdirSync(path.join(tC, '01-rfp'), { recursive: true });
      fs.writeFileSync(path.join(tC, '01-rfp', 'analysis.md'), fs.readFileSync(path.join(FIX, 'analysis.md'), 'utf8') + (mode ? '\n- 고침\n' : ''));
      pc('run', 'output', r, '--locator', 'requirements.yaml'); pc('run', 'output', r, '--locator', '01-rfp/analysis.md');
      pc('run', 'check', r, '--name', 'schema', '--result', mode ? 'pass' : 'conditional', ...(mode ? [] : ['--detail', '원문 2쪽 표는 사람 확인']));
      pc('run', 'finish', r, '--status', 'review'); return lastL(pc('approval', 'draft', '--run', r));
    };
    const a1 = flow(null); const ra1 = pc('approval', 'approve', a1, '--approver', 'PM', '--condition', '표 2쪽, 3쪽은 사람이 확인', '--condition', '질문 답 받기');
    const c1 = (Y.parse(fs.readFileSync(path.join(tC, 'approvals', `${a1}.yaml`), 'utf8')) || {}).conditions || [];
    ok('시험60 승인 조건은 쉼표에서 쪼개지 않음(--condition 하나 = 조건 하나, 여러 번 가능)', ra1.status === 0 && c1.length === 2 && c1[0] === '표 2쪽, 3쪽은 사람이 확인', out(ra1) + JSON.stringify(c1));
    const a2 = flow('revise'); const ra2 = pc('approval', 'approve', a2, '--approver', 'PM', '--note', '승인 메모 시험 문구');
    const d2 = Y.parse(fs.readFileSync(path.join(tC, 'approvals', `${a2}.yaml`), 'utf8')) || {}; const d1 = Y.parse(fs.readFileSync(path.join(tC, 'approvals', `${a1}.yaml`), 'utf8')) || {};
    ok('시험60 같은 작업의 이전 승인을 대체하면 남은 조건은 새 승인 자신의 조건으로(대체된 승인 번호로 “이월” 붙이지 않음)', ra2.status === 0 && d1.status === 'revoked' && (d2.conditions || []).includes('표 2쪽, 3쪽은 사람이 확인') && !(d2.conditions || []).some((c) => c.includes(`이월(${a1})`)), out(ra2) + JSON.stringify(d2.conditions));
    pc('brain');
    ok('시험60 approval approve --note 메모가 HISTORY.md·BRAIN.md에도 보임', fs.readFileSync(path.join(tC, 'HISTORY.md'), 'utf8').includes('메모: 승인 메모 시험 문구') && fs.readFileSync(path.join(tC, 'BRAIN.md'), 'utf8').includes('메모: 승인 메모 시험 문구'), '');
  }
  // 시험61 사소한 것: help 종료 0, 리뷰 묶음 manifest에 tokens.css 지문, tokens check에 HTML만 주면 연결된 CSS도, --invalidate 도움말
  const rh = rawSpawn(process.execPath, [PX, 'help'], { encoding: 'utf8' }); const ru = rawSpawn(process.execPath, [PX, '없는명령'], { encoding: 'utf8' });
  ok('시험61 paxis help는 종료 0(모르는 명령은 2), --invalidate 도움말은 “바뀌면 재검토할 요구사항”', rh.status === 0 && ru.status === 2 && /--invalidate: 바뀌면 이 승인을 재검토할 요구사항/.test(rh.stdout), `${rh.status} ${ru.status}`);
  const rp = px2('review', 'pack', '--title', '시험 회차', '--files', '03-design/SCR-002-winter-new.html'); const rRel = (rp.stdout.match(/04-proposal\/review-\d+/) || [''])[0];
  const rm = Y.parse(R_(`${rRel}/manifest.yaml`) || '{}') || {};
  ok('시험61 리뷰 묶음 manifest.yaml에 함께 복사한 tokens.css의 지문(companions)', rp.status === 0 && (rm.companions || []).some((x) => x.file === 'tokens.css' && /^[0-9a-f]{64}$/.test(x.sha256)), out(rp) + JSON.stringify(rm.companions));
  const rt = px2('tokens', 'check', '--files', '03-design/SCR-002-winter-new.html');
  ok('시험61 tokens check에 HTML만 주면 연결된 CSS(tokens.css)를 따라 함께 검사', /연결한 CSS도 검사합니다: 03-design\/tokens\.css/.test(rt.stdout), out(rt));
  fs.rmSync(tR, { recursive: true, force: true });
}


console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 rehearsal-fixes, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'rehearsal-fixes', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
