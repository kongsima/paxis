#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「board-cards」 — 단계 보드 카드(2026-12-07 담당자 지시: 질문을 카드로 적고, 카드를 모아 프롬프트로 요청하고, 산출물과 프롬프트 기록을 함께 남긴다).
// 실행: node tools/test.mjs board-cards (단독: node tools/tests/board-cards.test.mjs [--keep <폴더>])
// 시험370 동기화: 만들기 요청의 카드 묶음 → 대기열 기록·팀데스크 내보내기, 카드 편집 글(board-card)·일정 글(schedule)은 의견·작업으로 처리하지 않음
// 시험371 제작 프롬프트(prompt.yaml) cards 칸 검사 · 시험372 팀데스크 보드 접기(추가·수정·삭제·숨김·옮김)와 카드 묶음(입력 카드·순서·빈 카드)
// 시험373 디자인 기본 카드(Brief~Explore): 기획 확정본 구간 연결·공통 영역·저장 값·프롬프트 줄
// 시험374 기획·개발 기본 카드: 상태(미결정·AI 제안·확인 필요·값 확정·재검토) · 주요사항 다시 정리 때 사람이 고친 칸 보존 · 기획 필수 구간 끄기 요청(P2)
// 시험378 남은 기획·개발 카드(칸 카드): 메뉴 기준·구조 후보·IA 자동 검토·넘길 것·기능별 구현·검증 안내
// 시험379·380 바뀐 것만 골라 검사: 팀데스크 검사 요약(검증 카드·개발 버전 칸) · 앞 개발 버전 비교(devChanged — 묶음 뿌리·검사 기록 제외·공통 파일)
// 시험375 RFP 주요사항 정리(plan_brief): 대기열 접수 → plan/brief.json 없거나 다른 요청이면 끝내지 않음 → 공유 자료 brief
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as rawSpawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.resolve(TOOLS, '..');
const Y = createRequire(pathToFileURL(path.join(TOOLS, 'selftest.mjs')).href)('yaml');
const spawnSync = (cmd, args, opts) => rawSpawn(cmd, args[1] === 'new' && !args.includes('--no-git') ? [...args, '--no-git'] : args, { timeout: 120000, ...opts });
const keepIdx = process.argv.indexOf('--keep');
const tW = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-board-cards-'));
fs.mkdirSync(tW, { recursive: true });
const env = { ...process.env, PAXIS_TEAM_DIR: path.join(tW, 'no-team'), PAXIS_TRANSCRIPTS: path.join(tW, 'no-tr') };
let pass = 0, failN = 0;
const Q = (cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env });
const o = (r) => `${r.stdout || ''}${r.stderr || ''}`;
const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(detail).slice(-1500)}`}`); };
const mk = (id) => { const d = path.join(tW, 'projects', id); Q(tW, 'new', d, '--id', id, '--name', `시험 ${id}`, '--client', '가상'); const py = Y.parse(fs.readFileSync(path.join(d, 'project.yaml'), 'utf8')); py.mode = 'basic'; fs.writeFileSync(path.join(d, 'project.yaml'), Y.stringify(py)); return d; };

// 시험370 동기화: make-request(stage_plan)에 실린 cards·cards_prompt가 대기열 기록에 남고(형식이 틀린 카드는 빠지고 글은 4000자로 자름), 팀데스크 내보내기(desk/<프로젝트> 문서의 queue)에 카드가 실림.
//  같은 동기화에 온 board-card 글은 의견 기록(지시)·처리 결과 어느 쪽에도 들어가지 않음
{
  const d = mk('bc1'); const key = path.basename(d);
  fs.writeFileSync(path.join(tW, 'sync370.yaml'), Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled370'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const cards = [{ id: 'in-goal', col: 0, col_name: 'Brief', title: '프로젝트 목표', type: 'input', text: '문의 전환을 늘린다', by: '심디' }, { id: 'c-1234567', col: 1, col_name: 'Plan', title: '꼭 넣을 메뉴', type: 'req', text: 'x'.repeat(5000) }, { id: 'bad id!', title: '빠질 카드', text: '형식 틀림' }];
  fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items: {
    pl1: { uuid: 'pl1', kind: 'make-request', project: key, job: 'stage_plan', base: null, model: 'fable', cards, cards_prompt: '[P.AXIS 카드 묶음 — 기획]\n## 01 Brief\n### 프로젝트 목표 (입력 카드)\n문의 전환을 늘린다', createdAt: '2026-12-07T01:00:00Z' },
    bc1: { uuid: 'bc1', kind: 'board-card', project: key, stage: 'stage_plan', op: 'add', card: { id: 'c-1234567', title: '꼭 넣을 메뉴', text: '회사 소개' }, text: '', createdAt: '2026-12-07T00:59:00Z' },
    sc1: { uuid: 'sc1', kind: 'schedule', project: key, op: 'add', sched: { id: 's-abc', date: '2026-12-20', title: '디자인 리뷰 미팅' }, text: '', createdAt: '2026-12-07T00:58:00Z' } } }));
  const s = Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync370.yaml'), '--pulled', pulled, '--work', path.join(tW, 'w370'));
  let q = {}; try { q = Y.parse(fs.readFileSync(path.join(d, 'queue', 'u_a~pl1.yaml'), 'utf8')); } catch { q = {}; }
  const insF = path.join(d, 'instructions.yaml'); const ins = fs.existsSync(insF) ? fs.readFileSync(insF, 'utf8') : '';
  let wr = {}; try { wr = JSON.parse(fs.readFileSync(path.join(tW, 'w370', '_writes.json'), 'utf8')); } catch { wr = {}; }
  const items = [...(wr.writes || wr.items || []), ...(Array.isArray(wr) ? wr : [])];
  const fileOf = (x) => { try { return JSON.parse(fs.readFileSync(x.file_path, 'utf8')); } catch { return null; } };
  const resDocs = items.filter((x) => x.collection === 'results').map(fileOf).filter(Boolean); const projDocs = items.filter((x) => x.collection === 'desk' && x.doc_id === key).map(fileOf).filter(Boolean); // 프로젝트 현황(대기열 포함)은 desk/<프로젝트> 문서
  const bcResult = JSON.stringify(resDocs).includes('u_a~bc1') || JSON.stringify(resDocs).includes('u_a~sc1'); const pq = JSON.stringify(projDocs);
  const qc = Array.isArray(q.cards) ? q.cards : [];
  okT('시험370 동기화: 만들기 요청의 카드 묶음이 대기열 기록(cards·cards_prompt·cards_at)에 남고 틀린 카드는 빠지고 글은 4000자로 · 고른 모델(model) 남음 · 팀데스크 내보내기에 카드 실림 · board-card·schedule(My work 일정) 글은 지시·결과로 처리하지 않음',
    s.status === 0 && q.status === 'queued' && q.model === 'fable' && qc.length === 2 && qc[0].title === '프로젝트 목표' && qc[1].text.length === 4000 && /카드 묶음/.test(q.cards_prompt || '') && q.cards_at === '2026-12-07T01:00:00Z'
      && !ins.includes('회사 소개') && !ins.includes('디자인 리뷰 미팅') && !bcResult && pq.includes('프로젝트 목표') && pq.includes('"cards"'),
    o(s) + JSON.stringify({ q, items: items.map((x) => `${x.collection}/${x.doc_id}`), bcResult }));
}

