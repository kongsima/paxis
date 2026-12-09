#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「basic-mode-3」 — 옛 tools/selftest.mjs 기본 모드 시험 104~109과 공통 도우미 줄을 그대로 옮김 — basic-mode에서 나눔(2026-11-27 효율화 1단계).
// 실행: node tools/test.mjs basic-mode-3 (단독: node tools/tests/basic-mode-3.test.mjs [--keep <폴더>])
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
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-basic-mode-'));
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


// ---------- 2026-11-24 팀데스크 개편(가~마) ----------
{
  const { createRequire: crW } = await import('node:module'); const Y = crW(TOOLS_URL)('yaml');
  const tW = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-stage-'));
  const env = { ...process.env, PAXIS_TEAM_DIR: path.join(tW, 'no-team'), PAXIS_TRANSCRIPTS: path.join(tW, 'no-tr') };
  const Q = (cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env });
  const o = (r) => `${r.stdout || ''}${r.stderr || ''}`;
  const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(detail).slice(-1500)}`}`); };
  const mk = (id) => { const d = path.join(tW, 'projects', id); Q(tW, 'new', d, '--id', id, '--name', `시험 ${id}`, '--client', '가상'); return d; };
  const man = (d, id) => Y.parse(fs.readFileSync(path.join(d, 'versions', id, 'manifest.yaml'), 'utf8'));
  // 시험84 단계 버전: 실제 기반·갈래, 정리본 경계, 같은 팀데스크 결과는 한 번만, 앞 단계 확정 전·기준 바뀜이면 확정 안 함, 기준 = 가장 최근 확정
  // 시험85 팀데스크에서 만든 버전 가져오기: 받기 전엔 받을 목록, 받은 뒤 지문이 같으면 버전(한 번만), 지문이 다르거나 정리본에 명령이 있으면 보류
  // 시험86 작업 PC 대기열: 만들기 요청 → 대기열(한 번만) → take(두 번째는 거부) → done → 처리 결과 “만들었어요”
  // 시험90 확정 바로 반영(2026-11-25): 권한 계정·같은 지문의 확정 요청만 화면에서 바로 확정·다음 단계 열림, 보류되면 빠짐
  // 시험92(예전 즉석 디자인 생성 화면 함수)는 디자인 체계 3판에서 기능이 없어져 시험99로 대체
  // 시험93(2026-11-25): 작업 PC가 만든 디자인 버전(미리보기 파일)도 화면 탭(첫 화면 먼저)·고른 화면·이름 — 의견 반영(이어서 수정)의 바탕이 됨
  // ---------- 디자인 체계 3판(2026-11-25) 시험 94~100 — docs/paxis-design-system-v3.md · 계약 docs/paxis-design-system-v3-contracts.md ----------
  const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const planJson = (screens) => JSON.stringify({ scenes: [{ no: 1, title: '메인', screen: screens[0] }], screens: screens.map((id) => ({ id, name: `화면 ${id}` })) });
  // 제출 조건을 채운 디자인 작업물 폴더 — 화면마다 html·두 폭 캡처, 레퍼런스 세 갈래, lint·비평·실행 조건
  const designKit = (d, rel, screens, extra = {}) => { const w = path.join(d, rel); fs.mkdirSync(path.join(w, 'design', 'shots'), { recursive: true }); const files = [];
    for (const s of screens) { fs.writeFileSync(path.join(w, `${s}.html`), `<!doctype html><html><body><h1 data-part="t">${s}</h1></body></html>`); files.push(`${rel}/${s}.html`); for (const W of [1440, 390]) { fs.writeFileSync(path.join(w, 'design', 'shots', `${s}-${W}.png`), PNG1); files.push(`${rel}/design/shots/${s}-${W}.png`); } }
    fs.writeFileSync(path.join(w, 'design', 'shots.yaml'), Y.stringify(screens.flatMap((s) => [1440, 390].map((W) => ({ screen: s, shot: `${s}-${W}`, viewport: { w: W, h: 900, dpr: 1 }, full: true, size: { w: W, h: 1800 }, file: `design/shots/${s}-${W}.png` })))));
    for (const r of ['r1', 'r2', 'r3']) { fs.writeFileSync(path.join(w, 'design', `${r}.png`), PNG1); files.push(`${rel}/design/${r}.png`); }
    if (!extra.noRefs) fs.writeFileSync(path.join(w, 'design', 'refs.yaml'), Y.stringify([{ ref: 'REF-01', branch: 'same', title: '같은 업종', url: 'https://example.com/a', file: 'design/r1.png', apply: '숫자 조판' }, { ref: 'REF-02', branch: 'new', title: '편집 매체', url: 'https://example.com/b', file: 'design/r2.png', apply: '큰 제목 대비' }, { ref: 'REF-03', branch: 'similar', title: '구성 비슷', url: 'https://example.com/c', file: 'design/r3.png', apply: '3단 구성' }]));
    fs.writeFileSync(path.join(w, 'design', 'lint.json'), JSON.stringify({ mode: extra.mode || 'pre', spec: 'lint-1', results: [{ rule: 'overflow', result: 'pass' }], unresolved: [] }));
    fs.writeFileSync(path.join(w, 'design', 'critique.md'), '### C-1 위계\n- 결과: 해결\n'); fs.writeFileSync(path.join(w, 'design', 'run.json'), JSON.stringify({ model: 'claude', skill: 'design@0.7.0' }));
    fs.writeFileSync(path.join(w, 'design', 'assets.yaml'), Y.stringify([{ kind: 'font', file: 'Pretendard', source: 'https://github.com/orioncactus/pretendard', license: 'OFL-1.1', checked: '2026-11-26' }]));
    for (const f of ['shots.yaml', 'lint.json', 'critique.md', 'assets.yaml', 'run.json', ...(extra.noRefs ? [] : ['refs.yaml'])]) files.push(`${rel}/design/${f}`);
    return files.join(','); };
  const writeQ = (d, q) => { fs.mkdirSync(path.join(d, 'queue'), { recursive: true }); fs.writeFileSync(path.join(d, 'queue', `${q.id.replace(/[^A-Za-z0-9_~-]/g, '_')}.yaml`), Y.stringify(q)); };
  const readQ = (d, id) => Y.parse(fs.readFileSync(path.join(d, 'queue', `${id.replace(/[^A-Za-z0-9_~-]/g, '_')}.yaml`), 'utf8'));
  // 시험94 대기열 계약(C1): take·step·wait(실행권 반환)·후보 제출 조건·done, 이어 적용(앞 결과로 기반 교체·반영된 의견 뺌), 기획이 바뀌면 보류
  // 시험95 design lint(lint-1): 시험 데이터 14개 — 파일마다 시험하는 규칙의 기대 결과와 같아야 함(기준 후 모드, 기대 글꼴·컴포넌트 지정)
  // 시험96 dev fidelity(fidelity-1): 같음 → 통과, 간격 다름·부품 누락·부품 중복 → 실패
  // 시험97 기준 묶음(C4)·인계 manifest(C5)·확정 조건: 묶음은 사용 지침·도면이 있어야, 디자인 확정은 기획 화면이 다 나오고 지금 묶음 기준일 때만(manifest 생성), 개발 확정은 checks.json·D4
  // 시험98 동기화(C2): 다시 만들기 요청 → 대기열(기획·기반·묶음 고정), 같은 의견 중복 요청 보류, 다른 의견은 이어 적용(chain_after), 답(design-answer)은 필수가 다 와야 재개, 수용 기록은 accepts에(의견 목록 아님), 개발 확인은 디자인 리드만
  // 시험99 팀데스크 화면(디자인 체계 3판): 디자인 확정 준비(남은 화면·묶음 기준), 의견 상태는 계보 기준·안 한 의견 이월, 진행 표시(접수됨·답 대기 질문 카드·답 보냄), 레퍼런스 링크는 http(s)만, 즉석 디자인 생성 함수 없음
  // 시험100 판 모델 전환(F5)·감시 판단(desk pending)·예약 실행 잠금(runlock)
  // 시험101 디자인 시안 탭·새 방향 요청(D19 「둘 다 아닙니다」, 2026-11-25 담당자 결정): 동기화 — 새 방향 요청은 회차(2·3)를 달고 대기열에, 같은 기획 기준 2번 넘으면 보류(무엇을 바꿀지),
  //  「무엇을 바꿀지」는 자동 작업 없이 담당자 보류, 이유 속 명령은 거부, 이유 칸 정리(고를 수 없는 이유·http 링크·버전 아닌 값 버림), 팀데스크로 회차·이유가 나감 ·
  //  화면 — 갈래 탭(고친 판은 같은 탭·다른 갈래는 새 탭), 새 회차가 끝나면 그 회차 시안만 탭으로·이전 시도에 버린 이유, 한도 넘으면 「무엇을 바꾸시겠습니까」 양식
  // 시험102 관문 3 왕복에서 고친 것: 개발 미리보기는 검사 기록(dev/*.json)을 올리지 않음(HTML만으로 연결) · 동기화는 구현 확인(D4)을 확정 요청보다 먼저 기록,
  //  D4가 없어 보류된 개발 확정은 다음 동기화에서 다시 평가 · 화면은 기준 시안을 글이 없어도 동기화 기록(bases)으로 알고, 디자인 확정 뒤 「지금 할 일」은 개발로, 다음 화면 판은 「화면 추가」
  // 시험103 편차 평가 도구(evals/design/variance): 블라인드 화면은 세트 순서를 섞고 방식·실행 이름을 숨김, 짝 정보는 봉인(다시 섞기는 --force), 방식 B는 추천 방향만,
  //  합산은 방식별 최저값 먼저·판단 규칙(protocol 7절)·일부 없음 표시
  // 시험104 방식 C 기본 흐름(D20): 무드 보드 카드는 그림 붙은 보드 3장 이상, 「셋 다 아닙니다」 1번은 다시 만들기·2번째는 보류, 고른 보드는 moodboard.pick,
  //  무드 보드를 고른 요청은 borrow.md·skeleton.json 없이 제출 거부 · 팀데스크는 보드 카드를 크게·「크게 보기」는 화면 안 확대 창(새 창 아님)·시안 하나면 「이 방향이 아닙니다」
  {
    const d = mk('p104'); const key = path.basename(d); fs.mkdirSync(path.join(d, 'work'), { recursive: true }); fs.writeFileSync(path.join(d, 'work', 'plan.json'), planJson(['SCR-01']));
    Q(d, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); Q(d, 'version', 'confirm', 'stage_plan-v1', '--by', 'PM'); const pv = man(d, 'stage_plan-v1');
    const py = Y.parse(fs.readFileSync(path.join(d, 'project.yaml'), 'utf8')); py.mode = 'basic'; fs.writeFileSync(path.join(d, 'project.yaml'), Y.stringify(py));
    const pin = { plan: { version: 'stage_plan-v1', sha256: pv.sha256 }, base: null };
    writeQ(d, { id: 'u_a~mb1', job: 'stage_design', stage: 'stage_design', label: '디자인 시안', status: 'queued', run_ms: 0, pin, at: '2026-11-26T01:00:00Z' });
    Q(d, 'queue', 'take', 'u_a~mb1');
    const mbItem = (opts) => ({ items: [{ id: 'MB', kind: 'card', card: 'moodboard', text: '어느 방향으로 만드시겠습니까?', required: true, options: opts }, { id: 'why', kind: 'text', text: '고른 이유', required: false }] });
    const boards = [{ id: 'M1', label: '전체 화면형', asset: '/_blob/m1' }, { id: 'M2', label: '정형 격자형', asset: '/_blob/m2' }, { id: 'M3', label: '제3형', asset: '/_blob/m3' }, { id: 'none', label: '셋 다 아닙니다' }];
    fs.writeFileSync(path.join(tW, 'qs104bad.yaml'), Y.stringify(mbItem([{ id: 'M1', label: 'a', asset: '/_blob/m1' }, { id: 'M2', label: 'b' }, { id: 'none', label: '셋 다 아닙니다' }])));
    fs.writeFileSync(path.join(tW, 'qs104.yaml'), Y.stringify(mbItem(boards)));
    const wBad = Q(d, 'queue', 'wait', 'u_a~mb1', '--questions', path.join(tW, 'qs104bad.yaml'));
    const wOk = Q(d, 'queue', 'wait', 'u_a~mb1', '--questions', path.join(tW, 'qs104.yaml'));
    writeQ(d, { id: 'u_a~mb2', job: 'stage_design', stage: 'stage_design', label: '디자인 시안', status: 'waiting_answer', run_ms: 0, pin, questions: { rev: 1, items: mbItem(boards).items }, at: '2026-11-26T01:00:00Z' });
    fs.writeFileSync(path.join(tW, 'sync104.yaml'), Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
    const pulled = path.join(tW, 'pulled104'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
    const items = { n1: { uuid: 'n1', kind: 'design-answer', project: key, request: 'u_a~mb1', rev: 1, values: { MB: 'none', why: '셋 다 흔합니다' }, createdAt: '2026-11-26T02:00:00Z' },
      p1: { uuid: 'p1', kind: 'design-answer', project: key, request: 'u_a~mb2', rev: 1, values: { MB: 'M1' }, createdAt: '2026-11-26T02:01:00Z' } };
    const S = (n) => { fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items })); return Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync104.yaml'), '--pulled', pulled, '--work', path.join(tW, `w104-${n}`)); };
    const s1 = S(1); const n1 = readQ(d, 'u_a~mb1'); const p1 = readQ(d, 'u_a~mb2');
    // 다시 만든 보드에도 「셋 다 아닙니다」 → 보류
    writeQ(d, { ...n1, status: 'running', taker: 'pc' }); const w2 = Q(d, 'queue', 'wait', 'u_a~mb1', '--questions', path.join(tW, 'qs104.yaml'));
    items.n2 = { uuid: 'n2', kind: 'design-answer', project: key, request: 'u_a~mb1', rev: 2, values: { MB: 'none' }, createdAt: '2026-11-26T02:05:00Z' };
    const s2 = S(2); const n2 = readQ(d, 'u_a~mb1');
    // 고른 요청: borrow.md·skeleton.json 없으면 제출 거부, 있으면 통과
    Q(d, 'queue', 'take', 'u_a~mb2');
    const noB = designKit(d, 'work/d104a', ['SCR-01']); Q(d, 'version', 'cut', '--kind', 'stage_design', '--files', noB, '--upstream', `stage_plan-v1@${pv.sha256.slice(0, 12)}`, '--candidate', 'u_a~mb2:B');
    const cBad = Q(d, 'queue', 'cand', 'u_a~mb2', '--cid', 'B', '--version', 'stage_design-v1');
    const withB = designKit(d, 'work/d104b', ['SCR-01']); fs.writeFileSync(path.join(d, 'work', 'd104b', 'design', 'borrow.md'), '# 빌린 범위\n- 출처: https://example.com\n'); fs.writeFileSync(path.join(d, 'work', 'd104b', 'skeleton.json'), JSON.stringify({ url: 'https://example.com', archetype: '전체 화면형' }));
    for (const f of ['design-criteria.md', 'order.md', 'decision.md']) fs.writeFileSync(path.join(d, 'work', 'd104b', 'design', f), `# ${f}\n- 시험\n`);
    Q(d, 'version', 'cut', '--kind', 'stage_design', '--files', `${withB},work/d104b/design/borrow.md,work/d104b/skeleton.json,work/d104b/design/design-criteria.md,work/d104b/design/order.md,work/d104b/design/decision.md`, '--upstream', `stage_plan-v1@${pv.sha256.slice(0, 12)}`, '--candidate', 'u_a~mb2:A');
    const cOk = Q(d, 'queue', 'cand', 'u_a~mb2', '--cid', 'A', '--version', 'stage_design-v2');
    // 팀데스크 화면
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const a = src.indexOf('  // ---------- 디자인 체계 3판(docs/paxis-design-system-v3.md)'); const b = src.indexOf('  const PR_RULES = `');
    const T9 = { posts: [], results: {}, members: {}, myId: 'u_me' }; const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let fx = null; try { fx = new Function('T', 'WK', 'resOf', 'keyOfPost', 'nmOf', 'wOf', 'esc', 'btn', 'wbadge', 'canWriteNow', 'vNo', 'ago', 'commentsOf', 'stageInfo', 'contentOfV', 'getSample', 'st', 'route', 'writePost', 'post', 'pByKey', src.slice(a, b) + '\nreturn { progressRow };')(
      T9, {}, () => null, (x) => `${x.authorId}~${x.uuid}`, () => '김', (p) => p.work, esc, (l, at) => `<button ${at}>${l}</button>`, (l) => `<b>${l}</b>`, () => true, (x) => x, () => '방금', () => [], () => ({}), (v) => v && v.content, async () => null, () => {}, () => {}, async () => {}, () => ({}), () => null); } catch (e) { fx = e; }
    let h = '';
    if (fx && !(fx instanceof Error)) { const p = { key: 'k', work: { versions: [], queue: [{ id: 'u_me~mr1', status: 'waiting_answer', step: 'researching', questions: { rev: 1, items: mbItem(boards).items }, progress: { at: '2026-11-26T01:01:00Z' } }] } };
      h = fx.progressRow(p, { kind: 'make-request', project: 'k', authorId: 'u_me', uuid: 'mr1', job: 'stage_design', createdAt: '2026-11-26T01:00:00Z' }); }
    const zoom = src.slice(src.indexOf('function zoomOpen'), src.indexOf('function zoomOpen') + 1200);
    const uiOk = /wk-qcard--mb/.test(h) && (h.match(/data-wkzoom="\/_blob\/m\d"/g) || []).length === 3 && /value="none"/.test(h) && !/<img[^>]*none/.test(h) && /showModal\(\)/.test(zoom) && !/window\.open/.test(zoom)
      && /tips\.length === 2 \? '둘 다 아닙니다' : '이 방향이 아닙니다'/.test(src) && /@media \(min-width: 900px\) \{ \.wk-qcard--mb \.wk-opts/.test(src);
    okT('시험104 방식 C 기본 흐름: 그림 없는 무드 보드 카드 거부, 「셋 다 아닙니다」 1번은 다시 만들기(queued)·2번째는 보류, 고른 보드는 moodboard.pick, 고른 요청은 borrow.md·skeleton.json 없이 제출 거부 · 팀데스크 보드 카드 크게·화면 안 확대 창·시안 하나면 「이 방향이 아닙니다」',
      wBad.status !== 0 && /그림\(asset\)/.test(o(wBad)) && wOk.status === 0 && s1.status === 0 && n1.status === 'queued' && n1.moodboard_none === 1 && p1.status === 'queued' && p1.moodboard?.pick === 'M1'
      && w2.status === 0 && s2.status === 0 && n2.status === 'held' && n2.moodboard_none === 2 && /무엇을 바꿀지/.test(n2.reason || '')
      && cBad.status !== 0 && /borrow\.md/.test(o(cBad)) && /skeleton\.json/.test(o(cBad)) && cOk.status === 0 && !!fx && !(fx instanceof Error) && uiOk,
      [wBad, wOk, s1, w2, s2, cBad, cOk].map(o).join('\n---\n') + JSON.stringify([n1.status, n1.moodboard_none, p1.moodboard, n2.status, n2.reason, uiOk, fx instanceof Error ? fx.message : '', h.slice(0, 300)]));
  }
  // 시험106 시안 3종(설계안 2.1판, 2026-11-27 조건부 대체): 스케치 확인 카드는 그림·「겹칩니다」(redo) 필요, redo 1번은 다시 그림·2번째는 보류 · 고르는 카드는 PC 화면 붙은 시안 정확히 3개,
  //  고른 시안은 distinct.pick·origin, 「셋 다 아닙니다」 1번 다시·2번째 보류 · 고른 요청은 distinct.md·distinct.json(참고 질서면 borrow.md) 없이 제출 거부
  //  · design distinct: 출발점 표 없으면 거부, 비교 화면(실제/흑백)·겹친 사진 경고(탈락 아님) · 팀데스크: 시안 카드 PC·휴대폰·흑백 전환, 스케치 카드 그림, 「늦어짐」 5분(감시 켜짐)
  {
    const d = mk('p106'); const key = path.basename(d); fs.mkdirSync(path.join(d, 'work'), { recursive: true }); fs.writeFileSync(path.join(d, 'work', 'plan.json'), planJson(['SCR-01']));
    Q(d, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); Q(d, 'version', 'confirm', 'stage_plan-v1', '--by', 'PM'); const pv = man(d, 'stage_plan-v1');
    const py = Y.parse(fs.readFileSync(path.join(d, 'project.yaml'), 'utf8')); py.mode = 'basic'; fs.writeFileSync(path.join(d, 'project.yaml'), Y.stringify(py));
    const pin = { plan: { version: 'stage_plan-v1', sha256: pv.sha256 }, base: null };
    const skItem = (asset) => ({ items: [{ id: 'SK', kind: 'card', card: 'sketch', ...(asset ? { asset } : {}), text: '세 출발점이 구별되습니까?', required: true, options: [{ id: 'ok', label: '구별됩니다 — 만듭니다' }, { id: 'redo', label: '겹칩니다 — 다시' }] }] });
    const dcOpts = [{ id: 'A', label: 'A 콘텐츠 흐름', asset: '/_blob/a', asset_mobile: '/_blob/am', origin: 'flow' }, { id: 'B', label: 'B 참고 질서', asset: '/_blob/b', asset_mobile: '/_blob/bm', origin: 'reference', note: '전폭 사진 + 가운데 큰 제목' }, { id: 'C', label: 'C 사용자 장면', asset: '/_blob/c', origin: 'scene' }, { id: 'none', label: '셋 다 아닙니다' }];
    const dcItem = (opts) => ({ items: [{ id: 'DC', kind: 'card', card: 'distinct', text: '어느 시안으로 다듬으시겠습니까?', required: true, options: opts }] });
    for (const [n, body] of [['skBad', skItem(null)], ['sk', skItem('/_blob/sk')], ['dcBad', dcItem(dcOpts.filter((x) => x.id !== 'C'))], ['dc', dcItem(dcOpts)]]) fs.writeFileSync(path.join(tW, `qs106${n}.yaml`), Y.stringify(body));
    writeQ(d, { id: 'u_a~d1', job: 'stage_design', stage: 'stage_design', label: '디자인 시안', status: 'queued', run_ms: 0, pin, at: '2026-11-27T01:00:00Z' }); Q(d, 'queue', 'take', 'u_a~d1');
    const wSkBad = Q(d, 'queue', 'wait', 'u_a~d1', '--questions', path.join(tW, 'qs106skBad.yaml')); const wSk = Q(d, 'queue', 'wait', 'u_a~d1', '--questions', path.join(tW, 'qs106sk.yaml'));
    writeQ(d, { id: 'u_a~d2', job: 'stage_design', stage: 'stage_design', label: '디자인 시안', status: 'queued', run_ms: 0, pin, at: '2026-11-27T01:00:00Z' }); Q(d, 'queue', 'take', 'u_a~d2');
    const wDcBad = Q(d, 'queue', 'wait', 'u_a~d2', '--questions', path.join(tW, 'qs106dcBad.yaml')); const wDc = Q(d, 'queue', 'wait', 'u_a~d2', '--questions', path.join(tW, 'qs106dc.yaml'));
    const saved = readQ(d, 'u_a~d2'); const optB = saved.questions?.items?.[0]?.options?.find((x) => x.id === 'B');
    writeQ(d, { id: 'u_a~d3', job: 'stage_design', stage: 'stage_design', label: '디자인 시안', status: 'waiting_answer', run_ms: 0, pin, questions: { rev: 1, items: dcItem(dcOpts).items }, at: '2026-11-27T01:00:00Z' });
    fs.writeFileSync(path.join(tW, 'sync106.yaml'), Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
    const pulled = path.join(tW, 'pulled106'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
    const items = { r1: { uuid: 'r1', kind: 'design-answer', project: key, request: 'u_a~d1', rev: 1, values: { SK: 'redo' }, createdAt: '2026-11-27T02:00:00Z' },
      n1: { uuid: 'n1', kind: 'design-answer', project: key, request: 'u_a~d2', rev: 1, values: { DC: 'none' }, createdAt: '2026-11-27T02:00:00Z' },
      p1: { uuid: 'p1', kind: 'design-answer', project: key, request: 'u_a~d3', rev: 1, values: { DC: 'B' }, createdAt: '2026-11-27T02:01:00Z' } };
    const S = (n) => { fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items })); return Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync106.yaml'), '--pulled', pulled, '--work', path.join(tW, `w106-${n}`)); };
    const s1 = S(1); const r1 = readQ(d, 'u_a~d1'); const n1 = readQ(d, 'u_a~d2'); const p1 = readQ(d, 'u_a~d3');
    // 두 번째 「겹칩니다」·「셋 다 아닙니다」 → 보류
    writeQ(d, { ...r1, status: 'running', taker: 'pc' }); Q(d, 'queue', 'wait', 'u_a~d1', '--questions', path.join(tW, 'qs106sk.yaml'));
    writeQ(d, { ...n1, status: 'running', taker: 'pc' }); Q(d, 'queue', 'wait', 'u_a~d2', '--questions', path.join(tW, 'qs106dc.yaml'));
    items.r2 = { uuid: 'r2', kind: 'design-answer', project: key, request: 'u_a~d1', rev: 2, values: { SK: 'redo' }, createdAt: '2026-11-27T02:05:00Z' };
    items.n2 = { uuid: 'n2', kind: 'design-answer', project: key, request: 'u_a~d2', rev: 2, values: { DC: 'none' }, createdAt: '2026-11-27T02:05:00Z' };
    const s2 = S(2); const r2 = readQ(d, 'u_a~d1'); const n2 = readQ(d, 'u_a~d2');
    // 고른 요청(B = 참고 질서): distinct.md·distinct.json·borrow.md 없으면 제출 거부, 있으면 통과
    Q(d, 'queue', 'take', 'u_a~d3');
    const noD = designKit(d, 'work/d106a', ['SCR-01']); Q(d, 'version', 'cut', '--kind', 'stage_design', '--files', noD, '--upstream', `stage_plan-v1@${pv.sha256.slice(0, 12)}`, '--candidate', 'u_a~d3:B');
    const cBad = Q(d, 'queue', 'cand', 'u_a~d3', '--cid', 'B', '--version', 'stage_design-v1');
    const withD = designKit(d, 'work/d106b', ['SCR-01']); const wd = path.join(d, 'work', 'd106b', 'design');
    fs.writeFileSync(path.join(wd, 'distinct.md'), '# 출발점 표\n'); fs.writeFileSync(path.join(wd, 'distinct.json'), '{"drafts":[]}'); fs.writeFileSync(path.join(wd, 'borrow.md'), '# 빌린 범위\n- 출처: https://example.com\n'); for (const f of ['design-criteria.md', 'order.md', 'decision.md']) fs.writeFileSync(path.join(wd, f), `# ${f}\n- 시험\n`);
    Q(d, 'version', 'cut', '--kind', 'stage_design', '--files', `${withD},work/d106b/design/distinct.md,work/d106b/design/distinct.json,work/d106b/design/borrow.md,work/d106b/design/design-criteria.md,work/d106b/design/order.md,work/d106b/design/decision.md`, '--upstream', `stage_plan-v1@${pv.sha256.slice(0, 12)}`, '--candidate', 'u_a~d3:A');
    const cOk = Q(d, 'queue', 'cand', 'u_a~d3', '--cid', 'A', '--version', 'stage_design-v2');
    // design distinct(--no-shoot): 출발점 표 없으면 거부 · 겹친 사진은 경고만 · 비교 화면에 흑백 전환
    const dz = path.join(tW, 'dist106'); const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    for (const id of ['A', 'B', 'C']) { fs.mkdirSync(path.join(dz, id, 'shots'), { recursive: true }); fs.writeFileSync(path.join(dz, id, 'index.html'), `<header data-part="header"></header><section data-section="1"><img src="p-${id}.jpg" alt=""></section><section data-section="2" style="background:url('same.jpg')"></section>`); fs.writeFileSync(path.join(dz, id, `p-${id}.jpg`), `photo-${id}`); fs.writeFileSync(path.join(dz, id, 'same.jpg'), 'same-photo'); for (const s of ['1440-01-hero', '1440-02-next', '390-01-hero', '390-02-next']) fs.writeFileSync(path.join(dz, id, 'shots', `${s}.png`), png); }
    const dNo = Q(d, 'design', 'distinct', dz, '--no-shoot'); fs.writeFileSync(path.join(dz, 'distinct.md'), '# 출발점 표\n');
    const dOk = Q(d, 'design', 'distinct', dz, '--no-shoot'); const dj = fs.existsSync(path.join(dz, 'distinct.json')) ? JSON.parse(fs.readFileSync(path.join(dz, 'distinct.json'), 'utf8')) : {}; const dh = fs.existsSync(path.join(dz, 'compare.html')) ? fs.readFileSync(path.join(dz, 'compare.html'), 'utf8') : '';
    const distOk = dNo.status !== 0 && /distinct\.md/.test(o(dNo)) && dOk.status === 0 && (dj.overlaps || []).length === 1 && dj.overlaps[0].length === 3 && dj.drafts?.[1]?.origin === 'reference' && dj.drafts.every((x) => x.photos.length === 2)
      && /겹친 사진 1장/.test(o(dOk)) && /data-view="blob"/.test(dh) && /grayscale\(1\)/.test(dh) && (dh.match(/<img /g) || []).length === 12;
    // 팀데스크 화면
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const a = src.indexOf('  // ---------- 디자인 체계 3판(docs/paxis-design-system-v3.md)'); const b = src.indexOf('  const PR_RULES = `');
    const T9 = { posts: [], results: {}, members: {}, myId: 'u_me' }; const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let fx = null; try { fx = new Function('T', 'WK', 'resOf', 'keyOfPost', 'nmOf', 'wOf', 'esc', 'btn', 'wbadge', 'canWriteNow', 'vNo', 'ago', 'commentsOf', 'stageInfo', 'contentOfV', 'getSample', 'st', 'route', 'writePost', 'post', 'pByKey', src.slice(a, b) + '\nreturn { progressRow };')(
      T9, {}, () => null, (x) => `${x.authorId}~${x.uuid}`, () => '김', (p) => p.work, esc, (l, at) => `<button ${at}>${l}</button>`, (l) => `<b>${l}</b>`, () => true, (x) => x, () => '방금', () => [], () => ({}), (v) => v && v.content, async () => null, () => {}, () => {}, async () => {}, () => ({}), () => null); } catch (e) { fx = e; }
    let hD = ''; let hS = '';
    if (fx && !(fx instanceof Error)) { const row = (qs) => fx.progressRow({ key: 'k', work: { versions: [], queue: [{ id: 'u_me~mr1', status: 'waiting_answer', step: 'drafting', questions: qs, progress: { at: '2026-11-27T01:01:00Z' } }] } }, { kind: 'make-request', project: 'k', authorId: 'u_me', uuid: 'mr1', job: 'stage_design', createdAt: '2026-11-27T01:00:00Z' });
      hD = row({ rev: 1, items: dcItem(dcOpts).items }); hS = row({ rev: 1, items: skItem('/_blob/sk').items }); }
    const uiOk = /wk-qcard--dc/.test(hD) && (hD.match(/data-wkzoom="\/_blob\/[abc]"/g) || []).length === 3 && (hD.match(/data-wkzoom="\/_blob\/[ab]m"/g) || []).length === 2 && /data-wkgray="1"/.test(hD) && /전폭 사진 \+ 가운데 큰 제목/.test(hD) && /value="none"/.test(hD)
      && /wk-qcard--sk/.test(hS) && /<img src="\/_blob\/sk"/.test(hS) && /value="redo"/.test(hS) && /data-wkgray/.test(src.slice(src.indexOf("closest('[data-wkgray]')") - 80, src.indexOf("closest('[data-wkgray]')") + 400))
      && /> 5 \* 60000 \? 'late'/.test(src); // 감시 켜짐이면 요청 뒤 5분(2026-11-30 — 예전 10분 예약은 15분)
    okT('시험106 시안 3종: 스케치 카드는 그림·redo 필요, redo 1번 다시 그림·2번째 보류 · 고르는 카드는 PC 화면 붙은 시안 정확히 3개, 고른 시안 distinct.pick·origin, 「셋 다 아닙니다」 1번 다시·2번째 보류 · 고른 요청은 distinct.md·distinct.json·(참고 질서면) borrow.md 없이 제출 거부 · design distinct 출발점 표 필수·겹친 사진 경고·흑백 비교 화면 · 팀데스크 시안 카드 PC·휴대폰·흑백 전환, 스케치 카드, 「늦어짐」 5분(감시 켜짐)',
      wSkBad.status !== 0 && /스케치 그림/.test(o(wSkBad)) && wSk.status === 0 && wDcBad.status !== 0 && /정확히 3개/.test(o(wDcBad)) && wDc.status === 0 && optB?.asset_mobile === '/_blob/bm' && optB?.origin === 'reference' && optB?.note
      && s1.status === 0 && r1.status === 'queued' && r1.sketch_redo === 1 && n1.status === 'queued' && n1.distinct_none === 1 && p1.status === 'queued' && p1.distinct?.pick === 'B' && p1.distinct?.origin === 'reference'
      && s2.status === 0 && r2.status === 'held' && /출발점/.test(r2.reason || '') && n2.status === 'held' && n2.distinct_none === 2
      && cBad.status !== 0 && /distinct\.md/.test(o(cBad)) && /distinct\.json/.test(o(cBad)) && /borrow\.md/.test(o(cBad)) && cOk.status === 0 && distOk && !!fx && !(fx instanceof Error) && uiOk,
      [wSkBad, wSk, wDcBad, wDc, s1, s2, cBad, cOk, dNo, dOk].map(o).join('\n---\n') + JSON.stringify([r1.status, r1.sketch_redo, n1.status, n1.distinct_none, p1.distinct, r2.status, n2.status, distOk, uiOk, fx instanceof Error ? fx.message : '', hD.slice(0, 300)]));
  }
  // 시험107 디자인파트장 2판(D21, 2026-11-27 시안 3종용): 에이전트 정의(frontend-design 먼저·맡는 일 다섯·세 시안 제작·고르기 전 열람·추천 안 함·지시서로 지휘),
  //  스킬·팀데스크 스킬·예약 지시문이 부름, 시안 3종에서 고른 요청은 파트장 산출물(design-criteria·order·decision) 없이 제출 거부, 미리보기·팀데스크에 판단 자료 요약
  {
    const ag = fs.readFileSync(path.join(LIB, 'agents', 'design-lead.md'), 'utf8'); const sk = [path.join(LIB, 'skills', 'design', 'SKILL.md'), ...(fs.existsSync(path.join(LIB, 'skills', 'design', 'references')) ? fs.readdirSync(path.join(LIB, 'skills', 'design', 'references')).filter((f) => f.endsWith('.md')).map((f) => path.join(LIB, 'skills', 'design', 'references', f)) : [])].map((f) => fs.readFileSync(f, 'utf8')).join(String.fromCharCode(10)) /* 입구 + 참고 문서(효율화 2단계) */;
    const tsk = [path.join(LIB, 'skills', 'teamdesk', 'SKILL.md'), ...(fs.existsSync(path.join(LIB, 'skills', 'teamdesk', 'references')) ? fs.readdirSync(path.join(LIB, 'skills', 'teamdesk', 'references')).filter((f) => f.endsWith('.md')).map((f) => path.join(LIB, 'skills', 'teamdesk', 'references', f)) : [])].map((f) => fs.readFileSync(f, 'utf8')).join(String.fromCharCode(10)) /* 입구 + 참고 문서(효율화 2단계) */; const sch = fs.readFileSync(path.join(LIB, 'templates', 'scheduled', 'paxis-teamdesk-sync.md'), 'utf8');
    const agOk = /^---\nname: design-lead\n/.test(ag) && /frontend-design:frontend-design/.test(ag) && /## 3\. 하지 않는 것/.test(ag) && ['design-criteria.md', 'distinct.md', 'design/order.md', 'design/critique.md', 'design/decision.md'].every((x) => ag.includes(x))
      && /세 시안을 직접 만들기/.test(ag) && /고르기 전에 세 시안/.test(ag) && /추천을 달지 않는다/.test(ag) && /지휘는 지시서로/.test(ag) && !/boards-review|directions\.md|전체 화면형 필수/.test(ag);
    const skOk = /paxis:design-lead/.test(sk) && /지휘는 지시서로/.test(sk) && /^version: 0\.(2\d|[3-9]\d)\.\d+$/m.test(sk) && /design\/decision\.md/.test(sk) && /paxis:design-lead/.test(tsk) && /^version: 0\.(2[1-9]|[3-9]\d)\.\d+$/m.test(tsk) /* 0.21.0 이상 */
      && /paxis:design-lead/.test(sch) && /distinct\.pick/.test(sch) && !/\*\*방식 C\(D20\)\*\* — 새 디자인/.test(sch);
    const d = mk('p107'); fs.mkdirSync(path.join(d, 'work'), { recursive: true }); fs.writeFileSync(path.join(d, 'work', 'plan.json'), planJson(['SCR-01']));
    Q(d, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); Q(d, 'version', 'confirm', 'stage_plan-v1', '--by', 'PM'); const pv = man(d, 'stage_plan-v1');
    const pin = { plan: { version: 'stage_plan-v1', sha256: pv.sha256 }, base: null };
    writeQ(d, { id: 'u_a~ld1', job: 'stage_design', stage: 'stage_design', label: '디자인 시안', status: 'running', taker: 'pc', run_ms: 0, pin, distinct: { pick: 'A', origin: 'flow', rev: 1 }, at: '2026-11-27T01:00:00Z' });
    const kit = designKit(d, 'work/d107', ['SCR-01']); const w = path.join(d, 'work', 'd107', 'design');
    fs.writeFileSync(path.join(w, 'distinct.md'), '# 출발점 표\n'); fs.writeFileSync(path.join(w, 'distinct.json'), '{"drafts":[]}');
    const base = `${kit},work/d107/design/distinct.md,work/d107/design/distinct.json`; const up = `stage_plan-v1@${pv.sha256.slice(0, 12)}`;
    Q(d, 'version', 'cut', '--kind', 'stage_design', '--files', base, '--upstream', up, '--candidate', 'u_a~ld1:B'); const cBad = Q(d, 'queue', 'cand', 'u_a~ld1', '--cid', 'B', '--version', 'stage_design-v1');
    fs.writeFileSync(path.join(w, 'design-criteria.md'), '# 기준\n'); fs.writeFileSync(path.join(w, 'order.md'), '# 지시\n'); fs.writeFileSync(path.join(w, 'decision.md'), '# 판단 자료\n- 요약: 흐름 시안을 넓힘\n- 정할 것: 첫 화면 문구\n');
    Q(d, 'version', 'cut', '--kind', 'stage_design', '--files', `${base},work/d107/design/design-criteria.md,work/d107/design/order.md,work/d107/design/decision.md`, '--upstream', up, '--candidate', 'u_a~ld1:A');
    const cOk = Q(d, 'queue', 'cand', 'u_a~ld1', '--cid', 'A', '--version', 'stage_design-v2');
    const pk = Q(d, 'preview', 'pack', 'stage_design-v2', '--out', path.join(tW, 'pk107')); let up107 = {}; try { up107 = JSON.parse(fs.readFileSync(path.join(tW, 'pk107', '_upload.json'), 'utf8')); } catch { /* 없음 */ }
    const amap = Object.fromEntries((up107.files || []).map((f, i) => [f.path, `/_blob/a107${String(i).padStart(6, '0')}`])); fs.writeFileSync(path.join(tW, 'amap107.json'), JSON.stringify(amap));
    const pm = Q(d, 'preview', 'map', 'stage_design-v2', '--asset-map', path.join(tW, 'amap107.json')); let prv = {}; try { prv = Y.parse(fs.readFileSync(path.join(d, 'versions', 'stage_design-v2', 'preview.yaml'), 'utf8')); } catch { /* 없음 */ }
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const uiOk = /\.wk-decision \{/.test(src) && /디자인파트장 판단 자료/.test(src);
    okT('시험107 디자인파트장 2판: 에이전트 정의(맡는 일 다섯·세 시안 제작·고르기 전 열람·추천 안 함·지시서로 지휘)·스킬 0.13.4·팀데스크 스킬 0.13.3(입구+참고 문서)·예약 지시문이 부름 · 시안 3종에서 고른 요청은 파트장 산출물 없이 제출 거부 · 미리보기·팀데스크에 판단 자료',
      agOk && skOk && cBad.status !== 0 && /design-criteria\.md/.test(o(cBad)) && /order\.md/.test(o(cBad)) && /decision\.md/.test(o(cBad)) && cOk.status === 0 && pk.status === 0 && pm.status === 0
      && Array.isArray(prv.decision) && prv.decision.some((l) => /요약: 흐름 시안을 넓힘/.test(l)) && uiOk,
      [cBad, cOk, pk, pm].map(o).join('\n---\n') + JSON.stringify([agOk, skOk, prv.decision, uiOk]));
  }
  // 시험108 토큰 검사(C-10, 2026-11-27): 프로젝트 tokens/가 비면 가장 최근 ready 기준 묶음(bundles/B-번호/tokens/)의 토큰·예외로 검사, --bundle로 고름, 없는 묶음은 거부
  {
    const d = mk('p108'); const bd = path.join(d, 'bundles', 'B-001'); fs.mkdirSync(path.join(bd, 'tokens'), { recursive: true });
    fs.writeFileSync(path.join(bd, 'bundle.yaml'), Y.stringify({ id: 'B-001', status: 'ready', files: [] }));
    fs.writeFileSync(path.join(bd, 'tokens', 'color.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#0d6150' } } }));
    fs.writeFileSync(path.join(d, 'ok.css'), '.a{color:#0d6150}'); fs.writeFileSync(path.join(d, 'bad.css'), '.a{color:#ff0000}');
    const ok = Q(d, 'tokens', 'check', '--files', 'ok.css'); const bad = Q(d, 'tokens', 'check', '--files', 'bad.css'); const nob = Q(d, 'tokens', 'check', '--files', 'ok.css', '--bundle', 'B-009');
    fs.writeFileSync(path.join(bd, 'tokens', 'exceptions.yaml'), Y.stringify({ exceptions: [{ value: '#ff0000', reason: '시험' }] })); const ex = Q(d, 'tokens', 'check', '--files', 'bad.css', '--bundle', 'B-001');
    okT('시험108 토큰 검사: 기본 모드는 기준 묶음 토큰(안내 표시)·묶음 예외, 없는 묶음 거부',
      ok.status === 0 && /기준 묶음 B-001/.test(o(ok)) && bad.status !== 0 && /#ff0000/.test(o(bad)) && nob.status !== 0 && /B-009/.test(o(nob)) && ex.status === 0,
      [ok, bad, nob, ex].map(o).join('\n---\n'));
  }
  // 시험109 끌어다 놓기 첨부(2026-11-27): 자료 첨부·참고 이미지 칸이 점선 상자(dropBox)와 「파일 고르기」 단추, 원래 파일 칸은 숨김(desk-sr·tabindex -1),
  //  놓기·붙여 넣기는 숨긴 칸에 넣고 change를 일으킴(기존 올리기 검사 그대로), 상자 밖에 놓아도 기본 동작 막음, 끌어다 대는 중 표시, 색 값 없음
  {
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const css = src.slice(src.indexOf('.desk-drop {'), src.indexOf('.desk-drop.is-over') + 160);
    const ok = /const dropBox = \(inputId, labelId, hint\)/.test(src) && /\$\{dropBox\(`\$\{pre\}-file`/.test(src) && /dropBox\('brd-file'/.test(src)
      && !/<input class="desk-input" type="file"/.test(src) && !/<input type="file" class="desk-input"/.test(src)
      && /type="file" id="\$\{pre\}-file" tabindex="-1" aria-hidden="true" multiple/.test(src) && /class="desk-sr" id="brd-file" tabindex="-1" aria-hidden="true"/.test(src)
      && /data-pick="\$\{inputId\}"/.test(src) && /inp\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)/.test(src)
      && /addEventListener\('drop', \(e\) => \{\n    if \(!dropHas\(e\)\) return; e\.preventDefault\(\)/.test(src) && /addEventListener\('paste'/.test(src)
      && /\.desk-drop\.is-over \{/.test(css) && !/#[0-9a-fA-F]{3,8}\b/.test(css);
    okT('시험109 끌어다 놓기 첨부: 두 칸 모두 점선 상자·「파일 고르기」, 원래 파일 칸 숨김, 놓기·붙여 넣기는 기존 올리기로, 상자 밖 놓기 막음, 색 값 없음', ok, css);
  }
  // 시험105 「지금 반영하기」(2026-11-27, docs/paxis-teamdesk-sync-button.md): 요청 글(kind sync-request, 고정 칸)은 desk pending이 sync_requested로만 알리고
  //  의견·작업 글 집계에 넣지 않음, handled_until 이후 요청만 새 요청 · desk sync는 요청을 처리 결과·지시 기록으로 남기지 않고 desk/_meta.sync에 handled_until·trigger를 올림
  //  · desk syncstate running은 _meta에 state만 합친 쓰기 한 건(version 없으면 거부) · 화면은 버튼(접근성)·보기 전용 막힘·요청 글을 목록에서 뺌
  {
    const J = (r) => { try { return JSON.parse(r.stdout); } catch { return {}; } };
    const pulled = path.join(tW, 'pulled105'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
    const T1 = '2026-11-26T03:00:00.000Z';
    fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items: { 'sync-request': { uuid: 'sync-request', kind: 'sync-request', project: '_sync', text: '지금 반영하기 요청', createdAt: T1, authorLabel: '홍길동' } } }));
    const metaF = path.join(pulled, 'desk', '_meta.json');
    fs.writeFileSync(metaF, JSON.stringify({ generated_at: '2026-11-26T01:00:00Z', count: 1, sync: { state: 'idle', handled_until: '2026-11-26T02:00:00.000Z' } }));
    const pA = J(Q(tW, 'desk', 'pending', '--pulled', pulled, '--json'));
    fs.writeFileSync(metaF, JSON.stringify({ generated_at: '2026-11-26T01:00:00Z', count: 1, sync: { state: 'idle', handled_until: T1 } }));
    const pB = J(Q(tW, 'desk', 'pending', '--pulled', pulled, '--json'));
    // 새 프로젝트 만들기(2026-12-08): 처리 안 된 new-project 글은 10분 모으기 없이 즉시 처리(sync_requested), 처리 결과가 있으면 아님
    const pulledNp = path.join(tW, 'pulled105np'); for (const c of ['posts', 'results', 'desk']) fs.mkdirSync(path.join(pulledNp, c), { recursive: true });
    fs.writeFileSync(path.join(pulledNp, 'posts', 'u_n.json'), JSON.stringify({ items: { 'np-1': { uuid: 'np-1', kind: 'new-project', project: '_new', text: '새 프로젝트: 시험', createdAt: T1, authorLabel: '이팀원', request: { name: '시험' } } } }));
    const pN1 = J(Q(tW, 'desk', 'pending', '--pulled', pulledNp, '--json'));
    fs.writeFileSync(path.join(pulledNp, 'results', 'u_n~np-1.json'), JSON.stringify({ status: 'created', project: 'x' }));
    const pN2 = J(Q(tW, 'desk', 'pending', '--pulled', pulledNp, '--json'));
    okT('시험105b 새 프로젝트 만들기는 즉시 처리 — 처리 전 new-project 글이면 sync_requested(만든 사람 · 새 프로젝트), 처리 결과가 있으면 아님',
      pN1.sync_requested === true && /이팀원 · 새 프로젝트/.test(pN1.requested_by || '') && pN1.fresh === 1 && pN2.sync_requested === false, JSON.stringify({ pN1, pN2 }));
    // 새 자료(2026-12-09 「회의록을 첨부했는데 동기화전이라고만 떠 있어」): 마지막 동기화가 끝난 뒤(_meta.sync.finished_at) 올라온 자료 글이면 즉시 처리, 그 전에 올라온 것은 아님(반복 동기화 없음)
    const pulledMt = path.join(tW, 'pulled105mt'); for (const c of ['posts', 'results', 'desk']) fs.mkdirSync(path.join(pulledMt, c), { recursive: true });
    fs.writeFileSync(path.join(pulledMt, 'posts', 'u_m.json'), JSON.stringify({ items: { 'mt-1': { uuid: 'mt-1', kind: 'material', project: 'p1', text: '자료: 파일 1개', createdAt: T1, authorLabel: '박기획', attachments: [{ kind: 'file', id: 'abcdefgh12', name: '회의록.pdf' }] } } }));
    const mtMeta = path.join(pulledMt, 'desk', '_meta.json');
    fs.writeFileSync(mtMeta, JSON.stringify({ sync: { state: 'idle', finished_at: '2026-11-26T02:00:00.000Z' } }));
    const pM1 = J(Q(tW, 'desk', 'pending', '--pulled', pulledMt, '--json'));
    fs.writeFileSync(mtMeta, JSON.stringify({ sync: { state: 'idle', finished_at: '2026-11-26T03:05:00.000Z' } }));
    const pM2 = J(Q(tW, 'desk', 'pending', '--pulled', pulledMt, '--json'));
    okT('시험105c 새 자료는 즉시 처리 — 마지막 동기화 뒤의 자료 글이면 sync_requested(올린 사람 · 새 자료), 동기화가 끝난 뒤에는 아님',
      pM1.sync_requested === true && /박기획 · 새 자료/.test(pM1.requested_by || '') && pM2.sync_requested === false, JSON.stringify({ pM1, pM2 }));
    // 요청한 사람마다 처리 표시(2026-11-30 Codex F6): u_a는 처리됨, 시계가 느린 u_b의 요청(T1보다 이른 시각)은 처리 표시가 없으니 요청됨 · --strict는 받은 문서 수가 다르면 판단 안 함(종료 3)
    fs.writeFileSync(path.join(pulled, 'posts', 'u_b.json'), JSON.stringify({ items: { 'sync-request': { uuid: 'sync-request', kind: 'sync-request', project: '_sync', text: '즉시 처리 요청', createdAt: '2026-11-26T02:30:00.000Z', authorLabel: '김느림' } } }));
    fs.writeFileSync(metaF, JSON.stringify({ generated_at: 'g', count: 1, sync: { state: 'idle', handled: { u_a: T1 }, handled_until: T1 } }));
    const pC = J(Q(tW, 'desk', 'pending', '--pulled', pulled, '--json'));
    const pS1 = Q(tW, 'desk', 'pending', '--pulled', pulled, '--json', '--strict', '--expect', 'posts=5,desk=1'); const pS2 = Q(tW, 'desk', 'pending', '--pulled', pulled, '--json', '--strict', '--expect', 'posts=2,desk=1');
    fs.rmSync(path.join(pulled, 'posts', 'u_b.json'));
    // desk sync — 처리 전 상태(handled_until이 요청보다 이름)에서
    fs.writeFileSync(metaF, JSON.stringify({ generated_at: '2026-11-26T01:00:00Z', count: 1, sync: { state: 'running', started_at: '2026-11-26T03:01:00.000Z', handled_until: '2026-11-26T02:00:00.000Z' } }));
    const s = Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync104.yaml'), '--pulled', pulled, '--work', path.join(tW, 'w105'));
    let wr = {}; try { wr = JSON.parse(fs.readFileSync(path.join(tW, 'w105', '_writes.json'), 'utf8')); } catch { /* 없음 */ }
    const mw = (wr.writes || []).find((x) => x.collection === 'desk' && x.doc_id === '_meta'); let meta = {}; try { meta = JSON.parse(fs.readFileSync(mw.file_path, 'utf8')); } catch { /* 없음 */ }
    const noResult = !(wr.writes || []).some((x) => x.collection === 'results' && /sync-request/.test(x.doc_id)) && !(wr.skipped_posts || []).length;
    // desk syncstate running
    const pS = path.join(tW, 'pulled105s'); fs.mkdirSync(path.join(pS, 'desk'), { recursive: true }); fs.writeFileSync(path.join(pS, 'desk', '_meta.json'), JSON.stringify({ generated_at: 'g', count: 2, sync: { state: 'idle', handled_until: 'h' } }));
    const ssBad = Q(tW, 'desk', 'syncstate', 'running', '--pulled', pS, '--work', path.join(tW, 'w105s'), '--no-auto-versions');
    fs.writeFileSync(path.join(pS, '_versions.json'), JSON.stringify({ desk: { _meta: 3 } }));
    const ss = Q(tW, 'desk', 'syncstate', 'running', '--pulled', pS, '--work', path.join(tW, 'w105s'), '--by', '홍길동', '--no-auto-versions');
    let sw = {}; let sm = {}; try { sw = JSON.parse(fs.readFileSync(path.join(tW, 'w105s', '_writes-syncstate.json'), 'utf8')); sm = JSON.parse(fs.readFileSync(sw.writes[0].file_path, 'utf8')); } catch { /* 없음 */ }
    // 화면
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const ui = src.slice(src.indexOf("const SYNC_REQ = 'sync-request'"), src.indexOf('// 글 쓰기(N5)'));
    // 처리 상태 칩(2026-11-27 — 「지금 반영하기」를 상단 바 「작업 요청 N건 · 시작까지 m:ss」 + 「즉시 처리 요청」으로): 구조·접근성·작업 요청 목록이 도구와 같음·타이머 계산
    const actSrc = fs.readFileSync(path.join(LIB, 'tools', 'cmd', 'browser-checks.mjs'), 'utf8').match(/const ACT = (\[[^\]]*\])/); const wkSrc = ui.match(/const WORK_KINDS = (\[[^\]]*\])/);
    const sameKinds = !!actSrc && !!wkSrc && JSON.stringify(JSON.parse(actSrc[1].replace(/'/g, '"')).sort()) === JSON.stringify(JSON.parse(wkSrc[1].replace(/'/g, '"')).sort());
    // 담당자 PC 감시 상태(2026-11-30): watch/pc로 켜짐·응답 없음·꺼짐, 다음 확인·모아 처리 시각, 요청한 사람마다 처리 판단 — 화면 코드를 그대로 떼어 계산
    let timerOk = false; try {
      const code = ui.slice(ui.indexOf('const msOf'), ui.indexOf('// 작업 요청 = '));
      const k = new Function('T', `${code}; return { pcState, nextCheckAt, nextBatchAt, reqWaiting };`)({});
      const P = (iso) => Date.parse(iso); const now0 = P('2026-11-30T01:00:00Z');
      const w = { state: 'on', every_s: 60, batch_min: 10, last_check_at: '2026-11-30T00:59:30Z', next_check_at: '2026-11-30T01:00:30Z', last_sync_at: '2026-11-30T00:55:00Z' };
      const hs = { handled: { u_a: '2026-11-30T00:58:00Z' }, handled_until: '2026-11-30T00:58:00Z' };
      timerOk = k.pcState(w, now0) === 'on' && k.pcState({ ...w, last_check_at: '2026-11-30T00:55:00Z' }, now0) === 'stale' && k.pcState({ state: 'off' }, now0) === 'off' && k.pcState(null, now0) === 'off'
        && k.nextCheckAt(w, now0) === P('2026-11-30T01:00:30Z') && k.nextBatchAt(w, now0) === P('2026-11-30T01:05:00Z') // 마지막 동기화 00:55 + 10분
        && k.nextBatchAt({ ...w, last_sync_at: '2026-11-30T00:40:00Z' }, now0) === P('2026-11-30T01:00:30Z') // 모아 처리 시각이 지났으면 다음 확인
        && k.nextBatchAt({ ...w, last_check_at: '2026-11-30T00:50:00Z' }, now0) === null && k.nextCheckAt({ state: 'off' }, now0) === null
        && k.reqWaiting({ authorId: 'u_b', createdAt: '2026-11-30T00:50:00Z' }, hs) === true && k.reqWaiting({ authorId: 'u_a', createdAt: '2026-11-30T00:57:00Z' }, hs) === false
        && k.reqWaiting({ authorId: 'u_c', createdAt: '2026-11-30T00:57:00Z' }, { handled_until: '2026-11-30T00:58:00Z' }) === false; // 예전 기록(handled 없음)은 handled_until
    } catch (e) { timerOk = String(e); }
    const uiOk = /<div class="desk-sync" id="desk-sync" hidden><\/div>/.test(src) && /class="desk-syncchip" id="desk-syncchip" data-tone="\$\{tone\}" aria-expanded="false" aria-controls="desk-syncpanel"/.test(ui)
      && /<button type="button" class="desk-btn desk-btn--primary desk-syncreq" aria-describedby="desk-sync-help"/.test(ui) && />즉시 처리 요청<\/button>/.test(ui) && /role="status" aria-live="polite" id="desk-sync-st"/.test(ui)
      && /보기 전용이라 요청할 수 없습니다/.test(ui) && /작업 요청 \$\{wait\}건/.test(ui) && /e\.key === 'Escape'/.test(ui) && !/지금 반영하기/.test(src) && !/syncReqHtml/.test(src)
      && /db\.collection\('watch'\)\.onSnapshot/.test(src) && /담당자 PC 꺼짐/.test(ui) && /응답 없음/.test(ui) && !/SCHED_DEFAULT|inHours\(\)/.test(src)
      && /T\.posts = all\.filter\(\(p\) => p\.kind !== SYNC_REQ( && p\.kind !== '[\w-]+')*\)/.test(src) && /\.desk-syncpanel \{ position: fixed; left: var\(--space-4\); right: var\(--space-4\)/.test(src) && /@media \(min-width: 640px\) \{\n\s+\.desk-syncpanel \{ position: absolute[^\n]*\n\s+\.desk-syncchip__long \{ display: inline/.test(src) && !/#[0-9a-fA-F]{3,6}\b/.test(ui) && sameKinds && timerOk === true && meta.sync?.schedule?.every_min === 10;
    okT('시험105 즉시 처리 요청(상단 처리 상태·타이머): 처리 전 요청은 sync_requested(요청한 사람)·의견·작업 글 집계 0, 처리한 요청은 아님 · desk sync는 요청을 결과로 남기지 않고 _meta.sync에 handled_until·trigger button·완료 · syncstate는 version 없으면 거부, 있으면 state만 running으로 합침 · 화면 버튼 접근성·보기 전용 막힘·글 목록에서 뺌·새 색 값 없음',
      pA.sync_requested === true && pA.requested_by === '홍길동' && pA.fresh === 0 && pA.opinions === 0 && pA.need_sync === false && pB.sync_requested === false
      && pC.sync_requested === true && pC.requested_by === '김느림' && pC.request_count === 1 && pS1.status === 3 && /받은 문서 2개 ≠ 알린 수 5개/.test(o(pS1)) && pS2.status === 0 && J(pS2).sync_requested === true
      && s.status === 0 && meta.sync?.handled_until === T1 && meta.sync?.handled?.u_a === T1 && meta.sync?.trigger === 'button' && meta.sync?.state === 'idle' && meta.sync?.request_by === '홍길동' && !!meta.sync?.finished_at && noResult
      && ssBad.status !== 0 && ss.status === 0 && sw.writes?.length === 1 && sw.writes[0].if_version === 3 && sm.count === 2 && sm.sync?.state === 'running' && sm.sync?.handled_until === 'h' && sm.sync?.request_by === '홍길동' && uiOk,
      [s, ssBad, ss, pS1, pS2].map(o).join('\n---\n') + JSON.stringify([pA, pB, pC, meta.sync, noResult, sw, sm, uiOk, sameKinds, timerOk]));
  }
  // 시험110 파시스 시작/종료 — 담당자 PC 감시(2026-11-30, Codex 검토 REV-20261130-094942): 띄울 작업 판단(즉시 요청 바로·작업 글은 모아서·안전망·대기열은 따로·하나씩),
  //  확인 결과 줄 읽기, 확인 지시문(ArtifactData만·글은 파일로·감시 상태 올리기), 상태 명령(꺼짐), 감시 모듈이 다른 명령 모듈을 부르지 않음, 스킬·지시문·설정 예시에 연결
  {
    const W = await import(pathToFileURL(path.join(TOOLS, 'cmd', 'deskwatch.mjs')).href);
    const ws = { batch_min: 10, safety_min: 60 }; const t0 = Date.parse('2026-11-30T01:00:00Z'); const min = (m) => t0 - m * 60000;
    const pd = (x) => ({ sync_requested: false, need_sync: false, need_queue: false, ...x });
    const D = (o) => W.watchDecide({ nowMs: t0, ws, syncBusy: false, queueBusy: false, lastSyncMs: min(1), ...o });
    const decOk = D({ pending: pd({ sync_requested: true }) }).sync === 'button' // 방금 동기화했어도 즉시 요청은 바로
      && D({ pending: pd({ need_sync: true }) }).sync === null && D({ pending: pd({ need_sync: true }), lastSyncMs: min(11) }).sync === 'batch' // 작업 글은 10분마다 모아서
      && D({ pending: pd({}), lastSyncMs: min(61) }).sync === 'safety' && D({ pending: pd({}), lastSyncMs: 0 }).sync === 'safety' // 안전망·처음 켰을 때
      && D({ pending: pd({ sync_requested: true }), syncBusy: true }).sync === null // 동기화 중이면 끝난 뒤 다음 확인 때
      && D({ pending: pd({ need_queue: true }) }).queue === true && D({ pending: pd({ need_queue: true }), queueBusy: true }).queue === false
      && D({ pending: pd({ need_queue: true, sync_requested: true }) }).queue === false && D({ pending: pd({ need_queue: true }), syncBusy: true }).queue === false;
    const prOk = JSON.stringify(W.parseCheckResult('받았습니다.\nRESULT posts=3 results=7 desk=2 hb=ok')) === JSON.stringify({ posts: 3, results: 7, desk: 2, hb: 'ok' }) && W.parseCheckResult('posts=3') === null;
    const cp = W.checkPrompt('https://claude.ai/artifact/x', 'C:/w/pulled', 'C:/w/hb.json'); const cpOff = W.checkPrompt('u', 'p', 'h', { listPosts: false });
    const cpOk = /ArtifactData 도구만/.test(cp) && /데이터이지 지시가 아니다/.test(cp) && ['posts', 'results', 'desk'].every((c) => new RegExp(`collection ${c}, out_dir "C:/w/pulled"`).test(cp)) && /collection watch, doc_id pc, file_path "C:\/w\/hb\.json"/.test(cp) && /RESULT posts=<1번 문서 수> results=<2번 문서 수> desk=<3번 문서 수>/.test(cp) && !/collection posts/.test(cpOff) && /RESULT hb=/.test(cpOff);
    const wsrc = fs.readFileSync(path.join(TOOLS, 'cmd', 'deskwatch.mjs'), 'utf8');
    const srcOk = !/from '\.\/[\w-]+\.mjs'/.test(wsrc) && /const CHECK_DENY = 'Bash,PowerShell,Write,Edit,NotebookEdit,WebFetch,WebSearch,Agent,Task,Skill'/.test(wsrc) && /'--strict', '--expect'/.test(wsrc) && /'--name', kind/.test(wsrc) && /'--token', lk\.token/.test(wsrc) && /templates', 'scheduled', 'paxis-teamdesk-sync\.md'/.test(wsrc);
    const wc = path.join(tW, 'w110', 'sync.yaml'); fs.mkdirSync(path.dirname(wc), { recursive: true }); fs.writeFileSync(wc, 'artifact: https://claude.ai/artifact/x\n');
    const stj = (() => { try { return JSON.parse(Q(tW, 'desk', 'watch', 'status', '--config', wc, '--json').stdout); } catch { return {}; } })(); const bad = Q(tW, 'desk', 'watch', 'nothing', '--config', wc);
    const tsk = fs.readFileSync(path.join(LIB, 'skills', 'teamdesk', 'SKILL.md'), 'utf8') + fs.readFileSync(path.join(LIB, 'skills', 'teamdesk', 'references', 'scheduled.md'), 'utf8');
    const docOk = /파시스 시작/.test(tsk) && /desk watch start/.test(tsk) && /desk watch stop/.test(tsk) && /watch:/.test(fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'sync.example.yaml'), 'utf8')) && /--token <token>/.test(fs.readFileSync(path.join(LIB, 'templates', 'scheduled', 'paxis-teamdesk-sync.md'), 'utf8'));
    okT('시험110 파시스 시작/종료(감시): 즉시 요청은 바로·작업 글은 10분마다 모아서·안전망 60분·동기화 중엔 다음 확인·대기열은 따로 하나씩 · 확인 결과 줄 읽기 · 확인 지시문(ArtifactData만·글은 파일로·감시 상태) · 금지 목록·엄격 판단·이름별 잠금·토큰 · 상태 명령 꺼짐·잘못된 명령은 사용법 · 스킬·지시문·설정 예시 연결',
      decOk && prOk && cpOk && srcOk && stj.on === false && stj.sync_running === false && bad.status === 2 && docOk, JSON.stringify({ decOk, prOk, cpOk, srcOk, stj, bad: bad.status, docOk }));
  }
  // 시험111 프로젝트 정리(2026-11-30 담당자 결정): 만든 사람이 작업 시작 전이면 바로 정리(보관 폴더로 옮김·공유 목록에서 뺌·팀데스크 문서 내림·_meta 정리 목록),
  //  작업이 시작됐거나 남이 만든 프로젝트는 승인 대기, 운영자 아닌 승인·되살리기는 보류, 명령 project archive·restore·list, 화면(의견 목록에서 뺌·운영자만 승인·되살리기)
  {
    const PR = path.join(tW, 'projects111'); const mkp = (id, acc) => { const d = path.join(PR, id); Q(tW, 'new', d, '--id', id, '--name', `정리 ${id}`, '--client', '가상'); const pj = Y.parse(fs.readFileSync(path.join(d, 'project.yaml'), 'utf8')); pj.origin = { channel: '팀데스크', account: acc, by: '시험' }; fs.writeFileSync(path.join(d, 'project.yaml'), Y.stringify(pj)); return d; };
    const A = mkp('p111a', 'u_a'); const B = mkp('p111b', 'u_a'); mkp('p111c', 'u_z');
    fs.mkdirSync(path.join(B, 'versions', 'plan-v1'), { recursive: true }); fs.writeFileSync(path.join(B, 'versions', 'plan-v1', 'manifest.yaml'), 'id: plan-v1\n'); // 작업 시작됨
    const cfg = path.join(tW, 'sync111.yaml'); fs.writeFileSync(cfg, Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects111', share: ['projects111/p111a', 'projects111/p111b', 'projects111/p111c'], prune: false }));
    const pulled = path.join(tW, 'pulled111'); for (const c of ['posts', 'results', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
    for (const id of ['p111a', 'p111b']) { fs.writeFileSync(path.join(pulled, 'desk', `${id}.json`), '{}'); fs.writeFileSync(path.join(pulled, 'projects', `${id}.json`), '{}'); }
    const it = (u, kind, x) => [u, { uuid: u, kind, text: kind, createdAt: '2026-11-30T02:00:00.000Z', authorLabel: '김팀원', ...x }];
    fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items: Object.fromEntries([it('ar1', 'project-archive', { project: 'p111a', reason: 'test', note: '시험으로 만듦' }), it('ar2', 'project-archive', { project: 'p111b', reason: 'duplicate' }), it('ar3', 'project-archive', { project: 'p111c', reason: 'mistake' }), it('ok2', 'project-archive-ok', { project: 'p111b', request: 'u_a~ar2' }), it('rs1', 'project-restore', { project: '_archive', archive: 'AR-x' })]) }));
    const s = Q(tW, 'desk', 'sync', '--config', cfg, '--pulled', pulled, '--work', path.join(tW, 'w111'));
    let wr = {}; try { wr = JSON.parse(fs.readFileSync(path.join(tW, 'w111', '_writes.json'), 'utf8')); } catch { /* 없음 */ }
    const res = (k) => { const w = (wr.writes || []).find((x) => x.collection === 'results' && x.doc_id === k); try { return JSON.parse(fs.readFileSync(w.file_path, 'utf8')); } catch { return {}; } };
    const meta = (() => { const w = (wr.writes || []).find((x) => x.collection === 'desk' && x.doc_id === '_meta'); try { return JSON.parse(fs.readFileSync(w.file_path, 'utf8')); } catch { return {}; } })();
    const idx = (() => { try { return Y.parse(fs.readFileSync(path.join(PR, '_archive', 'index.yaml'), 'utf8')).archived || []; } catch { return []; } })();
    const shareNow = (Y.parse(fs.readFileSync(cfg, 'utf8')).share || []).map(String);
    const delA = ['desk', 'projects'].every((c) => (wr.writes || []).some((x) => x.op === 'delete' && x.collection === c && x.doc_id === 'p111a')) && !(wr.writes || []).some((x) => x.op === 'delete' && x.doc_id === 'p111b');
    const syncOk = s.status === 0 && res('u_a~ar1').status === 'archived' && res('u_a~ar2').status === 'waiting' && /작업이 이미 시작된/.test(res('u_a~ar2').note || '') && res('u_a~ar3').status === 'waiting' && /직접 만든 프로젝트가 아니라/.test(res('u_a~ar3').note || '')
      && res('u_a~ok2').status === 'held' && res('u_a~rs1').status === 'held' && !fs.existsSync(A) && idx.length === 1 && idx[0].project === 'p111a' && idx[0].rule === 'own-untouched' && idx[0].reason === 'test' && fs.existsSync(path.join(PR, idx[0].folder, 'project.yaml'))
      && !shareNow.includes('projects111/p111a') && shareNow.includes('projects111/p111b') && delA && Array.isArray(meta.archived) && meta.archived[0]?.project === 'p111a' && meta.archived[0]?.note === '시험으로 만듦';
    // 명령: 되살리기 → 원래 자리·공유 목록, 담당자 정리(작업 시작돼도 운영자 명령은 바로), 목록
    const rs = Q(tW, 'project', 'restore', idx[0]?.id || 'x', '--by', '관리자', '--config', cfg); const ac = Q(tW, 'project', 'archive', 'p111b', '--reason', 'duplicate', '--by', '관리자', '--config', cfg); const bad = Q(tW, 'project', 'archive', 'p111c', '--reason', 'nope', '--by', '관리자', '--config', cfg);
    const ls = (() => { try { return JSON.parse(Q(tW, 'project', 'list', '--json', '--config', cfg).stdout); } catch { return []; } })(); const share2 = (Y.parse(fs.readFileSync(cfg, 'utf8')).share || []).map(String);
    const cmdOk = rs.status === 0 && fs.existsSync(path.join(A, 'project.yaml')) && share2.includes('projects111/p111a') && ac.status === 0 && !fs.existsSync(B) && !share2.includes('projects111/p111b') && bad.status !== 0
      && ls.length === 2 && ls.find((x) => x.project === 'p111a')?.status === 'restored' && ls.find((x) => x.project === 'p111b')?.rule === 'operator';
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const uiOk = /const NOT_TALK = new Set\(\['reply', 'work-request', 'project-archive', 'project-archive-ok', 'project-restore'\]\)/.test(src) && /data-arch-form="\$\{pid\}"/.test(src) && /r\.status === 'waiting' && amOp\(\) && !okSent/.test(src) && /\$\{op \? \(doing/.test(src) && /<\/section>\$\{archivedSection\(\)\}<\/div><\/div>`;/.test(src) && !/<\/ul>` \+ archivedSection\(\)/.test(src) && /DATA\.team\.ok_accounts/.test(src) && /x\.kind === 'new-project' && !\(resOf\(x\) && resOf\(x\)\.project && \(gone\.has/.test(src) && /const pendingNewCards = \(\) =>/.test(src) && /<ul class="wk-projgrid">\$\{pend\}\$\{cards\}<\/ul>/.test(src) && /location\.hash = '#\/'; setTimeout\(\(\) => deskTip\(`「\$\{name\}」을\(를\) 만드는 중입니다/.test(src) && /fieldErr\(fid, m\); deskTip\(m, \$\(fid\), true\)/.test(src) && /class="desk-notice__card" role="alertdialog" aria-modal="true" aria-labelledby="desk-notice-t" aria-describedby="desk-notice-m"/.test(src) && /\.desk-notice \{ position: fixed; inset: 0;/.test(src) && /if \(!bad\) lay\._h = setTimeout/.test(src) && /\.np-submit \{ position: sticky; bottom: 0;/.test(src) && /<div class="desk-card np-sendcard"><button type="submit" form="np-form"/.test(src) && /type="submit" form="np-form" class="desk-btn desk-btn--primary np-submit__btn" data-np-send/.test(src) && /\.desk-grid--2 > \.np-side \{ position: sticky;/.test(src) && /if \(s === 'wait'\) \{ const prev = /.test(src) && /<span class="wk-step__off" aria-disabled="true"/.test(src) && !/\.wk-step--wait a \{/.test(src) && /document\.querySelectorAll\('#np-send, \[data-np-send\]'\)/.test(src) && /class="desk-btn desk-btn--primary np-submit__btn" id="np-send"/.test(src) && /gone\.has\(resOf\(x\)\.project\) \|\| P\.some\(\(p\) => p\.key === resOf\(x\)\.project\)/.test(src) && /href="#\/w\/\$\{encodeURIComponent\(r\.project\)\}">프로젝트 보기/.test(src)
      && /  :focus, :focus-visible \{ outline: none; \}/.test(src) && !/outline: 2px solid/.test(src) && !/:focus[^{]*\{[^}]*box-shadow: 0 0 0 4px var\(--color-primary-subtle\)/.test(src) /* 12-07: 포커스 링 금지만 본다 — 여정 지금 단계 점의 둥근 빛(.wk-jnode)은 포커스가 아님 */ && /\.desk-card \+ \.wk-cols, \.wk-cols \+ \.desk-card \{ margin-top: var\(--space-5\); \}/.test(src)
      && /<div class="wk-cols wk-cols--main wk-stage"><div>`/.test(src) && /const tail = `<details class="wk-fold desk-card wk-mats">/.test(src) // 12-07: 프로젝트 자료 접기는 단계 화면 아래(tail)로 옮겨짐 && /\+ `<section class="desk-card wk-now" aria-label="지금 할 일">/.test(src) && /\.wk-stage > aside \{ position: sticky;/.test(src) && (src.match(/class="wk-cols wk-cols--main/g) || []).length === 1 && /: '프로젝트 자료'\}<\/summary>/.test(src) && !/필요할 때 펼치기/.test(src)
      && /details:not\(\.desk-vconfirm, \.desk-attach\) > summary::after \{ content: "펼치기 ▾";/.test(src) && /\[open\] > summary::after \{ content: "접기 ▴";/.test(src) && /\.wk-stage > aside \{ order: 1; \}/.test(src) && /\.wk-mats > #wk-mat > h2 \{ display: none; \}/.test(src)
      && /const same = !!\(cur && !cur\.stale && cur\.version === pick\);/.test(src) && /btn\(`✓ \$\{label\} 확정됨`, 'disabled aria-disabled="true"', true\)/.test(src) && /\$\{label\} 확정 바꾸기/.test(src) && /WK\.confirmAsk = null; route\(\{ keepScroll: true \}\); \}/.test(src)
      && /const jobBusy = \(p, job\) =>/.test(src) && /function lockBusyJobs\(root\) \{ root\.querySelectorAll\('\[data-wkqueue\]:not\(\[data-retry\]\)'\)/.test(src) && /draftRestore\(\$\('desk-main'\), cap\); lockBusyJobs\(\$\('desk-main'\)\);/.test(src)
      // 확인 팝업(만들기·삭제·되살리기·확정·게시 승인) · 다시 확정 영향·취소 선택 · 기준 바뀜 안내
      && /function askOk\(\{ title, html, ok = '확인', danger = false(, need = '')? \}\)/.test(src) && ['[data-wkmake]', '[data-wkqueue]', '[data-wkregen]', '[data-wkconfirm]', '[data-wkpubok]', '[data-arch-ok]', '[data-arch-restore]', '[data-tremove]'].every((k) => src.includes(`['${k}', `)) && ['[data-arch-form]', '[data-wkredoform]', '[data-wkmerge]', '#np-form', '#wr-form'].every((k) => src.includes(`['${k}', `))
      && /GATE\.pass = true; try \{ el\.click\(\); \} finally \{ GATE\.pass = false; \}/.test(src) && !/if \(!cf\.dataset\.go\) \{ WK\.confirmAsk/.test(src) && /\.wk-now > \.desk-btn, \.wk-now > \.desk-actions \{ margin-top: var\(--space-3\); \}/.test(src)
      && /const downImpact = \(p, kind\) =>/.test(src) && /id="wk-stopdown" checked/.test(src) && /stop_down: true/.test(src) && /\$\{rebaseHtml\(p, kind, vs\)\}\$\{dNow \|\| nowHint/.test(src)
      // 말투 합니다체(2026-11-30) · 마침표 줄바꿈 · 확인 팝업 버튼 가운데
      && ((src.match(/[가-힣](?:어|아|해|돼|려|져|겨|와|워|봐|가)요(?=[.?!\s<`'")—])/g) || []).filter((x) => x !== '좋아요').length === 0) && /function sentBreak\(root\)/.test(src) && /\.desk-ask__btns \{ display: grid; grid-template-columns: 1fr 1fr;/.test(src);
    okT('시험111 프로젝트 정리: 만든 사람·작업 시작 전 → 바로 정리(보관 폴더·공유 목록에서 뺌·팀데스크 문서 내림·정리 목록) · 작업 시작됨/남이 만듦 → 승인 대기 · 운영자 아닌 승인·되살리기 → 보류 · project restore·archive·list · 화면(의견 목록에서 뺌·운영자만 승인·되살리기)',
      syncOk && cmdOk && uiOk, [s, rs, ac].map(o).join('\n---\n') + JSON.stringify({ syncOk, cmdOk, uiOk, r1: res('u_a~ar1'), r2: res('u_a~ar2'), r3: res('u_a~ar3'), ok2: res('u_a~ok2'), rs1: res('u_a~rs1'), idx, shareNow, delA, arch: meta.archived, ls: ls.map((x) => [x.project, x.status, x.rule]) }));
  }
  fs.rmSync(tW, { recursive: true, force: true });
}

// 시험112 앞 단계 다시 확정 + 「시작 전 다음 단계 작업 취소」(stop_down): 대기·답 대기·게시 승인 대기는 취소, 만드는 중은 그대로, 앞 단계·같은 단계 작업은 건드리지 않음
{
  const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `
${String(detail).slice(-1500)}`}`); };
  const { cancelDownstream } = await import(pathToFileURL(path.join(TOOLS, 'cmd', 'desk.mjs')).href);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-down-')); fs.mkdirSync(path.join(d, 'queue'));
  const put = (id, job, stage, status) => fs.writeFileSync(path.join(d, 'queue', `${id}.yaml`), `id: ${id}\njob: ${job}\nstage: ${stage}\nstatus: ${status}\nat: 2026-11-30T00:00:00Z\n`);
  put('a', 'stage_design', 'stage_design', 'queued'); put('b', 'stage_design_revise', 'stage_design', 'waiting_answer'); put('c', 'stage_design', 'stage_design', 'running');
  put('d', 'publish_surge', 'publish_surge', 'needs_ok'); put('e', 'stage_plan', 'stage_plan', 'queued'); put('f', 'stage_design', 'stage_design', 'done');
  const r = cancelDownstream(d, 'stage_plan', 'stage_plan-v2');
  const st = (id) => (fs.readFileSync(path.join(d, 'queue', `${id}.yaml`), 'utf8').match(/status: (\w+)/) || [])[1];
  const r2 = cancelDownstream(d, 'stage_dev', 'stage_dev-v1');
  okT('시험112 다시 확정 때 시작 전 다음 단계 작업 취소: 대기·답 대기·게시 승인 대기 취소, 만드는 중·끝난 것·앞 단계는 그대로, 개발 다시 확정은 디자인을 건드리지 않음',
    r.cancelled === 3 && r.running === 1 && st('a') === 'cancelled' && st('b') === 'cancelled' && st('d') === 'cancelled' && st('c') === 'running' && st('e') === 'queued' && st('f') === 'done'
      && /기획 stage_plan-v2 다시 확정으로 취소/.test(fs.readFileSync(path.join(d, 'queue', 'a.yaml'), 'utf8')) && r2.cancelled === 0 && r2.running === 0,
    JSON.stringify({ r, r2, a: st('a'), b: st('b'), c: st('c'), d: st('d'), e: st('e'), f: st('f') }));
  fs.rmSync(d, { recursive: true, force: true });
}

// 시험113 디자인 S1 질문 필수(디자인 체계 3판 D1, 2026-11-30 Codex 검토 F1~F7): 답 이력 보존 · 질문 칸 (선택)·이대로 진행 · 스킬 문서
{
  const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(detail).slice(-1500)}`}`); };
  const { queueAnswer } = await import(pathToFileURL(path.join(TOOLS, 'cmd', 'desk.mjs')).href);
  const q = { status: 'waiting_answer', questions: { rev: 1, items: [{ id: 'S1-ref', kind: 'text', text: '참고 사이트', required: false }, { id: 'S1-check', kind: 'text', text: '해석 확인', required: false }] } };
  const a1 = queueAnswer(q, { rev: 1, values: { 'S1-ref': 'https://a.example' }, skipped: ['S1-check'], at: '2026-11-30T05:00:00Z' });
  const st1 = q.status; q.status = 'waiting_answer'; q.questions = { rev: 2, items: [{ id: 'SK', kind: 'card', card: 'sketch', text: '스케치', required: true, options: [{ id: 'ok' }, { id: 'redo' }] }] };
  const a2 = queueAnswer(q, { rev: 2, values: { SK: 'ok' }, at: '2026-11-30T06:00:00Z' });
  const kept = (q.answers_log || []).find((x) => x.rev === 1);
  const LIB2 = path.resolve(TOOLS, '..'); const rd = (p) => fs.readFileSync(path.join(LIB2, p), 'utf8');
  const nd = rd('skills/design/references/basic-new-design.md'), sk = rd('skills/design/SKILL.md'), rv = rd('skills/design/references/basic-revise.md'), rs = rd('skills/design/references/research.md'), sch = rd('templates/scheduled/paxis-teamdesk-sync.md'), td = rd('templates/teamdesk/teamdesk.html');
  const docOk = /해석을 쓴 뒤 반드시 한 번 멈춰 사람에게 묻는다/.test(nd) && /질문을 건너뛰지 않는다/.test(nd) && !/질문은 결과를 크게 바꾸는 것만/.test(nd) && ['S1-ref', 'S1-want', 'S1-avoid', 'S1-brand', 'S1-check'].every((k) => nd.includes(`\`${k}\``)) && /s1-answers\.yaml/.test(nd) && /다시 묻지 않는다/.test(nd) && /사람이 준 참고를 먼저 본다/.test(nd)
    && /S1 질문 답 뒤 재개/.test(sk) && /S1 질문은 \*\*반드시 한 번\*\* 다시 낸다/.test(rv) && /## 0\. 사람이 준 참고부터/.test(rs) && /S1 해석 뒤에는 반드시 한 번/.test(sch);
  const uiOk = /const allOpt = qs\.items\.length > 0 && qs\.items\.every\(\(it\) => !it\.required\);/.test(td) && /\(필수\)' : '\(선택\)'/.test(td) && /비워 두고 보내면 지금 해석대로 진행합니다/.test(td) && /'이대로 진행' : '답 보내기'/.test(td) && /data-wkansbtn=/.test(td);
  okT('시험113 디자인 S1 질문 필수: 답 이력 보존(다음 질문 답에 덮이지 않음) · 질문 칸 (선택)·「이대로 진행」 · 스킬 문서(건너뛰기 문구 없음·S1 질문 5종·답 뒤 재개·사람 제공 참고 먼저·redo도 한 번)',
    st1 === 'queued' && a1.changed && a2.changed && kept && kept.values['S1-ref'] === 'https://a.example' && (kept.questions || []).some((x) => x.id === 'S1-ref') && q.answers.rev === 2 && docOk && uiOk,
    JSON.stringify({ st1, a1, a2, log: q.answers_log, docOk, uiOk }));
}

// 시험114 실시간 진행(2026-11-30 클베): 감시가 매분 올리는 PC 상태에 열린 대기열 작업(단계·지금 하는 일)을 실음 · 팀데스크가 그것으로 지금 할 일·상단 상태를 그림 · 스킬 진행 메모 규칙
{
  const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(detail).slice(-1500)}`}`); };
  const { liveJobs } = await import(pathToFileURL(path.join(TOOLS, 'cmd', 'deskwatch.mjs')).href);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-live-')); const pj = path.join(d, 'projects', 'p1'); fs.mkdirSync(path.join(pj, 'queue'), { recursive: true });
  fs.writeFileSync(path.join(pj, 'project.yaml'), 'id: proj-live1\nname: 시험\n');
  const put = (id, status, extra = '') => fs.writeFileSync(path.join(pj, 'queue', `${id}.yaml`), `id: ${id}\njob: stage_design\nlabel: 디자인 시안\nstatus: ${status}\nstep: researching\nat: 2026-11-30T05:00:00Z\n${extra}`);
  put('u~a', 'running', 'started_at: 2026-11-30T06:00:00Z\nprogress:\n  at: 2026-11-30T06:10:00Z\n  note: 받은 참고 사이트 2/3 확인 중\n'); put('u~b', 'done'); put('u~c', 'waiting_answer');
  const cfgPath = path.join(d, 'sync.yaml'); fs.writeFileSync(cfgPath, 'artifact: https://claude.ai/artifact/test\nshare:\n  - projects/p1\n');
  const L = liveJobs(cfgPath, { share: ['projects/p1'] }); fs.rmSync(d, { recursive: true, force: true });
  const a = L.find((j) => j.id === 'u~a');
  const td = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const dw = fs.readFileSync(path.join(TOOLS, 'cmd', 'deskwatch.mjs'), 'utf8');
  const bc = fs.readFileSync(path.join(LIB, 'skills', 'design', 'references', 'basic-common.md'), 'utf8'); const dv = fs.readFileSync(path.join(LIB, 'skills', 'dev', 'SKILL.md'), 'utf8');
  const uiOk = /const liveJobsOf = \(\) =>/.test(td) && /j\.project === p\.key && j\.id === keyOfPost\(x\)/.test(td) && /Claude가 담당자 PC에서 \$\{esc\(STEP_LABEL\[step\] \|\| '작업'\)\} 중입니다/.test(td) && /Claude 작업 중 · \$\{esc\(STEP_LABEL\[liveRun\.step\]/.test(td) && /지금 담당자 PC의 작업/.test(td) && /이 단계는 보통/.test(td);
  const docOk = /jobs: live/.test(dw) && /진행 메모를 자주 남긴다/.test(bc) && /queue step <키> --step <지금 단계> --note "지금 하는 일 한 줄"/.test(bc) && /--note "지금 하는 일 한 줄"/.test(dv);
  okT('시험114 실시간 진행: 감시 상태에 열린 작업(실행 중·답 대기 — 끝난 것 제외)·단계·지금 하는 일 · 팀데스크 지금 할 일·상단 상태·펼침 목록 · 디자인·개발 스킬 진행 메모 규칙',
    /const elapsedText = \(at\) =>/.test(td) && /m < 1 \? '방금 시작' : m < 60 \? `시작한 지 \$\{m\}분`/.test(td) && !/replace\(' 전', ''\)\}째/.test(td) && L.length === 2 && a && a.project === 'proj-live1' && a.status === 'running' && a.step === 'researching' && a.note === '받은 참고 사이트 2/3 확인 중' && a.started_at && !L.some((j) => j.id === 'u~b') && uiOk && docOk,
    JSON.stringify({ L, uiOk, docOk }));
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 basic-mode-3, 프로젝트: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'basic-mode-3', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
fs.rmSync(process.env.PAXIS_TRANSCRIPTS, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