// 시험371 prompt.yaml cards 칸: 정해진 칸으로 받고(형식 맞으면 통과), 목록이 아니거나·제목 없는 카드·4000자 넘는 글은 거부
{
  const d = mk('bc2'); const { promptYamlCheck } = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const base = { prompt: 1, stage: 'plan', based_on: { from: null }, intent: { concept: '문의가 쉬운 회사 소개' }, keep: ['화면 번호 SCR-01은 메인'], text: '자료로 사용자 흐름과 화면을 만든다.' };
  const good = promptYamlCheck(d, { ...base, cards: [{ id: 'in-goal', col_name: 'Brief', title: '프로젝트 목표', type: 'input', text: '문의 전환' }] });
  const bad1 = promptYamlCheck(d, { ...base, cards: 'x' }); const bad2 = promptYamlCheck(d, { ...base, cards: [{ id: 'a', text: '제목 없음' }] }); const bad3 = promptYamlCheck(d, { ...base, cards: [{ title: '긴 글', text: 'x'.repeat(4001) }] });
  okT('시험371 prompt.yaml cards 칸: 형식 맞으면 통과 · 목록 아님·제목 없음·4000자 넘음은 거부',
    !good.errors.length && [bad1, bad2, bad3].every((r) => r.errors.some((e) => /cards/.test(e))), JSON.stringify({ good, bad1, bad2, bad3 }));
}

// 시험372 팀데스크 보드 접기·카드 묶음 — 실제 팀데스크 틀에서 함수를 떼어 돌림(화면 없이). 2026-12-07 기획 보드는 새 기본 카드(RFP 주요사항·핵심 이용 흐름·화면별 정보·행동·기능·상태·예외)로 바뀜:
//  추가(지정 카드 뒤) · 시스템 카드 이름 바꾸기(내용은 무시)·지우기 거부·필수 카드 숨기기 거부 · 선택 카드 숨김 · 옮김 · 직접 더한 카드 지우기 · 틀린 번호 거부 ·
//  기본 카드는 비어 있으면 「미결정」, 카드 묶음은 직접 더한 카드 + 기본 카드 줄(저장 값) 보드 순서대로 + 빈 기본 카드 이름
{
  const html = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const cut = (a, b) => { const i = html.indexOf(a); const j = html.indexOf(b, i); return i >= 0 && j > i ? html.slice(i, j) : ''; };
  const part = cut('  const BC_KIND = ', '  // 카드 정리(모든 카드)'); const info = cut('  function boardInfo(p, kind) {', '  // 「내 PC Claude에서 / 담당자 PC에 맡기기」가 가리키는');
  const cols = cut('  const BOARD_COLS = {', '\n');
  let r = null; let err = '';
  try {
    const run = new Function('T', `const esc = (s) => String(s ?? ''); const ago = () => '방금'; const nmOf = (a, b) => b || a; const canWriteNow = () => true; const LOCAL = true; const WK = { contentCache: {} };
      const route = () => {}; const use = async () => null; const errText = (e) => String(e);
      ${cols}
      const stgByKind = () => ['stage_plan', 'plan', '기획']; const stageInfo = () => ({ confirmed: null }); const wOf = () => ({ versions: [] }); const versionsOf = () => []; const contentOfV = () => null;
      const twoOf = () => null; const planScreens = () => [];
      const cardDefs = () => [{ id: 'make', col: 3, who: 'ai', need: 'req', title: '기획 만들기' }, { id: 'upload', col: 3, who: 'hu', need: 'opt', title: '만든 결과 올리기' }, { id: 'confirm', col: 5, who: 'hu', need: 'req', title: '기획 확정' }];
      const cardState = () => ({ st: 'now', sum: '' });
      ${part}
      ${info}
      return { boardInfo, cardsPack };`);
    let n = 0; const ev = (op, card, after) => ({ project: 'k', stage: 'stage_plan', op, card, after, createdAt: `2026-12-07T00:00:${String(n++).padStart(2, '0')}Z`, authorLabel: '심디' });
    const T = { bcards: [
      ev('edit', { id: 'pl-brief', title: 'RFP 주요사항', text: 'x', v: { scope: '회사 소개 사이트 리뉴얼', from: '' } }), ev('add', { id: 'c-aaaaaaa', title: '꼭 넣을 메뉴', text: '회사 소개', ck: 'req', col: 3 }, 'make'),
      ev('add', { id: 'c-bbbbbbb', title: '지울 카드', col: 2 }), ev('del', { id: 'c-bbbbbbb' }), ev('edit', { id: 'make', title: '기획 1차 만들기', text: '무시' }),
      ev('del', { id: 'make' }), ev('hide', { id: 'confirm' }), ev('hide', { id: 'upload' }), ev('hide', { id: 'pl-func' }), ev('move', { id: 'pl-flow', col: 3 }, 'c-aaaaaaa'), ev('add', { id: 'bad', title: '틀린 번호' })] };
    const F = run(T); const bi = F.boardInfo({ key: 'k', name: '시험' }, 'stage_plan'); const pk = F.cardsPack({ key: 'k', name: '시험' }, 'stage_plan');
    const NEWC = ['pl-goal', 'pl-content', 'pl-menu', 'pl-tree', 'pl-iacheck', 'pl-handoff']; // 2026-12-08 칸 카드 — 따로 확인(시험378)
    r = { newPack: pk.list.filter((c) => NEWC.includes(c.id)).map((c) => `${c.col_name}:${c.id}`), order: bi.cs.filter((c) => !NEWC.includes(c.id)).map((c) => `${c.col}:${c.id}:${c.st}`), make: (bi.cs.find((c) => c.id === 'make') || {}).title, hidden: bi.hidden.map((c) => c.id), pack: pk.list.filter((c) => !NEWC.includes(c.id)).map((c) => `${c.col_name}:${c.title}:${c.type}`), empty: pk.empty, prompt: pk.prompt };
  } catch (e) { err = String(e && e.stack || e); }
  const want = ['0:pl-brief:fix', '3:pl-screens:und', '3:make:now', '3:c-aaaaaaa:now', '3:pl-flow:und', '5:confirm:now'];
  okT('시험372 팀데스크 보드 접기·카드 묶음(기획 새 기본 카드): 저장한 기본 카드는 「값 확정」·빈 카드는 「미결정」 · 지정 카드 뒤 추가 · 옮김 · 시스템 카드 이름만 바뀌고 지우기·필수 숨기기 거부 · 선택 카드·기본 카드 숨김 · 직접 더한 카드 지우기 · 틀린 번호 거부 · 묶음은 보드 순서대로(기본 카드는 비어도 줄·「→ 가는 곳」을 실음)',
    !!r && JSON.stringify(r.order) === JSON.stringify(want) && r.make === '기획 1차 만들기' && JSON.stringify(r.hidden.sort()) === JSON.stringify(['pl-func', 'upload'])
      && JSON.stringify(r.pack) === JSON.stringify(['Brief:RFP 주요사항:input', 'Spec:화면별 정보 · 행동:input', 'Spec:꼭 넣을 메뉴:req', 'Spec:핵심 이용 흐름:input'])
      && JSON.stringify(r.newPack) === JSON.stringify(['Brief:pl-goal', 'Strategy:pl-content', 'Structure:pl-menu', 'Structure:pl-tree', 'Structure:pl-iacheck', 'Confirm:pl-handoff']) && r.prompt.includes('필수 요구사항: (비어 있음 — 자료를 보고 가정으로)') && /### 핵심 이용 흐름 \(입력 카드\)[\s\S]*\(처음 값 — 아직 저장 전\)/.test(r.prompt) && r.prompt.includes('→ plan.json screens[]')
      && /과업 범위: 회사 소개 사이트 리뉴얼/.test(r.prompt) && /### 꼭 넣을 메뉴 \(요청 카드 · 심디\)\n회사 소개/.test(r.prompt),
    err || JSON.stringify(r, null, 1));
}

// 시험373 디자인 기본 카드(Brief~Explore, 2026-12-07 참조 화면) — 실제 팀데스크 틀에서 떼어 돌림:
//  다섯 칸 · 입력 카드 10개 · 페이지 구성은 기획 확정본 메인(SCR-01) 구간을 순서대로 모두 켜고 헤더·푸터·팝업은 공통 영역으로 뺌 ·
//  저장한 값(v)의 순서·직접 더한 섹션이 프롬프트에 그대로 · 카드 묶음에 기준 기획 줄·[기획 SCR-…] 표시·서브페이지·모드 줄
{
  const html = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const cut = (a, b) => { const i = html.indexOf(a); const j = html.indexOf(b, i); return i >= 0 && j > i ? html.slice(i, j) : ''; };
  const part = cut('  const BC_KIND = ', '  // 카드 정리(모든 카드)'); const info = cut('  function boardInfo(p, kind) {', '  // 「내 PC Claude에서 / 담당자 PC에 맡기기」가 가리키는');
  const cols = cut('  const BOARD_COLS = {', '\n');
  let r = null; let err = '';
  try {
    const plan = { summary: '서울 전망 명소 공식 사이트 리뉴얼', scenes: [{ user: '외국인 관광객(첫 방문)', goal: '예매' }, { user: '가족 방문객', goal: '둘러보기' }],
      screens: [{ id: 'SCR-01', name: '메인', parts: [{ name: '공통 헤더', content: '로고·GNB' }, { name: '키비주얼', content: '영상·카피' }, { name: '티켓 예매', content: '요금·예약 버튼' }, { name: '푸터', content: '운영 정보' }] },
        { id: 'SCR-02', name: '이용안내' }, { id: 'SCR-03', name: '오시는 길' }] };
    const run = new Function('T', `const esc = (s) => String(s ?? ''); const ago = () => '방금'; const nmOf = (a, b) => b || a; const canWriteNow = () => true; const LOCAL = true; const WK = { contentCache: {} };
      const route = () => {}; const use = async () => null; const errText = (e) => String(e);
      ${cols}
      const PLAN = ${JSON.stringify(plan)};
      const wOf = () => ({ versions: [{ id: 'stage_plan-v1', kind: 'stage_plan', content: PLAN }] }); const stageInfo = (p, k) => (k === 'stage_plan' ? { confirmed: { version: 'stage_plan-v1', live: true } } : { open: true, confirmed: null });
      const contentOfV = (v) => (v && v.content) || null; const stgByKind = () => ['stage_design', 'design', '디자인'];
      const designRound = () => ({ tips: [] }); const shotsOf = () => []; const tipName = (t, i) => '시안 ' + (i + 1); const chooseBtnHtml = () => '';
      const cardDefs = () => [{ id: 'make', col: 3, who: 'ai', need: 'req', title: '후보 생성' }, { id: 'confirm', col: 4, who: 'hu', need: 'req', title: '디자인 확정' }];
      const cardState = () => ({ st: 'now', sum: '' });
      ${part}
      ${info}
      return { boardInfo, cardsPack };`);
    let n = 0; const ev = (op, card, after) => ({ project: 'k', stage: 'stage_design', op, card, after, createdAt: `2026-12-07T00:00:${String(n++).padStart(2, '0')}Z`, authorLabel: '심디' });
    const F0 = run({ bcards: [] }); const p = { key: 'k', name: '시험' };
    const bi0 = F0.boardInfo(p, 'stage_design'); const pk0 = F0.cardsPack(p, 'stage_design');
    const saved = { hero: 'auto', heroH: 'half', layout: 'auto', sections: [{ id: 'SCR-01#3', name: '티켓 예매', desc: '요금·예약 버튼', on: true, from: 'SCR-01#3' }, { id: 'SCR-01#2', name: '키비주얼', desc: '영상·카피', on: true, from: 'SCR-01#2' }, { id: 'cx1', name: '야경 이벤트', desc: '', on: true, from: '', custom: true }] };
    const F1 = run({ bcards: [ev('edit', { id: 'in-pages', title: '페이지 구성', text: 'x', v: saved }), ev('edit', { id: 'in-mood', text: '예전 질문 답 — 차분하게' })] }); const bi1 = F1.boardInfo(p, 'stage_design'); const pk1 = F1.cardsPack(p, 'stage_design');
    const ip = (pk) => (pk.list.find((c) => c.id === 'in-pages') || {}).text || '';
    r = { cols: bi0.cs.map((c) => c.col), ids: bi0.cs.filter((c) => c.ds).map((c) => c.id), p0: pk0.prompt, in0: ip(pk0), in1: ip(pk1), mood1: JSON.stringify(bi1.cs.find((c) => c.id === 'in-mood')), needDs: bi0.need.filter((c) => c.ds).length, p1: pk1.prompt };
  } catch (e) { err = String(e && e.stack || e); }
  const ids = ['in-goal', 'in-users', 'in-assets', 'in-ai', 'in-mode', 'in-mood', 'in-color', 'in-photos', 'in-pages', 'in-template'];
  okT('시험373 디자인 기본 카드: 입력 카드 10개 · 페이지 구성은 기획 확정본 메인 구간(헤더·푸터는 공통 영역) · 저장한 순서·직접 더한 섹션이 프롬프트에 · 기준 기획 줄·서브페이지·모드 줄 · 예전 질문 시절 글(값 없는 편집)은 끌어오지 않음 · 디자인 카드는 비워 둬도 됨(필수 아님)',
    !!r && JSON.stringify(r.ids) === JSON.stringify(ids)
      && /- 섹션\(순서\): 키비주얼\(영상·카피\) \[기획 SCR-01#2\] → 티켓 예매\(요금·예약 버튼\) \[기획 SCR-01#3\]/.test(r.in0) && !/섹션\(순서\):[^\n]*(공통 헤더|푸터)/.test(r.in0)
      && /공통 영역\(모든 화면, 기획 그대로\): 공통 헤더\(로고·GNB\) \[기획 SCR-01#1\] \/ 푸터\(운영 정보\) \[기획 SCR-01#4\]/.test(r.in0) && /서브페이지[^\n]*SCR-02 이용안내, SCR-03 오시는 길/.test(r.in0)
      && /- 섹션\(순서\): 티켓 예매[^\n]*→ 키비주얼[^\n]*→ 야경 이벤트\(\) \[기획에 없음\]/.test(r.in1) && !/처음 값/.test(r.in1)
      && !/예전 질문 답/.test(r.mood1 + r.p1) && r.needDs === 0 && /기준 기획: stage_plan-v1/.test(r.p0) && /디자인 모드: Creative/.test(r.p0) && /서울 전망 명소 공식 사이트 리뉴얼/.test(r.p0),
    err || JSON.stringify(r, null, 1));
}

// 시험374 기획·개발 기본 카드(2026-12-07 docs/paxis-plan-dev-cards.md 2차) — 실제 팀데스크 틀에서 떼어 돌림:
//  기획 확정본에서 채운 카드는 「AI 제안」, 비면 「미결정」 · 담당자 PC가 다시 정리한 주요사항은 사람이 고친 칸(edited)을 남기고 나머지만 새 값 ·
//  앞 단계 확정본이 바뀐 뒤 저장한 적 없는 카드는 「재검토」 · 직접 적은 기술은 「확인 필요」 · 디자인 확정 전 인계 카드는 「미결정」 ·
//  디자인 페이지 구성에서 기획 필수 구간을 끄면 「확인 필요」와 「끄기 요청」(만들기에는 그대로 넣음, 결정 P2)
{
  const html = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const cut = (a, b) => { const i = html.indexOf(a); const j = html.indexOf(b, i); return i >= 0 && j > i ? html.slice(i, j) : ''; };
  const part = cut('  const BC_KIND = ', '  // 카드 정리(모든 카드)'); const info = cut('  function boardInfo(p, kind) {', '  // 「내 PC Claude에서 / 담당자 PC에 맡기기」가 가리키는');
  const cols = cut('  const BOARD_COLS = {', '\n');
  let r = null; let err = '';
  try {
    const plan = { summary: '전망 명소 사이트 리뉴얼', scenes: [{ no: 1, title: '예매', user: '관광객', goal: '입장권 예매', flow: [{ step: '메인', screen: 'SCR-01', to: 'SCR-02' }, { step: '결제 실패', screen: 'SCR-02', to: 'SCR-02', kind: 'error', when: '카드 거절' }] }],
      screens: [{ id: 'SCR-01', name: '메인', purpose: '첫 화면', parts: [{ name: '키비주얼', content: '영상' }, { name: '티켓 예매', content: '요금·예약 버튼', required: true, why: '핵심 과업 진입' }] }, { id: 'SCR-02', name: '예매', parent: 'SCR-01', functions: ['결제'], states: ['결제 실패'] }] };
    const brief = { scope: '새 범위(다시 정리)', reqs: '새 요구사항', at: '2026-12-07T05:00:00Z' };
    const run = new Function('T', `const esc = (s) => String(s ?? ''); const ago = () => '방금'; const nmOf = (a, b) => b || a; const canWriteNow = () => true; const LOCAL = true; const WK = { contentCache: {} };
      const route = () => {}; const use = async () => null; const errText = (e) => String(e);
      ${cols}
      const VS = [{ id: 'stage_plan-v1', kind: 'stage_plan', content: ${JSON.stringify(plan)} }];
      const wOf = () => ({ versions: VS, brief: ${JSON.stringify(brief)}, handoffs: [] }); const versionsOf = (p, k) => VS.filter((v) => v.kind === k);
      const stageInfo = (p, k) => (k === 'stage_plan' ? { confirmed: { version: 'stage_plan-v1', live: true } } : { open: true, confirmed: null });
      const contentOfV = (v) => (v && v.content) || null; const stgByKind = (k) => [k, k, k];
      const designRound = () => ({ tips: [] }); const shotsOf = () => []; const tipName = (t, i) => '시안 ' + (i + 1); const chooseBtnHtml = () => ''; const twoOf = () => null; const planScreens = () => [{ id: 'SCR-01' }, { id: 'SCR-02' }];
      const cardDefs = () => []; const cardState = () => ({ st: 'now', sum: '' });
      ${part}
      ${info}
      return { boardInfo, cardsPack };`);
    let n = 0; const ev = (stage, op, card) => ({ project: 'k', stage, op, card, createdAt: `2026-12-07T06:00:${String(n++).padStart(2, '0')}Z`, authorLabel: '심디' });
    const offPages = { hero: 'auto', heroH: 'half', layout: 'auto', sections: [{ id: 'SCR-01#1', name: '키비주얼', desc: '영상', on: true, from: 'SCR-01#1' }, { id: 'SCR-01#2', name: '티켓 예매', desc: '요금·예약 버튼', on: false, from: 'SCR-01#2' }], from: 'stage_plan-v1' };
    const F = run({ bcards: [
      ev('stage_plan', 'edit', { id: 'pl-brief', title: 'RFP 주요사항', text: 'x', v: { scope: '사람이 고친 범위', reqs: '예전 요구사항', edited: { scope: true }, aiAt: '2026-12-06T00:00:00Z', from: '' } }),
      ev('stage_dev', 'edit', { id: 'dv-stack', title: '기술 기준', text: 'x', v: { site: 'static', host: 'surge', from: 'stage_plan-v0|-' } }),
      ev('stage_dev', 'edit', { id: 'dv-motion', title: '장면별 모션', text: 'x', v: { rows: [{ name: '메인', route: 'css', trigger: 'load', techCustom: 'Rive', spec: {} }], from: 'stage_plan-v1|-' } }),
      ev('stage_design', 'edit', { id: 'in-pages', title: '페이지 구성', text: 'x', v: offPages })] });
    const p = { key: 'k', name: '시험' }; const st = (kind) => Object.fromEntries(F.boardInfo(p, kind).cs.filter((c) => c.ds).map((c) => [c.id, c.st]));
    const txt = (kind, id) => (F.cardsPack(p, kind).list.find((c) => c.id === id) || {}).text || '';
    r = { plan: st('stage_plan'), dev: st('stage_dev'), pages: st('stage_design')['in-pages'], brief: txt('stage_plan', 'pl-brief'), flow: txt('stage_plan', 'pl-flow'), screens: txt('stage_plan', 'pl-screens'), pagesText: txt('stage_design', 'in-pages') };
  } catch (e) { err = String(e && e.stack || e); }
  okT('시험374 기획·개발 기본 카드: 상태(AI 제안·값 확정·재검토·확인 필요·미결정) · 주요사항 다시 정리 때 사람이 고친 칸 보존 · 흐름의 오류 경로·상위 화면·필수 구간이 프롬프트에 · 기획 필수 구간 끄기 요청(P2)',
    !!r && r.plan['pl-brief'] === 'fix' && r.plan['pl-flow'] === 'ai' && r.plan['pl-screens'] === 'ai' && r.plan['pl-func'] === 'ai'
      && r.dev['dv-input'] === 'und' && r.dev['dv-stack'] === 'rev' && r.dev['dv-motion'] === 'chk' && r.pages === 'chk'
      && r.brief.includes('과업 범위: 사람이 고친 범위') && r.brief.includes('필수 요구사항: 새 요구사항') && !r.brief.includes('예전 요구사항')
      && /카드 거절/.test(r.flow) && /SCR-02[^\n]*SCR-01 아래/.test(r.screens) && /티켓 예매\(핵심 과업 진입\)/.test(r.screens)
      && /티켓 예매\(요금·예약 버튼\) \[기획 SCR-01#2\] \[기획 필수 — 끄기 요청\]/.test(r.pagesText) && /기획 변경 필요[^\n]*티켓 예매\(필수 이유: 핵심 과업 진입\)/.test(r.pagesText),
    err || JSON.stringify(r, null, 1));
}

// 시험378 남은 기획·개발 카드(칸 카드, 2026-12-08): 메뉴 기준·구조 후보·IA 자동 검토(없는 상위·깊이·흐름 밖 화면·흐름의 없는 화면·같은 이름)·넘길 것, 개발 기능별 구현은 기획 기능에서 처음 값 · 검증은 「확인 못함」 안내
{
  const html = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const cut = (a, b) => { const i = html.indexOf(a); const j = html.indexOf(b, i); return i >= 0 && j > i ? html.slice(i, j) : ''; };
  const part = cut('  const BC_KIND = ', '  // 카드 정리(모든 카드)'); const info = cut('  function boardInfo(p, kind) {', '  // 「내 PC Claude에서 / 담당자 PC에 맡기기」가 가리키는');
  const cols = cut('  const BOARD_COLS = {', '\n');
  let r = null; let err = '';
  try {
    const plan = { screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '예매', parent: 'SCR-01', functions: ['날짜 고르기', '결제'] }] };
    const run = new Function('T', `const esc = (s) => String(s ?? ''); const ago = () => '방금'; const nmOf = (a, b) => b || a; const canWriteNow = () => true; const LOCAL = true; const WK = { contentCache: {} };
      const route = () => {}; const use = async () => null; const errText = (e) => String(e);
      ${cols}
      const VS = [{ id: 'stage_plan-v1', kind: 'stage_plan', content: ${JSON.stringify(plan)} }];
      const wOf = () => ({ versions: VS, brief: { open: '주차 가능 여부', at: '2026-12-07T05:00:00Z' }, handoffs: [] }); const versionsOf = (p, k) => VS.filter((v) => v.kind === k);
      const stageInfo = (p, k) => (k === 'stage_plan' ? { confirmed: { version: 'stage_plan-v1', live: true } } : { open: true, confirmed: null });
      const contentOfV = (v) => (v && v.content) || null; const stgByKind = (k) => [k, k, k];
      const designRound = () => ({ tips: [] }); const shotsOf = () => []; const tipName = (t, i) => '시안 ' + (i + 1); const chooseBtnHtml = () => ''; const twoOf = () => null; const planScreens = () => [{ id: 'SCR-01' }, { id: 'SCR-02' }];
      const cardDefs = () => []; const cardState = () => ({ st: 'now', sum: '' });
      ${part}
      ${info}
      return { boardInfo, cardsPack };`);
    let n = 0; const ev = (stage, card) => ({ project: 'k', stage, op: 'edit', card, createdAt: `2026-12-07T06:00:${String(n++).padStart(2, '0')}Z`, authorLabel: '심디' });
    const rows = [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '예매', parent: 'SCR-01' }, { id: 'SCR-03', name: '안내', parent: 'SCR-02' }, { id: 'SCR-04', name: '오시는 길', parent: 'SCR-03' }, { id: 'SCR-05', name: '주차', parent: 'SCR-04' }, { id: 'SCR-06', name: '예매', parent: 'SCR-99' }];
    const F = run({ bcards: [
      ev('stage_plan', { id: 'pl-screens', title: '화면', text: 'x', v: { rows, from: '' } }),
      ev('stage_plan', { id: 'pl-flow', title: '흐름', text: 'x', v: { users: [], ctx: [], scenes: [{ title: '예매', path: 'SCR-01 둘러보기 → SCR-02 → SCR-07' }], from: '' } }),
      ev('stage_plan', { id: 'pl-menu', title: '기준', text: 'x', v: { basis: 'visit', note: '', from: '' } })] });
    const p = { key: 'k', name: '시험' }; const st = (kind) => Object.fromEntries(F.boardInfo(p, kind).cs.filter((c) => c.ds).map((c) => [c.id, c.st]));
    const txt = (kind, id) => (F.cardsPack(p, kind).list.find((c) => c.id === id) || {}).text || '';
    r = { plan: st('stage_plan'), dev: st('stage_dev'), ia: txt('stage_plan', 'pl-iacheck'), menu: txt('stage_plan', 'pl-menu'), handoff: txt('stage_plan', 'pl-handoff'), build: txt('stage_dev', 'dv-build'), verify: txt('stage_dev', 'dv-verify') };
  } catch (e) { err = String(e && e.stack || e); }
  okT('시험378 남은 기획·개발 카드: 칸 카드 상태 · IA 자동 검토 5가지 · 메뉴 기준 장단점이 프롬프트에 · 넘길 것은 주요사항 미확정에서 · 기능별 구현은 기획 기능에서 · 검증은 확인 못함 안내',
    !!r && r.plan['pl-iacheck'] === 'chk' && r.plan['pl-menu'] === 'fix' && r.plan['pl-goal'] === 'und' && r.plan['pl-tree'] === 'und' && r.plan['pl-handoff'] === 'ai'
      && r.dev['dv-build'] === 'ai' && r.dev['dv-verify'] === 'ai' && r.dev['dv-done'] === 'und' && r.dev['dv-trans'] === 'und'
      && /SCR-06: 메뉴 위치 SCR-99가 화면 목록에 없습니다/.test(r.ia) && /SCR-05: 메뉴가 5단계로 깊습니다/.test(r.ia) && /흐름에 나온 SCR-07가 화면 목록에 없습니다/.test(r.ia)
      && /SCR-03: 어떤 이용 흐름에도 나오지 않습니다/.test(r.ia) && /이름 「예매」이 같습니다/.test(r.ia) && !/SCR-02: 어떤 이용 흐름/.test(r.ia)
      && /기준: 방문 준비 기준/.test(r.menu) && /좋은 점: 처음 온 사람이/.test(r.menu) && /남은 질문: 주차 가능 여부/.test(r.handoff)
      && /SCR-02 예매: 날짜 고르기, 결제 →/.test(r.build) && /바뀐 것만 골라 검사: node PAXIS dev changed/.test(r.verify),
    err || JSON.stringify(r, null, 1));
}

// 시험379 바뀐 것만 골라 검사 — 팀데스크(2026-12-08): 최근 개발 버전의 검사 요약(v.checks)이 「검증」 카드 상태(확정 못 하면 확인 필요)·넘어가는 글(항목 결과·미해결·바뀐 화면)과
//  개발 버전 화면의 검사 칸(확정 가능 배지·이어 쓴 화면·공통 파일이 바뀌면 모든 화면)으로 보임
{
  const html = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const cut = (a, b) => { const i = html.indexOf(a); const j = html.indexOf(b, i); return i >= 0 && j > i ? html.slice(i, j) : ''; };
  const part = cut('  const BC_KIND = ', '  // 카드 정리(모든 카드)'); const info = cut('  function boardInfo(p, kind) {', '  // 「내 PC Claude에서 / 담당자 PC에 맡기기」가 가리키는');
  const chk = cut('  // 개발 검사 요약(2026-12-08', '  // 개발 구현 결과 확인(D4)'); const cols = cut('  const BOARD_COLS = {', '\n');
  let r = null; let err = '';
  try {
    const mkRun = (VS) => new Function('T', `const esc = (s) => String(s ?? ''); const ago = () => '방금'; const nmOf = (a, b) => b || a; const canWriteNow = () => true; const LOCAL = true; const WK = { contentCache: {} };
      const route = () => {}; const use = async () => null; const errText = (e) => String(e);
      const vNo = (id) => { const m = /-v(\\d+)$/.exec(String(id || '')); return m ? 'v' + m[1] : String(id || ''); }; const wbadge = (t, k = '') => '<span class="desk-badge' + (k ? ' desk-badge--' + k : '') + '">' + esc(t) + '</span>'; const vHref = (p, id) => '#/w/' + p.key + '/v/' + id;
      ${cols}
      const VS = ${JSON.stringify(VS)};
      const wOf = () => ({ versions: VS, brief: null, handoffs: [] }); const versionsOf = (p, k) => VS.filter((v) => v.kind === k).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      const stageInfo = (p, k) => ({ open: true, confirmed: null });
      const contentOfV = (v) => (v && v.content) || null; const stgByKind = (k) => [k, k, k];
      const designRound = () => ({ tips: [] }); const shotsOf = () => []; const tipName = (t, i) => '시안 ' + (i + 1); const chooseBtnHtml = () => ''; const twoOf = () => null; const planScreens = () => [];
      const cardDefs = () => []; const cardState = () => ({ st: 'now', sum: '' });
      ${part}
      ${info}
      ${chk}
      return { boardInfo, cardsPack, devChecksHtml };`)({ bcards: [] });
    const items = { fidelity: 'pass', tokens: 'unverified', lint: 'pass', a11y: 'fail', flows: null, motion_tech: 'none' };
    const bad = { id: 'stage_dev-v2', kind: 'stage_dev', created_at: '2026-12-08T02:00:00Z', checks: { manifest: 'H-002', current: true, items, open: ['a11y — 대비 3.8:1'], accepted: 0, ready: { ok: false, note: '개발 검사를 통과하지 못한 항목이 있습니다: tokens, a11y' }, carried: ['SCR-01'],
      changed: { since: 'stage_dev-v1', changed: ['SCR-02.html'], same: 1, added: [], removed: [], shared: [], shared_n: 0, recheck: ['SCR-02.html'] } } };
    const good = { id: 'stage_dev-v3', kind: 'stage_dev', created_at: '2026-12-08T03:00:00Z', checks: { manifest: 'H-002', current: true, items: { ...items, tokens: 'pass', a11y: 'pass' }, open: [], accepted: 1, ready: { ok: true },
      changed: { since: 'stage_dev-v2', changed: [], same: 2, added: [], removed: [], shared: ['main.css'], shared_n: 1, recheck: ['SCR-01.html', 'SCR-02.html'] } } };
    const p = { key: 'k', name: '시험' };
    const F1 = mkRun([bad]); const F2 = mkRun([bad, good]);
    const st = (F) => (F.boardInfo(p, 'stage_dev').cs.find((c) => c.id === 'dv-verify') || {}).st; const sm = (F) => JSON.stringify(F.boardInfo(p, 'stage_dev').cs.find((c) => c.id === 'dv-verify') || {}); const tx = (F) => (F.cardsPack(p, 'stage_dev').list.find((c) => c.id === 'dv-verify') || {}).text || '';
    r = { sm1: sm(F1), sm2: sm(F2), st1: st(F1), st2: st(F2), t1: tx(F1), h1: F1.devChecksHtml(p, bad), h2: F2.devChecksHtml(p, good), h0: F1.devChecksHtml(p, { id: 'stage_dev-v1', checks: { none: true, note: '개발 검사 결과(dev/checks.json)가 없어 확정할 수 없습니다.' } }) };
  } catch (e) { err = String(e && e.stack || e); }
  okT('시험379 바뀐 것만 골라 검사(팀데스크): 확정 못 하는 개발 버전이면 검증 카드 확인 필요 · 넘어가는 글에 항목 결과·미해결·바뀐 화면 · 검사 칸에 이어 쓴 화면 · 공통 파일이 바뀌면 모든 화면 · 결과 없음 안내',
    !!r && r.st1 === 'chk' && r.st2 !== 'chk' && /v2 · 확정 전 확인 필요 — 개발 검사를 통과하지 못한/.test(r.sm1) && !/확인할 것 d+개/.test(r.sm1) && /v3 · 확정할 수 있습니다 · 모든 화면 다시 검사/.test(r.sm2) && /stage_dev-v2 검사: 화면 재현 통과 · 디자인 토큰 확인 못함 · 화면 점검 통과 · 접근성 실패 · 기능 · 흐름 기록 없음 · 모션 없음/.test(r.t1)
      && /미해결: a11y — 대비 3\.8:1/.test(r.t1) && /v1과 비교 — 바뀐 화면 SCR-02 · 그대로 1개\. 바뀐 화면만 다시 검사/.test(r.t1)
      && /아직 확정할 수 없습니다/.test(r.h1) && /SCR-01을\(를\) 앞 버전 결과로 이어 썼습니다/.test(r.h1) && /확정할 수 있습니다/.test(r.h2) && /공통 파일\(main\.css\)이 바뀌어 모든 화면을 다시 봅니다/.test(r.h2)
      && /검사 결과 없음/.test(r.h0) && /처음 만든 개발 버전/.test(r.h0),
    err || JSON.stringify(r, null, 1));
}

// 시험380 바뀐 것만 골라 검사 — 앞 버전 비교(devChanged, REV-dev-changed F3·F4 — 하위 폴더 HTML은 공통 파일·뿌리는 검사 기록 위치 먼저): 버전마다 다른 묶음 뿌리(work/dev/<키>/·submissions/<번호>/)를 떼고 맞댐 · 검사 기록(dev/ 아래)·prompt.yaml은 비교 밖 ·
//  공통 파일(CSS)이 그대로면 바뀐·새 화면만, 바뀌면 모든 화면을 다시 볼 대상으로
{
  let r = null; let err = '';
  try {
    const S = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
    const f = (p, h) => ({ path: p, sha256: h, stored: p });
    const v1 = { id: 'stage_dev-v1', files: [f('work/dev/aaa/SCR-01.html', 'a1'), f('work/dev/aaa/SCR-02.html', 'b1'), f('work/dev/aaa/main.css', 'c1'), f('work/dev/aaa/dev/checks.json', 'x1'), f('work/dev/aaa/dev/reel/d.png', 'r1'), f('work/dev/aaa/prompt.yaml', 'p1')] };
    const v2 = { id: 'stage_dev-v2', submission: { id: 'S-1' }, files: [f('submissions/S-1/SCR-01.html', 'a1'), f('submissions/S-1/SCR-02.html', 'b2'), f('submissions/S-1/SCR-03.html', 'n1'), f('submissions/S-1/main.css', 'c1'), f('submissions/S-1/dev/checks.json', 'x2'), f('submissions/S-1/dev/reel/d.png', 'r2'), f('submissions/S-1/prompt.yaml', 'p2')] };
    const v4 = { id: 'stage_dev-v4', files: [f('work/dev/ddd/SCR-01.html', 'a1'), f('work/dev/ddd/SCR-02.html', 'b2'), f('work/dev/ddd/main.css', 'c2'), f('work/dev/ddd/parts/header.html', 'h1'), f('work/dev/ddd/dev/checks.json', 'x4')] };
    const v5 = { id: 'stage_dev-v5', files: [f('work/dev/eee/SCR-01.html', 'a1'), f('work/dev/eee/SCR-02.html', 'b2'), f('work/dev/eee/main.css', 'c2'), f('work/dev/eee/parts/header.html', 'h2'), f('work/dev/eee/dev/fidelity.json', 'y5')] };
    const v6 = { id: 'stage_dev-v6', files: [f('pages/SCR-01.html', 'a1'), f('pages/css/x.css', 'c9')] };
    const v3 = { id: 'stage_dev-v3', files: [f('work/dev/ccc/SCR-01.html', 'a1'), f('work/dev/ccc/SCR-02.html', 'b2'), f('work/dev/ccc/main.css', 'c2'), f('work/dev/ccc/dev/checks.json', 'x3')] };
    r = { c: S.devChanged(v5, v4), root6: S.devRel(v6, 'pages/SCR-01.html'), root5: S.devRel(v5, 'work/dev/eee/parts/header.html'), sp: S.devSharedPrint(v4) !== S.devSharedPrint(v5), a: S.devChanged(v2, v1), b: S.devChanged(v3, v2), rel: S.devRel(v2, 'submissions/S-1/dev/fidelity.json') };
  } catch (e) { err = String(e && e.stack || e); }
  okT('시험380 바뀐 것만 골라 검사(앞 버전 비교): 묶음 뿌리를 떼고 맞댐 · 검사 기록·prompt.yaml 제외 · 공통 파일 그대로면 바뀐·새 화면만 · CSS가 바뀌면 모든 화면 · 빠진 화면',
    !!r && JSON.stringify(r.a.changed) === '["SCR-02.html"]' && JSON.stringify(r.a.same) === '["SCR-01.html"]' && JSON.stringify(r.a.added) === '["SCR-03.html"]' && r.a.shared_n === 0 && JSON.stringify(r.a.recheck) === '["SCR-02.html","SCR-03.html"]'
      && r.b.shared_n === 1 && r.b.shared[0] === 'main.css' && JSON.stringify(r.b.removed) === '["SCR-03.html"]' && JSON.stringify(r.b.recheck) === '["SCR-01.html","SCR-02.html"]' && r.rel === 'dev/fidelity.json'
      && r.c.shared_n === 1 && r.c.shared[0] === 'parts/header.html' && JSON.stringify(r.c.same) === '["SCR-01.html","SCR-02.html"]' && r.c.recheck.length === 2 && r.root6 === 'SCR-01.html' && r.root5 === 'parts/header.html' && r.sp,
    err || JSON.stringify(r, null, 1));
}

// 시험375 RFP 주요사항 정리(plan_brief, F1): 팀데스크 「담당자 PC에 정리 맡기기」 글 → 대기열 접수 · plan/brief.json이 없거나 다른 요청 것이면 끝내지 않음 · 맞으면 끝나고 다음 동기화가 공유 자료(desk/<프로젝트>)에 brief를 실음
{
  const d = mk('bb1'); const key = path.basename(d);
  const cfg = path.join(tW, 'sync375.yaml'); fs.writeFileSync(cfg, Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled375'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items: { pb1: { uuid: 'pb1', kind: 'make-request', project: key, job: 'plan_brief', base: null, text: 'RFP 주요사항 정리', createdAt: '2026-12-07T02:00:00Z' } } }));
  const s1 = Q(tW, 'desk', 'sync', '--config', cfg, '--pulled', pulled, '--work', path.join(tW, 'w375a'));
  let q = {}; try { q = Y.parse(fs.readFileSync(path.join(d, 'queue', 'u_a~pb1.yaml'), 'utf8')); } catch { q = {}; }
  const id = q.id || 'u_a~pb1'; const tk = Q(d, 'queue', 'take', id);
  const d0 = Q(d, 'queue', 'done', id);
  fs.mkdirSync(path.join(d, 'plan'), { recursive: true }); const bf = path.join(d, 'plan', 'brief.json');
  fs.writeFileSync(bf, JSON.stringify({ scope: '회사 소개 사이트', queue: 'u_a~other' })); const d1 = Q(d, 'queue', 'done', id);
  fs.writeFileSync(bf, JSON.stringify({ scope: '회사 소개 사이트 리뉴얼(국문·영문)', reqs: '반응형', open: '예산', materials: ['rfp.pdf'], at: '2026-12-07T03:00:00Z', queue: id })); const d2 = Q(d, 'queue', 'done', id);
  let q2 = {}; try { q2 = Y.parse(fs.readFileSync(path.join(d, 'queue', 'u_a~pb1.yaml'), 'utf8')); } catch { q2 = {}; }
  fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items: {} }));
  const s2 = Q(tW, 'desk', 'sync', '--config', cfg, '--pulled', pulled, '--work', path.join(tW, 'w375b'));
  let wr = {}; try { wr = JSON.parse(fs.readFileSync(path.join(tW, 'w375b', '_writes.json'), 'utf8')); } catch { wr = {}; }
  const items = [...(wr.writes || wr.items || []), ...(Array.isArray(wr) ? wr : [])];
  const pj = JSON.stringify(items.filter((x) => x.collection === 'desk' && x.doc_id === key).map((x) => { try { return JSON.parse(fs.readFileSync(x.file_path, 'utf8')); } catch { return null; } }));
  okT('시험375 RFP 주요사항 정리(plan_brief): 대기열 접수 · brief.json 없음·다른 요청이면 끝내지 않음 · 맞으면 끝남(버전 없음) · 다음 동기화가 공유 자료에 brief를 실음',
    s1.status === 0 && q.status === 'queued' && q.job === 'plan_brief' && tk.status === 0 && d0.status !== 0 && /plan\/brief\.json/.test(o(d0)) && d1.status !== 0 && /queue/.test(o(d1))
      && d2.status === 0 && q2.status === 'done' && !q2.version && s2.status === 0 && pj.includes('회사 소개 사이트 리뉴얼(국문·영문)') && pj.includes('"brief"'),
    JSON.stringify({ s1: o(s1).slice(-400), q, tk: o(tk).slice(-300), d0: o(d0).slice(-300), d1: o(d1).slice(-300), d2: o(d2).slice(-300), q2: q2.status, s2: o(s2).slice(-300), pj: pj.slice(0, 400) }));
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 board-cards, 폴더: ${tW})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'board-cards', pass, fail: failN, skip: 0 }));
if (keepIdx < 0) { try { fs.rmSync(tW, { recursive: true, force: true }); } catch { /* 잠긴 파일 */ } }
process.exit(failN ? 1 : 0);
