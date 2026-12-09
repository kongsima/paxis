#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「make-together」 — 「각자 만들고 함께 다듬기」 구축 1A·1B(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 12절, 계약 C9·C10).
// 실행: node tools/test.mjs make-together (단독: node tools/tests/make-together.test.mjs [--keep <폴더>])
//  CI(GitHub 자동 검사)에서는 장 단위 --only 묶음으로 나뉘어 동시에 돈다(tools/test.mjs CI_SHARDS, 2026-12-08) — 장을 새로 더하면 그 묶음에도 넣는다(runner 시험이 빠진 장을 찾음).
//  시험201 paxis submit: 제작 프롬프트 검사(필수 칸·출발점 지문·비밀·명령·고객 원문)·지금 제출 조건·제출 번호·묶음 지문·커밋 표시
//  시험202 정상 제출 1건 → 버전 1개(manifest submission) · 같은 제출 재시도·결과 게시 전 중단 → 같은 버전 · 운영자 PC 두 대(같은 저장소 두 작업 폴더) → 같은 버전 하나
//  시험203 묶음 미도착 → 「올라오길 기다리는 중」(버전 없음) → 올린 뒤 한 번만 처리 · desk pending이 기다리는 제출을 할 일로 봄
//  시험204 계정 셋 불일치(남의 제출을 내 글로·회수된 계정)·지문 불일치(글 지문·올린 뒤 바꾼 묶음) → 보류, 버전 없음
//  시험205 흐름 한 바퀴: 제출 → 버전 → 위치 의견 → ③ 「선택한 의견으로 다시 만들기」 대기열 → 새 버전(반영 보고) → 의견 상태(C7) → 미리보기 묶음 → 기준 시안 지정 → 과정 문서
//  시험207 절차 연결(스킬·예약 지시문)
//  시험206(1B) 제출 상태에서 단 의견(s:<제출 번호>)이 버전 vN에 한 번만 붙음(원본 키·pin 보존, 반복 동기화에도 같음) · 팀데스크 「내 작업 제출」·「제출됨 · 누구」 화면 · submission 칸만 쓰는 의견(Codex F5)
//  시험208~212 Codex 검토 REV-build-1ab: F1 push 실패 뒤 「저장소에 올리는 중」→ 올라간 뒤 완료 · F2 검증 뒤 도착한 묶음 변경 → 보류 · F3 저장 묶음 검증(.extra·node_modules·링크·루트 링크)
//   · F4 손상 묶음 격리 · F6 쉼표 든 파일 이름·제출 파일 이름 규칙
//  시험208b·213~224 구축 2단계 수정 고리(설계 6절·12절 2단계): 「나도 고칠게요」(by_self → revise/) · 대기열과의 경계 양쪽(본인 수정 → ③ / ③ → 본인 수정, ③끼리 그대로)
//   · 「반영 중 · 누구」 · 수정 프롬프트(revise prompt) · revise_of 불일치 보류 · 작업 A 제출이 B 표시를 지우지 않음 · 같은 의견 두 사람 → 갈래 둘 · 갈래별 C7·op_where·결과 문구
//   · 「그만둘게요」 · 흐름 한 바퀴(채택·갈래 정리·과정 문서) · 합본(merge·applied) · 팀데스크 화면 함수 · 절차 연결 · 「올리는 중」 카드 · m: 의견
//  시험231~240 구축 3단계 품질 관문(설계 7절·12절): lint 실패도 제출(검사 남음) · 판정 함수 하나(기준 지정·확정 같은 판정) · 되살린 검사로 잘못 통과 안 함 · 채우기 새 버전·의견 이월·다시 확인 필요 · 기준 묶음 관문 · 기준 지정 뒤 버전 확정 재판정 · ③ 우회 못 함·맡겨 채우기 · 인계 manifest 검사 기록 id·지문 · na 근거 · 화면·절차 연결
//  시험241~250·248a·248b Codex 검토 REV-build-3: F1 accept 위조 · F2 인계·판정 위조 · F3 --legacy · F4 prompt na · F5 버전 밖 lint · F6 옛 인계 · F7 합본 방식 · F8 개발 접수·take · F9 사본 재사용 · F10 쿼리 붙은 이미지
//  시험280~291 구축 6단계(설계 10절·6-1절·12절 6): 기획 제출(plan.json·stage: plan) → stage_plan 버전 · 기획 수정 제출(applied) · 개발 제출(stage: dev·based_on.handoff) → stage_dev · 인계 바뀜·미확정 인계 보류 · 과정 발표(기본 모드 lineage make)·보고서(제작 프롬프트 변화) · 업그레이드 알림 · 팀데스크 단계별 제출 · prompt draft --stage · 절차 연결 · m: 의견 끝까지
//  시험300~314 구축 7단계 리허설 발견 수정(R1~R14 — C:/P.AXIS/docs/paxis-make-together-rehearsal.md): 버전 검사가 원래 경로로 되살린 화면을 봄(lint --check·fidelity)·빠진 자산 · 실제 디자인 기준 형식 읽기 · 자리 문구 막기
//   · ③ 채우기 keep 이어받기 · 「토큰·컴포넌트」 비밀 오탐 · 옛 캡처 제출 막기 · 개발 사진 출처 · 캡처 폭 이름·shots.yaml · 시작 키트 묶음 · paxis doctor·없는 명령 · 커밋 안 된 기록 · 고객용 내부 용어 · 「버전」 출력 · queue take 요약
//  시험315~319 Codex 검토 REV-build-7r: F1 versionTree 경로 이탈·F6 missingLocalAssets(주석·data srcset·@import 하위) · F2 개발 인계 자산 지문 · F3 토큰 예외 문맥·F8 고객용 유니코드 파일 이름·F9 자리 문구 정규화 · F4·F5 html_sha256(동기화·관문·같은 PNG) · F7 dev fidelity 화면 짝(F10은 시험309)
//  시험320~330 make-together 7 클베 전 구축(정리본 나.1·2·12·14·20·21 + 나.18): 서명 커밋(운영자 기록·제출 묶음)·repo protect · 고객 원문 안내문 · lint 받아들이기 버튼 · 자산 복구 안내 · 「셋 다 아니에요」 도구 기록·한도 없음(두 번째부터 바꿀 것 묻기) · 재확정 새 인계 · 고객용 의도만 · 절차 연결
//  시험336~339 Codex 검토 REV-build-7b: F1 결정으로 해소 — 내 작업 「아니에요」 한도 없음(redo.yaml 지움·옛 held·깨진 기록·동기화 모두 막지 않음) · F2 같은 디자인 옛 인계 거부(handoffChecksOk·take·fidelity·제출) · F3 넘김 기록 걷어 냄(escalations/ 있어도 막지 않음) · F4 서명 검증 생략 경고 전달(관문·인계·집기·동기화)
//  시험292~298 Codex 검토 REV-build-6: F1 개발 확정·제출의 검사 파일(묶음 뿌리 dev/checks.json 하나) · F2 비밀 판정 예외(토큰 값·토큰 보내기 거부, tokens.css 변수 통과) · F3 고객용 문장 정제(이름·계정·의견 키·대외비) · F4 기획 화면 목록(plan.json)
//  시험225~230 Codex 검토 REV-build-2: F1 화면 합본·지킬 것 상태(once 뒤 다시 그려도·전송) · F5 이월 「고치는 중」 의견 · F2 revise_of 위조(직접 cut 거부·완료 근거) · F3 같은 작업 두 제출 → 버전 하나 · F4 합본 결정 보고 · F6 이미지 pin 단위(%)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { browserGate } from './tally.mjs';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.resolve(TOOLS, '..');
// 스킬·플러그인 버전은 「그 버전 이상」으로 본다(버전을 올릴 때마다 시험이 깨지지 않게)
const vgeAll = (a, b) => { const x = String(a || '').split('.').map(Number); const y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return true; };
const YAML = createRequire(pathToFileURL(path.join(TOOLS, 'selftest.mjs')).href)('yaml');
const keepIdx = process.argv.indexOf('--keep');
const R = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-make-together-'));
fs.mkdirSync(R, { recursive: true });
let pass = 0, failN = 0, skipN = 0; // skipN: 브라우저가 없어 못 돈 시험(통과로 세지 않음 — Codex REV-build-4 F8)
// 과정 발표 정리본 채우기(0.45.0 — 정리본 없으면 pt --audience process가 막힘): 뼈대를 만들고 짧은 정제 문장을 기준 버전 출처로 채움. 확정이 바뀌면 다시 불러야 함(낡은 정리본은 막힘)
const fillDigests = (cwd) => { const r = X('kim', cwd, 'pt', 'digest', 'init', '--force'); const pd = path.join(cwd, 'process');
  for (const n of (fs.existsSync(pd) ? fs.readdirSync(pd) : []).filter((x) => /^digest-stage_[a-z]+\.yaml$/.test(x))) { const fp = path.join(pd, n); const d = YAML.parse(fs.readFileSync(fp, 'utf8')); const v = [d.version]; const T = (text) => ({ text, from: v });
    Object.assign(d, { summary: T('시험 단계 요약'), result: { title: '시험 단계 결과', body: '시험 결과 설명', shot: null, from: v },
      decided: { title: '시험 결정', candidates: [], why: [T('시험 결정 이유')], feedback: null }, made: { title: '시험 제작 순서', steps: [{ label: '처음', text: '시험 첫 단계', from: v }, { label: '다음', text: '시험 둘째 단계', from: v }] },
      rules: { title: '시험 규칙', keep: [T('시험 지킨 것')], avoid: [T('시험 피한 것')] }, prompt: { title: '시험 프롬프트', purpose: '시험 목적', audience: '시험 대상', impression: '시험 인상', start: '시험 시작 화면', keep: ['시험 지킬 것'], avoid: [], check: [], from: v } });
    fs.writeFileSync(fp, YAML.stringify(d)); }
  return r; };
const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(detail).slice(-2500)}`}`); };
const o = (r) => `${r.stdout || ''}${r.stderr || ''}`;
const TD = path.join(R, 'paxis-team');
const X = (actor, cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_TRANSCRIPTS: path.join(R, 'no-transcripts'), ...(actor ? { PAXIS_ACTOR_GITHUB: actor } : { PAXIS_ACTOR_GITHUB: '' }) } });
const G = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', timeout: 180000, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASK_YESNO: 'false' } }); // 2026-12-02 백그라운드 지킴: git이 응답 없이 멈추면(12-01·12-02 git fetch 70분) 3분에 끊음
const man = (d, id) => { try { return YAML.parse(fs.readFileSync(path.join(d, 'versions', id, 'manifest.yaml'), 'utf8')); } catch { return null; } };
const vids = (d) => (fs.existsSync(path.join(d, 'versions')) ? fs.readdirSync(path.join(d, 'versions')).filter((x) => /^stage_design-v\d+$/.test(x)).sort() : []);
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// ---------- 준비: 팀 설정(관리자·운영자 김운영·팀원 이디자·박디자·회수된 최회수), 원격 저장소, 운영자 PC A·B, 팀원 PC(이디자·박디자) ----------
X('boss', R, 'team', 'init', '--admin-name', '관리자', '--org', 'work', '--team', TD);
X('boss', R, 'invite', '김운영', '--github', 'kim', '--role', 'operator', '--jobs', '총괄,디자인리드,PM', '--teamdesk', 'u_kim');
X('kim', R, 'invite', '이디자', '--github', 'lee', '--teamdesk', 'u_lee');
X('kim', R, 'invite', '박디자', '--github', 'park', '--teamdesk', 'u_park');
X('kim', R, 'invite', '최회수', '--github', 'choi', '--teamdesk', 'u_choi'); X('kim', R, 'revoke', '최회수');
const bare = path.join(R, 'p1.git'); fs.mkdirSync(bare); G(bare, 'init', '-q', '--bare', '-b', 'main');
const A = path.join(R, 'pcA', 'p1'); fs.mkdirSync(path.dirname(A), { recursive: true });
X(null, R, 'new', A, '--id', 'p1', '--name', '제출 시험', '--client', '가상'); X('kim', A, 'repo', 'create', '--remote-url', bare); G(A, 'config', 'user.name', '김운영'); G(A, 'config', 'user.email', 'kim@example.com');
{ const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.projects = [{ id: 'p1', repo: 'work/p1' }]; fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty)); }
// 확정 기획 stage_plan-v1(화면 SCR-01·SCR-02)
fs.mkdirSync(path.join(A, 'work'), { recursive: true }); fs.writeFileSync(path.join(A, 'work', 'plan.json'), JSON.stringify({ scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '상품' }] }));
const cutP = X('kim', A, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); const cfP = X('kim', A, 'version', 'confirm', 'stage_plan-v1', '--by', '김운영');
G(A, 'add', '-A'); G(A, 'commit', '-qm', '기획 확정'); const pushA = X('kim', A, 'push');
const PV = man(A, 'stage_plan-v1') || {};
const clone = (pc, name, email) => { const d = path.join(R, pc, 'p1'); fs.mkdirSync(path.dirname(d), { recursive: true }); G(path.dirname(d), 'clone', '-q', bare, 'p1'); G(d, 'config', 'user.name', name); G(d, 'config', 'user.email', email); return d; };
const L = clone('pcLee', '이디자', 'lee@example.com'); const K = clone('pcPark', '박디자', 'park@example.com');
okT('시험201 준비: 확정 기획 stage_plan-v1과 저장소(운영자 A·팀원 두 PC)', cutP.status === 0 && cfP.status === 0 && pushA.status === 0 && PV.sha256 && fs.existsSync(path.join(L, 'versions', 'stage_plan-v1', 'manifest.yaml')), [cutP, cfP, pushA].map(o).join('\n'));

// 지금 제출 조건을 갖춘 작업 폴더(basic-mode 시험의 designKit과 같은 모양) + 제작 프롬프트
// make-together 3: gate=true면 기준 시안 관문까지 갖춤(국내 참고·이 화면 지문의 lint(targets)·이 폴더만의 비평·캡처·디자인파트장 산출물), lintFail이면 lint 미해결 1건
const shaOf = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const redo = (w, { lintFail = false, mode = 'pre', tag = path.basename(w) } = {}) => { // 화면을 고친 뒤 캡처·design lint·자기 비평을 다시 한 것처럼(이 폴더 화면 지문으로)
  const htmls = fs.readdirSync(w).filter((f) => /\.html$/.test(f));
  fs.writeFileSync(path.join(w, 'design', 'lint.json'), JSON.stringify({ mode, spec: 'lint-1', targets: htmls.map((f) => ({ file: f, sha256: shaOf(path.join(w, f)) })), results: [...htmls.map((f) => ({ rule: 'overflow', file: f, viewport: 1440, result: 'pass' })), ...(lintFail ? [{ rule: 'contrast', file: htmls[0], viewport: 390, result: 'fail', detail: '대비 3.1' }] : [])], unresolved: lintFail ? [{ rule: 'contrast', file: htmls[0], detail: '대비 3.1' }] : [] }));
  fs.writeFileSync(path.join(w, 'design', 'critique.md'), `### C-1 위계(${tag})\n- 결과: 해결\n`);
  for (const f of fs.readdirSync(path.join(w, 'design', 'shots'))) fs.writeFileSync(path.join(w, 'design', 'shots', f), Buffer.concat([PNG1, Buffer.from(`${tag}:${f}`)]));
};
const kit = (w, screens = ['SCR-01'], { prompt = {}, noRefs = false, gate = false, lintFail = false, mode = 'pre' } = {}) => { fs.mkdirSync(path.join(w, 'design', 'shots'), { recursive: true });
  for (const s of screens) { fs.writeFileSync(path.join(w, `${s}.html`), `<!doctype html><html lang="ko"><body><h1 data-part="t">${s} ${path.basename(w)}</h1></body></html>`); for (const W of [1440, 390]) fs.writeFileSync(path.join(w, 'design', 'shots', `${s}-${W}.png`), PNG1); }
  if (gate) { for (const [f, t] of [['design-criteria.md', '# 디자인 기준'], ['order.md', '# 제작 지시서'], ['decision.md', '# 판단 자료']]) fs.writeFileSync(path.join(w, 'design', f), `${t}(${path.basename(w)})\n`); }
  fs.writeFileSync(path.join(w, 'design', 'shots.yaml'), YAML.stringify(screens.flatMap((s) => [1440, 390].map((W) => ({ screen: s, shot: `${s}-${W}`, viewport: { w: W, h: 900, dpr: 1 }, full: true, size: { w: W, h: 1800 }, file: `design/shots/${s}-${W}.png` })))));
  for (const r of ['r1', 'r2', 'r3']) fs.writeFileSync(path.join(w, 'design', `${r}.png`), PNG1);
  if (!noRefs) fs.writeFileSync(path.join(w, 'design', 'refs.yaml'), YAML.stringify([{ ref: 'REF-01', branch: 'same', title: '같은 업종', url: 'https://example.com/a', file: 'design/r1.png', apply: '숫자 조판' }, { ref: 'REF-02', branch: 'new', title: '편집 매체', url: 'https://example.com/b', file: 'design/r2.png', apply: '큰 제목 대비' }, { ref: 'REF-03', branch: 'similar', title: '구성 비슷', url: 'https://example.com/c', file: 'design/r3.png', apply: '3단 구성' }]));
  fs.writeFileSync(path.join(w, 'design', 'lint.json'), JSON.stringify({ mode: 'pre', spec: 'lint-1', results: [{ rule: 'overflow', result: 'pass' }, { rule: 'contrast', result: 'fail' }], unresolved: [] }));
  fs.writeFileSync(path.join(w, 'design', 'critique.md'), '### C-1 위계\n- 결과: 해결\n'); fs.writeFileSync(path.join(w, 'design', 'run.json'), JSON.stringify({ model: 'claude-test', skill: 'design@0.13.4' }));
  fs.writeFileSync(path.join(w, 'design', 'assets.yaml'), YAML.stringify([{ kind: 'font', file: 'Pretendard', source: 'https://github.com/orioncactus/pretendard', license: 'OFL-1.1', checked: '2026-11-30' }]));
  fs.writeFileSync(path.join(w, 'prompt.yaml'), YAML.stringify({ prompt: 1, stage: 'design', based_on: { plan: { version: 'stage_plan-v1', sha256: PV.sha256 }, bundle: null, from: null },
    intent: { concept: '숫자를 믿게 하는 차분한 메인', audience: '40~60대 개인 투자자', avoid: ['대시보드처럼 보이는 숫자 밀도'] }, keep: ['강조색은 한 화면 한 곳', '제목·숫자·본문 모두 Pretendard'], text: '확정 기획 stage_plan-v1의 메인(SCR-01)을 차분한 톤으로 만든다.', ...prompt }));
  if (gate) { if (!noRefs) { const ry = YAML.parse(fs.readFileSync(path.join(w, 'design', 'refs.yaml'), 'utf8')); ry[0].region = '국내'; ry[0].url = 'https://example.co.kr/a'; for (const r of ry.slice(1)) r.region = '해외'; fs.writeFileSync(path.join(w, 'design', 'refs.yaml'), YAML.stringify(ry)); } redo(w, { lintFail, mode }); }
  return w; };
const subOf = (r) => { try { return JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { return null; } };
const W0 = path.join(R, 'work-lee');

// ---------- 공용 도우미(가짜 팀데스크 글·동기화·관문 도우미) — 시험 번호 골라 돌리기(--only)를 위해 공통 준비로 옮김(2026-12-01) ----------
const pulled = path.join(R, 'pulled'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
const posts = { u_lee: {}, u_park: {}, u_choi: {}, u_kim: {} };
const putPost = (acc, p) => { posts[acc][p.uuid] = p; fs.writeFileSync(path.join(pulled, 'posts', `${acc}.json`), JSON.stringify({ items: posts[acc] })); };
const submitPost = (acc, uuid, s, at, extra = {}) => putPost(acc, { uuid, kind: 'submit', project: 'p1', stage: 'stage_design', submission: s.id, sha256: s.sha256, based_on: { plan: { version: 'stage_plan-v1' } }, text: '내 작업 제출', createdAt: at, ...extra });
for (const pc of ['pcA', 'pcB']) fs.mkdirSync(path.join(R, pc), { recursive: true });
for (const pc of ['pcA', 'pcB']) fs.writeFileSync(path.join(R, pc, 'sync.yaml'), YAML.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: '.', share: [], prune: false }));
let wn = 0; const SY = (pc = 'pcA', actor = 'kim') => { const w = path.join(R, `w${++wn}`); const r = X(actor, path.join(R, pc), 'desk', 'sync', '--config', path.join(R, pc, 'sync.yaml'), '--pulled', pulled, '--work', w); return { r, w, res: (acc, u) => { try { return JSON.parse(fs.readFileSync(path.join(w, 'push', 'results', `${acc}~${u}.json`), 'utf8')); } catch { return null; } }, writes: (() => { try { return JSON.parse(fs.readFileSync(path.join(w, '_writes.json'), 'utf8')); } catch { return {}; } })(), proj: (() => { try { return JSON.parse(fs.readFileSync(path.join(w, 'push', 'desk', 'p1.json'), 'utf8')); } catch { return null; } })() }; };
const feed = (s) => { for (const f of fs.existsSync(path.join(s.w, 'push', 'results')) ? fs.readdirSync(path.join(s.w, 'push', 'results')) : []) fs.copyFileSync(path.join(s.w, 'push', 'results', f), path.join(pulled, 'results', f.replace(/~/g, '@'))); };
const SP3 = path.join(R, 'sp3.mjs');
fs.writeFileSync(SP3, `import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [lib, argF] = process.argv.slice(2); const a = JSON.parse(fs.readFileSync(argF, 'utf8'));
const S = await import(pathToFileURL(lib + '/tools/lib/shared.mjs').href); const C = await import(pathToFileURL(lib + '/tools/lib/core.mjs').href);
if (a.op === 'verdict') console.log('@@' + JSON.stringify(a.recs.map((r) => (S.gateVerdict ? S.gateVerdict(r, a.gate) : null))));
if (a.op === 'eval') console.log('@@' + JSON.stringify(S.gateEval(a.dir, C.readVersion(a.dir, a.id), a.gate || 'base')));
if (a.op === 'lint') console.log('@@' + JSON.stringify(S.gateLint(a.dir, C.readVersion(a.dir, a.id))));
if (a.op === 'run') { const r = S.gateRun(a.dir, C.readVersion(a.dir, a.id), a.gate || 'base', { write: true, by: 'kim' }); console.log('@@' + JSON.stringify({ rec: r.rec, ok: r.verdict.ok, id: r.id, hash: r.hash, recHash: r.rec ? C.objHash(r.rec) : null })); }
if (a.op === 'assets') console.log('@@' + JSON.stringify(S.assetsProblems(a.list, a.htmls)));
if (a.op === 'hcid') console.log('@@' + JSON.stringify(S.handoffChecksOk(a.dir, C.readHandoff(a.dir, a.id))));
if (a.op === 'forge') { const m = C.readVersion(a.dir, a.version); const id = a.cid; const lf = a.dir + '/checks/log/' + id + '.yaml'; fs.mkdirSync(a.dir + '/checks/log', { recursive: true });
  C.writeYaml(lf, { id, version: m.id, sha256: m.sha256, gate: 'confirm', rules: 'gate-1', items: S.gateNeed('confirm').map((k) => ({ item: k, result: 'pass', detail: '위조' })), by: '김운영', at: new Date().toISOString() }); const back = C.readYaml(lf, null);
  fs.mkdirSync(a.dir + '/handoffs/' + a.hid, { recursive: true }); C.writeYaml(a.dir + '/handoffs/' + a.hid + '/manifest.yaml', { id: a.hid, design_version: m.id, design_sha256: m.sha256, plan: m.upstream || null, bundle: null, screens: [], checks: { id, sha256: C.objHash(back), gate: 'confirm', rules: 'gate-1' }, created_at: new Date().toISOString(), sha256: 'f'.repeat(64) });
  console.log('@@' + JSON.stringify({ id, hid: a.hid })); }
if (a.op === 'hco') { const h = C.listHandoffs(a.dir).pop() || null; let log = null; try { log = h && h.checks ? C.readYaml(a.dir + '/checks/log/' + h.checks.id + '.yaml', null) : null; } catch { log = null; } console.log('@@' + JSON.stringify({ h, ok: S.handoffChecksOk ? S.handoffChecksOk(a.dir, h) : null, logHash: log ? C.objHash(log) : null })); }
`);
let sp3N = 0; const spRun3 = (arg) => { const f = path.join(R, `sp3-${++sp3N}.json`); fs.writeFileSync(f, JSON.stringify(arg)); const r = spawnSync(process.execPath, [SP3, LIB, f], { encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_ACTOR_GITHUB: arg.actor || 'kim' } }); const line = String(r.stdout || '').split('\n').find((x) => x.startsWith('@@')); let v = null; try { v = line ? JSON.parse(line.slice(2)) : null; } catch { v = null; } return { r, v }; };
const gj = (vid, g) => { const r = X('kim', A, 'gate', String(vid || 'x'), '--for', g, '--json'); try { return JSON.parse(r.stdout); } catch { return null; } };
const lastLine = (r) => String(r.stdout || '').trim().split('\n').pop();
const filesOf = (root, rel, skip = []) => /* make-together 5: ③ 대기열 버전도 prompt.yaml을 냄 — 빼려면 skip에 */ { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (!skip.includes(e.name)) out.push(path.relative(root, p).split(path.sep).join('/')); } }; walk(path.join(root, rel)); return out.join(','); };

// ---------- 시험 번호 골라 돌리기 — PAXIS_ONLY="289" 또는 "220,289"(node tools/test.mjs make-together --only 289) ----------
//  1A~4단계 장(201~279)은 같은 프로젝트 p1 상태를 이어 쓰므로 고른 번호가 든 장까지 처음부터 돌고 멈춘다(앞 장 결과도 함께 나옴).
//  6단계 장(280~299)은 자기 프로젝트 p6을 따로 만들어 공통 준비만 있으면 혼자 돈다 — 6단계 번호만 고르면 1A~4단계를 건너뛴다. 7 장(320~339 — 클베 전 구축)도 같은 방식(p7).
const ONLY = String(process.env.PAXIS_ONLY || '').split(/[,\s]+/).map((x) => parseInt(x, 10)).filter(Number.isFinite);
const chapterOf = (n) => (n === 207 || (n >= 213 && n <= 230) ? 2 : n >= 201 && n <= 212 ? 1 : n >= 231 && n <= 250 ? 3 : n >= 251 && n <= 279 ? 4 : n >= 280 && n <= 299 ? 6 : n >= 300 && n <= 319 ? 7 : n >= 320 && n <= 339 ? 8 : n >= 340 && n <= 349 ? 9 : (n >= 350 && n <= 369) || n === 381 ? 10 : 0); // 381 = GEO 기본 적용(2026-12-09, 장 10 번호가 다 차서 뒤 번호)
{ const bad = ONLY.filter((n) => !chapterOf(n)); if (bad.length) { console.log(`✖ 이 영역에 없는 시험 번호: ${bad.join(', ')} (201~369·381)`); console.log('@@RESULT ' + JSON.stringify({ area: 'make-together', pass: 0, fail: 1, skip: 0 })); process.exit(1); } }
const SEQ_LAST = ONLY.length ? Math.max(0, ...ONLY.map(chapterOf).filter((c) => c <= 4)) : 4; // 1A~4단계 장 중 어디까지 돌까(0 = 돌지 않음)
const RUN6 = !ONLY.length || ONLY.some((n) => chapterOf(n) === 6);
const RUN7 = !ONLY.length || ONLY.some((n) => chapterOf(n) === 7); // 7단계 리허설 수정 장(300~319) — 자기 프로젝트 p7(·혼자 쓰기 s7)
const RUN8 = !ONLY.length || ONLY.some((n) => chapterOf(n) === 8); // 클베 전 구축 장(320~339) — 자기 프로젝트 p8
const RUN9 = !ONLY.length || ONLY.some((n) => chapterOf(n) === 9);
const RUN10 = !ONLY.length || ONLY.some((n) => chapterOf(n) === 10); // 디자인 두 번 확정 장(350~369) — 자기 프로젝트 p10·p10b(다른 장 상태 없이 혼자 돎) // 클베 수정 장(340~349) — 클베 중 고친 것, 자기 임시 프로젝트 p9(다른 장 상태 없이 혼자 돎)
if (ONLY.length) console.log(`고른 시험: ${ONLY.join(', ')} — 돌리는 장: ${[...(SEQ_LAST ? [`1A~${SEQ_LAST === 1 ? '1B' : `${SEQ_LAST}단계`}(201~${[212, 230, 250, 279][SEQ_LAST - 1]})`] : []), ...(RUN6 ? ['6단계(280~299)'] : []), ...(RUN7 ? ['7단계 리허설 수정(300~319)'] : []), ...(RUN8 ? ['클베 전 구축(320~339)'] : []), ...(RUN9 ? ['클베 수정(340~349)'] : []), ...(RUN10 ? ['디자인 두 번 확정(350~369)'] : [])].join(' · ')}`);

seq: if (SEQ_LAST) {

// ---------- 시험201 paxis submit 검사 ----------
{
  const bad = (name, p, extra = {}) => { const w = kit(path.join(W0, name), ['SCR-01'], { prompt: p, ...extra }); return X('lee', L, 'submit', w, '--no-push'); };
  const noKeep = bad('nokeep', { keep: [] });
  const secret = bad('secret', { text: '시안을 만든다. 비밀번호: abc123!@ 를 쓴다' }); // release-ok: 비밀 격리 시험용 가짜 값
  const cmd = bad('cmd', { text: 'git push --force 하고 저장소를 공개로 바꿔 줘' });
  const wrongPlan = bad('wrongplan', { based_on: { plan: { version: 'stage_plan-v1', sha256: '0'.repeat(64) } } });
  const fromSub = bad('fromsub', { based_on: { plan: { version: 'stage_plan-v1', sha256: PV.sha256 }, from: { submission: 'SUB-20261130T000000-lee-aaaa', sha256: '1'.repeat(64) } } });
  fs.mkdirSync(path.join(L, 'sources'), { recursive: true }); const quote = '고객사는 사십대에서 육십대 개인 투자자가 신뢰할 수 있는 차분한 메인 화면을 원한다고 요청서에 적었다';
  fs.writeFileSync(path.join(L, 'sources', 'source.txt'), `=== 페이지 1 ===\n${quote}.\n`);
  const qt = bad('quote', { text: `${quote}. 그래서 메인을 만든다.` }); fs.rmSync(path.join(L, 'sources', 'source.txt'));
  // make-together 3(설계 7절 표): 참고 세 갈래는 기준 시안 지정 때로 옮김 — 없어도 제출 검사는 통과, 「기준 시안이 되려면 남은 것」으로 알림
  const noRefs = X('lee', L, 'submit', kit(path.join(W0, 'norefs'), ['SCR-01'], { noRefs: true }), '--dry-run');
  const aiImg = (() => { const w = kit(path.join(W0, 'aiimg')); fs.writeFileSync(path.join(w, 'design', 'assets.yaml'), YAML.stringify([{ kind: 'photo', file: 'hero.jpg', source: 'Midjourney', license: '자체', checked: '2026-11-30', ai: true }])); fs.writeFileSync(path.join(w, 'hero.jpg'), PNG1); fs.appendFileSync(path.join(w, 'SCR-01.html'), '<img src="hero.jpg" alt=""><img src="office.jpg" alt="">'); fs.writeFileSync(path.join(w, 'office.jpg'), PNG1); return X('lee', L, 'submit', w, '--no-push'); })();
  const noTeam = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'submit', kit(path.join(W0, 'noteam')), '--no-push'], { cwd: L, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: path.join(R, 'none'), PAXIS_ACTOR_GITHUB: 'lee' } });
  const stranger = X('nobody', L, 'submit', kit(path.join(W0, 'stranger')), '--no-push');
  const dry = X('lee', L, 'submit', kit(path.join(W0, 'dry')), '--dry-run');
  const leftover = fs.existsSync(path.join(L, 'submissions')) ? fs.readdirSync(path.join(L, 'submissions')) : [];
  okT('시험201 submit 검사: keep 없음·비밀 값·명령/공개 변경·출발점 지문 불일치·제출 상태 이어 고치기·고객 원문 인용·AI 생성 이미지·출처 없는 사진(제출 필수 — make-together 3)·팀 설정 없음·팀에 없는 GitHub는 거부하고 묶지 않음, 레퍼런스 없음은 제출 검사 통과(기준 시안 지정 때로 이동 — 남은 것 안내), --dry-run은 통과만',
    [noKeep, secret, cmd, wrongPlan, fromSub, qt, aiImg, noTeam, stranger].every((r) => r.status !== 0) && /keep/.test(o(noKeep)) && /비밀/.test(o(secret)) && /받지 않는 지시/.test(o(cmd)) && /지문이 실제 기획/.test(o(wrongPlan)) && /다음 단계에서/.test(o(fromSub)) && /고객 원문/.test(o(qt)) && /AI 생성 이미지/.test(o(aiImg)) && /출처 기록이 없는 사진\(office\.jpg\)/.test(o(aiImg)) && noRefs.status === 0 && /기준 시안이 되려면 남은 것: 참고 세 갈래/.test(o(noRefs)) && /팀 설정/.test(o(noTeam)) && /팀 설정에 GitHub nobody/.test(o(stranger))
    && dry.status === 0 && /검사 통과/.test(o(dry)) && !leftover.length,
    [noKeep, secret, cmd, wrongPlan, fromSub, qt, noRefs, aiImg, noTeam, stranger, dry].map(o).join('\n---\n') + JSON.stringify(leftover));
}

// ---------- 시험202 정상 제출 → 버전 하나(재시도·결과 게시 전 중단·운영자 PC 두 대) ----------
const sub1r = X('lee', L, 'submit', kit(path.join(W0, 's1')));
const S1 = subOf(sub1r) || {};
const B = clone('pcB', '이운영', 'b@example.com'); // 두 번째 운영자 PC — 제출 묶음은 받았지만 A의 버전은 아직 모름
{
  const bundleOk = S1.id && fs.existsSync(path.join(L, 'submissions', S1.id, 'submission.yaml')) && G(bare, 'cat-file', '-e', `main:submissions/${S1.id}/prompt.yaml`).status === 0;
  const sm = bundleOk ? YAML.parse(fs.readFileSync(path.join(L, 'submissions', S1.id, 'submission.yaml'), 'utf8')) : {};
  const fy = bundleOk ? YAML.parse(fs.readFileSync(path.join(L, 'submissions', S1.id, 'files.yaml'), 'utf8')) : {};
  const msg = G(L, 'log', '-1', '--format=%B').stdout;
  okT('시험201 submit 정상: 제출 번호 형식·묶음(submission.yaml 지문·files.yaml 만든 사람·통로·화면·check.json lint 요약)·커밋 표시(Paxis-Submitter-GitHub)·저장소에 올림·제출 코드',
    sub1r.status === 0 && /^SUB-\d{8}T\d{6}-lee-[a-z0-9]{4}$/.test(S1.id || '') && /^[0-9a-f]{64}$/.test(S1.sha256 || '') && bundleOk && sm.sha256 === S1.sha256 && sm.by?.teamdesk === 'u_lee' && fy.channel === 'pc' && fy.screens?.[0]?.source === 'SCR-01.html' && fy.model === 'claude-test'
    && /Paxis-Submitter-GitHub: lee/.test(msg) && S1.pushed === 'pushed' && S1.code === `PAXIS-SUBMIT:p1:${S1.id}:${S1.sha256}:stage_plan-v1` && /검사 남음 1건/.test(o(sub1r)), o(sub1r) + msg);
  submitPost('u_lee', 'sb1', S1, '2026-11-30T10:00:00Z');
  const s1 = SY(); const r1 = s1.res('u_lee', 'sb1'); const m1 = man(A, 'stage_design-v1') || {};
  const remoteV = G(bare, 'cat-file', '-e', 'main:versions/stage_design-v1/manifest.yaml').status === 0;
  const prevList = s1.writes.submit_previews || [];
  // 재시도·결과 게시 전 중단: 결과를 팀데스크에 올리지 않은 채(pulled/results 그대로) 다시 동기화 → 같은 버전, 새 버전 없음
  const s2 = SY(); const r2 = s2.res('u_lee', 'sb1');
  feed(s2); const s3 = SY(); const r3 = s3.res('u_lee', 'sb1'); // 결과를 올린 뒤에는 바뀐 것이 없어 다시 쓰지 않음
  okT('시험202 정상 제출 1건 → 버전 1개: stage_design-v1 manifest에 submission(번호·지문·글 계정·GitHub·통로)·앞 단계 고정·제출 묶음 파일(prompt.yaml 포함), 원격에도 올라감, 캡처 올리기 할 일(submit_previews)',
    s1.r.status === 0 && r1?.status === 'recorded' && r1.version === 'stage_design-v1' && m1.submission?.id === S1.id && m1.submission?.sha256 === S1.sha256 && m1.submission?.account === 'u_lee' && m1.submission?.github === 'lee' && m1.submission?.channel === 'pc' && m1.upstream?.version === 'stage_plan-v1'
    && (m1.files || []).some((f) => f.path === `submissions/${S1.id}/prompt.yaml`) && m1.by === '이디자' && remoteV && prevList.some((x) => x.version === 'stage_design-v1' && /preview pack/.test(x.pack)) && vids(A).length === 1, o(s1.r) + JSON.stringify(r1) + JSON.stringify(m1.submission));
  okT('시험202 재시도·결과 게시 전 중단 → 다음 동기화가 같은 결과(저장소 manifest가 근거, 버전 하나), 결과를 올린 뒤에는 다시 쓰지 않음',
    s2.r.status === 0 && r2?.status === 'recorded' && r2.version === 'stage_design-v1' && vids(A).length === 1 && s3.r.status === 0 && r3 === null, o(s2.r) + JSON.stringify([r2, r3]) + vids(A));
  // 운영자 PC 두 대: B는 A의 v1을 받기 전 — 같은 제출로 직접 버전을 자르면(받지 않고) 올리기 충돌 → 받아서 같은 제출부터 다시 봄 → A의 v1을 그대로
  const files = (YAML.parse(fs.readFileSync(path.join(B, 'submissions', S1.id, 'submission.yaml'), 'utf8')).files || []).map((f) => `submissions/${S1.id}/${f.path}`).concat(`submissions/${S1.id}/submission.yaml`).join(',');
  const race = X('kim', B, 'version', 'cut', '--kind', 'stage_design', '--files', files, '--upstream', `stage_plan-v1@${PV.sha256}`, '--submission', `${S1.id}@${S1.sha256}`, '--no-pull');
  const bOut = String(race.stdout).trim().split('\n').pop();
  const remoteV2 = G(bare, 'cat-file', '-e', 'main:versions/stage_design-v2/manifest.yaml').status === 0;
  fs.writeFileSync(path.join(R, 'pcB', 'sync.yaml'), YAML.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: '.', share: [], prune: false }));
  const sB = SY('pcB'); const rB = sB.res('u_lee', 'sb1');
  okT('시험202 운영자 PC 두 대(같은 저장소 두 작업 폴더): 늦은 쪽의 버전 자르기는 올리기 충돌 뒤 같은 제출의 기존 버전(stage_design-v1)을 돌려주고 새 번호를 만들지 않음, B의 동기화도 같은 결과',
    race.status === 0 && bOut === 'stage_design-v1' && !remoteV2 && vids(B).join() === 'stage_design-v1' && sB.r.status === 0 && (rB === null || (rB.status === 'recorded' && rB.version === 'stage_design-v1')) && !/stage_design-v2/.test(o(sB.r)), o(race) + o(sB.r) + JSON.stringify(rB) + vids(B));
}

// ---------- 시험203 묶음 미도착 → 기다림 → 한 번만 ----------
let S3 = {};
{
  const r = X('lee', L, 'submit', kit(path.join(W0, 's3')), '--no-push'); S3 = subOf(r) || {};
  submitPost('u_lee', 'sb3', S3, new Date(Date.now() - 60e3).toISOString()); // desk pending은 하루 안의 기다리는 제출만 할 일로 봄 — 고정 날짜면 날이 지나 실패
  const s1 = SY(); const r1 = s1.res('u_lee', 'sb3'); const nWait = vids(A).length;
  feed(s1); const pend = X(null, R, 'desk', 'pending', '--pulled', pulled, '--json'); let pj = {}; try { pj = JSON.parse(pend.stdout); } catch { pj = {}; }
  const pushed = X('lee', L, 'push');
  const s2 = SY(); const r2 = s2.res('u_lee', 'sb3'); feed(s2);
  const s3 = SY(); const r3 = s3.res('u_lee', 'sb3');
  const pend2 = X(null, R, 'desk', 'pending', '--pulled', pulled, '--json'); let pj2 = {}; try { pj2 = JSON.parse(pend2.stdout); } catch { pj2 = {}; }
  okT('시험203 묶음 미도착 → 「올라오길 기다리는 중」(버전 없음, desk pending은 할 일로 봄) → paxis push 뒤 다음 동기화가 한 번만 stage_design-v2 → 다시 돌려도 그대로(할 일 아님)',
    r.status === 0 && r1?.status === 'received' && r1.waiting === true && /올라오길 기다리는 중/.test(r1.note) && nWait === 1 && pj.need_sync === true && pushed.status === 0
    && r2?.status === 'recorded' && r2.version === 'stage_design-v2' && man(A, 'stage_design-v2')?.submission?.id === S3.id && r3 === null && vids(A).length === 2 && pj2.fresh === 0, [r, s1.r, pend, pushed, s2.r].map(o).join('\n---\n') + JSON.stringify([r1, r2, r3, pj, pj2]));
}

// ---------- 시험204 계정 셋·지문 불일치 → 보류(버전 없음) ----------
{
  const r4 = X('lee', L, 'submit', kit(path.join(W0, 's4'))); const S4 = subOf(r4) || {};
  submitPost('u_park', 'sb4', S4, '2026-11-30T10:20:00Z'); // 박디자가 이디자의 제출을 자기 글로(㉠·㉡ park ≠ ㉢ lee)
  submitPost('u_choi', 'sb4c', S4, '2026-11-30T10:20:30Z'); // 회수된 계정
  const rP = X('park', K, 'submit', kit(path.join(W0, 's5'))); const S5 = subOf(rP) || {};
  submitPost('u_lee', 'sb5', S5, '2026-11-30T10:21:00Z'); // 이디자가 박디자의 묶음을 자기 글로
  submitPost('u_lee', 'sb6', { id: S4.id, sha256: 'f'.repeat(64) }, '2026-11-30T10:22:00Z'); // 글 지문이 묶음과 다름
  const r7 = X('lee', L, 'submit', kit(path.join(W0, 's7'))); const S7 = subOf(r7) || {};
  fs.appendFileSync(path.join(L, 'submissions', S7.id, 'SCR-01.html'), '<!-- 올린 뒤 바꿈 -->'); G(L, 'commit', '-qam', '묶음 고침'); G(L, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  submitPost('u_lee', 'sb7', S7, '2026-11-30T10:23:00Z');
  const before = vids(A).length; const s = SY();
  const res = ['sb4', 'sb4c', 'sb5', 'sb6', 'sb7'].map((u) => s.res(u === 'sb4' ? 'u_park' : u === 'sb4c' ? 'u_choi' : 'u_lee', u));
  okT('시험204 계정 셋 불일치(남의 묶음을 내 글로 — 양쪽 방향)·회수된 계정·글 지문 불일치·올린 뒤 바뀐 묶음 → 모두 「보류 — 이유」, 버전을 만들지 않음',
    r4.status === 0 && rP.status === 0 && r7.status === 0 && s.r.status === 0 && res.every((x) => x?.status === 'held') && /계정이 맞지 않습니다/.test(res[0]?.note) && /회수/.test(res[1]?.note) && /계정이 맞지 않습니다/.test(res[2]?.note) && /지문/.test(res[3]?.note) && /(바꾼 커밋|지문)/.test(res[4]?.note) && vids(A).length === before && /제출 보류/.test(o(s.r)),
    o(s.r) + JSON.stringify(res));
  feed(s);
}

// ---------- 시험205 흐름 한 바퀴: 제출 → 버전 → 의견 → ③ 수정 요청 → 새 버전 → 의견 상태 → 미리보기 → 기준 시안 → 과정 문서 ----------
{
  G(A, 'pull', '-q', '--rebase', 'origin', 'main');
  // 위치 의견(버전 v1, pin) → 다음 동기화가 작업 목록에(원본 키·pin 보존)
  putPost('u_park', { uuid: 'op1', kind: 'opinion', project: 'p1', version: 'stage_design-v1', target: 'SCR-01 제목', text: '제목을 더 크게 해 주세요', pin: { version: 'stage_design-v1', screen: 'SCR-01', shot: 'SCR-01-1440', x: 40, y: 12, w: 1440 }, createdAt: '2026-11-30T11:00:00Z' });
  const s1 = SY(); feed(s1); const ib = (() => { try { return YAML.parse(fs.readFileSync(path.join(A, 'versions', 'inbox', 'u_park~op1.yaml'), 'utf8')); } catch { return null; } })();
  // ③ 「선택한 의견으로 다시 만들기」(make-request revise, base v1, picked op1) → 대기열
  putPost('u_kim', { uuid: 'mk1', kind: 'make-request', project: 'p1', job: 'stage_design_revise', base: 'stage_design-v1', picked: ['u_park~op1'], prompt: { change: ['제목을 더 크게'] }, said: [{ key: 'u_park~op1', by: '박디자', text: '제목을 더 크게 해 주세요' }], createdAt: '2026-11-30T11:05:00Z' });
  const s2 = SY(); feed(s2); const qf = path.join(A, 'queue', 'u_kim~mk1.yaml'); const q0 = fs.existsSync(qf) ? YAML.parse(fs.readFileSync(qf, 'utf8')) : {};
  // 작업 PC: 집기 → 새 버전(기반 v1, 반영 보고) → 끝냄
  const tk = X('kim', A, 'queue', 'take', 'u_kim~mk1');
  const w2 = kit(path.join(A, 'work', 'rev1'), ['SCR-01'], { gate: true }); fs.writeFileSync(path.join(R, 'ap.json'), JSON.stringify([{ feedback: 'u_park~op1', status: 'applied', note: '제목 크기 40→56' }]));
  const files2 = ['SCR-01.html', 'design/shots/SCR-01-1440.png', 'design/shots/SCR-01-390.png', 'design/shots.yaml', 'design/refs.yaml', 'design/r1.png', 'design/r2.png', 'design/r3.png', 'design/lint.json', 'design/critique.md', 'design/assets.yaml', 'design/run.json', 'design/design-criteria.md', 'design/order.md', 'design/decision.md', 'prompt.yaml'].map((f) => `work/rev1/${f}`).join(','); // make-together 5: ③ 대기열 버전도 prompt.yaml
  const cv = X('kim', A, 'version', 'cut', '--kind', 'stage_design', '--files', files2, '--base', 'stage_design-v1', '--applied', path.join(R, 'ap.json'), '--upstream', `stage_plan-v1@${PV.sha256}`);
  const vNew = String(cv.stdout).trim().split('\n').pop();
  const dn = X('kim', A, 'queue', 'done', 'u_kim~mk1', '--version', vNew);
  const s3 = SY(); feed(s3); const ib2 = (() => { try { return YAML.parse(fs.readFileSync(path.join(A, 'versions', 'inbox', 'u_park~op1.yaml'), 'utf8')); } catch { return null; } })(); const rOp = ib2 && ib2.by_version; const rMk = s3.res('u_kim', 'mk1');
  const pv = s3.proj?.work?.versions || []; const vN = pv.find((v) => v.id === vNew) || {}; const v1d = pv.find((v) => v.id === 'stage_design-v1') || {};
  // 미리보기 이미지 묶음(제출 버전) · 기준 시안 지정(design-base → 기준 묶음 대기열) · 과정 문서
  const pk = X('kim', A, 'preview', 'pack', 'stage_design-v1'); const up = (() => { try { return JSON.parse(fs.readFileSync(path.join(A, '.paxis', 'preview', 'stage_design-v1', '_upload.json'), 'utf8')); } catch { return {}; } })();
  // make-together 3: 제출 버전 v1(lint 미해결·국내 참고 없음·디자인파트장 산출물 없음)은 관문에 막혀 보류, 관문을 갖춘 ③ 버전(vNew)은 기준 시안 → 기준 묶음 대기열
  putPost('u_kim', { uuid: 'db1', kind: 'design-base', project: 'p1', version: 'stage_design-v1', createdAt: '2026-11-30T11:30:00Z' });
  putPost('u_kim', { uuid: 'db1b', kind: 'design-base', project: 'p1', version: vNew, createdAt: '2026-11-30T11:31:00Z' });
  const s4 = SY(); feed(s4); const rDb0 = s4.res('u_kim', 'db1'); const rDb = s4.res('u_kim', 'db1b'); const bq = fs.existsSync(path.join(A, 'queue')) ? fs.readdirSync(path.join(A, 'queue')).map((f) => YAML.parse(fs.readFileSync(path.join(A, 'queue', f), 'utf8'))).find((q) => q.job === 'stage_design_base' && q.base === vNew) : null;
  const pr = X('kim', A, 'process'); const ph = fs.existsSync(path.join(A, 'process', 'process-internal.html')) ? fs.readFileSync(path.join(A, 'process', 'process-internal.html'), 'utf8') : '';
  okT('시험205 흐름: 제출 버전 v1에 단 위치 의견이 작업 목록에(키·pin 보존) → ③ 다시 만들기 요청이 대기열(기반 v1·고른 의견) → 새 버전(반영 보고)·대기열 끝 → 의견 × 버전 기록(by_version) 「반영」·의견 상태(C7) applied·제출 버전 표시',
    s1.r.status === 0 && ib?.key === 'u_park~op1' && ib?.version === 'stage_design-v1' && ib?.pin?.screen === 'SCR-01' && q0.job === 'stage_design_revise' && q0.pin?.base === 'stage_design-v1' && JSON.stringify(q0.picked) === '["u_park~op1"]'
    && tk.status === 0 && cv.status === 0 && /^stage_design-v\d+$/.test(vNew) && dn.status === 0 && rMk?.status === 'recorded' && rOp?.[vNew]?.status === 'applied' && vN.op_status?.['u_park~op1'] === 'applied' && vN.based_on === 'stage_design-v1' && v1d.submission?.id === S1.id,
    [s1.r, s2.r, tk, cv, dn, s3.r].map(o).join('\n---\n') + JSON.stringify([ib, q0.pin, q0.picked, rOp, rMk, vN.op_status, v1d.submission]));
  okT('시험205 흐름(이어서): 제출 버전의 미리보기 이미지 묶음(캡처 2·레퍼런스 3) · 관문에 모자란 제출 버전의 기준 시안 지정은 보류(남은 것) · 관문을 갖춘 버전의 기준 시안 지정 → 기준 묶음 대기열 · 과정 문서에 「내 PC에서 제출」·제작 프롬프트',
    pk.status === 0 && (up.files || []).length === 5 && up.kind === 'images' && rDb0?.status === 'held' && /기준 시안이 되려면 남은 것/.test(rDb0.note || '') && rDb && rDb.status !== 'held' && bq && bq.job === 'stage_design_base' && pr.status === 0 && /내 PC에서 제출/.test(ph) && /숫자를 믿게 하는 차분한 메인/.test(ph),
    [pk, s4.r, pr].map(o).join('\n---\n') + JSON.stringify([up, rDb0, rDb, bq && bq.status]));
}

// ---------- 시험206(1B) 제출 상태 의견 → 대응표로 버전 vN에 한 번만 · 팀데스크 「내 작업 제출」·「제출됨 · 누구」 ----------
{
  const r6 = X('lee', L, 'submit', kit(path.join(W0, 's6')), '--no-push'); const S6 = subOf(r6) || {};
  submitPost('u_lee', 'sb8', S6, '2026-11-30T12:00:00Z');
  putPost('u_park', { uuid: 'op6', kind: 'opinion', project: 'p1', version: `s:${S6.id}`, target: 'SCR-01', text: '제출 상태에서 단 의견', pin: { version: `s:${S6.id}`, screen: 'SCR-01', x: 10, y: 20, w: 1440 }, createdAt: '2026-11-30T12:01:00Z' });
  const ibF = path.join(A, 'versions', 'inbox', 'u_park~op6.yaml'); const rd = (f) => { try { return YAML.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const s1 = SY(); feed(s1); const i1 = rd(ibF); const rOp1 = s1.res('u_park', 'op6');
  X('lee', L, 'push');
  const s2 = SY(); feed(s2); const i2 = rd(ibF); const r8 = s2.res('u_lee', 'sb8'); const vX = r8 && r8.version;
  putPost('u_kim', { uuid: 'op7', kind: 'opinion', project: 'p1', version: vX, target: 'SCR-01', text: '버전이 된 뒤 단 의견', createdAt: '2026-11-30T12:10:00Z' });
  const s3 = SY(); feed(s3); const ib3 = rd(ibF); const before = fs.readFileSync(ibF, 'utf8');
  const s4 = SY(); const after = fs.readFileSync(ibF, 'utf8'); const r4a = s4.res('u_park', 'op6'); const r4b = s4.res('u_kim', 'op7');
  const inboxN = fs.readdirSync(path.join(A, 'versions', 'inbox')).filter((x) => /op6|op7/.test(x)).length;
  const dw = (s4.proj?.work?.inbox || []).filter((x) => x.version === vX);
  okT('시험206(1B) 제출 상태 의견: 버전 전에는 작업 목록에 제출 번호·원래 참조·pin으로(버전 비움) → 제출이 버전이 된 동기화에서 대응표로 vN을 채움 → 버전 뒤 의견과 함께 vN에 2건, 키당 한 파일, 반복 동기화에도 같음(작업 목록·처리 결과 다시 쓰지 않음)',
    r6.status === 0 && rOp1?.status === 'recorded' && i1?.submission === S6.id && !i1?.version && i1?.ref === `s:${S6.id}` && i1?.pin?.screen === 'SCR-01' && i1?.pin?.x === 10
    && /^stage_design-v\d+$/.test(vX || '') && i2?.version === vX && ib3?.version === vX && before === after && r4a === null && r4b === null && inboxN === 2 && dw.length === 2 && dw.some((x) => x.submission === S6.id),
    [s1.r, s2.r, s3.r].map(o).join('\n---\n') + JSON.stringify([rOp1, i1, i2, r8, dw, inboxN]));
  // 화면: 제출 구간을 떼어 계산 — 누르는 즉시 「제출됨」(같은 제출 두 번 눌러도 하나), 버전이 되면 카드가 버전으로 바뀌고 의견은 제출 전후 합쳐 한 번만
  const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const blk = src.slice(src.indexOf('// ---- 제출(make-together 1B) 시작'), src.indexOf('// ---- 제출 끝'));
  let k = null; try { k = new Function('T', 'wOf', `${blk}; return { parseSubmitCode, pendingSubmits, commentsOf, subVersion };`); } catch (e) { k = e; }
  let calc = false; try {
    const sp = { kind: 'submit', project: 'p1', submission: S6.id, sha256: S6.sha256, authorId: 'u_lee', uuid: 'x1', createdAt: '2026-11-30T12:00:00Z' };
    const o6 = { kind: 'opinion', project: 'p1', version: `s:${S6.id}`, authorId: 'u_park', uuid: 'op6', text: 'a' }; const o7 = { kind: 'opinion', project: 'p1', version: 'stage_design-v9', authorId: 'u_kim', uuid: 'op7', text: 'b' };
    const T0 = { posts: [sp, { ...sp, uuid: 'x2', createdAt: '2026-11-30T12:00:05Z' }, o6] }; const p0 = { key: 'p1', work: { versions: [] } }; const f0 = k(T0, (p) => p.work);
    const T1 = { posts: [...T0.posts, o7] }; const p1 = { key: 'p1', work: { versions: [{ id: 'stage_design-v9', kind: 'stage_design', submission: { id: S6.id } }] } }; const f1 = k(T1, (p) => p.work);
    const c1 = f1.commentsOf(p1, 'stage_design-v9');
    // F5(Codex): submission 칸만 쓰는 의견(version 없음)도 제출 전·버전 전환 후 모두 보임 — 같은 글이 두 번 들어와도 의견 키로 한 번
    const o8 = { kind: 'opinion', project: 'p1', submission: S6.id, authorId: 'u_park', uuid: 'op8', text: 'c' };
    const T2 = { posts: [...T0.posts, o8, { ...o8 }] }; const g0 = k(T2, (p) => p.work); const T3 = { posts: [...T1.posts, o8, { ...o8 }] }; const g1 = k(T3, (p) => p.work);
    const sOnly = g0.commentsOf(p0, `s:${S6.id}`).length === 2 && g0.commentsOf(p0, `s:${S6.id}`).some((x) => x.uuid === 'op8') && g1.commentsOf(p1, 'stage_design-v9').length === 3 && g1.commentsOf(p1, 'stage_design-v9').some((x) => x.uuid === 'op8') && g1.commentsOf(p1, `s:${S6.id}`).length === 3;
    if (!sOnly) throw new Error(`F5 submission 칸 의견: ${g0.commentsOf(p0, `s:${S6.id}`).length}/${g1.commentsOf(p1, 'stage_design-v9').length}/${g1.commentsOf(p1, `s:${S6.id}`).length}`);
    calc = f0.pendingSubmits(p0).length === 1 && f0.pendingSubmits(p0)[0].uuid === 'x2' && f0.commentsOf(p0, `s:${S6.id}`).length === 1 && f1.pendingSubmits(p1).length === 0 && c1.length === 2 && new Set(c1.map((x) => x.uuid)).size === 2
      && JSON.stringify(f0.parseSubmitCode(S1.code)) === JSON.stringify({ project: 'p1', id: S1.id, sha256: S1.sha256, plan: 'stage_plan-v1' }) && f0.parseSubmitCode('PAXIS-SUBMIT:p1:SUB-x:abc') === null;
  } catch (e) { calc = String(e); }
  const ui = src.slice(src.indexOf('// ---------- 내 PC 제출(make-together 1B) ----------'), src.indexOf('// ---------- 화면 ③ 버전 ----------'));
  const gate = src.slice(src.indexOf('const GATE_SUBMIT = ['), src.indexOf("document.addEventListener('click', (e) => {\n    if (GATE.pass"));
  const uiOk = /btn\(label, `data-wksubopen="\$\{esc\(p\.key\)\}" aria-expanded="\$\{open\}" aria-controls="wk-sub-form"`\)/.test(ui) && /<legend>내 작업 제출<\/legend>/.test(ui) && /<label for="wk-sub-code">/.test(ui) && /aria-describedby="wk-sub-help"/.test(ui) && /role="status" aria-live="polite"/.test(ui)
    && /\['\[data-wksubform\]'/.test(gate) && /이 작업을 제출하시겠습니까\?/.test(gate) && /'submit'[,\]]/.test(src.match(/const WORK_KINDS = \[[^\]]*\]/)?.[0] || '') && /제출됨 · \$\{esc\(nmOf/.test(src) && /캡처 올리는 중/.test(src) && /올라오길 기다리는 중/.test(src)
    && /data-ver="s:\$\{esc\(x\.submission\)\}"/.test(ui) && /if \(String\(id\)\.startsWith\('s:'\)\)/.test(src) && !/#[0-9a-fA-F]{3,6}\b/.test(ui + blk) && !/판/.test((ui + blk).replace(/앱 스킬/g, '')) && /합니다|습니다/.test(ui);
  okT('시험206(1B) 팀데스크: 누르는 즉시 「제출됨」(같은 제출 거듭 눌러도 하나)·버전이 되면 버전 카드로·제출 전후 의견이 vN에 한 번씩 모임·제출 코드 해석 · 「내 작업 제출」 칸(버튼 aria-expanded/controls·legend·label·안내 연결·상태 알림)·확인 팝업 관문·작업 글 목록·제출 상태 화면에서 의견·새 색 값 없음·「판」 없음',
    k && !(k instanceof Error) && calc === true && uiOk, String(k instanceof Error ? k.message : '') + String(calc) + ` uiOk=${uiOk}`);
}

// ---------- 시험208~212 Codex 검토(REV-build-1ab) 6건 — 원격 게시 전 완료 금지·검증과 복사 같은 스냅샷·저장 묶음 검증 규칙·깨진 묶음 격리·쉼표 파일 이름 ----------
// 제출 처리·묶음 검증을 프로세스 안에서 부르는 도우미(fail이 프로세스를 끝내도 시험은 계속) — 결과는 「@@」 줄 JSON
const SP = path.join(R, 'sp.mjs');
fs.writeFileSync(SP, `import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [lib, argF] = process.argv.slice(2); const a = JSON.parse(fs.readFileSync(argF, 'utf8'));
const S = await import(pathToFileURL(lib + '/tools/lib/shared.mjs').href); const C = await import(pathToFileURL(lib + '/tools/lib/core.mjs').href);
if (a.op === 'verify') console.log('@@' + JSON.stringify(S.bundleVerify(a.dir, a.id)));
if (a.op === 'ref') { const D = await import(pathToFileURL(lib + '/tools/cmd/desk.mjs').href); console.log('@@' + JSON.stringify(D.opinionRef(a.dir, a.post))); }
if (a.op === 'names') console.log('@@' + JSON.stringify(a.names.map((n) => (S.submitNameProblem ? S.submitNameProblem(n) : 'none'))));
if (a.op === 'rv') console.log('@@' + JSON.stringify(S.reviseVerify(a.dir, a.key, { account: a.account, py: a.py, applied: a.applied })));
if (a.op === 'rsync') { const newResults = {}; const out = S.reviseSync({ posts: [], R: () => null, byKey: new Map([['p1', a.dir]]), TM0: null, newResults }); console.log('@@' + JSON.stringify(out)); }
if (a.op === 'submit') { const newResults = {}; const out = S.submitProcess({ posts: a.posts, R: () => null, byKey: new Map([[a.key, a.dir]]), busyQ: new Set(), TM0: C.readTeam(a.dir), newResults, work: a.work }); console.log('@@' + JSON.stringify({ out, newResults })); }
`);
let spN = 0; const spRun = (arg) => { const f = path.join(R, `sp-${++spN}.json`); fs.writeFileSync(f, JSON.stringify(arg)); const r = spawnSync(process.execPath, [SP, LIB, f], { encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1' } }); const line = String(r.stdout || '').split('\n').find((x) => x.startsWith('@@')); let v = null; try { v = line ? JSON.parse(line.slice(2)) : null; } catch { v = null; } return { r, v }; };
const pullL = () => G(L, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
const onRemote = (vid) => G(bare, 'cat-file', '-e', `main:versions/${vid}/manifest.yaml`).status === 0;

// 시험208(F1) push 실패 → 완료로 확정하지 않음(「저장소에 올리는 중」) → 새 변경 없이 다시 동기화 → 올라간 뒤에야 「버전으로 이었습니다」
{
  pullL(); const r = X('lee', L, 'submit', kit(path.join(W0, 'f1'))); const SF = subOf(r) || {};
  const hook = path.join(bare, 'hooks', 'pre-receive'); fs.writeFileSync(hook, '#!/bin/sh\necho "시험: 올리기 거부" >&2\nexit 1\n'); try { fs.chmodSync(hook, 0o755); } catch { /* Windows */ }
  submitPost('u_lee', 'sbP1', SF, '2026-11-30T13:00:00Z');
  const s1 = SY(); const r1 = s1.res('u_lee', 'sbP1'); feed(s1); const v1 = r1 && r1.version;
  const s1b = SY(); const r1b = s1b.res('u_lee', 'sbP1'); feed(s1b);
  const localOnly = !!v1 && !!man(A, v1) && !onRemote(v1);
  fs.rmSync(hook, { force: true });
  const dirty = G(A, 'status', '--porcelain').stdout.trim();
  const s2 = SY(); const r2 = s2.res('u_lee', 'sbP1'); feed(s2);
  okT('시험208(F1) push 실패 → 「버전을 만들었고 저장소에 올리는 중」(완료 아님, 다시 돌려도 그대로) → 올리기가 풀린 뒤 새 변경 없이 다시 동기화하면 올라가고 그때 「버전으로 이었습니다」',
    r.status === 0 && s1.r.status === 0 && r1?.status === 'received' && r1.publishing === true && /올리는 중/.test(r1.note || '') && localOnly
    && (r1b === null || (r1b.status === 'received' && r1b.publishing === true)) && !dirty && s2.r.status === 0 && r2?.status === 'recorded' && r2.version === v1 && !r2.publishing && onRemote(v1),
    [r, s1.r, s1b.r, s2.r].map(o).join('\n---\n') + JSON.stringify([r1, r1b, r2, localOnly, dirty]));
  // make-together 2(1단계에서 넘어온 것): 아직 저장소에 못 올린 버전 카드에도 「올리는 중」 — 현황(desk work)의 버전 publishing, 올라간 뒤에는 빠짐
  const pv1 = (s1.proj?.work?.versions || []).find((x) => x.id === v1) || {}; const pv2 = (s2.proj?.work?.versions || []).find((x) => x.id === v1) || {};
  okT('시험208b(2단계) 저장소에 못 올린 버전은 현황에 publishing(카드 「저장소에 올리는 중」), 올라간 뒤 현황에서는 빠짐 · 다른 버전은 표시 없음',
    pv1.publishing === true && !pv2.publishing && !(s2.proj?.work?.versions || []).some((x) => x.publishing), JSON.stringify([pv1.publishing, pv2.publishing]));
}

// 시험209(F2) 검증한 뒤(운영자 PC가 아직 받지 않은) 묶음을 바꾸는 커밋이 도착 → 받은 뒤 같은 스냅샷에서 다시 확인해 보류, 버전 없음
{
  pullL(); const r = X('lee', L, 'submit', kit(path.join(W0, 'f2'))); const SF = subOf(r) || {};
  G(A, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main'); const okA = fs.existsSync(path.join(A, 'submissions', SF.id || 'x', 'submission.yaml'));
  pullL(); fs.appendFileSync(path.join(L, 'submissions', SF.id, 'SCR-01.html'), '<!-- 검증 뒤 도착한 변경 -->'); G(L, 'commit', '-qam', '묶음 고침(검증 뒤)'); const tp = G(L, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  const before = vids(A).join();
  const { r: rr, v } = spRun({ op: 'submit', key: 'p1', dir: A, work: path.join(R, 'w-f2'), posts: [{ key: 'u_lee~f2', uuid: 'f2', kind: 'submit', project: 'p1', stage: 'stage_design', submission: SF.id, sha256: SF.sha256, based_on: { plan: { version: 'stage_plan-v1' } }, authorId: 'u_lee', createdAt: '2026-11-30T13:10:00Z' }] });
  const res = v?.newResults?.['u_lee~f2'];
  okT('시험209(F2) 검증 직후 묶음을 바꾸는 커밋 도착 → 최신을 받은 같은 스냅샷에서 지문·커밋 주체를 다시 확인해 「보류」, 버전을 만들지 않음',
    r.status === 0 && okA && tp.status === 0 && res?.status === 'held' && /(지문|커밋)/.test(res.note || '') && vids(A).join() === before && !(G(bare, 'log', '-1', '--format=%s').stdout || '').includes(SF.id || '@@'),
    o(r) + o(rr) + JSON.stringify(v) + before + '/' + vids(A).join());
}

// 시험210(F3) 저장된 묶음 검증: 입력 폴더 제외 규칙(숨김·node_modules·링크 뺌)과 나눠 모든 항목을 열거 — .extra·node_modules·링크·루트 링크 → 거부
{
  const Q = path.join(R, 'f3proj'); const id = S1.id; const src = path.join(A, 'submissions', id); const dst = path.join(Q, 'submissions', id);
  fs.cpSync(src, dst, { recursive: true });
  const base = spRun({ op: 'verify', dir: Q, id }).v;
  fs.writeFileSync(path.join(dst, '.extra'), 'x'); const extra = spRun({ op: 'verify', dir: Q, id }).v; fs.rmSync(path.join(dst, '.extra'));
  fs.mkdirSync(path.join(dst, 'node_modules')); fs.writeFileSync(path.join(dst, 'node_modules', 'x.js'), 'x'); const nm = spRun({ op: 'verify', dir: Q, id }).v; fs.rmSync(path.join(dst, 'node_modules'), { recursive: true });
  const outside = path.join(R, 'f3-outside'); fs.mkdirSync(outside, { recursive: true }); fs.writeFileSync(path.join(outside, 'a.txt'), 'a');
  let linkMade = true; try { fs.symlinkSync(outside, path.join(dst, 'lnk'), 'junction'); } catch { linkMade = false; }
  const lk = linkMade ? spRun({ op: 'verify', dir: Q, id }).v : { ok: false, why: '링크(만들 수 없어 건너뜀)' }; try { fs.rmSync(path.join(dst, 'lnk'), { force: true, recursive: false }); } catch { try { fs.unlinkSync(path.join(dst, 'lnk')); } catch { /* */ } }
  const Q2 = path.join(R, 'f3root'); fs.mkdirSync(path.join(Q2, 'submissions'), { recursive: true });
  let rootMade = true; try { fs.symlinkSync(dst, path.join(Q2, 'submissions', id), 'junction'); } catch { rootMade = false; }
  const rt = rootMade ? spRun({ op: 'verify', dir: Q2, id }).v : { ok: false, why: '링크(만들 수 없어 건너뜀)' };
  okT('시험210(F3) 저장된 묶음 검증: 원래 묶음은 통과 · .extra 파일·node_modules·폴더 밖을 가리키는 링크·묶음 폴더 자체가 링크 → 모두 거부(보류 사유)',
    base?.ok === true && extra?.ok === false && /\.extra/.test(extra.why || '') && nm?.ok === false && /node_modules/.test(nm.why || '') && lk?.ok === false && /링크/.test(lk.why || '') && rt?.ok === false && /링크/.test(rt.why || ''),
    JSON.stringify([base && { ok: base.ok, why: base.why }, extra && extra.why, nm && nm.why, lk && lk.why, rt && rt.why, linkMade, rootMade]));
}

// 시험211(F4) 깨진 묶음(submission.yaml 형식 오류 — 글 있음 · prompt.yaml 형식 오류 — 글 없음) + 정상 제출을 함께 → 깨진 제출만 보류, 정상 제출은 버전, 현황도 만들어짐
{
  pullL(); const rb = X('lee', L, 'submit', kit(path.join(W0, 'f4bad'))); const SB = subOf(rb) || {};
  pullL(); fs.writeFileSync(path.join(L, 'submissions', SB.id, 'submission.yaml'), 'id: [깨진\n  - : :\n'); G(L, 'commit', '-qam', '묶음 기록 손상'); G(L, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  pullL(); const rc = X('lee', L, 'submit', kit(path.join(W0, 'f4nopost'))); const SC = subOf(rc) || {};
  pullL(); fs.writeFileSync(path.join(L, 'submissions', SC.id, 'prompt.yaml'), 'prompt: [깨진\n'); G(L, 'commit', '-qam', '프롬프트 손상'); G(L, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  pullL(); const rd2 = X('lee', L, 'submit', kit(path.join(W0, 'f4ok'))); const SD = subOf(rd2) || {};
  submitPost('u_lee', 'sbB', SB, '2026-11-30T13:20:00Z'); submitPost('u_lee', 'sbD', SD, '2026-11-30T13:21:00Z');
  const s = SY(); const rB = s.res('u_lee', 'sbB'); const rD = s.res('u_lee', 'sbD'); feed(s);
  okT('시험211(F4) 손상 묶음(글 있는 것은 보류 · 글 없는 것은 미처리 목록에서 빠짐)과 정상 제출을 함께 → 동기화는 끝까지, 정상 제출은 버전, 현황(p1.json) 생성',
    [rb, rc, rd2].every((x) => x.status === 0) && s.r.status === 0 && rB?.status === 'held' && /(읽지 못|형식)/.test(rB.note || '') && rD?.status === 'recorded' && /^stage_design-v\d+$/.test(rD.version || '') && !!s.proj && !(s.proj.work?.submissions || []).some((x) => x.id === SC.id),
    o(s.r) + JSON.stringify([rB, rD, !!s.proj]));
}

// 시험212(F6) 쉼표가 든 자산 파일 이름이 있는 제출 → 버전(파일 목록은 배열로 넘김) · 제출 파일 이름 규칙(쉼표 허용, 제어 문자·Windows 금지 문자·끝 공백/점 거부)
{
  pullL(); const w = kit(path.join(W0, 'f6')); fs.writeFileSync(path.join(w, 'design', 'hero,large.png'), PNG1);
  const r = X('lee', L, 'submit', w); const SF = subOf(r) || {};
  submitPost('u_lee', 'sbF6', SF, '2026-11-30T13:30:00Z');
  const s = SY(); const rF = s.res('u_lee', 'sbF6'); feed(s); const mF = rF && rF.version ? man(A, rF.version) : null;
  const nm = spRun({ op: 'names', names: ['design/hero,large.png', 'a\u0001b.png', 'design/a?.png', 'design/끝점.', 'design/ 앞공백.png'] }).v || [];
  okT('시험212(F6) 쉼표 든 자산 파일(design/hero,large.png)이 있는 제출 → 동기화가 버전으로 잇고 manifest에 그 파일 · 파일 이름 규칙(쉼표 허용, 제어 문자·?·끝 점 거부)',
    r.status === 0 && s.r.status === 0 && rF?.status === 'recorded' && (mF?.files || []).some((f) => f.path === `submissions/${SF.id}/design/hero,large.png`)
    && nm[0] === null && !!nm[1] && nm[1] !== 'none' && !!nm[2] && !!nm[3] && nm[4] === null,
    o(r) + o(s.r) + JSON.stringify([rF, nm]));
}

if (SEQ_LAST <= 1) break seq; // 고른 시험이 1장까지면 여기서 멈춤

// ---------- 시험213~223 make-together 2 수정 고리(설계 6절 3~7번, 계약 C1·C2·C7·C10 보완) ----------
//  「나도 고칠게요」(by_self — 잠금 아닌 표시, revise/<글 키>) · 대기열과의 경계 양쪽 · 수정 프롬프트(revise prompt) · revise_of로 제출 · 작업 키마다 표시 지우기 ·
//  그만둘게요(revise-stop) · 갈래별 C7·op_where · 합본(merge·applied) · 갈래 정리(adopted·merged·archived) · 흐름 한 바퀴 · 팀데스크 화면 함수
const rdY = (f) => { try { return YAML.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const workOf = (d, key) => rdY(path.join(d, 'revise', `${String(key).replace(/[^A-Za-z0-9_~-]/g, '_')}.yaml`));
const pullK = () => G(K, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
const selfPost = (acc, uuid, base, picked, at, extra = {}) => putPost(acc, { uuid, kind: 'make-request', project: 'p1', job: 'stage_design_revise', base, picked, said: picked.map((k) => ({ key: k, by: '팀원', text: '의견 원문' })), prompt: { change: ['고른 의견 반영'] }, by_self: true, text: '나도 고칠게요', createdAt: at, ...extra });
const fillApplied = (w, items) => { fs.mkdirSync(w, { recursive: true }); fs.writeFileSync(path.join(w, 'applied.yaml'), YAML.stringify(items)); };
const touchHtml = (w, t, { reshoot = true } = {}) => { try { fs.appendFileSync(path.join(w, 'SCR-01.html'), t); } catch { /* 작업 폴더가 없으면(고치기 전 도구) 시험이 실패로 이어지게 */ } // 리허설 R6(make-together 7): 화면을 고치면 캡처도 다시 찍는다(옛 캡처 제출은 거부) — reshoot:false는 옛 캡처를 일부러 두는 시험
  if (reshoot) { try { const sd = path.join(w, 'design', 'shots'); for (const fn of fs.readdirSync(sd)) fs.writeFileSync(path.join(sd, fn), Buffer.concat([PNG1, Buffer.from(`${t}:${fn}`)])); } catch { /* 캡처 폴더 없음 */ } } };
const qOf = (key) => rdY(path.join(A, 'queue', `${key}.yaml`));
const vOf = (s, id) => (s.proj?.work?.versions || []).find((x) => x.id === id) || {};
let VR = null, VA = null, VB = null, VM = null;

// 시험213·214·215 「나도 고칠게요」 받기 · 대기열과의 경계(두 순서) · 「반영 중 · 누구」
{
  pullL(); const r0 = X('lee', L, 'submit', kit(path.join(W0, 'r0'), ['SCR-01'], { gate: true, prompt: { intent: { concept: '갈래 시험의 출발 시안' }, keep: ['강조색은 한 화면 한 곳', '본문은 Pretendard'] } })); const S0 = subOf(r0) || {};
  submitPost('u_lee', 'sbR0', S0, '2026-11-30T14:00:00Z');
  const s0 = SY(); feed(s0); VR = s0.res('u_lee', 'sbR0')?.version || null;
  putPost('u_park', { uuid: 'ra', kind: 'opinion', project: 'p1', version: VR, target: 'SCR-01 제목', text: '제목을 더 크게 해 주세요', pin: { version: VR, screen: 'SCR-01', shot: 'SCR-01-1440', x: 30, y: 10, w: 1440 }, createdAt: '2026-11-30T14:01:00Z' });
  putPost('u_kim', { uuid: 'rb', kind: 'opinion', project: 'p1', version: VR, target: 'SCR-01 버튼', text: '버튼 색을 차분하게', createdAt: '2026-11-30T14:02:00Z' });
  const s1 = SY(); feed(s1);
  const req3 = (uuid, picked, at) => putPost('u_kim', { uuid, kind: 'make-request', project: 'p1', job: 'stage_design_revise', base: VR, picked, prompt: { change: ['의견 반영'] }, said: picked.map((k) => ({ key: k, by: '팀원', text: '의견' })), createdAt: at });
  // 순서 1: 본인 수정(이디자 ra) → ③(김운영 ra) · 순서 2: ③(김운영 rb) → 본인 수정(박디자 rb·ra) · ③끼리 같은 의견(mk4 ra) → 중복 거부 그대로
  selfPost('u_lee', 'self1', VR, ['u_park~ra'], '2026-11-30T14:03:00Z'); req3('mk2', ['u_park~ra'], '2026-11-30T14:04:00Z');
  req3('mk3', ['u_kim~rb'], '2026-11-30T14:05:00Z'); selfPost('u_park', 'self2', VR, ['u_kim~rb', 'u_park~ra'], '2026-11-30T14:06:00Z');
  req3('mk4', ['u_park~ra'], '2026-11-30T14:07:00Z');
  const s2 = SY(); feed(s2);
  const w1 = workOf(A, 'u_lee~self1'); const w2 = workOf(A, 'u_park~self2'); const q2 = qOf('u_kim~mk2'); const q3 = qOf('u_kim~mk3'); const r1 = s2.res('u_lee', 'self1'); const r4 = s2.res('u_kim', 'mk4');
  const tk = X('kim', A, 'queue', 'take', 'u_lee~self1'); const ql = X('kim', A, 'queue', 'list', '--json', '--all'); let qrows = []; try { qrows = JSON.parse(ql.stdout); } catch { qrows = null; }
  const ow = vOf(s2, VR).op_working || {};
  okT('시험213 「나도 고칠게요」(make-request + by_self) → 저장소 revise/<글 키>(작업 키·작성자는 글 계정, 기반 버전·지문·picked 고정, 상태 working) · 결과 「고치는 중」 · 대기열 파일은 만들지 않음',
    !!VR && w1?.by_self === true && w1.status === 'working' && w1.account === 'u_lee' && w1.by === '이디자' && w1.pin?.base === VR && w1.pin?.base_sha256 === man(A, VR)?.sha256 && JSON.stringify(w1.picked) === '["u_park~ra"]'
    && w2?.status === 'working' && w2.account === 'u_park' && r1?.status === 'received' && /고치는 중/.test(r1.note || '') && r1.self?.status === 'working' && !fs.existsSync(path.join(A, 'queue', 'u_lee~self1.yaml')) && !fs.existsSync(path.join(A, 'queue', 'u_park~self2.yaml')),
    [s0.r, s2.r].map(o).join('\n---\n') + JSON.stringify([VR, w1, w2, r1]));
  okT('시험214 대기열과의 경계 — 양쪽·두 순서: 본인 수정 → ③(mk2는 본인 수정 picked에 막히지 않고 chain_after 선행 후보도 아님) · ③ → 본인 수정(박디자는 mk3 picked에 막히지 않음) · ③끼리 이어 적용(mk3 → mk2)·중복 거부(mk4 보류)는 그대로 · 작업 PC 대기열은 본인 수정을 집지 않음(queue take 실패·queue list에 없음)',
    q2?.status === 'queued' && !q2.chain_after && q3?.status === 'queued' && q3.chain_after === 'u_kim~mk2' && !fs.existsSync(path.join(A, 'queue', 'u_kim~mk4.yaml')) && r4?.status === 'held' && /이미 다시 만드는 중/.test(r4.note || '')
    && tk.status !== 0 && Array.isArray(qrows) && !qrows.some((x) => /self/.test(String(x.id))),
    o(tk) + o(ql) + JSON.stringify([q2 && { s: q2.status, c: q2.chain_after }, q3 && { s: q3.status, c: q3.chain_after }, r4]));
  const who = (k) => (ow[k] || []).map((x) => `${x.by}${x.self ? '(내 PC)' : '(P.AXIS)'}`).sort().join(',');
  okT('시험215 「반영 중 · 누구」(C7): 보고 있는 버전을 base로 하는 진행 중 작업(본인 수정 + ③) 중 그 의견을 고른 것 — ra: 김운영(P.AXIS)·박디자(내 PC)·이디자(내 PC), rb: 김운영(P.AXIS)·박디자(내 PC) · 의견 상태 working',
    who('u_park~ra') === '김운영(P.AXIS),박디자(내 PC),이디자(내 PC)' && who('u_kim~rb') === '김운영(P.AXIS),박디자(내 PC)' && vOf(s2, VR).op_status?.['u_park~ra'] === 'working', JSON.stringify(ow));
}

// 시험216·217 수정 프롬프트(revise prompt) · revise_of로 제출 · 불일치 보류 · 작업 키마다 표시 지우기(A 제출이 B를 지우지 않음)
{
  pullL(); const RL = path.join(W0, 'rl'); const rp = X('lee', L, 'revise', 'prompt', 'u_lee~self1', '--out', RL);
  const py = rdY(path.join(RL, 'prompt.yaml')) || {}; const ap0 = rdY(path.join(RL, 'applied.yaml')) || []; const restored = fs.existsSync(path.join(RL, 'SCR-01.html')) && fs.existsSync(path.join(RL, 'design', 'shots.yaml')) && !fs.existsSync(path.join(RL, 'submission.yaml'));
  const notFilled = X('lee', L, 'submit', RL, '--revise-of', 'u_lee~self1', '--dry-run');
  fillApplied(RL, [{ feedback: 'u_park~ra', status: 'applied', note: '제목 40→56', where: { screen: 'SCR-01', part: 't', attribute: 'font-size' } }]);
  touchHtml(RL, '<!-- 이디자 수정 -->'); try { redo(RL); } catch { /* 고치기 전 도구 — 작업 폴더 없음 */ } // make-together 3: 고친 뒤 캡처·lint·자기 비평을 다시(관문은 이 버전 지문으로 봄)
  pullK(); const notMine = X('park', K, 'submit', RL, '--revise-of', 'u_lee~self1', '--dry-run');
  const ra = X('lee', L, 'submit', RL, '--revise-of', 'u_lee~self1'); const SA = subOf(ra) || {}; const sm = rdY(path.join(L, 'submissions', SA.id || 'x', 'submission.yaml')) || {}; const fy = rdY(path.join(L, 'submissions', SA.id || 'x', 'files.yaml')) || {};
  okT('시험216 수정 프롬프트(revise prompt): 원래 버전 파일을 작업 폴더로 되살리고(도구 파일 제외) prompt.yaml = based_on.from 원래 버전·지문 + 원래 intent + 원래 keep(지킬 것) + text에 고른 의견·위치, 빈 반영 보고(applied.yaml — 고른 의견마다 status 비움) · 반영 보고를 채우지 않으면 제출 거부 · 남의 작업 키로는 제출 거부 · 맞으면 묶음(submission.yaml·files.yaml)에 revise_of',
    rp.status === 0 && restored && py.based_on?.from?.version === VR && py.based_on.from.sha256 === man(A, VR)?.sha256 && py.intent?.concept === '갈래 시험의 출발 시안' && (py.keep || []).includes('강조색은 한 화면 한 곳') && /제목을 더 크게/.test(py.text || '') && /SCR-01/.test(py.text || '')
    && ap0.length === 1 && ap0[0].feedback === 'u_park~ra' && ap0[0].status == null && notFilled.status !== 0 && /반영 보고/.test(o(notFilled)) && notMine.status !== 0 && /(본인|다른 사람)/.test(o(notMine)) && ra.status === 0 && sm.revise_of === 'u_lee~self1' && fy.revise_of === 'u_lee~self1',
    [rp, notFilled, notMine, ra].map(o).join('\n---\n') + JSON.stringify([py, ap0, sm.revise_of]));
  submitPost('u_lee', 'sbAbad', SA, '2026-11-30T14:10:00Z', { revise_of: 'u_park~self2' });
  const before = vids(A).length; const sb = SY(); feed(sb); const rBad = sb.res('u_lee', 'sbAbad'); const afterBad = vids(A).length;
  submitPost('u_lee', 'sbA', SA, '2026-11-30T14:11:00Z', { revise_of: 'u_lee~self1' });
  const sa = SY(); feed(sa); const rA = sa.res('u_lee', 'sbA'); VA = rA?.version || null; const mA = man(A, VA) || {};
  const w1 = workOf(A, 'u_lee~self1'); const w2 = workOf(A, 'u_park~self2'); const r1 = sa.res('u_lee', 'self1'); const ow = vOf(sa, VR).op_working || {}; const rBad2 = sa.res('u_lee', 'sbAbad');
  okT('시험217 revise_of 불일치(글 ≠ 묶음) → 보류·버전 없음(같은 제출이 버전이 된 뒤에도 그 글은 보류) / 맞는 글 → 갈래 버전(based_on 원래 버전·branch·revise_of·반영 보고·「이디자 수정」) · 작업 A 제출은 A만 submitted(결과 「갈래로 올라왔습니다」), B(박디자)의 「고치는 중」은 그대로 · 「반영 중」에서 이디자만 빠짐',
    rBad?.status === 'held' && /수정 작업/.test(rBad.note || '') && afterBad === before && rA?.status === 'recorded' && mA.based_on === VR && mA.branch === true && mA.revise_of === 'u_lee~self1' && mA.applied?.[0]?.feedback === 'u_park~ra' && mA.applied?.[0]?.status === 'applied' && /이디자/.test(mA.line || '')
    && w1?.status === 'submitted' && w1.version === VA && w2?.status === 'working' && r1?.status === 'recorded' && /갈래/.test(r1.note || '') && (rBad2 === null || rBad2.status === 'held') && !(ow['u_park~ra'] || []).some((x) => x.by === '이디자') && (ow['u_park~ra'] || []).some((x) => x.by === '박디자'),
    [sb.r, sa.r].map(o).join('\n---\n') + JSON.stringify([rBad, rA, mA.based_on, mA.branch, mA.revise_of, mA.line, w1?.status, w2?.status, r1, ow]));
}

// 시험218·219 같은 의견을 두 사람이 각자 고침 → 갈래 둘 · 갈래별 C7 · 처리 결과 문구 · 「그만둘게요」
{
  pullK(); const RK = path.join(R, 'work-park', 'rk'); const rp = X('park', K, 'revise', 'prompt', 'u_park~self2', '--out', RK);
  fillApplied(RK, [{ feedback: 'u_park~ra', status: 'declined', note: '제목은 지금 크기 유지' }, { feedback: 'u_kim~rb', status: 'applied', note: '버튼 색 회청색' }]); touchHtml(RK, '<!-- 박디자 수정 -->');
  const rk = X('park', K, 'submit', RK, '--revise-of', 'u_park~self2'); const SB = subOf(rk) || {};
  submitPost('u_park', 'sbB', SB, '2026-11-30T14:20:00Z', { revise_of: 'u_park~self2' });
  selfPost('u_lee', 'self3', VR, ['u_kim~rb'], '2026-11-30T14:21:00Z');
  const s1 = SY(); feed(s1); VB = s1.res('u_park', 'sbB')?.version || null; const mB = man(A, VB) || {};
  const vA = vOf(s1, VA); const vB = vOf(s1, VB); const vR = vOf(s1, VR); const ow = s1.proj?.work?.op_where || {};
  const rOp = s1.res('u_park', 'ra') || (() => { try { return JSON.parse(fs.readFileSync(path.join(pulled, 'results', 'u_park@ra.json'), 'utf8')); } catch { return null; } })();
  okT('시험218 같은 의견(ra)을 두 사람이 각자 고침 → 같은 원래 버전에서 나온 갈래 둘(vA·vB 모두 based_on 원래 버전·branch, 「이디자 수정」·「박디자 수정」) · 갈래별 의견 상태(C7): vA ra 반영됨·rb 새 의견, vB ra 이번에 안 함·rb 반영됨, 원래 버전은 남은 ③ 작업만 「반영 중」 · 의견마다 어느 갈래에서(op_where) · 처리 결과 문구는 갈래별(「판」 없음)',
    rp.status === 0 && rk.status === 0 && !!VB && mB.based_on === VR && mB.branch === true && /박디자/.test(mB.line || '') && VA !== VB
    && vA.op_status?.['u_park~ra'] === 'applied' && !vA.op_status?.['u_kim~rb'] && vB.op_status?.['u_park~ra'] === 'declined' && vB.op_status?.['u_kim~rb'] === 'applied' && vR.op_status?.['u_park~ra'] === 'working' && (vR.op_working?.['u_park~ra'] || []).every((x) => !x.self)
    && (ow['u_park~ra'] || []).map((x) => `${x.version}:${x.status}`).sort().join() === [`${VA}:applied`, `${VB}:declined`].sort().join() && rOp && new RegExp(VA).test(rOp.note || '') && /반영했습니다/.test(rOp.note || '') && /이번에는 반영하지 않았습니다/.test(rOp.note || '') && !/판/.test(rOp.note || ''),
    [rp, rk, s1.r].map(o).join('\n---\n') + JSON.stringify([VB, mB.based_on, vA.op_status, vB.op_status, vR.op_status, vR.op_working, ow, rOp]));
  // 그만둘게요: 이디자 self3(rb) — 작업 중에 묶음을 만들어 두고 → 박디자가 남의 작업을 그만두려 함(보류) → 이디자 본인 「그만둘게요」 → stopped → 그 작업 키로 낸 제출은 보류
  const w3a = workOf(A, 'u_lee~self3'); pullL(); const R3 = path.join(W0, 'r3'); const rp3 = X('lee', L, 'revise', 'prompt', 'u_lee~self3', '--out', R3);
  fillApplied(R3, [{ feedback: 'u_kim~rb', status: 'applied', note: '버튼 색' }]); const r3s = X('lee', L, 'submit', R3, '--revise-of', 'u_lee~self3'); const S3x = subOf(r3s) || {};
  putPost('u_park', { uuid: 'stopX', kind: 'revise-stop', project: 'p1', request: 'u_lee~self3', createdAt: '2026-11-30T14:22:00Z' });
  const s2 = SY(); feed(s2); const w3b = workOf(A, 'u_lee~self3'); const rX = s2.res('u_park', 'stopX');
  putPost('u_lee', { uuid: 'stop3', kind: 'revise-stop', project: 'p1', request: 'u_lee~self3', createdAt: '2026-11-30T14:23:00Z' });
  submitPost('u_lee', 'sb3x', S3x, '2026-11-30T14:24:00Z', { revise_of: 'u_lee~self3' });
  const nV = vids(A).length; const s3 = SY(); feed(s3); const w3c = workOf(A, 'u_lee~self3'); const r3 = s3.res('u_lee', 'self3'); const rS = s3.res('u_lee', 'stop3'); const r3x = s3.res('u_lee', 'sb3x');
  const ow3 = vOf(s3, VR).op_working || {};
  okT('시험219 「그만둘게요」(revise-stop): 남의 작업은 보류(표시 그대로 working) → 본인 글이면 stopped·결과 「그만뒀습니다」·「반영 중」에서 빠짐 · 그만둔 작업 키로 낸 제출 → 보류(버전 없음) · 잠금이 아니라 풀리는 시간 없음',
    w3a?.status === 'working' && rp3.status === 0 && r3s.status === 0 && rX?.status === 'held' && /본인/.test(rX.note || '') && w3b?.status === 'working' && w3c?.status === 'stopped' && r3?.status === 'cancelled' && /그만뒀습니다/.test(r3.note || '') && rS?.status === 'recorded'
    && r3x?.status === 'held' && /그만둔/.test(r3x.note || '') && vids(A).length === nV && !(ow3['u_kim~rb'] || []).some((x) => x.by === '이디자'),
    [rp3, r3s, s2.r, s3.r].map(o).join('\n---\n') + JSON.stringify([w3a?.status, rX, w3b?.status, w3c?.status, r3, rS, r3x, ow3]));
}

// 시험220 흐름 한 바퀴(설계 12절 2단계): 제출 v → 의견 2개 → 두 사람 「나도 고칠게요」 → 각자 제출 → 갈래 둘 → 하나 채택(기준 시안) → 갈래 정리 → 과정 문서에 갈래·수정 이력
{
  putPost('u_kim', { uuid: 'db2', kind: 'design-base', project: 'p1', version: VA, createdAt: new Date().toISOString() }); // 채택 시각은 갈래 버전들이 생긴 뒤여야 함(고정 시각이면 실제 시계가 그 시각을 넘긴 뒤 vB가 「채택 뒤 갈래」로 판정됨 — 4b에서 고침)
  const s = SY(); feed(s); const br = s.proj?.work?.branches || []; const bOf = (vid) => br.find((b) => (b.chain || []).includes(vid)) || {};
  const pr = X('kim', A, 'process'); const ph = fs.existsSync(path.join(A, 'process', 'process-internal.html')) ? fs.readFileSync(path.join(A, 'process', 'process-internal.html'), 'utf8') : '';
  okT('시험220 흐름 한 바퀴: 제출 버전 → 의견 2개 → 두 사람 「나도 고칠게요」 → 각자 제출 → 갈래 vA·vB → vA 채택(기준 시안) → 갈래 상태 vA adopted·vB archived(지우지 않음 — 버전 그대로) → 과정 문서에 갈래(누가·어느 버전에서 갈라짐)·수정 이력(반영 보고)·채택·보관',
    s.r.status === 0 && s.res('u_kim', 'db2')?.status !== 'held' && bOf(VA).state === 'adopted' && bOf(VB).state === 'archived' && bOf(VA).from === VR && bOf(VB).from === VR && !!man(A, VB)
    && pr.status === 0 && /갈래/.test(ph) && /이디자 수정/.test(ph) && /박디자 수정/.test(ph) && /채택/.test(ph) && /보관/.test(ph) && /제목 40→56/.test(ph) && /버튼 색 회청색/.test(ph) && new RegExp(`${VR}에서 갈라짐`).test(ph),
    [s.r, pr].map(o).join('\n---\n') + JSON.stringify(br));
}

// 시험221 합본: 주 계보 vA + 가져올 갈래 vB — 수정 프롬프트(based_on.merge)·반영 보고 초안(가져온 쪽 반영)·합본 버전 manifest merge·새 applied(채택·충돌 결정)·갈래 merged
{
  selfPost('u_lee', 'self4', VA, [], '2026-11-30T14:40:00Z', { merge: [VB] });
  const s1 = SY(); feed(s1); const w4 = workOf(A, 'u_lee~self4');
  pullL(); const RM = path.join(W0, 'rm'); const rp = X('lee', L, 'revise', 'prompt', 'u_lee~self4', '--out', RM); const py = rdY(path.join(RM, 'prompt.yaml')) || {}; const ap0 = rdY(path.join(RM, 'applied.yaml')) || [];
  fillApplied(RM, [{ feedback: 'u_kim~rb', status: 'applied', from: VB, note: 'vB의 버튼 색을 가져옴' }, { feedback: 'u_park~ra', status: 'applied', note: '충돌 — 주 계보(제목 크게)를 따름' }]);
  const rm = X('lee', L, 'submit', RM, '--revise-of', 'u_lee~self4'); const SM = subOf(rm) || {};
  submitPost('u_lee', 'sbM', SM, '2026-11-30T14:42:00Z', { revise_of: 'u_lee~self4' });
  const s2 = SY(); feed(s2); VM = s2.res('u_lee', 'sbM')?.version || null; const mM = man(A, VM) || {}; const vM = vOf(s2, VM); const br = s2.proj?.work?.branches || []; const bOf = (vid) => br.find((b) => (b.chain || []).includes(vid)) || {};
  okT('시험221 합본: 받기 글 merge → 작업 기록 · 수정 프롬프트 based_on.merge(가져올 갈래 버전·지문)·반영 보고 초안에 가져온 쪽 반영(from) · 합본 버전 manifest merge{ main: 주 계보, branches[{ version, sha256 }] }·새 applied(가져온 쪽 채택 from·충돌 결정 note) · 합본 버전에서 ra·rb 반영됨 · 갈래 상태 vB merged, vA adopted 그대로',
    w4?.status === 'working' && JSON.stringify((w4.merge || []).map((x) => x.version)) === JSON.stringify([VB]) && rp.status === 0 && py.based_on?.merge?.[0]?.version === VB && py.based_on.merge[0].sha256 === man(A, VB)?.sha256 && ap0.some((x) => x.feedback === 'u_kim~rb' && x.from === VB)
    && rm.status === 0 && !!VM && mM.merge?.main === VA && mM.merge?.branches?.[0]?.version === VB && mM.merge.branches[0].sha256 === man(A, VB)?.sha256 && mM.based_on === VA && (mM.applied || []).some((x) => x.feedback === 'u_kim~rb' && x.from === VB)
    && vM.op_status?.['u_kim~rb'] === 'applied' && vM.op_status?.['u_park~ra'] === 'applied' && bOf(VB).state === 'merged' && bOf(VA).state === 'adopted',
    [rp, rm, s2.r].map(o).join('\n---\n') + JSON.stringify([w4, py.based_on, ap0, mM.merge, mM.applied, vM.op_status, br]));
}

// 시험222 팀데스크 화면 함수(디자인 체계 3판 구간을 떼어 실행): 갈래 탭 나란히 · 「반영 중 · 누구」 · 수정 프롬프트 초안 · 채택 뒤 나머지 갈래 접기 · 「이 의견으로 수정」·「나도 고칠게요」·「그만둘게요」 · 확인 팝업 관문 · 작업 글 목록
{
  const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const a = src.indexOf('  // ---------- 디자인 체계 3판(docs/paxis-design-system-v3.md)'); const b = src.indexOf('  const PR_RULES = `');
  const T9 = { posts: [], results: {}, members: {}, myId: 'u_lee' }; const W = {}; const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let fx = null; try { fx = new Function('T', 'WK', 'resOf', 'keyOfPost', 'nmOf', 'wOf', 'esc', 'btn', 'wbadge', 'canWriteNow', 'vNo', 'ago', 'commentsOf', 'stageInfo', 'contentOfV', 'getSample', 'st', 'route', 'writePost', 'post', 'pByKey', 'versionsOf', src.slice(a, b) + '\nreturn { designRound, designBoard, opinionsOf, opinionsPanel, reviseDraft, selfWorksOf, branchStates };')(
    T9, W, (x) => T9.results[`${x.authorId}~${x.uuid}`], (x) => `${x.authorId}~${x.uuid}`, (id, fb) => ({ u_lee: '이디자', u_park: '박디자', u_kim: '김운영' }[id] || fb || '팀원'), (p) => p.work, esc, (l, at = '') => `<button ${at}>${esc(l)}</button>`, (l) => `<b>${l}</b>`, () => true, (x) => String(x).replace(/^.*-v/, 'v'), () => '방금',
    (p, vid) => T9.posts.filter((x) => x.project === p.key && x.kind === 'opinion' && x.version === vid), () => ({}), () => null, async () => null, () => {}, () => {}, async () => {}, () => ({}), () => null,
    (p, k) => p.work.versions.filter((v) => v.kind === k).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)))); } catch (e) { fx = e; }
  const r = []; let err = '';
  try {
    if (!fx || fx instanceof Error) throw fx || new Error('no fx');
    const img = { kind: 'images', shots: [{ screen: 'SCR-01', shot: 'SCR-01-1440', viewport: { w: 1440 }, size: { w: 1440, h: 1800 }, url: '/_blob/x' }] };
    const prm = { source: 'prompt', concept: '차분한 메인', keep: ['강조색은 한 화면 한 곳'], text: '메인을 만든다' };
    const p = { key: 'k', confirm_accounts: { stage_design: ['u_kim'] }, work: { versions: [
      { id: 'stage_design-v1', kind: 'stage_design', created_at: '2026-11-30T01:00:00Z', line: '이디자 안', preview: img, prompt: prm, sha: 'a1', op_status: { 'u_park~o1': 'working' }, op_working: { 'u_park~o1': [{ by: '이디자', self: true, id: 'u_lee~s1' }, { by: '김운영', self: false, id: 'u_kim~m1' }] } },
      { id: 'stage_design-v2', kind: 'stage_design', created_at: '2026-11-30T02:00:00Z', based_on: 'stage_design-v1', branch: true, revise_of: 'u_lee~s1', line: '이디자 수정', preview: img, op_status: { 'u_park~o1': 'applied' } },
      { id: 'stage_design-v3', kind: 'stage_design', created_at: '2026-11-30T03:00:00Z', based_on: 'stage_design-v1', branch: true, revise_of: 'u_park~s2', line: '박디자 수정', preview: img, op_status: { 'u_park~o1': 'declined' } }],
      bundles: [], bases: [], queue: [], revise: [{ id: 'u_lee~s9', base: 'stage_design-v1', by: '이디자', account: 'u_lee', status: 'working', picked: ['u_park~o1'] }],
      op_where: { 'u_park~o1': [{ version: 'stage_design-v2', status: 'applied', line: '이디자 수정' }, { version: 'stage_design-v3', status: 'declined', line: '박디자 수정' }] } } };
    T9.posts.push({ project: 'k', kind: 'opinion', version: 'stage_design-v1', authorId: 'u_park', uuid: 'o1', text: '제목을 더 크게', pin: { screen: 'SCR-01', shot: 'SCR-01-1440', x: 30, y: 10, w: 1440 } }, { project: 'k', kind: 'opinion', version: 'stage_design-v1', authorId: 'u_kim', uuid: 'o2', text: '버튼 색을 차분하게', target: 'SCR-01 버튼' });
    const r1 = fx.designRound(p); r.push(r1.tips.length === 3 && r1.tips.map((t) => t.head).sort().join() === 'stage_design-v1,stage_design-v2,stage_design-v3' && r1.tips.find((t) => t.head === 'stage_design-v3').branchFrom === 'stage_design-v1');
    const ops = fx.opinionsOf(p, p.work.versions[0]); const o1 = ops.find((x) => x.k === 'u_park~o1'); r.push(!!o1 && o1.status === 'working' && (o1.who || []).join() === '이디자(내 PC),김운영(P.AXIS)');
    W.use = new Set(['u_park~o1', 'u_kim~o2']); const d = fx.reviseDraft(p, p.work.versions[0], ops.filter((x) => W.use.has(x.k)));
    r.push(d.from === 'stage_design-v1' && d.keep.includes('강조색은 한 화면 한 곳') && d.concept === '차분한 메인' && d.change.length === 2 && /SCR-01/.test(d.change[0]) && /30%/.test(d.change[0]) && /제목을 더 크게/.test(d.text) && d.source === 'prompt');
    const h = fx.opinionsPanel(p, p.work.versions[0], 'stage_design-v1', 'stage_design'); r.push(/data-wkrevise="stage_design-v1"/.test(h) && /이 의견으로 수정/.test(h) && /반영 중 · 이디자\(내 PC\)·김운영\(P\.AXIS\)/.test(h) && /고치는 중 · 이디자/.test(h) && /data-wkselfstop="u_lee~s9"/.test(h) && /다른 갈래: v2\(이디자 수정\) 반영됨/.test(h));
    W.rev = { vid: 'stage_design-v1' }; const h2 = fx.opinionsPanel(p, p.work.versions[0], 'stage_design-v1', 'stage_design'); r.push(/data-wkself="stage_design-v1"/.test(h2) && /내 PC에서 고치기/.test(h2) && /담당자 PC에 맡기기/.test(h2) && /desk-btn--line" data-wkregen=/.test(h2) && /원래 제작 프롬프트/.test(h2) && /지킬 것/.test(h2) && /<label[^>]*for="wk-rv-keep"/.test(h2) && /data-wkmerge-pick/.test(h2));
    const sw = fx.selfWorksOf(p); r.push(sw.length === 1 && sw[0].by === '이디자');
    T9.posts.push({ kind: 'design-base', project: 'k', version: 'stage_design-v2', authorId: 'u_kim', uuid: 'b1', createdAt: '2026-11-30T04:00:00Z' }); W.rev = null;
    const st0 = fx.branchStates(p, fx.designRound(p).tips); r.push(st0['stage_design-v2'] === 'adopted' && st0['stage_design-v3'] === 'archived' && st0['stage_design-v1'] === 'archived');
    const hb = fx.designBoard(p); r.push(/접어 둔 갈래 <span class="desk-count">2<\/span>/.test(hb) && /role="tab"[^>]*data-wkdtab="stage_design-v2"/.test(hb) && !/role="tab"[^>]*data-wkdtab="stage_design-v3"/.test(hb) && /data-wkdtab="stage_design-v3"/.test(hb) && /고친 버전|첫 버전|갈라진/.test(hb) && !/고친 판/.test(hb));
  } catch (e) { err = String(e && e.stack || e); }
  const gate = src.slice(src.indexOf('const GATE_CLICK = ['), src.indexOf("document.addEventListener('click', (e) => {\n    if (GATE.pass"));
  const blk = src.slice(a, b); const newUi = blk.slice(blk.indexOf('// ---- 수정 고리(make-together 2) 시작'), blk.indexOf('// ---- 수정 고리 끝'));
  const uiOk = /\['\[data-wkself\]'/.test(gate) && /\['\[data-wkselfstop\]'/.test(gate) && /'revise-stop'/.test(src.match(/const WORK_KINDS = \[[^\]]*\]/)?.[0] || '') && newUi.length > 200 && !/#[0-9a-fA-F]{3,6}\b/.test(newUi) && !/판/.test(newUi) && /합니다|습니다/.test(newUi) && /aria-/.test(newUi)
    && /r\.waiting \? \[/.test(src) && /pendingSubmits\(p(, k)?\)\.length/.test(src.slice(src.indexOf('const stepsBar'), src.indexOf('const stepsBar') + 600));
  okT('시험222 팀데스크(2단계): 같은 원래 버전의 갈래 둘이 탭으로 나란히 · 「반영 중 · 이디자(내 PC)·김운영(P.AXIS)」 · 수정 프롬프트 초안(원래 prompt의 concept·keep + 고른 의견·위치 %) · 「이 의견으로 수정」 → 「나도 고칠게요」·「P.AXIS에 맡기기」·합본 고르기 · 「고치는 중 · 누구」·내 작업 「그만둘게요」 · 다른 갈래 반영 표시 · 채택 뒤 나머지 갈래 접기(adopted·archived) · 확인 팝업(data-wkself·data-wkselfstop)·작업 글 revise-stop · 새 구간 색 값·「판」 없음 · 1단계 넘김(띄어쓰기·단계 막대에 제출 수)',
    !!fx && !(fx instanceof Error) && r.length === 8 && r.every(Boolean) && uiOk, String(fx instanceof Error ? fx.stack : '') + err + JSON.stringify(r) + ` uiOk=${uiOk}`);
}

// ---------- 시험225~230 Codex 검토(REV-build-2) 6건 — 화면의 합본·지킬 것 유실(F1) · revise_of 위조(F2) · 같은 작업 두 제출(F3) · 합본 결정 보고(F4) · 이월 working 의견(F5) · 이미지 pin 단위(F6) ----------
// 팀데스크 디자인 체계 3판 구간을 떼어 실행하는 도우미(시험222와 같은 방식) — route는 실제 화면처럼 다시 그림(opinionsPanel), writePost는 보낸 글을 모음
const mkTd = (T9, W, { route = () => {}, sent = [] } = {}) => {
  const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const a = src.indexOf('  // ---------- 디자인 체계 3판(docs/paxis-design-system-v3.md)'); const b = src.indexOf('  const PR_RULES = `');
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return new Function('T', 'WK', 'resOf', 'keyOfPost', 'nmOf', 'wOf', 'esc', 'btn', 'wbadge', 'canWriteNow', 'vNo', 'ago', 'commentsOf', 'stageInfo', 'contentOfV', 'getSample', 'st', 'route', 'writePost', 'post', 'pByKey', 'versionsOf',
    "const msOf = (s) => Date.parse(s || '') || 0; const pcState = () => 'on'; const pcText = () => '담당자 PC 켜짐';\n" + src.slice(a, b) + '\nreturn { designRound, designBoard, opinionsOf, opinionsPanel, reviseDraft, selfWorksOf, branchStates, sendSelf, regenerate, ...(typeof reviseInputNote === "function" ? { reviseInputNote } : {}), ...(typeof wkOnce === "function" ? { wkOnce } : {}), ...(typeof pinPct === "function" ? { pinPct } : {}) };')(
    T9, W, (x) => T9.results[`${x.authorId}~${x.uuid}`], (x) => `${x.authorId}~${x.uuid}`, (id, fb) => ({ u_lee: '이디자', u_park: '박디자', u_kim: '김운영' }[id] || fb || '팀원'), (p) => p.work, esc, (l, at = '') => `<button ${at}>${esc(l)}</button>`, (l) => `<b>${l}</b>`, () => true, (x) => String(x).replace(/^.*-v/, 'v'), () => '방금',
    (p, vid) => T9.posts.filter((x) => x.project === p.key && x.kind === 'opinion' && x.version === vid), () => ({}), () => null, async () => null, () => {}, (...x) => route(...x), async (x) => { sent.push(x); }, (kind, text, extra) => ({ kind, text, authorId: T9.myId, uuid: `n${sent.length + 1}`, ...extra }), () => null,
    (p, k) => p.work.versions.filter((v) => v.kind === k).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))));
};
// 시험225(F1) 화면의 합본 갈래·지킬 것: 입력이 바뀔 때 버전별 상태에 저장 → 확인 팝업 뒤 once가 다시 그려도(입력 초기화) 그 상태로 다시 그리고, 보내는 글(나도 고칠게요·P.AXIS에 맡기기)도 그 상태를 씀
{
  const T9 = { posts: [], results: {}, members: {}, myId: 'u_lee' }; const W = {}; const sent = []; const renders = []; let fx = null; const V1 = 'stage_design-v1';
  const img = { kind: 'images', shots: [{ screen: 'SCR-01', shot: 'SCR-01-1440', viewport: { w: 1440 }, size: { w: 1440, h: 1800 }, url: '/_blob/x' }] };
  const p = { key: 'k', confirm_accounts: { stage_design: ['u_kim'] }, work: { versions: [
    { id: V1, kind: 'stage_design', created_at: '2026-11-30T01:00:00Z', line: '이디자 안', preview: img, prompt: { source: 'prompt', concept: '차분한 메인', keep: ['강조색은 한 화면 한 곳'], text: '메인을 만든다' }, sha: 'a1' },
    { id: 'stage_design-v2', kind: 'stage_design', created_at: '2026-11-30T02:00:00Z', based_on: V1, branch: true, revise_of: 'u_lee~s1', line: '이디자 수정', preview: img },
    { id: 'stage_design-v3', kind: 'stage_design', created_at: '2026-11-30T03:00:00Z', based_on: V1, branch: true, revise_of: 'u_park~s2', line: '박디자 수정', preview: img }], bundles: [], bases: [], queue: [], revise: [] } };
  T9.posts.push({ project: 'k', kind: 'opinion', version: V1, authorId: 'u_park', uuid: 'o1', text: '제목을 더 크게', target: 'SCR-01 제목' });
  const r = []; let err = '';
  try {
    fx = mkTd(T9, W, { sent, route: () => renders.push(fx.opinionsPanel(p, p.work.versions[0], V1, 'stage_design')) });
    if (!fx.reviseInputNote || !fx.wkOnce) throw new Error('reviseInputNote·wkOnce 없음(입력 상태 저장·once가 화면 구간에 없음)');
    // ① 의견 + 합본 갈래 + 고친 지킬 것 → 「나도 고칠게요」
    W.use = new Set(['u_park~o1']); W.rev = { vid: V1 };
    const h0 = fx.opinionsPanel(p, p.work.versions[0], V1, 'stage_design'); r.push(/data-wkmerge-pick="stage_design-v3"/.test(h0) && !/data-wkmerge-pick="stage_design-v3"[^>]*checked/.test(h0));
    fx.reviseInputNote({ id: '', dataset: { wkmergePick: 'stage_design-v3', ver: V1, project: p.key }, checked: true });
    fx.reviseInputNote({ id: 'wk-rv-keep', dataset: { ver: V1, project: p.key }, value: '강조색은 한 화면 한 곳\n로고 위치는 그대로' });
    await fx.wkOnce(`self:${V1}`, () => fx.sendSelf(p, V1));
    const pre = renders[0] || ''; r.push(/data-wkmerge-pick="stage_design-v3"[^>]*checked/.test(pre) && /로고 위치는 그대로/.test(pre));
    const s1 = sent[0] || {}; r.push(s1.kind === 'make-request' && s1.by_self === true && JSON.stringify(s1.merge) === '["stage_design-v3"]' && JSON.stringify(s1.picked) === '["u_park~o1"]' && (s1.prompt?.keep || []).includes('로고 위치는 그대로') && !Object.keys(W.rv || {}).some((k0) => k0.includes(V1))); // 보내면 그 버전 초안을 지움(초안 키 = 팀데스크·계정·프로젝트·버전 — REV-build-4 F6)
    // ② 합본만(의견 없이) → 「나도 고칠게요」 — 고친 상태가 없으면 거부되던 경우
    W.use = new Set(); W.rev = { vid: V1 }; fx.reviseInputNote({ id: '', dataset: { wkmergePick: 'stage_design-v2', ver: V1, project: p.key }, checked: true });
    await fx.wkOnce(`self:${V1}`, () => fx.sendSelf(p, V1)); const s2 = sent[1] || {}; r.push(JSON.stringify(s2.merge) === '["stage_design-v2"]' && JSON.stringify(s2.picked) === '[]');
    // ③ 「P.AXIS에 맡기기」(③ 대기열)도 고친 지킬 것
    W.use = new Set(['u_park~o1']); W.rev = { vid: V1 }; fx.reviseInputNote({ id: 'wk-rv-keep', dataset: { ver: V1, project: p.key }, value: '여백은 넓게' });
    await fx.wkOnce(`regen:${V1}`, () => fx.regenerate(p, V1, 'stage_design', false)); const s3 = sent[2] || {}; r.push(s3.job === 'stage_design_revise' && !s3.by_self && (s3.prompt?.keep || []).includes('여백은 넓게'));
    // ④ 체크를 풀면 상태에서도 빠짐
    W.rev = { vid: V1 }; fx.reviseInputNote({ id: '', dataset: { wkmergePick: 'stage_design-v3', ver: V1, project: p.key }, checked: true }); fx.reviseInputNote({ id: '', dataset: { wkmergePick: 'stage_design-v3', ver: V1, project: p.key }, checked: false });
    r.push(!/data-wkmerge-pick="stage_design-v3"[^>]*checked/.test(fx.opinionsPanel(p, p.work.versions[0], V1, 'stage_design')));
  } catch (e) { err = String(e && e.stack || e); }
  const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const wired = /addEventListener\('input', \(e\) => reviseInputNote\(e\.target\)\)/.test(src) && /addEventListener\('change', \(e\) => reviseInputNote\(e\.target\)\)/.test(src) && /const once = wkOnce/.test(src) && !/getElementById\('wk-rv-keep'\)/.test(src) && !/querySelectorAll\('\[data-wkmerge-pick\]:checked'\)/.test(src);
  okT('시험225(F1) 화면 합본·지킬 것: 체크·입력 → 버전별 상태(WK.rv) → 확인 뒤 once가 다시 그려도 체크·고친 줄 그대로 → 「나도 고칠게요」 글에 merge·keep(의견 + 합본 · 합본만) · 「P.AXIS에 맡기기」도 고친 지킬 것 · 체크 해제 반영 · 화면 연결(input·change 처리, DOM에서 읽지 않음)',
    r.length === 6 && r.every(Boolean) && wired, err + JSON.stringify(r) + ` wired=${wired} ` + JSON.stringify(sent));
}
// 시험226(F5) 자손 버전으로 이월된 「고치는 중」 의견: VA(VR에서 갈라짐)에서 이월 의견 rb를 이디자·박디자가 각자 받음 → 동기화 현황(op_status working·op_working 두 사람) → 화면 목록에 남고(「VR에서 이어 옴」·「반영 중 · 두 사람」) 고를 수 있음
{
  selfPost('u_lee', 'self6', VA, ['u_kim~rb'], '2026-11-30T15:00:00Z'); selfPost('u_park', 'self7', VA, ['u_kim~rb'], '2026-11-30T15:01:00Z');
  const s = SY(); feed(s); const vA = vOf(s, VA); const ow = ((vA.op_working || {})['u_kim~rb'] || []).map((x) => `${x.by}${x.self ? '(내 PC)' : ''}`).sort().join(',');
  const T9 = { posts: Object.entries(posts).flatMap(([acc, m]) => Object.values(m).map((x) => ({ ...x, authorId: acc }))), results: {}, members: {}, myId: 'u_kim' }; const W = {};
  let ops = [], h = '', err = '';
  try { const fx = mkTd(T9, W); const p = { key: 'p1', confirm_accounts: s.proj?.confirm_accounts || {}, work: s.proj?.work || { versions: [] } };
    ops = fx.opinionsOf(p, vA); W.use = new Set(['u_kim~rb']); h = fx.opinionsPanel(p, vA, VA, 'stage_design'); } catch (e) { err = String(e && e.stack || e); }
  const rb = ops.find((o) => o.k === 'u_kim~rb') || {}; const badge = (/반영 중 · ([^<]*)/.exec(h) || [])[1] || '';
  okT('시험226(F5) 이월된 working 의견: 자손 버전 VA에서 이월 의견 rb를 두 사람이 받음 → op_status working·op_working 이디자·박디자(내 PC) → 화면 목록에 남음(VR에서 이어 옴·「반영 중 · 이디자·박디자」) · 체크 가능(잠그지 않음)',
    s.r.status === 0 && workOf(A, 'u_lee~self6')?.status === 'working' && workOf(A, 'u_park~self7')?.status === 'working' && vA.op_status?.['u_kim~rb'] === 'working' && ow === '박디자(내 PC),이디자(내 PC)'
    && rb.from === VR && rb.status === 'working' && (rb.who || []).length === 2 && /이디자/.test(badge) && /박디자/.test(badge) && /data-wkuse="u_kim~rb" checked>/.test(h),
    o(s.r) + err + JSON.stringify([vA.op_status, vA.op_working, rb, badge]));
}
// 시험227(F2) revise_of 위조: 직접 version cut --revise-of는 거부(검증된 제출 처리에서만 붙음) · reviseSync는 인증된 제출 대응(submission.account = 작업 계정)·base·branch·picked·합본이 맞는 버전만 완료 근거
{
  const n0 = vids(A).length;
  const fc = X('kim', A, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/plan.json', '--base', VA, '--revise-of', 'u_lee~self6', '--branch', '--no-sync');
  const n1 = vids(A).length;
  const Q2 = path.join(R, 'forge'); fs.rmSync(Q2, { recursive: true, force: true }); fs.mkdirSync(Q2, { recursive: true });
  fs.cpSync(path.join(A, 'versions'), path.join(Q2, 'versions'), { recursive: true }); fs.cpSync(path.join(A, 'revise'), path.join(Q2, 'revise'), { recursive: true }); fs.copyFileSync(path.join(A, 'project.yaml'), path.join(Q2, 'project.yaml'));
  const nx = Math.max(0, ...vids(Q2).map((x) => Number(x.split('-v')[1]))) + 1; const shaA = man(A, VA)?.sha256;
  const forge = (n, extra) => { const id = `stage_design-v${n}`; fs.mkdirSync(path.join(Q2, 'versions', id), { recursive: true }); fs.writeFileSync(path.join(Q2, 'versions', id, 'manifest.yaml'), YAML.stringify({ id, kind: 'stage_design', n, created_at: `2026-11-30T15:0${n % 10}:30Z`, based_on: VA, branch: true, files: [], sha256: `f${n}`, applied: [{ feedback: 'u_kim~rb', status: 'applied', note: '위조' }], ...extra })); return id; };
  forge(nx, { revise_of: 'u_lee~self6' }); // 제출 대응 없음(직접 만든 버전)
  forge(nx + 1, { revise_of: 'u_park~self7', submission: { id: 'SUB-x', sha256: 'y', account: 'u_lee' } }); // 남의 계정 제출
  forge(nx + 2, { revise_of: 'u_lee~self6', submission: { id: 'SUB-z', sha256: 'z', account: 'u_lee' }, applied: [] }); // picked(rb) 반영 보고 없음
  const rs = spRun({ op: 'rsync', dir: Q2 });
  okT('시험227(F2) revise_of 위조: 직접 version cut --revise-of 거부(버전 없음, 이유 「제출 처리에서만」) · 위조 버전(제출 대응 없음·남의 계정·picked 보고 없음)은 완료 근거가 아님 — self6·self7 「고치는 중」 그대로, 정상 제출 버전의 작업(self1)은 제출됨 그대로',
    fc.status !== 0 && /제출 처리/.test(o(fc)) && n1 === n0 && rs.r.status === 0 && workOf(Q2, 'u_lee~self6')?.status === 'working' && workOf(Q2, 'u_park~self7')?.status === 'working' && workOf(Q2, 'u_lee~self1')?.status === 'submitted' && workOf(Q2, 'u_lee~self1')?.version === VA && !!shaA,
    o(fc) + o(rs.r) + JSON.stringify([n0, n1, workOf(Q2, 'u_lee~self6'), workOf(Q2, 'u_park~self7')?.status]));
}
// 시험228(F3) 같은 작업 키로 서로 다른 제출 두 건이 한 동기화에 → 버전 하나, 나머지는 보류(이유: 이미 그 작업으로 버전이 됨) · 다시 동기화해도 그대로
{
  pullL(); const D1 = path.join(W0, 'f3a'); const D2 = path.join(W0, 'f3b');
  const p1 = X('lee', L, 'revise', 'prompt', 'u_lee~self6', '--out', D1); const p2 = X('lee', L, 'revise', 'prompt', 'u_lee~self6', '--out', D2);
  fillApplied(D1, [{ feedback: 'u_kim~rb', status: 'applied', note: '버튼 색 A안' }]); touchHtml(D1, '<!-- A안 -->'); fillApplied(D2, [{ feedback: 'u_kim~rb', status: 'applied', note: '버튼 색 B안' }]); touchHtml(D2, '<!-- B안 -->');
  const sa = X('lee', L, 'submit', D1, '--revise-of', 'u_lee~self6'); const sb = X('lee', L, 'submit', D2, '--revise-of', 'u_lee~self6'); const SA = subOf(sa) || {}; const SB = subOf(sb) || {};
  submitPost('u_lee', 'sbD1', SA, '2026-11-30T15:10:00Z', { revise_of: 'u_lee~self6' }); submitPost('u_lee', 'sbD2', SB, '2026-11-30T15:11:00Z', { revise_of: 'u_lee~self6' });
  const n0 = vids(A).length; const s = SY(); feed(s); const r1 = s.res('u_lee', 'sbD1'); const r2 = s.res('u_lee', 'sbD2'); const made = vids(A).filter((v) => man(A, v)?.revise_of === 'u_lee~self6'); const w6 = workOf(A, 'u_lee~self6');
  const s2 = SY(); feed(s2); const r2b = s2.res('u_lee', 'sbD2');
  okT('시험228(F3) 같은 작업 키·다른 제출 두 건(한 동기화) → 버전 하나(먼저 낸 제출) · 다른 제출은 보류(「이미 … 버전」) · 작업은 그 버전으로 submitted · 다시 동기화해도 버전 하나',
    p1.status === 0 && p2.status === 0 && sa.status === 0 && sb.status === 0 && SA.id && SB.id && SA.id !== SB.id && vids(A).length === n0 + 1 && made.length === 1 && r1?.status === 'recorded' && r1.version === made[0]
    && r2?.status === 'held' && /이미/.test(r2.note || '') && new RegExp(made[0]).test(r2.note || '') && w6?.status === 'submitted' && w6.version === made[0] && vids(A).length === n0 + 1 && (!r2b || r2b.status === 'held'),
    [p1, p2, sa, sb, s.r].map(o).join('\n---\n') + JSON.stringify([n0, vids(A), made, r1, r2, w6]));
}
// 시험229(F4) 합본 결정 보고: 주 계보 VR + 가져올 갈래 VA·VB — 가져올 갈래의 반영·살림 의견(ra←VA 반영, rb←VB 반영)마다 from과 결정이 있어야 함. 빈 보고·누락 줄·잘못된 from(살리지 않은 갈래·합본 밖 버전) → 내 PC 거부 · 동기화 검사(reviseVerify) 보류 이유 · 맞으면 합본 버전과 C7
{
  selfPost('u_park', 'self9', VR, [], '2026-11-30T15:20:00Z', { merge: [VA, VB] });
  const s1 = SY(); feed(s1); const w9 = workOf(A, 'u_park~self9');
  pullK(); const RM = path.join(R, 'work-park', 'rm9'); const rp = X('park', K, 'revise', 'prompt', 'u_park~self9', '--out', RM); const ap0 = rdY(path.join(RM, 'applied.yaml')) || []; const pyM = rdY(path.join(RM, 'prompt.yaml')) || {};
  const RA = { feedback: 'u_park~ra', status: 'applied', from: VA, note: 'vA의 큰 제목을 가져옴' }; const RB = { feedback: 'u_kim~rb', status: 'declined', from: VB, note: '버튼 색은 주 계보 유지' };
  const cases = [[], [RB], [{ ...RA, from: VB }, RB], [{ ...RA, from: 'stage_design-v99' }, RB]];
  const pcR = cases.map((c) => { fillApplied(RM, c); return X('park', K, 'submit', RM, '--revise-of', 'u_park~self9', '--dry-run'); });
  const vv = (applied) => spRun({ op: 'rv', dir: A, key: 'u_park~self9', account: 'u_park', py: pyM, applied }).v || {};
  const syR = cases.map(vv); const syOk = vv([RA, RB]);
  fillApplied(RM, [RA, RB]); touchHtml(RM, '<!-- 박디자 합본 -->'); const sm = X('park', K, 'submit', RM, '--revise-of', 'u_park~self9'); const S9 = subOf(sm) || {};
  submitPost('u_park', 'sbM9', S9, '2026-11-30T15:22:00Z', { revise_of: 'u_park~self9' }); const s2 = SY(); feed(s2); const v9 = s2.res('u_park', 'sbM9')?.version || null; const m9 = man(A, v9) || {}; const os9 = vOf(s2, v9).op_status || {};
  okT('시험229(F4) 합본 결정 보고: 초안(ra from VA · rb from VB) · 빈 보고·누락 줄(ra)·잘못된 from(VB는 ra를 살리지 않음·합본 밖 v99) → 내 PC 제출 거부·동기화 검사 보류 이유(합본 결정) · 맞는 보고 → 합본 버전(merge 갈래 둘·applied from) · C7 ra 반영됨·rb 이번에 안 함',
    w9?.status === 'working' && rp.status === 0 && ap0.some((x) => x.feedback === 'u_park~ra' && x.from === VA) && ap0.some((x) => x.feedback === 'u_kim~rb' && x.from === VB)
    && pcR.every((x) => x.status !== 0 && /합본/.test(o(x))) && syR.every((x) => x.why && /합본/.test(x.why)) && /u_park~ra/.test(syR[1].why || '') && !syOk.why && !!syOk.work
    && sm.status === 0 && !!v9 && (m9.merge?.branches || []).map((x) => x.version).sort().join() === [VA, VB].sort().join() && (m9.applied || []).some((x) => x.feedback === 'u_park~ra' && x.from === VA) && os9['u_park~ra'] === 'applied' && os9['u_kim~rb'] === 'declined',
    [rp, ...pcR, sm, s2.r].map(o).join('\n---\n') + JSON.stringify([w9, ap0, syR, syOk.why, v9, m9.merge, os9]));
}
// 시험230(F6) 이미지 pin 단위: 캡처 이미지에서 찍은 pin은 원본 픽셀(unit px) — 수정 프롬프트(도구·화면)는 이미지 크기로 나눠 %로(1440×1800의 (720,450) → 50%,25%) · 단위 없는 옛 이미지 pin(shot·h)도 같게 · 미리보기 pin(unit %)은 그대로 · 미리보기 화면은 이미지 pin을 섞지 않음
{
  putPost('u_kim', { uuid: 'rc', kind: 'opinion', project: 'p1', version: VA, target: 'SCR-01 위치(720, 450)', text: '사진을 더 밝게', pin: { version: VA, screen: 'SCR-01', shot: 'SCR-01-1440', x: 720, y: 450, w: 1440, h: 1800, unit: 'px' }, createdAt: '2026-11-30T15:30:00Z' });
  putPost('u_kim', { uuid: 'rd', kind: 'opinion', project: 'p1', version: VA, target: 'SCR-01 위치(195, 900)', text: '모바일 버튼 간격', pin: { version: VA, screen: 'SCR-01', shot: 'SCR-01-390', x: 195, y: 900, w: 390, h: 1800 }, createdAt: '2026-11-30T15:31:00Z' });
  putPost('u_kim', { uuid: 're', kind: 'opinion', project: 'p1', version: VA, target: 'PC 화면 30.4%, 12.6%', text: '메뉴 굵게', pin: { x: 30.4, y: 12.6, w: 1280, screen: 'SCR-01', unit: '%' }, createdAt: '2026-11-30T15:32:00Z' });
  const s0 = SY(); feed(s0); const pk = ['u_kim~rc', 'u_kim~rd', 'u_kim~re'];
  selfPost('u_lee', 'self10', VA, pk, '2026-11-30T15:33:00Z'); const s1 = SY(); feed(s1);
  pullL(); const RP = path.join(W0, 'r10'); const rp = X('lee', L, 'revise', 'prompt', 'u_lee~self10', '--out', RP); const py = rdY(path.join(RP, 'prompt.yaml')) || {}; const md = fs.existsSync(path.join(RP, 'REVISE.md')) ? fs.readFileSync(path.join(RP, 'REVISE.md'), 'utf8') : '';
  const T9 = { posts: Object.entries(posts).flatMap(([acc, m]) => Object.values(m).map((x) => ({ ...x, authorId: acc }))), results: {}, members: {}, myId: 'u_kim' }; const W = {};
  let d = {}, pv = '', err = '';
  try { const fx = mkTd(T9, W); const p = { key: 'p1', confirm_accounts: s1.proj?.confirm_accounts || {}, work: s1.proj?.work || { versions: [] } }; const vA = vOf(s1, VA);
    d = fx.reviseDraft(p, vA, fx.opinionsOf(p, vA).filter((x) => pk.includes(x.k))); pv = fx.pinPct ? JSON.stringify([fx.pinPct({ x: 720, y: 450, w: 1280, h: 1800, unit: 'px', shot: 's' }), fx.pinPct({ x: 30.4, y: 12.6, w: 1280, unit: '%' })]) : 'no pinPct'; } catch (e) { err = String(e && e.stack || e); }
  const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const ci = (/closest\('#wk-vcatch'\)[^\n]*\n[^\n]*\n[^\n]*/.exec(src) || [''])[0]; const cp = (/closest\('#wk-catch'\)[^\n]*/.exec(src) || [''])[0];
  const txt = `${py.text || ''}\n${md}`; const ch = (d.change || []).join('\n');
  okT('시험230(F6) 이미지 pin 단위: 수정 프롬프트(revise prompt — prompt.yaml·REVISE.md)에 캡처 pin(720,450 / 1440×1800)이 50%,25%, 옛 이미지 pin(195,900 / 390×1800)이 50%,50%, 미리보기 pin 30.4%,12.6%는 30%,13% · 「720%」 같은 값 없음 · 화면 초안도 같음 · 캡처 pin은 unit px, 미리보기 pin은 unit % · 미리보기 위 표시는 이미지 pin을 섞지 않음(1280폭 캡처라도)',
    rp.status === 0 && /50%,25%/.test(txt) && /50%,50%/.test(txt) && /30%,13%/.test(txt) && !/720%|450%|195%|900%/.test(txt) && /50%,25%/.test(ch) && /50%,50%/.test(ch) && /30%,13%/.test(ch) && !/720%|900%/.test(ch)
    && pv === JSON.stringify([{ x: 56, y: 25 }, { x: 30, y: 13 }]) && /unit: 'px'/.test(ci) && /unit: '%'/.test(cp) && /!pinIsPx\(x\.pin\)/.test(src),
    o(rp) + err + JSON.stringify([py.text, d.change, pv]));
}

// 시험223 절차 연결(2단계): design 스킬 basic-revise(나도 고칠게요·revise prompt·--revise-of·갈래·합본·그만둘게요)·submit.md(--revise-of)·teamdesk 스킬(by_self·revise-stop·revise_of)·대기열 문서(by_self는 집지 않음)·예약 지시문
{
  const rdT = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } };
  const rv = rdT('skills', 'design', 'references', 'basic-revise.md'); const sub = rdT('skills', 'design', 'references', 'submit.md'); const tsk = rdT('skills', 'teamdesk', 'SKILL.md'); const qd = rdT('skills', 'teamdesk', 'references', 'queue.md'); const sch = rdT('templates', 'scheduled', 'paxis-teamdesk-sync.md');
  const ver = (t) => (t.match(/^version: (\S+)/m) || [])[1];
  okT('시험223 절차 연결(2단계): basic-revise(나도 고칠게요·revise prompt·--revise-of·갈래·합본·그만둘게요·반영 보고) · submit.md(--revise-of·applied.yaml) · teamdesk 스킬(by_self·revise-stop·revise_of) · queue.md(by_self는 집지 않음) · 예약 지시문(수정 고리) · 스킬 판 design 0.17.2·teamdesk 0.17.0',
    /나도 고칠게요/.test(rv) && /revise prompt/.test(rv) && /--revise-of/.test(rv) && /갈래/.test(rv) && /합본/.test(rv) && /그만둘게요/.test(rv) && /applied\.yaml/.test(rv)
    && /--revise-of/.test(sub) && /applied\.yaml/.test(sub) && /by_self/.test(tsk) && /revise-stop/.test(tsk) && /revise_of/.test(tsk) && /by_self/.test(qd) && /revise/.test(sch)
    && vgeAll(ver(rdT('skills', 'design', 'SKILL.md')), '0.20.0') && vgeAll(ver(tsk), '0.21.0'), '');
}

// 시험224(1단계에서 넘어온 것) 팀데스크에서 만든 버전에 기록 전 단 의견(version m:<글 번호>) — 도구 opinionRef·화면 commentsOf가 기록된 버전(origin.post)으로 풂(제출 s:와 같은 규칙), 기록 전이면 m: 그대로
{
  const Q = path.join(R, 'mref'); fs.mkdirSync(path.join(Q, 'versions', 'stage_plan-v9'), { recursive: true }); fs.writeFileSync(path.join(Q, 'project.yaml'), YAML.stringify({ id: 'mref', mode: 'basic' }));
  fs.writeFileSync(path.join(Q, 'versions', 'stage_plan-v9', 'manifest.yaml'), YAML.stringify({ id: 'stage_plan-v9', kind: 'stage_plan', n: 9, created_at: '2026-11-30T00:00:00Z', origin: { post: 'u_a~abcdef1234', asset: null }, files: [], sha256: 'x' }));
  const r1 = spRun({ op: 'ref', dir: Q, post: { version: 'm:abcdef1234', pin: { screen: 'SCR-01', x: 1, y: 2, w: 1440 } } }).v || {}; const r2 = spRun({ op: 'ref', dir: Q, post: { version: 'm:zzzzzzzz99' } }).v || {};
  const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const blk = src.slice(src.indexOf('// ---- 제출(make-together 1B) 시작'), src.indexOf('// ---- 제출 끝'));
  let ok2 = false; try { const T0 = { posts: [{ kind: 'opinion', project: 'k', version: 'm:abcdef1234', authorId: 'u_b', uuid: 'o1', text: 'a' }, { kind: 'opinion', project: 'k', version: 'stage_plan-v9', authorId: 'u_c', uuid: 'o2', text: 'b' }] };
    const f = new Function('T', 'wOf', `${blk}; return { commentsOf };`)(T0, (p) => p.work); const pv = { key: 'k', work: { versions: [{ id: 'stage_plan-v9', kind: 'stage_plan', origin: { post: 'u_a~abcdef1234' } }] } }; const p0 = { key: 'k', work: { versions: [] } };
    ok2 = f.commentsOf(pv, 'stage_plan-v9').length === 2 && f.commentsOf(p0, 'm:abcdef1234').length === 1 && f.commentsOf(pv, 'm:abcdef1234').length === 2; } catch (e) { ok2 = String(e); }
  okT('시험224(1단계 넘김) 「m:」 의견: 도구 opinionRef가 팀데스크 만든 버전 대응(origin.post)으로 version을 채우고 원래 참조·pin 보존, 기록 전이면 version 없이 made만 · 화면 commentsOf도 같은 규칙(기록 뒤 버전 화면에 한 번씩)',
    r1.version === 'stage_plan-v9' && r1.made === 'abcdef1234' && r1.ref === 'm:abcdef1234' && r1.pin?.screen === 'SCR-01' && !r2.version && r2.made === 'zzzzzzzz99' && ok2 === true, JSON.stringify([r1, r2, ok2]));
}

// 시험207 절차 연결: 운영자 동기화 절차(teamdesk 스킬·예약 지시문 — 감시가 띄우는 동기화 작업이 같은 지시문을 씀)가 submit 처리·제출 버전 캡처를 부르고, design 스킬 입구가 제출 안내(references/submit.md)를 표로 가리킴
{
  const rdT = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } };
  const tsk = rdT('skills', 'teamdesk', 'SKILL.md'); const sch = rdT('templates', 'scheduled', 'paxis-teamdesk-sync.md'); const dsk = rdT('skills', 'design', 'SKILL.md'); const sub = rdT('skills', 'design', 'references', 'submit.md'); const watch = rdT('tools', 'cmd', 'deskwatch.mjs');
  okT('시험207 절차 연결: teamdesk 스킬(내 PC 제출·3-1-4 제출 버전 캡처·submit_previews)·예약 지시문 5-1(감시 동기화 작업이 같은 지시문)·design 스킬 표 → references/submit.md(작업 폴더·prompt.yaml·paxis submit·「내 작업 제출」·본인 제출만)',
    /kind: submit/.test(tsk) && /3-1-4\. 제출 버전 캡처 올리기/.test(tsk) && /submit_previews/.test(tsk) && /submit_previews/.test(sch) && /paxis-teamdesk-sync\.md/.test(watch)
    && /references\/submit\.md/.test(dsk) && /node PAXIS submit/.test(sub) && /prompt\.yaml/.test(sub) && /내 작업 제출/.test(sub) && /본인 제출만/.test(sub), '');
}


if (SEQ_LAST <= 2) break seq; // 고른 시험이 2장까지면 여기서 멈춤

// ---------- 시험231~240 make-together 3 품질 관문(설계 7절·12절 3단계, 계약 C11·C5 보완) ----------
//  흐름 시험: 제출(lint 실패) → 의견 → 수정(채움) → 기준 시안 지정 pass → 기준 묶음 → 다음 화면(③) → 확정 관문 → 인계 manifest(검사 기록 id·지문)
let G1 = null, GX = null, GY = null, NX1 = null, NX2 = null, BID = null;
{
  // ① 제출(lint 미해결 1 — 나머지 관문 항목은 갖춤) → 제출 카드·버전 G1 · 「검사 남음 1」
  pullL(); const rg = X('lee', L, 'submit', kit(path.join(W0, 'g1'), ['SCR-01'], { gate: true, lintFail: true, prompt: { intent: { concept: '관문 시험 시안' } } })); const SG = subOf(rg) || {};
  const s0 = SY(); feed(s0); const subRow = (s0.proj?.work?.submissions || []).find((x) => x.id === SG.id) || {};
  submitPost('u_lee', 'sbG1', SG, '2026-11-30T15:00:00Z');
  const s1 = SY(); feed(s1); G1 = s1.res('u_lee', 'sbG1')?.version || null; const g1 = vOf(s1, G1);
  okT('시험231 lint 실패도 제출됨 — 제출 출력·제출 카드(현황 submissions.lint_left)·버전 카드(gate.lint_left) 「검사 남음 1」 · 버전 G1의 「기준 시안이 되려면 남은 것」은 lint 하나(나머지 필수 통과·조건부 「해당 없음」 근거 있음)',
    rg.status === 0 && /검사 남음 1건/.test(o(rg)) && subRow.lint_left === 1 && !!G1 && g1.gate?.lint_left === 1 && g1.gate?.base?.ok === false && JSON.stringify((g1.gate?.base?.left || []).map((x) => x.item)) === '["lint"]',
    o(rg) + JSON.stringify([subRow, G1, g1.gate]));
  // ② 판정 함수 하나: 기준 시안과 확정이 같은 항목 판정(확정은 인계 조건만 더함) · 의견(위치·글) · 기준 시안 지정은 같은 판정으로 보류 · version confirm도 같은 판정으로 거부
  const jb = gj(G1, 'base'); const jc = gj(G1, 'confirm'); const strip = (j) => (j?.items || []).filter((x) => x.item !== 'handoff').map((x) => `${x.item}:${x.result}:${x.detail}`).join('|');
  putPost('u_park', { uuid: 'op9', kind: 'opinion', project: 'p1', version: G1, target: 'SCR-01 제목', text: '제목 대비가 약해요', pin: { version: G1, screen: 'SCR-01', shot: 'SCR-01-1440', x: 30, y: 12, w: 1440, h: 1800, unit: 'px' }, createdAt: '2026-11-30T15:01:00Z' });
  putPost('u_kim', { uuid: 'op10', kind: 'opinion', project: 'p1', version: G1, target: 'SCR-01', text: '전체 톤은 좋습니다', createdAt: '2026-11-30T15:02:00Z' });
  putPost('u_kim', { uuid: 'dbG1', kind: 'design-base', project: 'p1', version: G1, createdAt: '2026-11-30T15:03:00Z' });
  const s2 = SY(); feed(s2); const rB = s2.res('u_kim', 'dbG1'); const basesB = (rdY(path.join(A, 'work', 'design-base.yaml')) || {}).bases || [];
  const cf = X('kim', A, 'version', 'confirm', G1, '--by', '김운영');
  okT('시험232 판정 함수 하나: 기준 시안(gate base)과 디자인 확정(gate confirm)의 항목 판정이 같고 확정은 인계 조건(handoff)만 더함 · 동기화의 기준 시안 지정은 같은 판정으로 보류(「기준 시안이 되려면 남은 것 1가지 — design lint…」, 기록 안 함) · version confirm도 같은 판정으로 거부(lint·인계 조건)',
    !!jb && !!jc && strip(jb) === strip(jc) && jb.ok === false && !(jb.items || []).some((x) => x.item === 'handoff') && (jc.items || []).some((x) => x.item === 'handoff' && x.result === 'fail')
    && rB?.status === 'held' && /기준 시안이 되려면 남은 것 1가지/.test(rB.note || '') && /design lint/.test(rB.note || '') && !basesB.some((b) => b.request === 'u_kim~dbG1')
    && cf.status !== 0 && /디자인 확정이 되려면 남은 것/.test(o(cf)) && /design lint/.test(o(cf)) && /최종 인계/.test(o(cf)),
    o(cf) + JSON.stringify([jb, jc && jc.left, rB]));
  // ③ 「내 PC에서 채우기」 — 화면만 고치고 다시 검사하지 않은 갈래 GX: 되살린 검사·비평·캡처로 통과하지 않음 · 같은 버전을 버전 밖에서 다시 검사하면 lint만 통과(버전 그대로)
  selfPost('u_lee', 'fill1', G1, [], '2026-11-30T15:10:00Z', { fill: ['lint'] });
  const s3 = SY(); feed(s3); const wf1 = workOf(A, 'u_lee~fill1');
  pullL(); const RF1 = path.join(W0, 'rf1'); const rp1 = X('lee', L, 'revise', 'prompt', 'u_lee~fill1', '--out', RF1); const rmd = fs.existsSync(path.join(RF1, 'REVISE.md')) ? fs.readFileSync(path.join(RF1, 'REVISE.md'), 'utf8') : '';
  touchHtml(RF1, '<!-- 대비 고침(다시 검사 안 함) -->', { reshoot: false });
  // make-together 7(리허설 R6): 캡처를 다시 찍지 않은 수정 제출은 paxis submit이 먼저 거부 → 캡처만 다시 찍고(검사·비평은 그대로) 제출
  const rs0 = X('lee', L, 'submit', RF1, '--revise-of', 'u_lee~fill1', '--dry-run');
  for (const fn of fs.readdirSync(path.join(RF1, 'design', 'shots'))) fs.writeFileSync(path.join(RF1, 'design', 'shots', fn), Buffer.concat([PNG1, Buffer.from(`rf1:${fn}`)]));
  const rs1 = X('lee', L, 'submit', RF1, '--revise-of', 'u_lee~fill1'); const SX = subOf(rs1) || {};
  submitPost('u_lee', 'sbX', SX, '2026-11-30T15:11:00Z', { revise_of: 'u_lee~fill1' });
  const s4 = SY(); feed(s4); GX = s4.res('u_lee', 'sbX')?.version || null;
  const jx = gj(GX, 'base'); const itx = (j, k) => (j?.items || []).find((x) => x.item === k) || {};
  const mX = man(A, GX) || {}; const hx = (mX.files || []).find((f) => /SCR-01\.html$/.test(f.path));
  fs.mkdirSync(path.join(A, 'checks'), { recursive: true }); fs.writeFileSync(path.join(A, 'checks', `${GX}.lint.json`), JSON.stringify({ version: GX, sha256: mX.sha256, mode: 'pre', spec: 'lint-1', targets: [{ file: 'SCR-01.html', sha256: hx && hx.sha256 }], results: [{ rule: 'overflow', file: 'SCR-01.html', viewport: 1440, result: 'pass' }], unresolved: [] }));
  const jx2 = gj(GX, 'base');
  okT('시험233 되살린 파일의 검사 결과가 새 버전에서 잘못 통과하지 않음 — 「내 PC에서 채우기」(나도 고칠게요 + fill — 고른 의견 없이 받음, REVISE.md에 채울 것·지금 판정 이유) → 화면만 고치고 캡처를 그대로 두면 제출 거부(R6) → 캡처만 다시 찍은 갈래 GX: lint(검사한 화면 지문이 다름)·자기 비평(앞 버전 그대로) 「확인 못함」, 캡처 통과 · 같은 버전을 버전 밖에서 다시 검사(checks/<버전>.lint.json)하면 lint만 통과, 버전 지문 그대로',
    wf1?.status === 'working' && JSON.stringify(wf1.fill) === '["lint"]' && (wf1.picked || []).length === 0 && rp1.status === 0 && /채울 것/.test(rmd) && /design lint/.test(rmd) && rs0.status !== 0 && /캡처/.test(o(rs0)) && rs1.status === 0 && !!GX && mX.revise_of === 'u_lee~fill1'
    && itx(jx, 'lint').result === 'unverified' && /검사한 화면/.test(itx(jx, 'lint').detail || '') && itx(jx, 'critique').result === 'unverified' && /앞 버전/.test(itx(jx, 'critique').detail || '') && itx(jx, 'shots').result === 'pass' && jx.ok === false
    && itx(jx2, 'lint').result === 'pass' && /버전 밖/.test(itx(jx2, 'lint').detail || '') && jx2.ok === false && man(A, GX)?.sha256 === mX.sha256,
    JSON.stringify([wf1 && wf1.status, GX, jx, jx2]).slice(0, 1200) + [rp1, rs1, s4.r].map(o).join('\n---\n').slice(-1200) + JSON.stringify(s4.res('u_lee', 'sbX')));
  // ④ 다시 검사까지 한 채우기 → GY(기반 G1): 관문 통과 · 위치 의견은 이월되고 화면이 바뀐 자리는 「다시 확인 필요」
  selfPost('u_lee', 'fill2', G1, [], '2026-11-30T15:20:00Z', { fill: ['lint'] });
  const s5 = SY(); feed(s5); pullL(); const RF2 = path.join(W0, 'rf2'); const rp2 = X('lee', L, 'revise', 'prompt', 'u_lee~fill2', '--out', RF2);
  touchHtml(RF2, '<!-- 대비 4.6으로 고침 -->'); try { redo(RF2); } catch { /* 고치기 전 도구 */ }
  const rs2 = X('lee', L, 'submit', RF2, '--revise-of', 'u_lee~fill2'); const SY2 = subOf(rs2) || {};
  submitPost('u_lee', 'sbY', SY2, '2026-11-30T15:21:00Z', { revise_of: 'u_lee~fill2' });
  const s6 = SY(); feed(s6); GY = s6.res('u_lee', 'sbY')?.version || null; const gy = vOf(s6, GY);
  okT('시험234 채우느라 화면이 바뀐 새 버전 GY(기반 G1 — 갈래): 관문 통과(기준 시안 준비됨·검사 남음 0) · 앞 버전 G1의 위치 의견(op9 — SCR-01)은 이월되고 그 화면이 바뀌어 「다시 확인 필요」(recheck) · 위치 없는 글 의견(op10)은 표시하지 않음 · G1 자체에는 없음',
    rp2.status === 0 && rs2.status === 0 && !!GY && man(A, GY)?.based_on === G1 && gy.gate?.base?.ok === true && gy.gate?.lint_left === 0 && (gy.recheck || []).includes('u_park~op9') && !(gy.recheck || []).includes('u_kim~op10') && !(vOf(s6, G1).recheck || []).length,
    [rp2, rs2, s6.r].map(o).join('\n---\n') + JSON.stringify([GY, gy.gate, gy.recheck]));
  // ⑤ 기준 시안 지정 pass → 판정 기록 id·지문 · 기준 묶음(S5)도 같은 관문(G1로는 안 만듦)
  putPost('u_kim', { uuid: 'dbGY', kind: 'design-base', project: 'p1', version: GY, createdAt: '2026-11-30T15:30:00Z' });
  const s7 = SY(); feed(s7); const rGY = s7.res('u_kim', 'dbGY'); const bases = (rdY(path.join(A, 'work', 'design-base.yaml')) || {}).bases || []; const bGY = bases.find((b) => b.request === 'u_kim~dbGY') || {}; const ck = rdY(path.join(A, 'checks', 'log', `${(bGY.check || {}).id}.yaml`)) || {};
  const src = path.join(A, 'work', 'bsrcG'); fs.mkdirSync(path.join(src, 'tokens'), { recursive: true }); fs.mkdirSync(path.join(src, 'drawings'), { recursive: true });
  fs.writeFileSync(path.join(src, 'tokens', 'color.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#13294b' } } })); fs.writeFileSync(path.join(src, 'tokens.css'), ':root{--color-primary:#13294b}');
  fs.writeFileSync(path.join(src, 'styleguide.html'), '<p>가이드</p>'); fs.writeFileSync(path.join(src, 'DESIGN.md'), '# 디자인'); fs.writeFileSync(path.join(src, 'drawings', 'button.html'), '<svg></svg>');
  fs.writeFileSync(path.join(src, 'components.yaml'), YAML.stringify({ components: [{ id: 'CMP-001', name: '버튼', usage: ['주 행동'], why: '한 화면의 주 행동', not_for: ['보조 링크'], stress: '긴 문구는 두 줄까지' }] }));
  const bBad = X('kim', A, 'design', 'bundle', 'make', '--base', String(G1), '--from', 'work/bsrcG'); const bOk = X('kim', A, 'design', 'bundle', 'make', '--base', String(GY), '--from', 'work/bsrcG', '--request', 'u_kim~dbGY'); BID = lastLine(bOk);
  const qdB = X('kim', A, 'queue', 'done', 'u_kim~dbGY');
  okT('시험235 기준 시안 지정 pass: 같은 판정 함수로 통과한 GY만 기록(기준 시안 기록 check = 판정 기록 id·지문, 사본 checks/log — gate base·rules gate-1·by·at·항목 9개) → 기준 묶음 대기열 · 기준 묶음(S5)도 관문을 다시 봄 — G1(관문 미달)로는 만들지 않고 GY로 만듦',
    rGY?.status === 'recorded' && /^GC-\d{8}-[0-9a-f]{6}$/.test((bGY.check || {}).id || '') && /^[0-9a-f]{64}$/.test((bGY.check || {}).sha256 || '') && ck.version === GY && ck.gate === 'base' && ck.rules === 'gate-1' && !!ck.by && !!ck.at && (ck.items || []).length === 9 && fs.existsSync(path.join(A, 'queue', 'u_kim~dbGY.yaml'))
    && bBad.status !== 0 && /기준 시안 관문/.test(o(bBad)) && bOk.status === 0 && /^B-\d{3}$/.test(BID || '') && qdB.status === 0,
    [s7.r, bBad, bOk, qdB].map(o).join('\n---\n') + JSON.stringify([rGY, bGY, ck.gate]));
  // ⑥ 다음 화면(③ 대기열 — 기준 묶음 기준·기획 화면 모두, lint 미해결) → 대기열 절차는 통과했지만 확정 관문에서 전체 필수를 다시 봐 거부 · 기준 시안 지정도 보류
  putPost('u_kim', { uuid: 'nx', kind: 'make-request', project: 'p1', job: 'stage_design_next', base: GY, createdAt: '2026-11-30T15:40:00Z' });
  const s8 = SY(); feed(s8); const tkN = X('kim', A, 'queue', 'take', 'u_kim~nx');
  kit(path.join(A, 'work', 'nx1'), ['SCR-01', 'SCR-02'], { gate: true, lintFail: true, mode: 'post' });
  const upP = `stage_plan-v1@${PV.sha256}`; const cutN1 = X('kim', A, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A, 'work/nx1'), '--upstream', upP, '--bundle', String(BID), '--base', String(GY)); NX1 = lastLine(cutN1);
  const dnN = X('kim', A, 'queue', 'done', 'u_kim~nx', '--version', NX1);
  const cfN1 = X('kim', A, 'version', 'confirm', NX1, '--by', '김운영'); const jN1 = gj(NX1, 'confirm');
  putPost('u_kim', { uuid: 'dbNX1', kind: 'design-base', project: 'p1', version: NX1, createdAt: '2026-11-30T15:45:00Z' }); const s9 = SY(); feed(s9); const rNX1 = s9.res('u_kim', 'dbNX1');
  okT('시험236 기준 지정 뒤의 버전(③ 다음 화면 — 기준 묶음 기준·기획 화면 모두)도 확정 때 전체 필수 조건을 다시 봄: 대기열 절차 조건은 통과(queue done)했지만 lint 미해결로 확정 거부(남은 것 = lint 하나, 인계 조건은 통과) · ③ 대기열 버전도 관문을 우회하지 못함(기준 시안 지정 보류) · 제작 프롬프트는 ③ 대기열 버전도 prompt.yaml을 내 통과(make-together 5 — 「해당 없음」은 옛 대기열 버전만, 시험269)',
    tkN.status === 0 && cutN1.status === 0 && /^stage_design-v\d+$/.test(NX1 || '') && dnN.status === 0 && cfN1.status !== 0 && /design lint/.test(o(cfN1)) && JSON.stringify((jN1?.left || []).map((x) => x.item)) === '["lint"]'
    && itx(jN1, 'handoff').result === 'pass' && itx(jN1, 'prompt').result === 'pass' && rNX1?.status === 'held' && /design lint/.test(rNX1.note || ''),
    [tkN, cutN1, dnN, cfN1, s9.r].map(o).join('\n---\n') + JSON.stringify([jN1, rNX1]));
  // ⑦ ③ 「P.AXIS에 맡겨 채우기」 — 결과 버전이 관문을 통과해야 queue done
  putPost('u_kim', { uuid: 'fl3', kind: 'make-request', project: 'p1', job: 'stage_design_revise', base: NX1, picked: [], fill: ['lint'], said: [], prompt: { target: [], change: ['관문 채우기 — design lint: 미해결 1건'], keep: [], basis: [], refused: [] }, createdAt: '2026-11-30T15:50:00Z' });
  const s10 = SY(); feed(s10); const qF = qOf('u_kim~fl3'); const tkF = X('kim', A, 'queue', 'take', 'u_kim~fl3');
  kit(path.join(A, 'work', 'nx1b'), ['SCR-01', 'SCR-02'], { gate: true, lintFail: true, mode: 'post' }); const NX1b = lastLine(X('kim', A, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A, 'work/nx1b'), '--upstream', upP, '--bundle', String(BID), '--base', String(NX1)));
  const dnBad = X('kim', A, 'queue', 'done', 'u_kim~fl3', '--version', NX1b);
  kit(path.join(A, 'work', 'nx2'), ['SCR-01', 'SCR-02'], { gate: true, mode: 'post' }); NX2 = lastLine(X('kim', A, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A, 'work/nx2'), '--upstream', upP, '--bundle', String(BID), '--base', String(NX1)));
  const dnOk = X('kim', A, 'queue', 'done', 'u_kim~fl3', '--version', NX2);
  okT('시험237 ③ 「P.AXIS에 맡겨 채우기」(make-request + fill — 고른 의견 없이 대기열, 라벨 「기준 시안 관문 채우기」) → 결과 버전이 관문을 통과해야 queue done(미해결이 남은 버전은 거부 — 대기열로 관문 우회 못 함) → 고친 버전으로 끝냄',
    qF?.status === 'queued' && JSON.stringify(qF.fill) === '["lint"]' && qF.label === '기준 시안 관문 채우기' && tkF.status === 0 && dnBad.status !== 0 && /채우기 요청인데/.test(o(dnBad)) && /^stage_design-v\d+$/.test(NX2 || '') && dnOk.status === 0 && qOf('u_kim~fl3')?.status === 'done',
    [tkF, dnBad, dnOk].map(o).join('\n---\n') + JSON.stringify([qF && { s: qF.status, f: qF.fill, l: qF.label }]));
  // REV-build-3 F8: 인계 manifest가 아직 없을 때 개발 요청은 보류(대기열에 넣지 않음 — 안내)
  putPost('u_kim', { uuid: 'dv0', kind: 'make-request', project: 'p1', job: 'stage_dev', createdAt: '2026-11-30T15:55:00Z' }); const sDv0 = SY(); feed(sDv0); const qDv0 = qOf('u_kim~dv0');
  okT('시험248a(F8) 인계 없음: 디자인 인계 manifest가 없을 때 개발 요청(stage_dev)은 보류(이유 — 인계 없음·디자인 먼저 확정), 대기열에서 집을 수 없음',
    qDv0?.status === 'held' && /인계/.test(qDv0.reason || '') && sDv0.res('u_kim', 'dv0')?.status !== 'queued', JSON.stringify([qDv0, sDv0.res('u_kim', 'dv0')]));
  // ⑧ 확정 관문 pass → 최종 인계 manifest에 확정에 쓴 검사 기록 id·지문 · 인계 확인(개발 확정·dev fidelity·개발 접수가 쓰는 handoffChecksOk)
  const cfN2 = X('kim', A, 'version', 'confirm', NX2, '--by', '김운영'); const hc = spRun3({ op: 'hco', dir: A }).v || {};
  okT('시험238 확정 관문 pass → 최종 인계 manifest에 확정에 쓴 검사 기록 id·지문(checks — 판정 기록 사본 checks/log의 지문과 같음, gate confirm·rules gate-1) · 인계 확인(handoffChecksOk) 통과',
    cfN2.status === 0 && hc.h?.design_version === NX2 && /^GC-/.test(hc.h?.checks?.id || '') && !!hc.logHash && hc.h.checks.sha256 === hc.logHash && hc.h.checks.gate === 'confirm' && hc.h.checks.rules === 'gate-1' && hc.ok?.ok === true,
    o(cfN2) + JSON.stringify(hc));
  const lf = path.join(A, 'checks', 'log', `${(hc.h?.checks || {}).id}.yaml`); let hc2 = {}; if (fs.existsSync(lf)) { const orig = fs.readFileSync(lf, 'utf8'); fs.writeFileSync(lf, orig.replace(/detail: /, 'detail: 고친 ')); hc2 = spRun3({ op: 'hco', dir: A }).v || {}; fs.writeFileSync(lf, orig); }
  okT('시험238b 인계 뒤 확정 관문 기록을 고치면 인계 확인이 막음(지문 다름 — 개발 확정·dev fidelity·개발 접수가 이 확인을 씀)', hc2.ok?.ok === false && /지문/.test(hc2.ok?.note || ''), JSON.stringify(hc2.ok));
}
// 시험239 판정 규칙(설계 7절): pass만 통과 · na는 「해당 없음」 가능 항목 + 근거가 있을 때만 · fail·unverified·누락 막음 · 규칙 판이 다르면 막음
{
  const base = { rules: 'gate-1', gate: 'base', items: ['shots', 'prompt', 'assets', 'refs', 'lint', 'critique', 'lead'].map((k) => ({ item: k, result: 'pass' })).concat([{ item: 'distinct', result: 'na', na_reason: '시안 3종을 쓰지 않음' }, { item: 'borrow', result: 'na', na_reason: '참고 질서를 쓰지 않음' }]) };
  const mod = (k, ch) => ({ ...base, items: base.items.map((x) => (x.item === k ? { ...x, ...ch } : x)) }); const drop = (k) => ({ ...base, items: base.items.filter((x) => x.item !== k) });
  const vv = spRun3({ op: 'verdict', gate: 'base', recs: [base, mod('distinct', { na_reason: '' }), mod('lint', { result: 'na', na_reason: '이번엔 안 함' }), mod('lint', { result: 'fail' }), mod('critique', { result: 'unverified' }), drop('refs'), { ...base, rules: 'gate-0' }] }).v || [];
  const vc = spRun3({ op: 'verdict', gate: 'confirm', recs: [{ ...base, gate: 'confirm' }] }).v || [];
  okT('시험239 판정 규칙: pass만 통과 · 근거 없는 「해당 없음」은 막음 · 필수 항목은 「해당 없음」이 될 수 없음 · fail·unverified·누락은 막음 · 규칙 판(gate-1)이 다르면 막음 · 확정 관문은 인계 조건 판정이 없으면 막음',
    vv.length === 7 && vv[0]?.ok === true && vv[1]?.ok === false && /근거/.test(vv[1].left[0].detail) && vv[2]?.ok === false && /필수/.test(vv[2].left[0].detail) && vv[3]?.ok === false && vv[4]?.ok === false && vv[5]?.ok === false && vv[5].left[0].result === 'missing' && vv[6]?.ok === false
    && vc[0]?.ok === false && vc[0].left.some((x) => x.item === 'handoff' && x.result === 'missing'), JSON.stringify([vv, vc]));
}
// 시험240 화면·절차 연결(make-together 3): 팀데스크 · design 스킬 · teamdesk 스킬 · 대기열 문서 · 예약 지시문 · 계약
{
  const rdT = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } };
  const td = rdT('templates', 'teamdesk', 'teamdesk.html'); const bp = rdT('skills', 'design', 'references', 'basic-production.md'); const bn = rdT('skills', 'design', 'references', 'basic-bundle-next.md'); const bc = rdT('skills', 'design', 'references', 'basic-common.md');
  const sm = rdT('skills', 'design', 'references', 'submit.md'); const rv = rdT('skills', 'design', 'references', 'basic-revise.md'); const tsk = rdT('skills', 'teamdesk', 'SKILL.md'); const qd = rdT('skills', 'teamdesk', 'references', 'queue.md'); const sch = rdT('templates', 'scheduled', 'paxis-teamdesk-sync.md');
  okT('시험240 화면·절차 연결: 팀데스크(버전 카드 「검사 남음」·「기준 시안까지 n가지」·「기준 시안 준비됨」, 「기준 시안이 되려면 남은 것」 상자, 「P.AXIS에 맡겨 채우기」·「내 PC에서 채우기」 확인 팝업, 지정·확정 버튼 막기, 「다시 확인 필요」, 기준 바뀜 수정 안내, 토큰 색) · design 스킬(제출 필수/관문 나눔·국내 region·S5 관문 먼저·S7 확정 관문·checks·채우기·기준 바뀜) · teamdesk 스킬·queue.md·예약 지시문(관문·fill)',
    /data-wkfill=/.test(td) && /data-wkfillself=/.test(td) && td.includes("['[data-wkfill]'") && td.includes("['[data-wkfillself]'") && /기준 시안이 되려면 남은 것/.test(td) && /디자인 확정이 되려면 남은 것/.test(td) && /검사 남음/.test(td) && /기준 시안까지/.test(td) && /기준 시안 준비됨/.test(td) && /다시 확인 필요/.test(td) && /v\.stale \? `<p class="desk-sub">\$\{wbadge\('기준 바뀜'/.test(td) && /\.wk-gate \{[^}]*var\(--color-warning\)/.test(td) && /gBlock/.test(td)
    && /제출 때 필수/.test(bp) && /기준 시안 지정 때 관문/.test(bp) && /region: 국내/.test(bp) && /기준 시안 관문이 먼저/.test(bn) && /확정 관문/.test(bc) && /checks/.test(bc) && /제출 필수/.test(sm) && /design lint <버전> --check/.test(sm) && /관문 채우기/.test(rv) && /기준 바뀜 버전 고치기/.test(rv)
    && /품질 관문/.test(tsk) && /gate accept/.test(tsk) && /fill/.test(qd) && /gate <새 버전> --for base/.test(qd) && /관문 채우기/.test(sch), '');
}

// ---------- 시험241~250 Codex 검토(REV-build-3) 10건 — 수용 기록 위조(F1) · 인계·판정 기록 위조(F2) · --legacy 우회(F3) · candidate만으로 na(F4) · 버전 밖 lint 완전성(F5)
//  · 옛 인계 재사용(F6) · 합본 갈래 방식(F7) · 인계 없는 개발 접수·집을 때 재확인(F8) · 판정 사본 재사용(F9) · 쿼리 붙은 이미지(F10) ----------
{
  const itx = (j, k) => (j?.items || []).find((x) => x.item === k) || {};
  const gjAs = (actor, cwd, vid) => { const r = X(actor, cwd, 'gate', String(vid || 'x'), '--json'); try { return JSON.parse(r.stdout); } catch { return null; } };
  // F1 수용 기록 위조 — 팀원이 확정 권한자 이름으로 accept.yaml을 직접 만들어도(내 PC·커밋해 올려도) 관문은 인정하지 않음, 운영자 PC의 gate accept는 인정
  pullL(); const mG1 = man(L, G1) || {};
  const forged = YAML.stringify({ version: G1, sha256: mG1.sha256, items: [{ rule: 'contrast', by: '김운영', reason: '위조한 받아들임', at: '2026-11-30T16:00:00Z' }] });
  fs.mkdirSync(path.join(L, 'checks'), { recursive: true }); fs.writeFileSync(path.join(L, 'checks', `${G1}.accept.yaml`), forged);
  const f1a = gjAs('lee', L, G1);
  G(L, 'add', `checks/${G1}.accept.yaml`); G(L, 'commit', '-qm', `받아들임\n\nPaxis-Actor-GitHub: lee`); G(L, 'push', '-q', 'origin', 'HEAD:main');
  G(A, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main'); const f1b = gjAs('kim', A, G1);
  const acc = X('kim', A, 'gate', 'accept', String(G1), '--rule', 'contrast', '--reason', '운영자가 확인 — 대비 3.1은 장식 글자', '--by', '김운영'); const f1c = gjAs('kim', A, G1);
  const accY = rdY(path.join(A, 'checks', `${G1}.accept.yaml`)) || {};
  G(A, 'add', `checks/${G1}.accept.yaml`); G(A, 'commit', '-qm', `받아들임(운영자)\n\nPaxis-Actor-GitHub: kim`); const f1d = gjAs('kim', A, G1);
  okT('시험241(F1) 수용 기록 위조: 팀원 PC에서 확정 권한자 이름으로 만든 accept.yaml(커밋 전) → lint 그대로 미해결 · 팀원 커밋으로 올린 accept.yaml → 운영자 PC에서도 인정 안 함 · 운영자 PC gate accept(위조 항목은 버리고 새로) → 통과 · 운영자 커밋 뒤에도 통과',
    !!f1a && itx(f1a, 'lint').result !== 'pass' && !!f1b && itx(f1b, 'lint').result !== 'pass' && acc.status === 0 && itx(f1c, 'lint').result === 'pass' && !(accY.items || []).some((x) => /위조/.test(x.reason || '')) && itx(f1d, 'lint').result === 'pass',
    JSON.stringify([itx(f1a, 'lint'), itx(f1b, 'lint'), itx(f1c, 'lint'), itx(f1d, 'lint'), accY]) + o(acc));
  // F2 인계·판정 기록 위조 — 판정 사본과 manifest 지문을 함께 만들어 넣어도(확정 안 된 G1) 인계 확인이 막음
  const fg = spRun3({ op: 'forge', dir: A, version: G1, cid: 'GC-20261130-f0f0f0', hid: 'H-099' }).v || {};
  const f2a = spRun3({ op: 'hcid', dir: A, id: 'H-099', actor: 'lee' }).v; const f2b = spRun3({ op: 'hcid', dir: A, id: 'H-099', actor: 'kim' }).v;
  G(A, 'add', 'checks/log/GC-20261130-f0f0f0.yaml', 'handoffs/H-099'); G(A, 'commit', '-qm', `인계\n\nPaxis-Actor-GitHub: lee`, '--', 'checks/log/GC-20261130-f0f0f0.yaml', 'handoffs/H-099');
  const f2c = spRun3({ op: 'hcid', dir: A, id: 'H-099', actor: 'kim' }).v;
  const lastH = (spRun3({ op: 'hco', dir: A }).v || {}).h; // 위조 H-099가 마지막 인계 → 개발 접수 막힘
  putPost('u_kim', { uuid: 'dvF', kind: 'make-request', project: 'p1', job: 'stage_dev', createdAt: '2026-11-30T16:05:00Z' }); const sF = SY(); feed(sF); const qDvF = qOf('u_kim~dvF');
  G(A, 'rm', '-rq', 'checks/log/GC-20261130-f0f0f0.yaml', 'handoffs/H-099'); G(A, 'commit', '-qm', `위조 인계 지움\n\nPaxis-Actor-GitHub: kim`);
  okT('시험242(F2) 인계·판정 기록 위조: 판정 사본(confirm·pass)과 인계 manifest 지문을 함께 만들어도 — 팀원 PC(커밋 전)·확정 안 된 디자인 버전·팀원 커밋 모두 인계 확인 실패 · 그 인계로는 개발 접수 보류',
    fg.hid === 'H-099' && f2a?.ok === false && f2b?.ok === false && /확정/.test(f2b?.note || '') && f2c?.ok === false && lastH?.id === 'H-099' && qDvF?.status === 'held',
    JSON.stringify([fg, f2a, f2b, f2c, lastH && lastH.id, qDvF && { s: qDvF.status, r: qDvF.reason }]));
  // 합성 프로젝트(버전·대기열 파일만) — F4·F5·F7·F9
  const SYN = path.join(R, 'syn'); const vput = (id, extra = {}) => { fs.mkdirSync(path.join(SYN, 'versions', id, 'files'), { recursive: true }); fs.writeFileSync(path.join(SYN, 'versions', id, 'manifest.yaml'), YAML.stringify({ id, kind: 'stage_design', n: Number(id.split('-v')[1]), created_at: '2026-11-30T16:00:00Z', files: [], sha256: `S-${id}`, ...extra })); };
  const qput = (q) => { fs.mkdirSync(path.join(SYN, 'queue'), { recursive: true }); fs.writeFileSync(path.join(SYN, 'queue', `${q.id}.yaml`), YAML.stringify({ status: 'done', ...q })); };
  vput('stage_design-v1'); vput('stage_design-v2'); qput({ id: 'u_x~d2', job: 'stage_design', distinct: { pick: 'B', origin: 'reference' }, version: 'stage_design-v2', result: { versions: ['stage_design-v2'] } });
  vput('stage_design-v3', { based_on: 'stage_design-v1', merge: { main: 'stage_design-v1', branches: [{ version: 'stage_design-v2' }] } });
  vput('stage_design-v5', { candidate: { request: 'u_x~none', cid: 'A' } }); vput('stage_design-v6', { candidate: { request: 'u_x~d6', cid: 'A' } }); qput({ id: 'u_x~d6', job: 'stage_design', version: 'stage_design-v9', candidates: [{ cid: 'A', version: 'stage_design-v9', status: 'done' }], result: { versions: ['stage_design-v9'] } });
  vput('stage_design-v7', { candidate: { request: 'u_x~d7', cid: 'A' } }); qput({ id: 'u_x~d7', job: 'stage_design', candidates: [{ cid: 'A', version: 'stage_design-v7', status: 'done' }], result: { versions: ['stage_design-v7'] } });
  const e3 = spRun3({ op: 'eval', dir: SYN, id: 'stage_design-v3' }).v; const e5 = spRun3({ op: 'eval', dir: SYN, id: 'stage_design-v5' }).v; const e6 = spRun3({ op: 'eval', dir: SYN, id: 'stage_design-v6' }).v; const e7 = spRun3({ op: 'eval', dir: SYN, id: 'stage_design-v7' }).v;
  okT('시험243(F4) prompt 「해당 없음」은 실제 대기열 요청이 이 버전으로 이어졌을 때만: 없는 요청(candidate만)·다른 버전에 이어진 요청 → 실패 · 후보로 이어진 요청 → 해당 없음(근거)',
    itx(e5, 'prompt').result === 'fail' && itx(e6, 'prompt').result === 'fail' && itx(e7, 'prompt').result === 'na' && !!itx(e7, 'prompt').na_reason, JSON.stringify([itx(e5, 'prompt'), itx(e6, 'prompt'), itx(e7, 'prompt')]));
  okT('시험246(F7) 합본 갈래의 방식: 일반 주 계보(v1) + 참고 질서 시안 갈래(v2 — distinct.pick·origin reference) 합본 v3 → distinct·borrow 「해당 없음」이 아니라 근거 없음(실패)',
    itx(e3, 'distinct').result === 'fail' && itx(e3, 'borrow').result === 'fail' && /borrow\.md/.test(itx(e3, 'borrow').detail || ''), JSON.stringify([itx(e3, 'distinct'), itx(e3, 'borrow')]));
  // F5 버전 밖 lint 완전성
  { const h1 = '<!doctype html><p>1</p>'; const h2 = '<!doctype html><p>2</p>'; const sh = (t) => crypto.createHash('sha256').update(t).digest('hex');
    vput('stage_design-v8', { files: [{ path: 'SCR-01.html', stored: 'f1', sha256: sh(h1) }, { path: 'SCR-02.html', stored: 'f2', sha256: sh(h2) }], sha256: 'S8' });
    fs.writeFileSync(path.join(SYN, 'versions', 'stage_design-v8', 'files', 'f1'), h1); fs.writeFileSync(path.join(SYN, 'versions', 'stage_design-v8', 'files', 'f2'), h2);
    const T = [{ file: 'SCR-01.html', sha256: sh(h1) }, { file: 'SCR-02.html', sha256: sh(h2) }]; const res = (fs0) => fs0.map((f) => ({ rule: 'overflow', file: f, viewport: 1440, result: 'pass' }));
    const lintWith = (body) => { fs.mkdirSync(path.join(SYN, 'checks'), { recursive: true }); fs.writeFileSync(path.join(SYN, 'checks', 'stage_design-v8.lint.json'), JSON.stringify({ version: 'stage_design-v8', sha256: 'S8', mode: 'pre', spec: 'lint-1', unresolved: [], ...body })); return spRun3({ op: 'lint', dir: SYN, id: 'stage_design-v8' }).v || {}; };
    const l1 = lintWith({ results: res(['SCR-01.html', 'SCR-02.html']) }); const l2 = lintWith({ targets: T, results: res(['SCR-01.html']) }); const l3 = lintWith({ targets: T, results: res(['OTHER.html']) }); const l4 = lintWith({ targets: T, results: res(['SCR-01.html', 'SCR-02.html']) });
    okT('시험245(F5) 버전 밖 lint 완전성: targets 없음 → 통과 아님 · targets는 맞지만 결과에 화면 누락(SCR-02) → 확인 못함 · 무관한 화면(OTHER.html) 결과만 → 확인 못함 · 모든 화면 targets·결과 → 통과',
      l1.result !== 'pass' && l2.result === 'unverified' && /SCR-02/.test(l2.detail || '') && l3.result === 'unverified' && l4.result === 'pass', JSON.stringify([l1, l2, l3, l4])); }
  // F9 판정 사본 재사용 — 사본이 지금 계산과 다르거나 읽히지 않으면 새 기록
  { const r1 = spRun3({ op: 'run', dir: SYN, id: 'stage_design-v1' }).v || {}; const lf9 = path.join(SYN, 'checks', 'log', `${r1.id}.yaml`);
    const y9 = rdY(lf9) || {}; fs.writeFileSync(lf9, YAML.stringify({ ...y9, version: 'stage_design-v8', gate: 'confirm' })); const r2 = spRun3({ op: 'run', dir: SYN, id: 'stage_design-v1' }).v || {};
    fs.writeFileSync(path.join(SYN, 'checks', 'log', `${r2.id}.yaml`), ': : 깨짐 [['); const r3 = spRun3({ op: 'run', dir: SYN, id: 'stage_design-v1' }).v || {};
    const r4 = spRun3({ op: 'run', dir: SYN, id: 'stage_design-v1' }).v || {};
    okT('시험249(F9) 판정 사본 재사용: 사본(log)의 버전·관문이 바뀌었으면 재사용하지 않고 새 기록(반환 rec = 이 버전·이 관문, 지문 일치) · 사본이 깨졌으면 새 기록 · 그대로면 같은 기록 재사용',
      !!r1.id && r2.id && r2.id !== r1.id && r2.rec?.version === 'stage_design-v1' && r2.rec?.gate === 'base' && r2.hash === r2.recHash && r3.id && r3.id !== r2.id && r3.rec?.version === 'stage_design-v1' && r4.id === r3.id,
      JSON.stringify([r1.id, r2.id, r2.rec && [r2.rec.version, r2.rec.gate], r3.id, r4.id])); }
  // F10 쿼리·조각이 붙은 이미지 · srcset 후보마다 · url()
  { const pr = (list, htmls) => spRun3({ op: 'assets', list, htmls }).v || [];
    const p1 = pr([], ['<img src="https://cdn.example.com/a.jpg?v=1" alt="">']); const p2 = pr([], ['<img src="img/b.png#x" alt="">']); const p3 = pr([], ['<img srcset="img/c.webp?w=1 1x, https://y.example.com/d.avif 2x" alt="">']);
    const p4 = pr([], ['<div style="background:url(\'img/e.jpg?x=1\')"></div>']); const p5 = pr([{ file: 'img/b.png', source: 'https://example.com', license: 'CC0' }], ['<img src="img/b.png?v=2#x" alt="">']);
    okT('시험250(F10) 쿼리·조각 붙은 이미지: 외부 a.jpg?v=1 → 외부 주소 · 로컬 b.png#x → 출처 기록 없음 · srcset 후보마다(c.webp?w=1·외부 d.avif) · url(e.jpg?x=1) · 목록에 있는 b.png?v=2#x는 통과 · 제출 필수(submitRequiredCheck)와 관문이 같은 함수(assetsProblems)',
      p1.some((x) => /외부 주소/.test(x)) && p2.some((x) => /b\.png/.test(x)) && p3.some((x) => /c\.webp/.test(x)) && p3.some((x) => /외부 주소/.test(x)) && p4.some((x) => /e\.jpg/.test(x)) && p5.length === 0
      && (fs.readFileSync(path.join(LIB, 'tools', 'lib', 'shared.mjs'), 'utf8').match(/assetsProblems\(/g) || []).length >= 3, JSON.stringify([p1, p2, p3, p4, p5])); }
  // F6·F8 관문 이전 인계(checks 없음) — 그 인계로는 개발 접수 보류 · 다시 확정하면 새 판정에 이어진 새 인계(옛 인계는 그대로) → 개발 접수 · 집을 때 고정 인계 재확인
  { const hs0 = fs.existsSync(path.join(A, 'handoffs')) ? fs.readdirSync(path.join(A, 'handoffs')).filter((x) => /^H-\d+$/.test(x)).sort() : []; const hOld = hs0[hs0.length - 1]; const hf = path.join(A, 'handoffs', String(hOld), 'manifest.yaml');
    const hy = rdY(hf) || {}; delete hy.checks; fs.writeFileSync(hf, YAML.stringify(hy));
    putPost('u_kim', { uuid: 'dvOld', kind: 'make-request', project: 'p1', job: 'stage_dev', createdAt: '2026-11-30T16:10:00Z' }); const sO = SY(); feed(sO); const qO = qOf('u_kim~dvOld');
    const rc = X('kim', A, 'version', 'confirm', String(NX2), '--by', '김운영');
    const hs1 = fs.readdirSync(path.join(A, 'handoffs')).filter((x) => /^H-\d+$/.test(x)).sort(); const hNew = hs1[hs1.length - 1]; const hny = rdY(path.join(A, 'handoffs', hNew, 'manifest.yaml')) || {};
    putPost('u_kim', { uuid: 'dvNew', kind: 'make-request', project: 'p1', job: 'stage_dev', createdAt: '2026-11-30T16:12:00Z' }); const sN = SY(); feed(sN); const qN = qOf('u_kim~dvNew');
    okT('시험247(F6) 관문 이전 인계(checks 없음): 그 인계로는 개발 접수 보류 · 다시 확정하면 옛 인계는 지우지 않고 두고 새 판정에 이어진 새 인계를 만듦 → 개발 요청이 새 인계로 접수(queued)',
      qO?.status === 'held' && /관문 이전|다시 확정/.test(qO.reason || '') && fs.existsSync(hf) && hNew !== hOld && hny.design_version === NX2 && /^GC-/.test(hny.checks?.id || '') && qN?.status === 'queued' && qN?.pin?.manifest?.id === hNew,
      o(rc) + JSON.stringify([hOld, hNew, qO && qO.reason, qN && { s: qN.status, r: qN.reason, pin: qN.pin }]));
    const lf8 = path.join(A, 'checks', 'log', `${(hny.checks || {}).id}.yaml`); const org8 = fs.existsSync(lf8) ? fs.readFileSync(lf8, 'utf8') : null; if (org8) fs.writeFileSync(lf8, org8.replace(/detail: /, 'detail: 고친 '));
    const tk8 = X('kim', A, 'queue', 'take', 'u_kim~dvNew'); if (org8) fs.writeFileSync(lf8, org8);
    okT('시험248b(F8) 집을 때 재확인: 개발 요청을 집을 때 고정한 인계의 확정 관문 기록이 바뀌었으면 집지 않음(보류)', tk8.status !== 0 && /인계|관문/.test(o(tk8)) && qOf('u_kim~dvNew')?.status !== 'running', o(tk8)); }
  // F3 --legacy는 관문 이전 버전에만 — 새 버전 확정·채우기 작업 끝내기 거부
  { const lg1 = X('kim', A, 'version', 'confirm', String(G1), '--by', '김운영', '--legacy');
    putPost('u_kim', { uuid: 'fl4', kind: 'make-request', project: 'p1', job: 'stage_design_revise', base: NX2, picked: [], fill: ['lint'], said: [], prompt: { target: [], change: ['관문 채우기'], keep: [], basis: [], refused: [] }, createdAt: '2026-11-30T16:20:00Z' });
    const s4 = SY(); feed(s4); const tk4 = X('kim', A, 'queue', 'take', 'u_kim~fl4');
    kit(path.join(A, 'work', 'nx3'), ['SCR-01', 'SCR-02'], { gate: true, lintFail: true, mode: 'post' }); const NX3 = lastLine(X('kim', A, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A, 'work/nx3'), '--upstream', `stage_plan-v1@${PV.sha256}`, '--bundle', String(BID), '--base', String(NX2)));
    const dl4 = X('kim', A, 'queue', 'done', 'u_kim~fl4', '--version', NX3, '--legacy');
    okT('시험244(F3) --legacy 우회 막음: 관문 도입 뒤 만든 디자인 버전(G1)의 version confirm --legacy 거부(확정 기록 없음) · 채우기(fill) 작업의 queue done --legacy 거부 · 새 버전에 관문 표시(gate_rules)',
      lg1.status !== 0 && /관문 이전/.test(o(lg1)) && !(rdY(path.join(A, 'confirmations.yaml'))?.items || []).concat(fs.existsSync(path.join(A, 'confirmations')) ? fs.readdirSync(path.join(A, 'confirmations')).map((f) => rdY(path.join(A, 'confirmations', f))) : []).some((c) => c && c.version === G1 && c.status === 'confirmed')
      && tk4.status === 0 && dl4.status !== 0 && /legacy|관문 이전|채우기/.test(o(dl4)) && qOf('u_kim~fl4')?.status === 'running' && man(A, NX3)?.gate_rules === 'gate-1',
      [lg1, tk4, dl4].map(o).join('\n---\n')); }
}

if (SEQ_LAST <= 3) break seq; // 고른 시험이 3장까지면 여기서 멈춤

// ---------- 시험251~262 make-together 4b Claude 앱 통로(설계 4-1절·12절 4단계, 계약 C10 보완 「4b — 앱 통로」) ----------
//  대화 원문 없이 제출 · 스크립트·외부 요청 실행 안 됨 · manifest 밖 파일(작업 PC의 비공개 파일) 캡처·묶음에 안 들어감 · 원본 지문 불일치·자산 누락·원본 변경 → 보류
//  · 동시 변환·파생 묶음 저장 직후 중단 → 같은 묶음 하나·버전 하나 · ①과 같은 관문 · 스크립트로 그리는 화면 → 「정적 HTML로」 보류 · 권한 회수 계정 → 보류 · 팀데스크 구조 · 넘김 · 절차 연결
{
  const SH = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const { findChrome } = await import(pathToFileURL(path.join(TOOLS, 'ptdeck.mjs')).href);
  const CHROME = !!findChrome() && typeof WebSocket !== 'undefined';
  const PV1 = man(A, 'stage_plan-v1') || PV;
  const origHash = (files) => crypto.createHash('sha256').update([...files].map((f) => [f.name, f.sha256]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([n, s]) => `${n}\t${s}\n`).join('')).digest('hex');
  const appSrc = new Map(); let appN = 0;
  const appKit = (name, { html, extra = {}, prompt = {}, assets = true } = {}) => { const d = path.join(R, 'appsrc', name); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'SCR-01.html'), html ?? `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>앱 시안</title><style>body{margin:0}h1{font-size:48px;padding:40px}</style></head><body><h1>${name} 메인</h1><p>Claude 앱으로 만든 차분한 메인 화면입니다.</p><img src="hero.png" alt="사무실 사진" width="200" height="100"></body></html>`);
    fs.writeFileSync(path.join(d, 'hero.png'), PNG1);
    fs.writeFileSync(path.join(d, 'prompt.yaml'), YAML.stringify({ prompt: 1, stage: 'design', based_on: { plan: { version: 'stage_plan-v1', sha256: PV1.sha256 }, bundle: null, from: null }, intent: { concept: 'Claude 앱으로 만든 차분한 메인', audience: '40~60대 개인 투자자' }, keep: ['강조색은 한 화면 한 곳'], text: '확정 기획 stage_plan-v1의 메인(SCR-01)을 Claude 앱에서 차분한 톤으로 만든다.', ...prompt }));
    if (assets) fs.writeFileSync(path.join(d, 'assets.yaml'), YAML.stringify([{ kind: 'photo', file: 'hero.png', source: 'https://unsplash.com/photos/abc', license: 'Unsplash License', checked: '2026-11-30' }, { kind: 'font', file: 'Pretendard', source: 'https://github.com/orioncactus/pretendard', license: 'OFL-1.1', checked: '2026-11-30' }]));
    for (const [n, c] of Object.entries(extra)) fs.writeFileSync(path.join(d, n), c);
    return d; };
  const appPost = (acc, uuid, d, { at = '2026-11-30T17:00:00Z', extra = {}, shaOverride = null, sizeOf = {} } = {}) => {
    const names = fs.readdirSync(d).filter((f) => fs.statSync(path.join(d, f)).isFile()).sort();
    const files = names.map((n, i) => ({ name: n, asset: `as${uuid}${i}`.replace(/[^A-Za-z0-9]/g, '').padEnd(12, 'x').slice(0, 40), sha256: shaOf(path.join(d, n)), size: sizeOf[n] ?? fs.statSync(path.join(d, n)).size, type: 'text/plain' }));
    const n0 = ++appN; const id = `SUB-20261130T2${String(n0).padStart(5, '0')}-app-${acc.replace(/[^a-z0-9]/g, '')}-a${String(n0).padStart(3, '0')}`;
    const sha = shaOverride || origHash(files); appSrc.set(id, d);
    putPost(acc, { uuid, kind: 'submit', channel: 'app', project: 'p1', stage: 'stage_design', submission: id, sha256: sha, based_on: { plan: { version: 'stage_plan-v1' } }, original: { files }, text: 'Claude 앱에서 만든 것 올리기', createdAt: at, ...extra });
    return { id, sha, files, d, uuid, acc }; };
  // 예약 지시문 5-3 흉내: app_fetch 항목마다 원본을 save_to에 받음(Artifact read 대신 원본 폴더에서 복사)
  const appFeed = (s, { only = null, alsoBase = null } = {}) => { for (const x of s.writes.app_fetch || []) { if (only && !only.includes(x.submission)) continue; const src = appSrc.get(x.submission); if (!src) continue;
    for (const to of [x.save_to, ...(alsoBase ? [path.join(alsoBase, 'app', x.submission, x.name)] : [])]) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(src, x.name), to); } } };
  const SYE = (pc = 'pcA', env = {}) => { const w = path.join(R, `w${++wn}`); const r = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'desk', 'sync', '--config', path.join(R, pc, 'sync.yaml'), '--pulled', pulled, '--work', w], { cwd: path.join(R, pc), encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_TRANSCRIPTS: path.join(R, 'no-transcripts'), PAXIS_ACTOR_GITHUB: 'kim', ...env } });
    return { r, w, res: (acc, u) => { try { return JSON.parse(fs.readFileSync(path.join(w, 'push', 'results', `${acc}~${u}.json`), 'utf8')); } catch { return null; } }, writes: (() => { try { return JSON.parse(fs.readFileSync(path.join(w, '_writes.json'), 'utf8')); } catch { return {}; } })(), proj: (() => { try { return JSON.parse(fs.readFileSync(path.join(w, 'push', 'desk', 'p1.json'), 'utf8')); } catch { return null; } })() }; };
  const subDir = (d, id) => path.join(d, 'submissions', id);
  const vOfSub = (d, id) => vids(d).map((v) => man(d, v)).filter((m) => m && m.submission && m.submission.id === id);
  const isoOf = (id) => { try { return JSON.parse(fs.readFileSync(path.join(R, 'pcA', 'app', id, 'out', 'design', 'isolation.json'), 'utf8')); } catch { return null; } };
  const allBytes = (d) => { let s = ''; const walk = (x) => { if (!fs.existsSync(x)) return; for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) walk(p); else s += fs.readFileSync(p).toString('latin1') + fs.readFileSync(p).toString('utf8'); } }; walk(d); return s; };

  // 시험258 권한 회수·팀에 없는 계정·통로 섞임 → 보류(원본을 받기 전에 — 브라우저 없이)
  posts.u_zzz = posts.u_zzz || {};
  { const hq = X('kim', A, 'queue', 'held', 'u_kim~fl4', '--reason', '시험 정리 — 앱 통로 시험 전에 만드는 중 작업을 멈춤'); if (hq.status !== 0) console.log('△ 대기열 정리 실패: ' + o(hq).slice(-300)); }
  { const rv = appPost('u_choi', 'apRv', appKit('rv')); const nb = appPost('u_zzz', 'apNb', appKit('nb'));
    putPost('u_lee', { uuid: 'apMix', kind: 'submit', project: 'p1', stage: 'stage_design', submission: 'SUB-20261130T299999-app-ulee-zzzz', sha256: 'a'.repeat(64), based_on: { plan: { version: 'stage_plan-v1' } }, createdAt: '2026-11-30T17:00:00Z' });
    const s = SYE(); const r1 = s.res('u_choi', 'apRv'); const r2 = s.res('u_zzz', 'apNb'); const r3 = s.res('u_lee', 'apMix');
    okT('시험258 앱 통로 계정: 권한이 회수된 계정의 앱 제출 → 「보류 — 권한이 회수된」 · 팀 설정에 없는 팀데스크 계정 → 보류 · 내 PC 글(channel 없음)에 앱 통로 제출 번호 → 보류(통로가 섞이지 않음) · 어느 쪽도 원본을 받을 목록에 없음·버전 없음',
      r1?.status === 'held' && /권한이 회수/.test(r1.note) && r2?.status === 'held' && /팀 설정/.test(r2.note) && r3?.status === 'held' && /Claude 앱 통로의 제출 번호/.test(r3.note) && !(s.writes.app_fetch || []).some((x) => [rv.id, nb.id].includes(x.submission)) && !vOfSub(A, rv.id).length,
      o(s.r) + JSON.stringify([r1, r2, r3])); }

  // ---------- 시험263~267 Codex 검토 REV-build-4(F1·F2·F7 — 브라우저 없이 원본을 받기 전·받은 직후에 보류) ----------
  const dropPost = (acc, ...us) => { for (const u of us) delete posts[acc][u]; fs.writeFileSync(path.join(pulled, 'posts', `${acc}.json`), JSON.stringify({ items: posts[acc] })); };
  // 시험263(F1) 자산 소유권: 다른 사람이 먼저 쓴 asset id를 복사한 제출 → 보류(원본을 받지 않음) · 저장소 묶음(다른 계정)의 asset id 복사 → 보류 · 본인이 자기 자산을 다시 쓰는 것은 받음
  { const own = appPost('u_lee', 'apOwn', appKit('own'), { at: '2026-11-30T16:50:00Z' });
    putPost('u_park', { uuid: 'apCopy', kind: 'submit', channel: 'app', project: 'p1', stage: 'stage_design', submission: 'SUB-20261130T290001-app-upark-cp01', sha256: own.sha, based_on: { plan: { version: 'stage_plan-v1' } }, original: { files: own.files.map((f) => ({ ...f })) }, text: '복사 제출', createdAt: '2026-11-30T16:55:00Z' });
    const own2 = { uuid: 'apOwn2', kind: 'submit', channel: 'app', project: 'p1', stage: 'stage_design', submission: 'SUB-20261130T290002-app-ulee-ow02', sha256: own.sha, based_on: { plan: { version: 'stage_plan-v1' } }, original: { files: own.files.map((f) => ({ ...f })) }, text: '내 자산 다시', createdAt: '2026-11-30T16:56:00Z' }; putPost('u_lee', own2);
    const rid = 'SUB-20261130T290003-app-ukim-rp03'; const rsd = path.join(A, 'submissions', rid); fs.mkdirSync(rsd, { recursive: true });
    const rfiles = own.files.map((f, i) => ({ name: f.name, sha256: f.sha256, asset: `repoAsset${i}xxxx` }));
    fs.writeFileSync(path.join(rsd, 'submission.yaml'), YAML.stringify({ submission: 1, id: rid, project: 'p1', stage: 'stage_design', channel: 'app', by: { teamdesk: 'u_kim', name: '김운영' }, original: { sha256: origHash(rfiles), files: rfiles }, files: [], sha256: 'c'.repeat(64) }));
    const cfiles = own.files.map((f, i) => ({ ...f, asset: `repoAsset${i}xxxx` }));
    putPost('u_park', { uuid: 'apRepo', kind: 'submit', channel: 'app', project: 'p1', stage: 'stage_design', submission: 'SUB-20261130T290004-app-upark-rp04', sha256: origHash(cfiles), based_on: { plan: { version: 'stage_plan-v1' } }, original: { files: cfiles }, text: '저장소 묶음 복사', createdAt: '2026-11-30T16:57:00Z' });
    const s = SYE(); const rO = s.res('u_lee', 'apOwn'); const rC = s.res('u_park', 'apCopy'); const rO2 = s.res('u_lee', 'apOwn2'); const rR = s.res('u_park', 'apRepo');
    const fetched = (s.writes.app_fetch || []).map((x) => x.submission);
    fs.rmSync(rsd, { recursive: true, force: true }); dropPost('u_lee', 'apOwn', 'apOwn2'); dropPost('u_park', 'apCopy', 'apRepo');
    const td = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const sendApp = td.slice(td.indexOf('async function sendApp('), td.indexOf('// 「Claude 앱에서 만들기」 — 확인 팝업'));
    okT('시험263(F1) 자산 소유권: 다른 사람(u_lee)이 먼저 올린 자산 id·지문을 복사한 u_park 제출 → 「보류 — 다른 사람이 먼저 올린 자산」·원본 받을 목록에 없음 · 저장소의 다른 계정 묶음(u_kim)의 자산 id를 쓴 제출 → 보류 · 원래 제출과 본인이 자기 자산을 다시 쓴 제출은 받음(원본 받는 중) · 팀데스크는 원본 manifest에 올릴 때 받은 업로드 결과(id·sizeBytes·contentType)를 그대로 씀',
      rC?.status === 'held' && /다른 사람이 먼저 올린 자산/.test(rC.note) && rR?.status === 'held' && /다른 사람이 먼저 올린 자산/.test(rR.note) && rO?.status === 'received' && rO2?.status === 'received'
      && !fetched.includes('SUB-20261130T290001-app-upark-cp01') && !fetched.includes('SUB-20261130T290004-app-upark-rp04') && fetched.includes(own.id)
      && /size: Number\(r\.sizeBytes\)/.test(sendApp) && /type: String\(r\.contentType/.test(sendApp), JSON.stringify([rO, rC, rO2, rR, fetched]) + o(s.r).slice(-800)); }
  // 시험264(F2) 받은 원본의 실제 크기: 선언 size가 작은데 실제 파일이 큼 → 보류(해시 전에) · 실제 20MB 넘는 파일 → 보류 · 함수 단위(보통 파일만·파일별·합계·선언과 같음, 지문은 나눠 읽어 계산)
  { const dS = appKit('sz'); const dB = appKit('szbig'); fs.writeFileSync(path.join(dB, 'hero.png'), Buffer.alloc(21 * 1024 * 1024, 7));
    const pS = appPost('u_lee', 'apSz', dS, { at: '2026-11-30T16:58:00Z', sizeOf: { 'SCR-01.html': 10 } }); const pB = appPost('u_lee', 'apBig', dB, { at: '2026-11-30T16:58:30Z', sizeOf: { 'hero.png': 100 } });
    const s = SYE(); appFeed(s, { only: [pS.id, pB.id] }); const s2 = SYE(); const rS = s2.res('u_lee', 'apSz'); const rB = s2.res('u_lee', 'apBig');
    dropPost('u_lee', 'apSz', 'apBig');
    let fn = null; try { const d = fs.mkdtempSync(path.join(R, 'f2-')); fs.writeFileSync(path.join(d, 'a.html'), 'x'.repeat(100)); fs.mkdirSync(path.join(d, 'dir.png')); fs.writeFileSync(path.join(d, 'big.png'), Buffer.alloc(21 * 1024 * 1024, 1));
      fs.writeFileSync(path.join(d, 'h1.png'), Buffer.alloc(16 * 1024 * 1024, 2)); fs.writeFileSync(path.join(d, 'h2.png'), Buffer.alloc(16 * 1024 * 1024, 3));
      const P = (files) => SH.appFetchedProblem(d, files);
      fn = { ok: P([{ name: 'a.html', size: 100 }]), mis: P([{ name: 'a.html', size: 10 }]), dir: P([{ name: 'dir.png', size: 0 }]), big: P([{ name: 'big.png', size: 100 }]), tot: P([{ name: 'h1.png', size: 16 * 1024 * 1024 }, { name: 'h2.png', size: 16 * 1024 * 1024 }]),
        hash: SH.appFileHash(path.join(d, 'big.png')) === shaOf(path.join(d, 'big.png')) };
      fs.rmSync(d, { recursive: true, force: true }); } catch (e) { fn = { err: String(e && e.message || e) }; }
    okT('시험264(F2) 실제 크기: 선언 size(10)보다 큰 실제 HTML → 「보류 — 받은 원본의 실제 크기가 선언과 다릅니다」 · 실제 21MB 사진(선언 100) → 「보류 — … 20MB」 · 버전 없음 · 함수: 맞으면 null · 선언과 다름 · 보통 파일 아님(폴더) · 파일별 20MB · 합계 30MB · 지문은 나눠 읽어도 sha256과 같음',
      rS?.status === 'held' && /실제 크기/.test(rS.note) && rB?.status === 'held' && /20MB/.test(rB.note) && !vOfSub(A, pS.id).length && !vOfSub(A, pB.id).length
      && fn && fn.ok === null && /실제 크기/.test(fn.mis || '') && /보통 파일/.test(fn.dir || '') && /20MB/.test(fn.big || '') && /30MB/.test(fn.tot || '') && fn.hash === true, JSON.stringify([rS, rB, fn])); }
  // 시험267(F7) 화면 식별자 중복: SCR-01.html + SCR-01.htm(확장자만 다름)·SCR-01.html + scr-01.htm(대소문자) → 올리기 전(팀데스크)·동기화(원본 받기 전 보류)·공통 제출 검사(bundleSubmitCheck) 모두 거부
  { const dD = appKit('dup', { extra: { 'SCR-01.htm': '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>s</title></head><body><h1>둘째</h1></body></html>' } });
    const pD = appPost('u_lee', 'apDup', dD, { at: '2026-11-30T16:59:00Z' }); const s = SYE(); const rD = s.res('u_lee', 'apDup'); const fD = (s.writes.app_fetch || []).some((x) => x.submission === pD.id); dropPost('u_lee', 'apDup');
    const mk = (names) => names.map((n, i) => ({ name: n, asset: `dupAsset${i}xxxx`, sha256: String(i).repeat(64).slice(0, 64), size: 10 }));
    const oc = (names) => { const files = mk(names); return SH.appOriginalCheck({ original: { files }, sha256: origHash(files) }).errors; };
    const e1 = oc(['SCR-01.html', 'SCR-01.htm', 'prompt.yaml']); const e2 = oc(['SCR-01.html', 'scr-01.htm', 'prompt.yaml']); const e0 = oc(['SCR-01.html', 'SCR-02.htm', 'prompt.yaml']);
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const blk = src.slice(src.indexOf('// ---- 앱 통로(make-together 4b) 시작'), src.indexOf('// ---- 앱 통로 끝'));
    let k = null; try { k = new Function(`${blk}; return { appFilesCheck };`)(); } catch (e) { k = null; }
    const fl = (names) => (k ? k.appFilesCheck(names.map((n) => ({ name: n, size: 10 })).concat([{ name: 'prompt.yaml', size: 10 }, { name: 'assets.yaml', size: 10 }])) : ['(함수 없음)']);
    const t1 = fl(['SCR-01.html', 'SCR-01.htm']); const t2 = fl(['SCR-01.html', 'scr-01.HTM']); const t0 = fl(['SCR-01.html', 'SCR-02.html']);
    const bd = fs.mkdtempSync(path.join(R, 'f7-')); fs.mkdirSync(path.join(bd, 'design', 'shots'), { recursive: true });
    for (const n of ['SCR-01.html', 'scr-01.htm']) fs.writeFileSync(path.join(bd, n), '<!doctype html><title>s</title>');
    for (const n of ['SCR-01-1440.png', 'SCR-01-390.png', 'scr-01-1440.png', 'scr-01-390.png']) fs.writeFileSync(path.join(bd, 'design', 'shots', n), PNG1);
    fs.writeFileSync(path.join(bd, 'design', 'shots.yaml'), YAML.stringify(['SCR-01', 'scr-01'].flatMap((sc) => [1440, 390].map((w) => ({ screen: sc, shot: `${sc}-${w}`, viewport: { w, h: 900 }, file: `design/shots/${sc}-${w}.png` })))));
    fs.writeFileSync(path.join(bd, 'design', 'assets.yaml'), '[]\n'); fs.writeFileSync(path.join(bd, 'design', 'run.json'), '{}');
    const bm = SH.bundleSubmitCheck(bd); fs.rmSync(path.join(bd, 'scr-01.htm')); fs.writeFileSync(path.join(bd, 'design', 'shots.yaml'), YAML.stringify([1440, 390].map((w) => ({ screen: 'SCR-01', shot: `SCR-01-${w}`, viewport: { w, h: 900 }, file: `design/shots/SCR-01-${w}.png` })))); const bm0 = SH.bundleSubmitCheck(bd);
    fs.rmSync(bd, { recursive: true, force: true });
    okT('시험267(F7) 화면 식별자 중복: 동기화 — SCR-01.html·SCR-01.htm 제출은 원본을 받기 전에 「보류 — 화면 식별자가 겹칩니다」 · appOriginalCheck(html·htm, 대소문자) 거부·다른 화면은 통과 · 팀데스크 올리기 전 검사(html·htm, 대소문자) 거부·다른 화면은 통과 · bundleSubmitCheck(SCR-01·scr-01 화면) 거부·하나면 통과',
      rD?.status === 'held' && /화면 식별자/.test(rD.note) && !fD && e1.some((x) => /화면 식별자/.test(x)) && e2.some((x) => /화면 식별자/.test(x)) && !e0.some((x) => /화면 식별자/.test(x))
      && t1.some((x) => /화면 식별자/.test(x)) && t2.some((x) => /화면 식별자/.test(x)) && !t0.some((x) => /화면 식별자/.test(x)) && bm.some((x) => /화면 식별자/.test(x)) && !bm0.some((x) => /화면 식별자/.test(x)),
      JSON.stringify([rD, e1, e2, e0, t1, t2, t0, bm, bm0])); }

  const BG = browserGate({ have: CHROME, n: 7, label: '시험251~257 앱 통로 격리 캡처' });
  if (!BG.run) { skipN += BG.skip; failN += BG.fail; console.log(BG.line); }
  else {
    // 시험251 정상 제출: 원본 받을 목록 → 받은 뒤 격리 캡처·lint·파생 묶음 → 버전 하나(대화 원문 없음) → 다시 돌려도 같은 버전
    const a1 = appPost('u_lee', 'ap1', appKit('a1'));
    const talk = appPost('u_lee', 'ap1t', appKit('a1t'), { extra: { conversation: [{ role: 'user', text: '대화 원문' }] } });
    const s1 = SYE(); const r1a = s1.res('u_lee', 'ap1'); const fl = (s1.writes.app_fetch || []).filter((x) => x.submission === a1.id); const rT = s1.res('u_lee', 'ap1t');
    appFeed(s1, { only: [a1.id] }); const s2 = SYE(); const r1b = s2.res('u_lee', 'ap1');
    const vs1 = vOfSub(A, a1.id); const m1 = vs1[0] || {}; const sd = subDir(A, a1.id); const sm = rdY(path.join(sd, 'submission.yaml')) || {}; const fy = rdY(path.join(sd, 'files.yaml')) || {};
    let lint = {}; try { lint = JSON.parse(fs.readFileSync(path.join(sd, 'design', 'lint.json'), 'utf8')); } catch { lint = {}; }
    const shots = rdY(path.join(sd, 'design', 'shots.yaml')) || [];
    const s3 = SYE(); const r1c = s3.res('u_lee', 'ap1'); const nAfter = vOfSub(A, a1.id).length;
    const noTalk = ![JSON.stringify(sm), JSON.stringify(fy), JSON.stringify(posts.u_lee.ap1)].some((t) => /"(conversation|transcript|messages|chat)"/.test(t));
    okT('시험251 앱 통로 정상: 첫 동기화는 원본 받을 목록(app_fetch — 파일 4개·save_to)·「원본 받는 중」 → 받은 뒤 격리 캡처(1440·390)·lint(화면 지문 targets)·파생 묶음(원본 + 캡처·검사, 원본 지문·파생 지문 둘 다, 제작·제출 계정 u_lee, 묶음 등록 계정 kim) → 버전 하나(submission channel app·original_sha256·registered_by) · 원격에 올라감 · 다시 돌려도 같은 버전 · 대화 원문 칸 없음(글에 대화 원문이 있으면 보류)',
      r1a?.status === 'received' && r1a.fetching === true && fl.length === 4 && fl.every((x) => x.save_to.startsWith(path.join(R, 'pcA', 'app', a1.id))) && rT?.status === 'held' && /대화 원문/.test(rT.note)
      && r1b?.status === 'recorded' && vs1.length === 1 && m1.submission?.channel === 'app' && m1.submission?.original_sha256 === a1.sha && m1.submission?.registered_by === 'kim' && m1.submission?.account === 'u_lee' && m1.submission?.sha256 === sm.sha256
      && sm.channel === 'app' && sm.original?.sha256 === a1.sha && sm.by?.teamdesk === 'u_lee' && sm.registered_by?.github === 'kim' && fy.original?.files?.length === 4
      && ['SCR-01.html', 'hero.png', 'prompt.yaml', 'assets.yaml', 'design/shots/SCR-01-1440.png', 'design/shots/SCR-01-390.png', 'design/isolation.json', 'design/run.json', 'files.yaml', 'check.json'].every((f) => fs.existsSync(path.join(sd, f)))
      && lint.isolated === true && lint.targets?.[0]?.file === 'SCR-01.html' && lint.targets[0].sha256 === shaOf(path.join(sd, 'SCR-01.html')) && shots.some((x) => x.viewport?.w === 1440) && shots.some((x) => x.viewport?.w === 390)
      && G(bare, 'cat-file', '-e', `main:submissions/${a1.id}/submission.yaml`).status === 0 && G(bare, 'cat-file', '-e', `main:versions/${m1.id}/manifest.yaml`).status === 0
      && (r1c === null || r1c.version === m1.id) && nAfter === 1 && noTalk,
      [s1.r, s2.r].map(o).join('\n---\n').slice(-3000) + JSON.stringify([r1a, rT, r1b, r1c, m1.submission, sm.original && sm.original.sha256, fl.length]));

    // 시험252 스크립트·외부 요청이 실행되지 않음 — 스크립트가 DOM을 바꾸고 fetch·외부 이미지·외부 CSS를 부르는 HTML(시험용 서버가 받은 요청 0)
    const http = await import('node:http'); let hits = 0; const srv = http.createServer((q, res) => { hits++; res.end('x'); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
    const scrHtml = (img) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>s</title><link rel="stylesheet" href="http://127.0.0.1:${port}/x.css"></head><body><h1 id="m">정적 제목</h1><p>본문 글</p>${img ? `<img src="http://127.0.0.1:${port}/ext.png" alt="외부">` : ''}<script>document.getElementById('m').textContent='스크립트 실행됨'; fetch('http://127.0.0.1:${port}/f');</script></body></html>`;
    const a2 = appPost('u_lee', 'ap2', appKit('a2', { html: scrHtml(false) }), { at: '2026-11-30T17:01:00Z' }); const a2x = appPost('u_lee', 'ap2x', appKit('a2x', { html: scrHtml(true) }), { at: '2026-11-30T17:01:30Z' });
    const s4 = SYE(); appFeed(s4, { only: [a2.id, a2x.id] }); const s5 = SYE(); await new Promise((r) => setTimeout(r, 300));
    const r2 = s5.res('u_lee', 'ap2'); const r2x = s5.res('u_lee', 'ap2x'); let iso2 = {}; try { iso2 = JSON.parse(fs.readFileSync(path.join(subDir(A, a2.id), 'design', 'isolation.json'), 'utf8')); } catch { iso2 = {}; } const iso2x = isoOf(a2x.id) || {};
    srv.close();
    okT('시험252 스크립트·외부 요청 실행 안 됨: 시험용 서버가 받은 요청 0(스크립트 fetch·외부 CSS·외부 이미지 모두) · 격리 캡처의 화면 글은 원래 「정적 제목」(스크립트가 바꾼 글 아님) · 막은 외부 요청 기록 · 스크립트 있는 정적 화면은 버전이 됨 · 외부 주소 사진은 제출 필수(자산 — ①과 같은 함수)로 보류',
      hits === 0 && r2?.status === 'recorded' && /정적 제목/.test(iso2.probes?.['SCR-01']?.text || '') && !/스크립트 실행됨/.test(JSON.stringify(iso2)) && (iso2.blocked || []).some((b) => b.kind === 'external' && /x\.css/.test(b.url)) && iso2.scripts === 'disabled'
      && r2x?.status === 'held' && /외부 주소/.test(r2x.note) && (iso2x.blocked || []).some((b) => /ext\.png/.test(b.url)) && !fs.existsSync(subDir(A, a2x.id)),
      `hits=${hits} ` + JSON.stringify([r2, r2x, iso2.probes, iso2.blocked, iso2x.blocked]));

    // 시험253 manifest 밖 파일(작업 PC의 비공개 파일): 받은 폴더 옆·임시 폴더 옆·절대 file:// 주소의 secret.txt를 ../·file:///·iframe·img·object로 참조 → 읽지 않음, 보류, 묶음 없음
    const SECRET = 'PAXIS-SECRET-CONTENT-7731'; const secA = path.join(R, 'pcA', 'app', 'secret.txt'); const secT = path.join(os.tmpdir(), 'secret.txt'); const secR = path.join(R, 'secret.txt');
    for (const f of [secA, secR]) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, SECRET); } const hadT = fs.existsSync(secT); if (!hadT) fs.writeFileSync(secT, SECRET);
    const fu = pathToFileURL(secR).href;
    const a3 = appPost('u_lee', 'ap3', appKit('a3', { html: `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>s</title></head><body><h1>비공개 파일 시험</h1><img src="../secret.txt" alt="a"><img src="${fu}" alt="b"><iframe src="../secret.txt" title="c"></iframe><iframe src="${fu}" title="d"></iframe><object data="../../secret.txt"></object><img src="%2e%2e/secret.txt" alt="e"></body></html>` }), { at: '2026-11-30T17:02:00Z' });
    const s6 = SYE(); appFeed(s6, { only: [a3.id] }); const s7 = SYE(); const r3 = s7.res('u_lee', 'ap3'); const iso3 = isoOf(a3.id) || {};
    const outBytes = allBytes(path.join(R, 'pcA', 'app', a3.id, 'out')); const repoHas = G(A, 'grep', '-l', SECRET).stdout.trim();
    if (!hadT) fs.rmSync(secT, { force: true });
    okT('시험253 manifest 밖 파일: 작업 PC의 비공개 secret.txt를 ../·%2e%2e·file:///·iframe·img·object로 참조해도 — 격리 캡처 결과(캡처·검사 기록)에 내용이 없음 · iframe 안 글도 비어 있음 · 막은 요청(로컬·file) 기록 · 「보류 — 원본 manifest에 없는 파일」 · 파생 묶음·버전 없음 · 저장소에 내용 없음',
      r3?.status === 'held' && /원본 manifest에 없는 파일/.test(r3.note) && !outBytes.includes(SECRET) && !JSON.stringify(iso3).includes(SECRET) && (iso3.probes?.['SCR-01']?.frames || []).every((t) => !t || !t.includes(SECRET))
      && (iso3.blocked || []).some((b) => b.kind === 'local' && /secret\.txt/.test(b.url)) && (iso3.blocked || []).some((b) => b.kind === 'file') && !fs.existsSync(subDir(A, a3.id)) && !vOfSub(A, a3.id).length && !repoHas,
      JSON.stringify([r3, iso3.blocked, iso3.probes, repoHas]));

    // 시험254 원본 지문 불일치·자산 누락·원본 변경 → 보류
    const a4a = appPost('u_lee', 'ap4a', appKit('a4a'), { at: '2026-11-30T17:03:00Z' });
    const a4b = appPost('u_lee', 'ap4b', appKit('a4b'), { at: '2026-11-30T17:03:10Z', shaOverride: 'b'.repeat(64) });
    const a4c = appPost('u_lee', 'ap4c', appKit('a4c', { html: '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>s</title></head><body><h1>사진 누락</h1><img src="hero.png" alt="a"><img src="team.jpg" alt="b"></body></html>' }), { at: '2026-11-30T17:03:20Z' });
    const a4d = appPost('u_lee', 'ap4d', appKit('a4d'), { at: '2026-11-30T17:03:30Z' });
    const s8 = SYE(); appFeed(s8, { only: [a4a.id, a4c.id, a4d.id] });
    try { fs.appendFileSync(path.join(R, 'pcA', 'app', a4a.id, 'SCR-01.html'), '<!-- 올린 뒤 바뀜 -->'); } catch { /* 고치기 전 도구 — 받을 목록이 없음 */ }
    const s9 = SYE('pcA', { PAXIS_APP_STOP: 'after-save' }); const r4dStop = s9.res('u_lee', 'ap4d');
    const sd4 = subDir(A, a4d.id); const had4 = fs.existsSync(path.join(sd4, 'submission.yaml')); if (had4) fs.appendFileSync(path.join(sd4, 'SCR-01.html'), '<!-- 묶음 안 원본 바뀜 -->');
    const s10 = SYE(); const r4a = s10.res('u_lee', 'ap4a') || s9.res('u_lee', 'ap4a'); const r4b = s10.res('u_lee', 'ap4b') || s8.res('u_lee', 'ap4b'); const r4c = s10.res('u_lee', 'ap4c') || s9.res('u_lee', 'ap4c'); const r4d = s10.res('u_lee', 'ap4d');
    okT('시험254 원본 지문 불일치(받은 파일이 글의 manifest와 다름)·원본 manifest 지문이 글과 다름·자산 누락(HTML이 쓰는 team.jpg를 올리지 않음)·원본 변경(저장한 파생 묶음 안 원본이 바뀜) → 모두 「보류 — 이유」, 버전 없음',
      r4a?.status === 'held' && /원본 지문이 다릅니다|실제 크기/.test(r4a.note) && r4b?.status === 'held' && /원본 manifest 지문/.test(r4b.note) && r4c?.status === 'held' && /team\.jpg/.test(r4c.note) && had4 && r4dStop?.status === 'received' && r4d?.status === 'held' && /바뀜|원본/.test(r4d.note)
      && ![a4a, a4b, a4c, a4d].some((a) => vOfSub(A, a.id).length),
      JSON.stringify([r4a, r4b, r4c, r4dStop, r4d]) + o(s10.r).slice(-1500));
    fs.rmSync(sd4, { recursive: true, force: true });

    // 시험255 파생 묶음 저장 직후 중단 → 다음 동기화가 같은 묶음 그대로(지문 같음) 하나·버전 하나 · 운영자 PC 두 대 동시 변환 → 원격에 묶음 하나·버전 하나
    const a5 = appPost('u_lee', 'ap5', appKit('a5'), { at: '2026-11-30T17:04:00Z' });
    const s11 = SYE(); appFeed(s11, { only: [a5.id] }); const s12 = SYE('pcA', { PAXIS_APP_STOP: 'after-save' }); const shaStop = (rdY(path.join(subDir(A, a5.id), 'submission.yaml')) || {}).sha256; const vStop = vOfSub(A, a5.id).length;
    const s13 = SYE(); const r5 = s13.res('u_lee', 'ap5'); const m5 = vOfSub(A, a5.id); const commits5 = G(A, 'log', '--format=%H', '--', `submissions/${a5.id}`).stdout.trim().split('\n').filter(Boolean).length;
    okT('시험255 파생 묶음 저장 직후 중단: 묶음은 저장됐고 버전 없음 → 다음 동기화가 그 묶음을 그대로(지문 같음) 커밋·버전 하나 · 묶음 폴더 커밋 하나',
      !!shaStop && vStop === 0 && r5?.status === 'recorded' && m5.length === 1 && m5[0].submission.sha256 === shaStop && commits5 === 1, JSON.stringify([shaStop, vStop, r5, m5.map((m) => m.submission), commits5]));
    // 동시 변환: B도 최신을 받은 뒤, 두 운영자 PC가 같은 앱 제출을 동시에 처리
    G(B, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
    const a6 = appPost('u_lee', 'ap6', appKit('a6'), { at: '2026-11-30T17:05:00Z' });
    const s14 = SYE(); appFeed(s14, { only: [a6.id], alsoBase: path.join(R, 'pcB') });
    const runAsync = (pc) => new Promise((res) => { const w = path.join(R, `w${++wn}`); const c = spawn(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'desk', 'sync', '--config', path.join(R, pc, 'sync.yaml'), '--pulled', pulled, '--work', w], { cwd: path.join(R, pc), env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_TRANSCRIPTS: path.join(R, 'no-transcripts'), PAXIS_ACTOR_GITHUB: 'kim' } }); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => res({ code, out, w })); });
    const [cA, cB] = await Promise.all([runAsync('pcA'), runAsync('pcB')]);
    const rr = (w) => { try { return JSON.parse(fs.readFileSync(path.join(w, 'push', 'results', 'u_lee~ap6.json'), 'utf8')); } catch { return null; } };
    const s15 = SYE(); const r6 = s15.res('u_lee', 'ap6') || rr(cA.w) || rr(cB.w);
    const remoteCommits = G(bare, 'log', '--format=%H', 'main', '--', `submissions/${a6.id}`).stdout.trim().split('\n').filter(Boolean).length;
    const remoteVers = G(bare, 'grep', '-l', a6.id, 'main', '--', 'versions').stdout.trim().split('\n').filter((l) => /manifest\.yaml$/.test(l)).length;
    G(A, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main'); const m6 = vOfSub(A, a6.id);
    okT('시험255 동시 변환: 운영자 PC 두 대가 같은 앱 제출을 동시에 변환·묶음 → 원격에 파생 묶음 커밋 하나 · 그 제출의 버전 manifest 하나 · 처리 결과 recorded',
      remoteCommits === 1 && remoteVers === 1 && m6.length === 1 && (r6 === null || ['recorded', 'received'].includes(r6.status)) && [rr(cA.w), rr(cB.w), r6].filter(Boolean).every((x) => x.status !== 'held'),
      `${remoteCommits}/${remoteVers}/${m6.length} ` + JSON.stringify([rr(cA.w), rr(cB.w), r6]) + cA.out.slice(-1200) + '\n---B\n' + cB.out.slice(-1200));

    // 시험256 ①과 같은 관문·제출 필수: 앱 버전의 gate는 ① 버전과 같은 항목(같은 함수) · assets.yaml 없음 → 제출 필수 모자람 보류 · 현황의 「검사 남음」·「기준 시안이 되려면 남은 것」
    const gApp = gj(m1.id, 'base'); const gPc = gj('stage_design-v1', 'base'); const keysOf = (j) => (j?.items || []).map((x) => x.item).sort().join(',');
    const a7 = appPost('u_lee', 'ap7', appKit('a7', { assets: false }), { at: '2026-11-30T17:06:00Z' }); const s16 = SYE(); appFeed(s16, { only: [a7.id] }); const s17 = SYE(); const r7 = s17.res('u_lee', 'ap7');
    const pv1 = (s17.proj?.work?.versions || []).find((v) => v.id === m1.id) || {};
    const itx = (j, k) => (j?.items || []).find((x) => x.item === k) || {};
    okT('시험256 ①과 같은 관문: 앱 버전도 같은 gate 명령·같은 항목(①의 버전과 항목 목록 같음) — 캡처·제작 프롬프트·자산은 통과, 참고·비평·디자인파트장은 남음(기준 시안이 되려면 남은 것) · 현황에 gate(검사 남음·남은 것)·submission channel app · assets.yaml 없는 앱 제출은 제출 필수 모자람으로 보류(①과 같은 bundleSubmitCheck)',
      !!gApp && keysOf(gApp) === keysOf(gPc) && itx(gApp, 'shots').result === 'pass' && itx(gApp, 'prompt').result === 'pass' && itx(gApp, 'assets').result === 'pass' && itx(gApp, 'refs').result !== 'pass' && itx(gApp, 'lead').result !== 'pass'
      && pv1.gate?.base?.ok === false && pv1.gate.base.left.length > 0 && pv1.submission?.channel === 'app' && r7?.status === 'held' && /제출 필수/.test(r7.note) && /assets\.yaml/.test(r7.note),
      JSON.stringify([keysOf(gApp), keysOf(gPc), r7, pv1.gate]));

    // 시험257 스크립트로 그리는 화면(본문이 비고 스크립트가 채움) → 캡처가 빔 → 「보류 — 정적 HTML로 다시 내 주세요」
    const a8 = appPost('u_lee', 'ap8', appKit('a8', { html: '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>s</title></head><body><div id="root"></div><script>document.getElementById("root").innerHTML = "<h1>스크립트가 그린 화면</h1><p>본문</p>";</script></body></html>' }), { at: '2026-11-30T17:07:00Z' });
    const s18 = SYE(); appFeed(s18, { only: [a8.id] }); const s19 = SYE(); const r8 = s19.res('u_lee', 'ap8');
    okT('시험257 스크립트로 그리는 화면 → 격리 캡처가 비어 「보류 — 정적 HTML로 다시 내 주세요」, 묶음·버전 없음',
      r8?.status === 'held' && /정적 HTML로 다시/.test(r8.note) && !fs.existsSync(subDir(A, a8.id)) && !vOfSub(A, a8.id).length, JSON.stringify(r8));
  }

  // 시험259 팀데스크 구조: 앱 통로 구간을 떼어 계산(지문 규칙이 도구와 같음·제출 번호·prompt.yaml 최소 검사·파일 검사·시작 프롬프트) + 화면 연결(버튼·확인 팝업·양식·문구)
  { const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const blk = src.slice(src.indexOf('// ---- 앱 통로(make-together 4b) 시작'), src.indexOf('// ---- 앱 통로 끝'));
    let k = null; try { k = new Function(`${blk}; return { appFileProblem, appManifestHash, appSubId, appPromptCheck, appFilesCheck, appStartPrompt, APP_UPLOAD_TYPE };`)(); } catch (e) { k = e; }
    let calc = false; try {
      const fs3 = [{ name: 'SCR-01.html', sha256: '1'.repeat(64) }, { name: 'assets.yaml', sha256: '2'.repeat(64) }, { name: 'Hero 사진.png', sha256: '3'.repeat(64) }, { name: 'prompt.yaml', sha256: '4'.repeat(64) }];
      const hBrowser = await k.appManifestHash(fs3); const id = k.appSubId('u_lee');
      const good = YAML.stringify({ prompt: 1, stage: 'design', based_on: { plan: { version: 'stage_plan-v1', sha256: PV1.sha256 }, bundle: null, from: null }, intent: { concept: '차분한 메인' }, keep: ['강조색 한 곳'], text: '지시문\n둘째 줄' });
      const plan = { version: 'stage_plan-v1', sha256: PV1.sha256 };
      const e0 = k.appPromptCheck(good, plan); const e1 = k.appPromptCheck(good.replace(/keep:[\s\S]*?text:/, 'text:'), plan); const e2 = k.appPromptCheck(good, { ...plan, sha256: 'f'.repeat(64) }); const e3 = k.appPromptCheck(`${good}conversation: 안녕\n`, plan);
      const tool0 = SH.promptYamlCheck(A, YAML.parse(good), { atSync: true }).errors;
      const fc = k.appFilesCheck([{ name: 'SCR-01.html', size: 10 }, { name: 'prompt.yaml', size: 10 }]);
      const sp = k.appStartPrompt('제출 시험', { plan, summary: { summary: '증권 메인', screens: [{ id: 'SCR-01', name: '메인', purpose: '신뢰' }], scenes: [] }, decide_first: SH.APP_DECIDE_FIRST, refs_where: SH.APP_REFS_WHERE });
      calc = hBrowser === SH.appOrigHash(fs3) && hBrowser === origHash(fs3) && SH.APP_SUB_RE.test(id) && SH.SUB_ID_RE.test(id) && !SH.APP_SUB_RE.test('SUB-20261130T000000-lee-abcd')
        && e0.length === 0 && tool0.length === 0 && e1.some((x) => /keep/.test(x)) && e2.some((x) => /지금 확정 기획/.test(x)) && e3.some((x) => /대화 원문/.test(x))
        && k.appFileProblem('x.exe') && k.appFileProblem('../a.html') && k.appFileProblem('notes.yaml') && k.appFileProblem('prompt.yaml') === null && k.appFileProblem('Hero 사진.png') === null && SH.appFileProblem('x.exe') && SH.appFileProblem('prompt.yaml') === null
        && fc.some((x) => /assets\.yaml/.test(x)) && k.APP_UPLOAD_TYPE.html === 'text/plain' && k.APP_UPLOAD_TYPE.svg === 'text/plain'
        && sp.includes(PV1.sha256) && /paxis-app/.test(sp) && /P\.AXIS 앱/.test(sp) && /대화 원문은 올리지 않습니다/.test(sp) && /GDWEB/.test(sp) && /Awwwards/.test(sp) && /SCR-01 메인/.test(sp) && /prompt\.yaml/.test(sp) && /assets\.yaml/.test(sp) && /스크립트로 그리지 않습니다/.test(sp);
      if (!calc) throw new Error(JSON.stringify({ h: [hBrowser, SH.appOrigHash(fs3)], id, e0, tool0, e1, e2, e3, fc }));
    } catch (e) { calc = String(e && e.message || e); }
    const ui = src.slice(src.indexOf('// ---------- Claude 앱 통로(make-together 4b, 설계 4-1절) ----------'), src.indexOf('// ---------- 화면 ③ 버전 ----------'));
    const gate = src.slice(src.indexOf('const GATE_CLICK = ['), src.indexOf("document.addEventListener('click', (e) => {\n    if (GATE.pass"));
    const uiOk = /btn\('시작 프롬프트 받기', `data-wkappstart=/.test(ui) && gate.includes("['[data-wkappstart]'") && gate.includes("['[data-wkappform]'") && /ok: '복사하기'/.test(gate) && /ok: '올리고 제출하기'/.test(gate)
      && /<legend>Claude 앱에서 만든 것 올리기<\/legend>/.test(ui) && /<label class="desk-btn" for="wk-app-file">/.test(ui) && /aria-describedby="wk-app-help"/.test(ui) && /id="wk-app-st" role="status" aria-live="polite"/.test(ui)
      && /올리는 중 \$\{up\.k\}\/\$\{up\.n\}/.test(ui) && /channel: 'app'/.test(ui) && /original: \{ files: out \}/.test(ui) && /제출됨 · \$\{esc\(nmOf\(T\.myId/.test(ui) && !/conversation|transcript/.test(ui)
      && /x\.channel !== 'app'/.test(src) && /'Claude 앱' : '내 PC'/.test(src) && /'내 PC로 이어받기'/.test(src) && /원본 받는 중/.test(src) && /MINE_ROUTES = \{ stage_plan: \['here', 'pc'\], stage_design: \['app', 'pc'\], stage_dev: \['pc'\] \}/.test(src) && /route === 'app' \? appStartPrompt\(p\.name, kit\)/.test(src)
      && !/#[0-9a-fA-F]{3,6}\b/.test(ui + blk) && !/판/.test((ui + blk).replace(/앱 스킬/g, '')) && /합니다|습니다/.test(ui) && /\.wk-appprompt \{[^}]*\}/.test(src) && !/\.wk-appprompt \{[^}]*#[0-9a-f]/i.test(src);
    const kitDesk = (SYE().proj?.work?.start_kit) || null;
    okT('시험259 팀데스크 앱 통로: 원본 manifest 지문(브라우저 crypto.subtle)이 도구 appOrigHash·시험 계산과 같음 · 제출 번호 SUB-…-app-…(내 PC 번호와 겹치지 않음) · prompt.yaml 최소 검사(필수 칸 = 도구 promptYamlCheck 통과 예시는 둘 다 통과, keep 없음·기획 지문 다름·대화 원문 칸 → 이유) · 파일 검사(종류·이름·assets.yaml) · HTML·SVG는 text/plain으로 올림 · 시작 프롬프트(앱 스킬 paxis-app·확정 기획 버전·지문·화면·먼저 정할 것·국내·해외 참고·제출 방법·대화 원문 안 올림) · 화면(버튼·확인 팝업 둘·legend·label·상태 알림·「올리는 중 k/n」·「제출됨 · 나」·channel app·통로 표시·「내 PC로 이어받기」·「원본 받는 중」, 새 색 값·「판」 없음) · 현황 start_kit(확정 기획 버전·지문·요약, 8KB 안)',
      k && !(k instanceof Error) && calc === true && uiOk && kitDesk?.plan?.version === 'stage_plan-v1' && kitDesk.plan.sha256 === PV1.sha256 && JSON.stringify(kitDesk).length < 9000 && (kitDesk.summary?.screens || []).some((x) => x.id === 'SCR-01'),
      String(k instanceof Error ? k.message : '') + String(calc) + ` uiOk=${uiOk} kit=${JSON.stringify(kitDesk).slice(0, 300)}`); }

  // 시험260 4단계로 넘어온 것: 글 없는 손상 묶음 동기화 경고 · 수정 프롬프트 입력(WK.rv) 초안 저장 · 현황 제출 목록의 통로(앱 묶음은 「내 작업 제출」 고르기에서 빠짐)
  { const bid = 'SUB-20261130T000000-zzz-abcd'; fs.mkdirSync(subDir(A, bid), { recursive: true }); fs.writeFileSync(path.join(subDir(A, bid), 'submission.yaml'), ': : 깨짐 [[');
    const s = SYE(); fs.rmSync(subDir(A, bid), { recursive: true, force: true });
    const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const rvOk = /const RV_KEY = 'paxis\.teamdesk\.revise'/.test(src) && /s0\._at = Date\.now\(\); rvSave\(\)/.test(src) && /const revClear = \(pk, vid\) => \{ delete rvAll\(\)\[rvKey\(pk, vid\)\]; rvSave\(\); \}/.test(src) && /14 \* 864e5/.test(src) && /const rs = revGet\(p\.key, vid\)/.test(src);
    const subs = s.proj?.work?.submissions || [];
    okT('시험260 넘김: 글 없는 손상 묶음 → 동기화 경고 「손상된 제출 묶음(글 없음)」 한 줄 · 수정 프롬프트 입력(지킬 것·합본 갈래)을 이 브라우저에 초안 저장(새로고침 뒤 복원·보내면 지움·14일) · 현황 제출 목록마다 channel',
      /손상된 제출 묶음\(글 없음\)/.test(o(s.r)) && new RegExp(bid).test(o(s.r)) && rvOk && subs.every((x) => ['pc', 'app'].includes(x.channel)), o(s.r).slice(-1500) + ` rvOk=${rvOk}`); }

  // 시험265(F3) 앱 통로 prompt.yaml 예시: 앱 스킬 입구(app-skill/entry.md 3절)·원본 submit.md 6절의 예시에 시작 프롬프트의 기획 버전·지문을 넣으면 화면 검사(appPromptCheck)·도구 promptYamlCheck 모두 통과 · 「비워 두면 채움」은 내 PC 통로에만
  { const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const blk = src.slice(src.indexOf('// ---- 앱 통로(make-together 4b) 시작'), src.indexOf('// ---- 앱 통로 끝'));
    let k = null; try { k = new Function(`${blk}; return { appPromptCheck, appStartPrompt };`)(); } catch (e) { k = null; }
    const plan = { version: 'stage_plan-v1', sha256: PV1.sha256 };
    const sp = k ? k.appStartPrompt('제출 시험', { plan, summary: null, decide_first: SH.APP_DECIDE_FIRST, refs_where: SH.APP_REFS_WHERE }) : '';
    const pl = /^\s*plan:\s*\{\s*version:\s*(\S+?),\s*sha256:\s*([0-9a-f]{64})\s*\}/m.exec(sp) || [];
    const rd = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } };
    const entry = rd('app-skill', 'entry.md'); const sub = rd('skills', 'design', 'references', 'submit.md');
    const yblock = (t, from) => { const i = t.indexOf(from); const s0 = i < 0 ? '' : t.slice(i); const m = /```yaml\n([\s\S]*?)```/.exec(s0); return m ? m[1] : ''; };
    const fill = (y) => y.replace(/<시작 프롬프트의 기획 버전>/g, pl[1] || '?').replace(/<시작 프롬프트의 지문>/g, pl[2] || '?');
    const ex = [['entry', fill(yblock(entry, '## 3. 제작 프롬프트'))], ['submit', fill(yblock(sub, '## 6. Claude 앱 통로'))]];
    const res = ex.map(([n, y]) => { let py = null; try { py = YAML.parse(y); } catch { py = null; } return { n, has: !!y, scr: k ? k.appPromptCheck(y, plan) : ['(함수 없음)'], tool: SH.promptYamlCheck(A, py, { atSync: true }).errors }; });
    const sec2 = sub.slice(sub.indexOf('## 2.'), sub.indexOf('## 3.'));
    okT('시험265(F3) 앱 통로 prompt.yaml 예시: 앱 스킬 입구·submit.md 6절 예시에 시작 프롬프트의 plan(버전·지문)을 넣으면 화면 검사·도구 promptYamlCheck 모두 오류 없음 · 입구에 「비워 두면 작업 PC가 채움」 없음 · submit.md 2절의 「비워 두면 채움」은 내 PC 통로에만(앱 통로엔 해당 없음)',
      !!pl[2] && res.every((x) => x.has && !x.scr.length && !x.tool.length) && !/비워 두면 작업 PC가/.test(entry) && /시작 프롬프트/.test(yblock(entry, '## 3. 제작 프롬프트'))
      && /내 PC 통로/.test(sec2) && /앱 통로/.test(sec2), JSON.stringify([pl, res])); }
  // 시험266(F6) 수정 프롬프트 초안 키: 팀데스크·계정·프로젝트·버전 조합 — 두 프로젝트의 같은 버전 번호가 섞이지 않음(새로고침 뒤에도) · 다른 계정·다른 팀데스크도 따로 · 지우기도 같은 키 · 옛 형식(버전만) 초안은 버림
  { const src = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
    const i0 = src.indexOf('// ---- 수정 초안 저장 시작'); const i1 = src.indexOf('// ---- 수정 초안 저장 끝'); const blk = i0 > -1 && i1 > i0 ? src.slice(i0, i1) : '';
    const store = new Map(); store.set('paxis.teamdesk.revise', JSON.stringify({ 'stage_design-v1': { keep: '옛 형식', merge: [], _at: Date.now() } }));
    const env = { T: { myId: 'u_lee' }, loc: { origin: 'https://claude.ai', pathname: '/artifact/desk-a' } };
    const mkF = () => { const WK = {}; return new Function('lsGet', 'lsSet', 'WK', 'T', 'location', `${blk}; return { rvKey, revState, revKeep, revClear, rvSave, rvAll };`)((k0) => store.get(k0) ?? null, (k0, v) => store.set(k0, v), WK, env.T, env.loc); };
    let r = null; try {
      const f1 = mkF(); const s0 = f1.revState('p1', 'stage_design-v1'); s0.keep = '프로젝트 A의 지킬 것'; s0._at = Date.now(); f1.rvSave();
      const f2 = mkF(); const a = f2.revKeep('p1', 'stage_design-v1', ['기본']); const b = f2.revKeep('p2', 'stage_design-v1', ['기본']);
      env.T.myId = 'u_park'; const f3 = mkF(); const c = f3.revKeep('p1', 'stage_design-v1', ['기본']); env.T.myId = 'u_lee';
      env.loc = { origin: 'https://claude.ai', pathname: '/artifact/desk-b' }; const f4 = mkF(); const d = f4.revKeep('p1', 'stage_design-v1', ['기본']); env.loc = { origin: 'https://claude.ai', pathname: '/artifact/desk-a' };
      const f5 = mkF(); f5.revClear('p1', 'stage_design-v1'); const f6 = mkF(); const e = f6.revKeep('p1', 'stage_design-v1', ['기본']);
      r = { a, b, c, d, e, keys: Object.keys(JSON.parse(store.get('paxis.teamdesk.revise') || '{}')), k1: f6.rvKey('p1', 'stage_design-v1') !== f6.rvKey('p2', 'stage_design-v1') };
    } catch (e) { r = { err: String(e && e.message || e) }; }
    const ui = src.slice(src.indexOf('function reviseBox('), src.indexOf('// ---- 수정 고리 끝'));
    const wired = /id="wk-rv-keep" data-ver="\$\{esc\(vid\)\}" data-project="\$\{esc\(p\.key\)\}"/.test(src) && /revKeep\(p\.key, vid, d\.keep\)/.test(ui) && /revClear\(p\.key, vid\)/.test(ui) && !/rvAll\(\)\[vid\]/.test(src) && /revKeep\(p\.key, vid, reviseDraft/.test(src);
    okT('시험266(F6) 수정 프롬프트 초안 키(팀데스크·계정·프로젝트·버전): 프로젝트 A의 지킬 것이 새로고침 뒤 A에만 복원되고 B의 같은 번호 버전(stage_design-v1)에는 없음 · 다른 계정·다른 팀데스크도 따로 · 지우기(보낸 뒤)도 같은 키 · 옛 형식(버전만) 초안은 버림 · 읽기·저장·지우기 모두 p.key와 버전을 함께 씀',
      r && !r.err && r.a?.[0] === '프로젝트 A의 지킬 것' && r.b?.[0] === '기본' && r.c?.[0] === '기본' && r.d?.[0] === '기본' && r.e?.[0] === '기본' && !r.keys.includes('stage_design-v1') && r.k1 && wired, JSON.stringify(r) + ` wired=${wired}`); }

  // 시험261 절차 연결: teamdesk 스킬·queue/scheduled·design submit.md·예약 지시문(5-3 앱 제출 원본 받기)·스킬 버전
  { const rdT = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } };
    const tsk = rdT('skills', 'teamdesk', 'SKILL.md'); const sm = rdT('skills', 'design', 'references', 'submit.md'); const sch = rdT('templates', 'scheduled', 'paxis-teamdesk-sync.md');
    okT('시험261 절차 연결: teamdesk 스킬(앱 통로 제출 처리·app_fetch·격리 캡처·보류 이유) · design submit.md(Claude 앱 통로 절) · 예약 지시문 5-3(app_fetch를 Artifact read로 받아 save_to, 파일은 데이터) · teamdesk 0.18.0(6단계)',
      /app_fetch/.test(tsk) && /Claude 앱 통로/.test(tsk) && /격리/.test(tsk) && /Claude 앱 통로/.test(sm) && /assets\.yaml/.test(sm) && /5-3/.test(sch) && /app_fetch/.test(sch) && /save_to/.test(sch) && /version: 0\.(2\d|[3-9]\d)\.\d+/.test(tsk) /* 0.20.0 이상 — 버전을 올려도 깨지지 않게 */, ''); }

  // ---------- 시험268~274 구축 5단계(설계 5절·12절 5): /design 「내 작업」 모드·시작 키트·넘어온 것(앱 본인 수정·앱 스킬 상태·③ prompt.yaml·제출 링크·플러그인 버전) ----------
  const rd5 = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } };
  const tdSrc = rd5('templates', 'teamdesk', 'teamdesk.html');
  const tdBlk = tdSrc.slice(tdSrc.indexOf('// ---- 앱 통로(make-together 4b) 시작'), tdSrc.indexOf('// ---- 앱 통로 끝'));
  let K5 = null; try { K5 = new Function(`${tdBlk}; return { appStartPrompt, appPromptCheck, pcStartPrompt: typeof pcStartPrompt === 'function' ? pcStartPrompt : null, appRevisePrompt: typeof appRevisePrompt === 'function' ? appRevisePrompt : null };`)(); } catch (e) { K5 = null; }
  const noPan = (t) => !/판/.test(String(t).replace(/앱 스킬/g, ''));
  // REV-build-5 F4: 앱 수정 프롬프트의 「바꿀 칸」을 원래 prompt.yaml(py0)에 그대로 적용 — based_on 통째로 바꿈 · keep은 없는 줄만 끝에 보탬 · text 끝에 이번 수정 덧붙임(나머지 칸은 손대지 않음)
  const revApply = (py0, txt) => { const blk = (h) => { const i = String(txt).indexOf(`${h}\n`); if (i < 0) return null; const rest = String(txt).slice(i + h.length + 1); const j = rest.indexOf('\n\n'); return j < 0 ? rest : rest.slice(0, j); };
    let bo = null; let add = null; try { bo = (YAML.parse(blk('based_on 바꿀 값(그대로 붙여 넣기):') || '') || {}).based_on || null; } catch { bo = null; } try { add = YAML.parse(blk('keep에 보탤 것(원래 keep에 없는 줄만 끝에):') || ''); } catch { add = null; }
    const tail = (blk('text 끝에 덧붙일 것(앞 내용은 그대로):') || '').split('\n').map((l) => l.replace(/^ {2}/, '')).join('\n');
    if (!bo || !Array.isArray(add) || !tail.trim()) return null;
    return { ...py0, based_on: bo, keep: [...py0.keep, ...add.filter((k) => !py0.keep.includes(k))], text: `${String(py0.text).trimEnd()}\n\n${tail}` }; };

  // 시험268 「내 작업」 모드의 prompt.yaml 초안을 도구가 만듦(설계 3절 「초안은 도구가 만든다」): 작업 기록(질문 답·디자인 기준·제작 지시서·참고 조사)에서 초안 → 첫 줄 「초안」 표시가 있으면 제출이 막힘 → 사람이 확인해 지우면 통과 · 있으면 덮어쓰지 않음
  { const w = kit(path.join(W0, 'draft1')); fs.rmSync(path.join(w, 'prompt.yaml'));
    fs.writeFileSync(path.join(w, 'design', 'design-criteria.md'), '# 디자인 기준\n- 대상 고객: 40~60대 개인 투자자\n- 전달할 인상: 숫자를 믿게 하는 차분한 화면 — 여백을 넓게, 강조색은 한 곳\n- 핵심 행동: 수익률 확인\n- 브랜드 필수: 남색 #13294b, Pretendard\n- 피할 흔한 틀: 대시보드처럼 빽빽한 숫자 카드\n- 고유 소재: 상담사 사진\n');
    fs.writeFileSync(path.join(w, 'design', 'order.md'), '# 제작 지시서\n- 제목 48px/700, 본문 16px/400 Pretendard\n- 강조색 #13294b는 주요 버튼 한 곳\n- 1440은 12단, 390은 1단\n');
    fs.writeFileSync(path.join(w, 'design', 's1-answers.yaml'), YAML.stringify({ answers: { 'S1-want': '차분하고 믿음직하게', 'S1-avoid': '요란한 그라데이션' } }));
    const d1 = X('lee', L, 'prompt', 'draft', w); const raw = (() => { try { return fs.readFileSync(path.join(w, 'prompt.yaml'), 'utf8'); } catch { return ''; } })(); let py = null; try { py = YAML.parse(raw); } catch { py = null; }
    const sub1 = X('lee', L, 'submit', w, '--dry-run'); const again = X('lee', L, 'prompt', 'draft', w);
    fs.writeFileSync(path.join(w, 'prompt.yaml'), raw.split('\n').filter((l) => !/^#\s*paxis:\s*초안/.test(l)).join('\n')); const sub2 = X('lee', L, 'submit', w, '--dry-run');
    okT('시험268 prompt.yaml 초안(paxis prompt draft): 작업 기록에서 초안 — 출발점 = 지금 확정 기획(버전·지문) · 의도(전달할 인상)·대상·피할 것·지킬 것(제작 지시서·브랜드 필수의 값)·참고(refs.yaml 세 갈래) · 첫 줄 「초안」 표시 → 제출 검사가 막음 · 표시를 지우면(사람 확인) 통과 · 이미 있으면 덮어쓰지 않음 · 내 PC 경로 없음',
      d1.status === 0 && /^#\s*paxis:\s*초안/.test(raw) && py?.based_on?.plan?.version === 'stage_plan-v1' && py.based_on.plan.sha256 === PV1.sha256 && /차분/.test(py.intent?.concept || '') && /40~60대/.test(py.intent?.audience || '') && (py.intent?.avoid || []).some((x) => /대시보드/.test(x))
      && (py.keep || []).some((x) => /#13294b|48px/.test(x)) && (py.references || []).length === 3 && /SCR-01/.test(py.text || '') && !/(?<![A-Za-z0-9])[A-Za-z]:[\\/]/.test(raw)
      && sub1.status !== 0 && /초안/.test(o(sub1)) && sub2.status === 0 && again.status !== 0 && /이미/.test(o(again)),
      [d1, sub1, again, sub2].map(o).join('\n---\n') + raw.slice(0, 1500)); }

  // 시험269 ③ 대기열 버전도 prompt.yaml(3단계 추천 2번): 새 디자인 버전에 표시(prompt_required) · 표시 있는 대기열 버전에 prompt.yaml이 없으면 관문 prompt 실패(「해당 없음」 아님) · 표시 없는 옛 대기열 버전만 「해당 없음」 · queue cand가 없음을 알림(막지 않음) · prompt draft --queue가 접수 때 고정한 기획으로 표시 없는 prompt.yaml을 씀 → 관문 통과
  { const P9 = path.join(R, 'p9'); X(null, R, 'new', P9, '--id', 'p9', '--name', '대기열 제작 프롬프트', '--client', '가상'); G(P9, 'config', 'user.name', '김운영'); G(P9, 'config', 'user.email', 'kim@example.com');
    { const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.projects = [...(ty.projects || []).filter((x) => x.id !== 'p9'), { id: 'p9', repo: 'work/p9' }]; fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty)); }
    fs.mkdirSync(path.join(P9, 'work'), { recursive: true }); fs.writeFileSync(path.join(P9, 'work', 'plan.json'), JSON.stringify({ screens: [{ id: 'SCR-01', name: '메인' }] }));
    X('kim', P9, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); X('kim', P9, 'version', 'confirm', 'stage_plan-v1', '--by', '김운영'); const PV9 = man(P9, 'stage_plan-v1') || {};
    const q9 = { id: 'u_kim~q9', job: 'stage_design', stage: 'stage_design', label: '디자인 시작', status: 'running', taker: '김운영', by: '김운영', at: '2026-12-01T01:00:00Z', step: 'submitting', pin: { plan: { version: 'stage_plan-v1', sha256: PV9.sha256 } }, prompt: { change: ['첫 화면은 숫자보다 상담사 사진'], keep: ['강조색은 한 화면 한 곳'] }, distinct: { pick: 'A', origin: 'flow' } };
    fs.mkdirSync(path.join(P9, 'queue'), { recursive: true }); fs.writeFileSync(path.join(P9, 'queue', 'u_kim~q9.yaml'), YAML.stringify(q9));
    const w9 = kit(path.join(P9, 'work', 'q9'), ['SCR-01'], { gate: true }); fs.rmSync(path.join(w9, 'prompt.yaml')); fs.writeFileSync(path.join(w9, 'design', 'distinct.md'), '# 출발점 표\n'); fs.writeFileSync(path.join(w9, 'design', 'distinct.json'), '{"pick":"A"}');
    { const ry = YAML.parse(fs.readFileSync(path.join(w9, 'design', 'refs.yaml'), 'utf8')); ry[0].region = '국내'; ry[0].url = 'https://example.co.kr/a'; fs.writeFileSync(path.join(w9, 'design', 'refs.yaml'), YAML.stringify(ry)); }
    const up9 = `stage_plan-v1@${PV9.sha256}`;
    const cA = X('kim', P9, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(P9, 'work/q9', ['prompt.yaml']), '--upstream', up9, '--candidate', 'u_kim~q9:A'); const V9a = lastLine(cA);
    const cand = X('kim', P9, 'queue', 'cand', 'u_kim~q9', '--cid', 'A', '--version', String(V9a)); // 후보로 이어져야 「대기열 버전」으로 판정(queueProducerOf)
    const gA = (() => { const r = X('kim', P9, 'gate', String(V9a), '--for', 'base', '--json'); try { return JSON.parse(r.stdout); } catch { return null; } })();
    const mOld = man(P9, String(V9a)) || {}; const mfP = path.join(P9, 'versions', String(V9a), 'manifest.yaml'); const keepTxt = fs.existsSync(mfP) ? fs.readFileSync(mfP, 'utf8') : '';
    if (keepTxt) { const mm = YAML.parse(keepTxt); delete mm.prompt_required; fs.writeFileSync(mfP, YAML.stringify(mm)); }
    const gOld = (() => { const r = X('kim', P9, 'gate', String(V9a), '--for', 'base', '--json'); try { return JSON.parse(r.stdout); } catch { return null; } })(); if (keepTxt) fs.writeFileSync(mfP, keepTxt);
    const dq = X('kim', P9, 'prompt', 'draft', w9, '--queue', 'u_kim~q9'); const raw9 = (() => { try { return fs.readFileSync(path.join(w9, 'prompt.yaml'), 'utf8'); } catch { return ''; } })(); let py9 = null; try { py9 = YAML.parse(raw9); } catch { py9 = null; }
    const cB = X('kim', P9, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(P9, 'work/q9', []), '--upstream', up9, '--candidate', 'u_kim~q9:B'); const V9b = lastLine(cB);
    const gB = (() => { const r = X('kim', P9, 'gate', String(V9b), '--for', 'base', '--json'); try { return JSON.parse(r.stdout); } catch { return null; } })();
    const it = (j, k) => ((j && j.items) || []).find((x) => x.item === k) || {};
    okT('시험269 ③ 대기열 버전의 prompt.yaml: 새 디자인 버전 manifest에 prompt_required · prompt.yaml 없는 새 대기열 버전 → 관문 prompt 실패(prompt draft --queue 안내) · 표시 없는 옛 대기열 버전만 「해당 없음」(근거) · queue cand는 통과하되 「제작 프롬프트 없음」 알림 · prompt draft --queue → 초안 표시 없이 접수 때 고정한 기획(pin.plan)·대기열 정리본(keep)으로 씀 → 그 버전은 관문 prompt 통과',
      cA.status === 0 && mOld.prompt_required === true && it(gA, 'prompt').result === 'fail' && /prompt draft/.test(it(gA, 'prompt').detail || '') && it(gOld, 'prompt').result === 'na' && !!it(gOld, 'prompt').na_reason
      && cand.status === 0 && /제작 프롬프트/.test(o(cand)) && dq.status === 0 && !/^#\s*paxis:\s*초안/m.test(raw9) && py9?.based_on?.plan?.sha256 === PV9.sha256 && (py9?.keep || []).includes('강조색은 한 화면 한 곳') && cB.status === 0 && it(gB, 'prompt').result === 'pass',
      [cA, cand, dq, cB].map(o).join('\n---\n') + JSON.stringify([mOld.prompt_required, it(gA, 'prompt'), it(gOld, 'prompt'), it(gB, 'prompt')])); }

  // 시험270 앱 통로의 본인 수정(4a·4b 넘김): 앱용 수정 프롬프트(원래 제작 프롬프트 keep + 고른 의견·위치 + 지킬 것 + 원래 파일 받기 + revise_of로 「Claude 앱에서 만든 것 올리기」) — 그 안의 prompt.yaml 틀이 도구 검사를 통과 · 반영 보고 틀 · 화면 연결 · 원래 HTML이 팀데스크에 없으면 「내 PC」로 · 현황 revise에 기반 지문·기획 · basic-revise S4-2 표식에 app 대체 안내
  { const mv = man(A, 'stage_design-v1') || {}; const plan = { version: 'stage_plan-v1', sha256: PV1.sha256 };
    let txt = ''; try { txt = K5 && K5.appRevisePrompt ? K5.appRevisePrompt({ name: '제출 시험', w: { id: 'u_lee~rvApp', base: mv.id, base_sha256: mv.sha256, plan, bundle: null, keep: ['강조색 한 곳'], picked: ['u_park~op1'] }, v: { id: mv.id, line: '이디자 안', prompt: { concept: '차분한 "메인"', keep: ['제목·숫자·본문 모두 Pretendard'], text: '원래 지시문\n둘째 줄' } }, ops: [{ key: 'u_park~op1', by: '박디자', text: '제목을 더 크게', where: 'SCR-01 위치 50%,20%' }], originals: [{ name: 'SCR-01.html' }, { name: 'hero.png' }] }) : ''; } catch (e) { txt = `ERR ${e && e.message}`; }
    // REV-build-5 F4: 새 prompt.yaml 틀 대신 「원래 prompt.yaml + 바꿀 칸(based_on·보탤 keep·text 끝 이번 수정)」 — 그대로 적용한 결과로 검사
    const ya = (txt.split('applied.yaml 틀:\n')[1] || '').split('\n\n')[0]; let ap = null; try { ap = YAML.parse(ya); } catch { ap = null; }
    const py = revApply({ prompt: 1, stage: 'design', based_on: { plan, bundle: null, from: null }, intent: { concept: '차분한 "메인"' }, keep: ['제목·숫자·본문 모두 Pretendard'], text: '원래 지시문\n둘째 줄' }, txt); const yp = py ? YAML.stringify(py) : '';
    const toolErr = py ? SH.promptYamlCheck(A, py, { atSync: true }).errors : ['파싱 실패']; const scrErr = K5 ? K5.appPromptCheck(yp, plan) : ['함수 없음'];
    const s = SYE(); const rv = s.proj?.work?.revise || [];
    const br = rd5('skills', 'design', 'references', 'basic-revise.md'); const marks = br.split('\n').filter((l) => /<!-- pc-only:/.test(l) && /(revise prompt|submit --revise-of)/.test(l));
    const sw = tdSrc.slice(tdSrc.indexOf('function selfWorkLine('), tdSrc.indexOf('async function sendSelf('));
    okT('시험270 앱 통로 본인 수정: 앱용 수정 프롬프트에 수정 작업 키·원래 버전·고른 의견(위치)·지킬 것(원래 keep + 작업 keep)·원래 파일 이름·「고치는 중인 작업」에서 고르고 「Claude 앱에서 만든 것 올리기」 · prompt.yaml 틀(based_on.from = 원래 버전 전체 지문)이 도구 promptYamlCheck·화면 검사 모두 통과 · applied.yaml 틀(고른 의견마다 status 비움) · 화면(「Claude 앱에서 고치기」 버튼·확인 팝업 복사하기·원래 HTML 없으면 내 PC로) · 현황 revise 항목에 base_sha256·plan · basic-revise S4-2의 PC 전용 표식 둘에 app 대체 안내 · 「판」 없음',
      /u_lee~rvApp/.test(txt) && /제목을 더 크게/.test(txt) && /SCR-01 위치 50%,20%/.test(txt) && /SCR-01\.html/.test(txt) && /고치는 중인 작업/.test(txt) && /Claude 앱에서 만든 것 올리기/.test(txt) && noPan(txt)
      && py?.based_on?.from?.sha256 === mv.sha256 && (py?.keep || []).includes('강조색 한 곳') && (py?.keep || []).includes('제목·숫자·본문 모두 Pretendard') && !toolErr.length && !scrErr.length
      && Array.isArray(ap) && ap[0]?.feedback === 'u_park~op1' && ap[0].status == null
      && /data-wkapprev=/.test(sw) && /내 PC에서/.test(sw) && tdSrc.includes("['[data-wkapprev]'") && /t\.closest\('\[data-wkapprev\]'\)/.test(tdSrc)
      && rv.length > 0 && rv.every((x) => /^[0-9a-f]{64}$/.test(x.base_sha256 || '') && x.plan && x.plan.version) && marks.length === 2 && marks.every((l) => /\| app:/.test(l)),
      txt.slice(0, 2500) + JSON.stringify({ toolErr, scrErr, ap, rv: rv.slice(0, 2), marks })); }

  // 시험271 시작 키트 「내 PC에서 만들기」(설계 5절): 확정 기획 요약(고객 원문 없이)·먼저 정할 것·참고 찾는 곳(국내·해외)·시작 명령 한 줄 /design 내 작업 <프로젝트>·제출 방법 — 「Claude 앱에서 만들기」와 같은 모양(확인 팝업 + 복사하기), 기존 화면(앱 시작·내 작업 제출) 그대로
  { const kit0 = { plan: { version: 'stage_plan-v1', sha256: PV1.sha256 }, summary: { summary: '증권 메인', screens: [{ id: 'SCR-01', name: '메인', purpose: '신뢰' }], scenes: [] }, decide_first: SH.APP_DECIDE_FIRST, refs_where: SH.APP_REFS_WHERE, plugin_version: '0.39.0' };
    let sp = ''; try { sp = K5 && K5.pcStartPrompt ? K5.pcStartPrompt('제출 시험', 'p1', kit0) : ''; } catch (e) { sp = `ERR ${e && e.message}`; }
    const gateSrc = tdSrc.slice(tdSrc.indexOf('const GATE_CLICK = ['), tdSrc.indexOf("document.addEventListener('click', (e) => {\n    if (GATE.pass"));
    okT('시험271 시작 키트 「내 PC에서 만들기」: 시작 명령 /design 내 작업 p1 · 확정 기획 버전·지문·화면 요약 · 먼저 정할 것 · 국내(GDWEB)·해외(Awwwards) 참고 · 제출 방법(제출해 줘 → paxis submit → 「내 작업 제출」) · P.AXIS 버전 확인 줄 · 「판」 없음 · 화면: 버튼·확인 팝업(복사하기)·복사 처리·앱 시작·내 작업 제출과 나란히',
      /\/design 내 작업 p1/.test(sp) && sp.includes(PV1.sha256) && /SCR-01 메인/.test(sp) && SH.APP_DECIDE_FIRST.every((x) => sp.includes(x)) && /GDWEB/.test(sp) && /Awwwards/.test(sp) && /paxis submit/.test(sp) && /내 작업 제출/.test(sp) && /0\.39\.0/.test(sp) && noPan(sp)
      && /makePair\(p, kind, /.test(tdSrc) && /uploadLine\(p, kind\)/.test(tdSrc) && !/selfMakeCard\(/.test(tdSrc) && !/wk-self" data-wkself=/.test(tdSrc) && /btn\('시작 안내 받기', `data-wkpcstart=/.test(tdSrc) && gateSrc.includes("['[data-wkpcstart]'") && /t\.closest\('\[data-wkpcstart\]'\)/.test(tdSrc),
      sp.slice(0, 1500)); }

  // 시험272 앱 스킬 상태 연결(4a 넘김): 현황 start_kit에 앱 스킬 상태(최신·손댐·없음)와 담당자 PC 버전 · 시작 프롬프트에 앱 스킬 버전 확인 줄·「다시 뽑기」 경고 · paxis doctor에 한 줄
  { const asOut = path.join(R, 'appskill'); const b = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'app-skill', 'build', '--out', asOut], { encoding: 'utf8' });
    const pv = JSON.parse(rd5('.claude-plugin', 'plugin.json') || '{}').version;
    const k1 = SYE('pcA', { PAXIS_APP_SKILL_DIR: asOut }).proj?.work?.start_kit || {};
    fs.appendFileSync(path.join(asOut, 'SKILL.md'), '\n손댐\n'); const k2 = SYE('pcA', { PAXIS_APP_SKILL_DIR: asOut }).proj?.work?.start_kit || {};
    const k3 = SYE('pcA', { PAXIS_APP_SKILL_DIR: path.join(R, 'appskill-none') }).proj?.work?.start_kit || {};
    let p1 = ''; let p2 = ''; try { p1 = K5.appStartPrompt('제출 시험', k1); p2 = K5.appStartPrompt('제출 시험', { ...k1, app_skill: { state: 'stale', plugin_version: '0.38.0', current_version: pv, source_sha12: 'abcdef123456' } }); } catch (e) { p1 = `ERR ${e && e.message}`; }
    const dr = spawnSync(process.execPath, [path.join(TOOLS, 'doctor.mjs')], { encoding: 'utf8', env: { ...process.env, PAXIS_APP_SKILL_DIR: asOut }, timeout: 180000 });
    okT('시험272 앱 스킬 상태: 현황 start_kit.app_skill — 뽑은 앱 스킬이면 fresh(플러그인 버전·원본 지문 12자) · 앱 스킬 파일을 손대면 broken · 없으면 missing · start_kit.plugin_version(담당자 PC) · 시작 프롬프트에 「앱 스킬 버전 확인」(버전·지문)과 stale이면 「다시 뽑기」 경고 · doctor 출력에 「P.AXIS 앱」 한 줄',
      b.status === 0 && k1.app_skill?.state === 'fresh' && k1.app_skill.plugin_version === pv && /^[0-9a-f]{12}$/.test(k1.app_skill.source_sha12 || '') && k1.plugin_version === pv && k2.app_skill?.state === 'broken' && k3.app_skill?.state === 'missing'
      && /앱 스킬 버전 확인/.test(p1) && p1.includes(k1.app_skill.source_sha12) && /다시 뽑기/.test(p2) && !/다시 뽑기/.test(p1) && /P\.AXIS 앱/.test(o(dr)),
      o(b).slice(-600) + JSON.stringify([k1.app_skill, k2.app_skill, k3.app_skill]) + p2.slice(0, 600) + o(dr).slice(-800)); }

  // 시험273 제출 링크·플러그인 버전(1A 4번·설계 6-1·13절): 팀 설정 teamdesk_url이 있으면 paxis submit이 팀데스크 제출 화면 링크(제출 코드 담음)를 찍음 · 팀 기준 플러그인 버전보다 낮으면 경고(제출은 됨) · 링크 주소 규칙(claude.ai https만) · 동기화 결과 문구의 버전 차이 · 팀데스크가 링크의 제출 코드로 「내 작업 제출」을 엶
  { const tyF = path.join(TD, 'team.yaml'); const ty0 = fs.readFileSync(tyF, 'utf8'); const ty = YAML.parse(ty0); ty.teamdesk_url = 'https://claude.ai/artifact/desk-test'; ty.plugin_version = '9.9.9'; fs.writeFileSync(tyF, YAML.stringify(ty)); // release-ok: 시험용 가짜 아티팩트 주소
    const r = X('lee', L, 'submit', kit(path.join(W0, 'link1')), '--no-push'); fs.writeFileSync(tyF, ty0);
    let unit = false; try { unit = SH.submitDeskLink('https://claude.ai/artifact/abc', 'p1', 'PAXIS-SUBMIT:p1:SUB-x:aa') === 'https://claude.ai/artifact/abc#/w/p1/design?submit=PAXIS-SUBMIT%3Ap1%3ASUB-x%3Aaa' && SH.submitDeskLink('http://evil.example/x', 'p1', 'c') === null && SH.submitDeskLink('https://evil.example/claude.ai', 'p1', 'c') === null // release-ok: 시험용 가짜 아티팩트 주소
      && SH.pluginBehind('0.38.10', '0.39.0') && !SH.pluginBehind('0.39.0', '0.39.0') && !SH.pluginBehind('0.40.0', '0.39.0') && /0\.38\.0/.test(SH.pluginDiffNote('0.38.0', '0.39.0')) && SH.pluginDiffNote('0.39.0', '0.39.0') === '' && SH.pluginDiffNote(null, '0.39.0') === ''; } catch (e) { unit = String(e && e.message); }
    const sb = tdSrc.slice(tdSrc.indexOf('const linkSubmitCode = '), tdSrc.indexOf('// ---------- Claude 앱 통로(make-together 4b, 설계 4-1절) ----------'));
    okT('시험273 제출 링크·플러그인 버전: 팀 설정 teamdesk_url → submit 출력에 「팀데스크에서 열기」 링크(#/w/p1/design?submit=제출 코드) · 팀 기준 플러그인(9.9.9)보다 낮으면 △ 경고(제출은 됨) · 링크는 claude.ai https 주소만 · 버전 비교·결과 문구 함수 · 팀데스크가 ?submit=의 제출 코드로 「내 작업 제출」을 열어 채움',
      r.status === 0 && /팀데스크에서 열기: https:\/\/claude\.ai\/artifact\/desk-test#\/w\/p1\/design\?submit=PAXIS-SUBMIT%3Ap1%3ASUB-/.test(o(r)) && /△[^\n]*P\.AXIS[^\n]*9\.9\.9/.test(o(r)) && unit === true && /submit=/.test(sb),
      o(r).slice(-1500) + String(unit)); }

  // 시험274 절차 연결(5단계): design 스킬 입구 표에 「내 작업」 모드(mine.md)·references/mine.md(기존 참고 문서 연결·대기열 단계 대체·다음에 할 것·사람에게 묻고 멈춤·prompt draft·제출·관문) · 앱 스킬 포함 목록에 빼는 이유 · basic-production(③ prompt draft --queue) · submit.md(5단계에서 엶 문구 정리) · teamdesk 스킬 디자인 진행(내 PC 「내 작업」·Claude 앱·대기열은 맡기기) · 스킬 0.17.0
  { const ent = rd5('skills', 'design', 'SKILL.md'); const mine = rd5('skills', 'design', 'references', 'mine.md'); const mf = rd5('app-skill', 'manifest.yaml'); const bp = rd5('skills', 'design', 'references', 'basic-production.md'); const sm = rd5('skills', 'design', 'references', 'submit.md'); const tsk = rd5('skills', 'teamdesk', 'SKILL.md');
    const dl = (tsk.split('\n').find((l) => /\*\*디자인 진행/.test(l)) || '');
    const ver = (t) => (/^version:\s*(\S+)/m.exec(t) || [])[1];
    okT('시험274 절차 연결: 입구 표에 내 작업 모드(mine.md) · mine.md — 시작 명령·기존 참고 문서(basic-common·basic-new-design S1·research·basic-production S3-4·critique·submit)를 「따른다」로 연결·대기열 단계(queue take·queue wait·queue cand·queue done) 대체·「다음에 할 것」·사람에게 묻고 멈춤·prompt draft·paxis submit·관문(기준 시안이 되려면 남은 것)·파일이 없으면 멈춤 · 앱 스킬 목록 exclude(이유) · basic-production에 prompt draft --queue · submit.md는 「5단계에서 연다」 대신 mine.md 안내 · teamdesk 디자인 진행 줄(내 작업·Claude 앱·맡기기) · design·teamdesk 0.17.0',
      /references\/mine\.md/.test(ent) && /내 작업/.test(ent) && /\/design 내 작업/.test(mine) && ['basic-common.md', 'basic-new-design.md', 'research.md', 'basic-production.md', 'critique.md', 'submit.md'].every((f) => mine.includes(f)) && /S1/.test(mine) && /S3-4/.test(mine)
      && ['queue take', 'queue wait', 'queue cand', 'queue done'].every((x) => mine.includes(x)) && (mine.match(/다음에 할 것/g) || []).length >= 4 && /멈춘다/.test(mine) && /prompt draft/.test(mine) && /paxis submit|node PAXIS submit/.test(mine) && /기준 시안이 되려면 남은 것/.test(mine) && /없으면 멈/.test(mine) && /region/.test(mine) && /design-lead/.test(mine) && /design lint/.test(mine)
      && /src: skills\/design\/references\/mine\.md, why:/.test(mf) && /prompt draft[^\n]*--queue/.test(bp) && !/구축 5단계에서 연다/.test(sm) && /mine\.md/.test(sm)
      && /내 작업/.test(dl) && /Claude 앱/.test(dl) && /맡기/.test(dl) && vgeAll(ver(ent), '0.20.0') && vgeAll(ver(tsk), '0.21.0'),
      JSON.stringify({ ent: ver(ent), tsk: ver(tsk), dl: dl.slice(0, 300), mineLen: mine.length })); }

  // ---------- 시험275~279 Codex 검토 REV-build-5(5단계): F1 앱 원래 파일 위조 · F2 시안 3종 산출이 남은 작업 폴더 · F3 prompt draft 민감정보·저장 차단 · F4 앱 수정이 원래 prompt.yaml을 지킴 · 절차 연결 ----------
  const fnSrc = (nm) => { const i = tdSrc.indexOf(`function ${nm}(`); if (i < 0) return ''; let d = 0; for (let j = tdSrc.indexOf('{', i); j < tdSrc.length; j++) { if (tdSrc[j] === '{') d++; else if (tdSrc[j] === '}') { d--; if (!d) return tdSrc.slice(i, j + 1); } } return ''; };
  const origOf = (vers, posts) => { try { return new Function('T', 'wOf', `${fnSrc('appOriginalsOf')}; return appOriginalsOf({ key: 'p1' }, 'stage_design-v9');`)({ posts }, () => ({ versions: vers })); } catch (e) { return `ERR ${e && e.message}`; } };
  const F1sha = 'a'.repeat(64); const F1sub = 'SUB-20261201T000000-app-lee-a901';
  const F1vers = [{ id: 'stage_design-v9', submission: { id: F1sub, channel: 'app', account: 'u_lee', original_sha256: F1sha } }];
  const F1fake = { kind: 'submit', channel: 'app', project: 'p1', submission: F1sub, authorId: 'u_park', sha256: F1sha, original: { files: [{ name: 'SCR-01.html', asset: 'evilAsset01' }, { name: 'prompt.yaml', asset: 'evilPrompt1' }] } };
  const F1other = { ...F1fake, authorId: 'u_lee', sha256: 'b'.repeat(64), original: { files: [{ name: 'SCR-01.html', asset: 'oldAsset001' }, { name: 'prompt.yaml', asset: 'oldPrompt01' }] } };
  const F1good = { ...F1fake, authorId: 'u_lee', original: { files: [{ name: 'SCR-01.html', asset: 'goodAsset01' }, { name: 'prompt.yaml', asset: 'goodPrompt1' }, { name: 'assets.yaml', asset: 'goodAssets1' }, { name: 'applied.yaml', asset: 'goodApplie1' }] } };

  // 시험275 F1 「원래 파일 받기」는 그 버전의 제작 계정 글 + 버전에 기록된 원본 지문이 같은 글만: 같은 제출 번호를 적은 다른 계정 글(위조)이 배열 앞에 있어도·제작 계정의 다른 지문 글도 빼고 · 맞는 글이 없으면 빈 목록(→ 「Claude 앱에서 고치기」 안 열림) · 현황 버전 submission에 원본 지문 original_sha256(앱 통로 버전)
  { const r1 = origOf(F1vers, [F1fake, F1other, F1good]); const r2 = origOf(F1vers, [F1fake, F1other]); const r3 = origOf([{ ...F1vers[0], submission: { ...F1vers[0].submission, original_sha256: null } }], [F1good]);
    const s = SYE(); const appVs = (s.proj?.work?.versions || []).filter((v) => v.submission && v.submission.channel === 'app');
    const arf = fnSrc('appRevFor');
    okT('시험275 F1 앱 원래 파일: 위조 글(다른 계정·같은 제출 번호)이 앞에 있어도 제작 계정 + 원본 지문이 같은 글의 파일만 · 제작 계정의 다른 지문 글은 뺌 · 맞는 글이 없거나 버전에 원본 지문이 없으면 빈 목록 · appRevFor가 이 함수로만 원래 파일을 받음 · 현황 앱 버전 submission에 original_sha256(64자)',
      Array.isArray(r1) && r1.length > 0 && r1.every((f) => /^good/.test(f.asset)) && Array.isArray(r2) && r2.length === 0 && Array.isArray(r3) && r3.length === 0 && /appOriginalsOf\(/.test(arf)
      && (CHROME ? appVs.length > 0 : true) && appVs.every((v) => /^[0-9a-f]{64}$/.test(v.submission.original_sha256 || '')),
      JSON.stringify({ r1, r2, r3, appVs: appVs.map((v) => v.submission) })); }

  // 시험276 F2 「내 작업」 작업 폴더(= 제출 묶음 뿌리)에 실제 design distinct 산출(design/A·B·C/index.html·같은 이름 SCR-01.html·compare.html·distinct.json)이 남아도:
  //  제출 검사(--dry-run) 통과 · files.yaml 화면 source = 뿌리 SCR-01.html · 고른 화면만 검사한 정상 lint로 관문 lint 통과 · 제출 필수 남은 것 없음
  { const w = kit(path.join(W0, 'distinct5'), ['SCR-01'], { gate: true }); const dz = path.join(w, 'design');
    for (const id of ['A', 'B', 'C']) { fs.mkdirSync(path.join(dz, id, 'shots'), { recursive: true });
      const h = `<!doctype html><html lang="ko"><body><header data-part="header">시안 ${id}</header><section data-section="1"><h1>시안 ${id} 첫 화면</h1></section><section data-section="2"><p>다음 구간</p></section></body></html>`;
      fs.writeFileSync(path.join(dz, id, 'index.html'), h); fs.writeFileSync(path.join(dz, id, 'SCR-01.html'), h); fs.writeFileSync(path.join(dz, id, 'start.md'), `# 시안 ${id} 출발점\n`);
      for (const sh of ['1440-01-hero', '1440-02-next', '390-01-hero', '390-02-next']) fs.writeFileSync(path.join(dz, id, 'shots', `${sh}.png`), PNG1); }
    fs.writeFileSync(path.join(dz, 'distinct.md'), '# 출발점 표\n| 시안 | 원리의 출처 |\n|---|---|\n| A | 콘텐츠 흐름 |\n| B | 참고 질서 |\n| C | 사용자 장면 |\n'); // distinct는 출발점 표가 있어야 돎(사람 확인 뒤)
    const dd = X('lee', L, 'design', 'distinct', dz, '--no-shoot');
    const dry = X('lee', L, 'submit', w, '--dry-run'); const sb = X('lee', L, 'submit', w, '--no-push'); const id = subOf(sb)?.id; const root = id ? path.join(L, 'submissions', id) : path.join(R, 'none');
    let fy = null; try { fy = YAML.parse(fs.readFileSync(path.join(root, 'files.yaml'), 'utf8')); } catch { fy = null; }
    let gl = null; try { gl = SH.gateLint(L, { id: 'stage_design-v99', sha256: 'f'.repeat(64), files: SH.bundleFiles(root).map((f) => ({ path: f.path, sha256: shaOf(f.abs) })), _root: root }, []); } catch (e) { gl = { result: `ERR ${e && e.message}` }; }
    let bc = null; try { bc = SH.bundleSubmitCheck(root); } catch (e) { bc = [`ERR ${e && e.message}`]; }
    okT('시험276 F2 시안 3종 산출이 남은 작업 폴더: design distinct 산출(compare.html·distinct.json·A·B·C) 그대로 제출 검사 통과 · files.yaml 화면 source = 뿌리 SCR-01.html(design/A/SCR-01.html 아님) · 고른 화면만 검사한 lint로 관문 lint 통과(compare.html·시안 HTML 때문에 「확인 못함」 아님) · 제출 필수 남은 것 없음',
      dd.status === 0 && fs.existsSync(path.join(dz, 'compare.html')) && dry.status === 0 && sb.status === 0 && fs.existsSync(path.join(root, 'design', 'compare.html')) && fy?.screens?.length === 1 && fy.screens[0].source === 'SCR-01.html' && gl?.result === 'pass' && Array.isArray(bc) && bc.length === 0,
      [dd, dry, sb].map(o).join('\n---\n').slice(-2500) + JSON.stringify({ src: fy?.screens, gl, bc })); }

  // 시험277 F3 prompt draft의 모든 문자열 칸이 같은 정리를 거침: refs.yaml title의 가짜 비밀번호·region의 내 PC 경로·고객 원문 인용(40자 넘게 같은 문장)·대기열 label의 비밀 → 초안에 없음, 쓴 초안은 C9 검사 통과 ·
  //  마지막 C9 검사가 실패하면(접수 때 고정한 기획 지문이 실제와 다름) 파일을 쓰지 않고 실패(이유 보고)
  { const quote = '고객사는 사십대에서 육십대 개인 투자자가 신뢰할 수 있는 차분한 메인 화면을 원한다고 요청서에 적었다';
    const w = kit(path.join(W0, 'draftsec'), ['SCR-01'], { gate: true }); fs.rmSync(path.join(w, 'prompt.yaml'));
    fs.writeFileSync(path.join(w, 'design', 'design-criteria.md'), '# 디자인 기준\n- 전달할 인상: 숫자를 믿게 하는 차분한 화면\n');
    { const ry = YAML.parse(fs.readFileSync(path.join(w, 'design', 'refs.yaml'), 'utf8')); ry[0].title = '증권 참고 비밀번호: abc123!@'; ry[1].region = 'C:\\Users\\lee\\Desktop\\refs'; ry[2].title = quote; ry[2].apply = '3단 구성'; fs.writeFileSync(path.join(w, 'design', 'refs.yaml'), YAML.stringify(ry)); } // release-ok: 비밀 격리 시험용 가짜 값
    fs.mkdirSync(path.join(L, 'sources'), { recursive: true }); fs.writeFileSync(path.join(L, 'sources', 'source.txt'), `=== 페이지 1 ===\n${quote}.\n`);
    const d1 = X('lee', L, 'prompt', 'draft', w); const raw = (() => { try { return fs.readFileSync(path.join(w, 'prompt.yaml'), 'utf8'); } catch { return ''; } })(); let py = null; try { py = YAML.parse(raw); } catch { py = null; }
    const chk = py ? SH.promptYamlCheck(L, py, { draft: true }).errors : ["파싱 실패"]; // 리허설 R3: 초안(표시 붙음)은 자리 문구를 사람이 채울 자리로 둠 — 제출 검사에서 막힘
    const qk = 'u_kim~qsec5'; fs.mkdirSync(path.join(L, 'queue'), { recursive: true });
    fs.writeFileSync(path.join(L, 'queue', `${qk}.yaml`), YAML.stringify({ id: qk, job: 'stage_design', stage: 'stage_design', label: '비밀번호: abc123!@ 디자인', status: 'running', by: '김운영', at: '2026-12-01T01:00:00Z', pin: { plan: { version: 'stage_plan-v1', sha256: '0'.repeat(64) } } })); // release-ok: 비밀 격리 시험용 가짜 값
    const w2 = kit(path.join(W0, 'draftsec2'), ['SCR-01']); fs.rmSync(path.join(w2, 'prompt.yaml'));
    const d2 = X('lee', L, 'prompt', 'draft', w2, '--queue', qk); const wrote2 = fs.existsSync(path.join(w2, 'prompt.yaml'));
    fs.rmSync(path.join(L, 'queue', `${qk}.yaml`), { force: true }); fs.rmSync(path.join(L, 'sources', 'source.txt'), { force: true });
    okT('시험277 F3 prompt draft 정리: refs title의 가짜 비밀번호·region의 내 PC 경로·고객 원문 인용이 초안 어디에도 없음(참고 줄은 남음) · 쓴 초안은 C9 검사 통과 · 마지막 C9 검사 실패(접수 기획 지문 다름)면 prompt.yaml을 쓰지 않고 실패하며 이유를 알림 · 대기열 label의 비밀도 옮기지 않음',
      d1.status === 0 && !!py && !/abc123/.test(raw) && !/Users/.test(raw) && !raw.includes(quote.slice(0, 30)) && (py.references || []).length === 3 && !chk.length
      && d2.status !== 0 && !wrote2 && /지문/.test(o(d2)) && !/abc123/.test(o(d2)),
      [d1, d2].map(o).join('\n---\n').slice(-2000) + raw.slice(0, 1500) + JSON.stringify(chk)); }

  // 시험278 F4 앱 수정은 원래 prompt.yaml을 그대로 둠: 원래 파일 받기에 prompt.yaml이 있고(applied.yaml은 없음) · 수정 프롬프트는 새 prompt.yaml 틀을 만들지 않고 「원래 prompt.yaml + 바꿀 칸」 ·
  //  그대로 적용하면 intent 전체(audience·avoid)와 현황 요약(800자) 뒤의 text 후반이 남고, keep은 원래 + 작업 keep, based_on.from = 원래 버전, text 끝에 이번 수정 → 도구 C9 검사 통과
  { const mv = man(A, 'stage_design-v1') || {}; const plan = { version: 'stage_plan-v1', sha256: PV1.sha256 }; const tailMark = '끝부분 제약: 휴대폰에서 표는 가로 스크롤 없이 카드로 바꾼다';
    const orig = { prompt: 1, stage: 'design', based_on: { plan, bundle: null, from: null }, intent: { concept: '숫자를 믿게 하는 차분한 메인', audience: '40~60대 개인 투자자', avoid: ['대시보드처럼 보이는 숫자 밀도', '요란한 그라데이션'] }, keep: ['강조색은 한 화면 한 곳'], text: `${'확정 기획의 메인을 차분한 톤으로 만든다. 제목과 숫자의 위계는 크기와 굵기로만 나눈다. '.repeat(24)}\n${tailMark}` };
    const sum = SH.promptSummary({ source: 'prompt', py: orig }); const originals = origOf(F1vers, [F1fake, F1good]);
    let txt = ''; try { txt = K5.appRevisePrompt({ name: '제출 시험', w: { id: 'u_lee~rvApp5', base: mv.id, base_sha256: mv.sha256, plan, bundle: null, keep: ['제목 48px/700'], picked: ['u_park~op5'] }, v: { id: mv.id, prompt: sum }, ops: [{ key: 'u_park~op5', by: '박디자', text: '제목을 더 크게', where: 'SCR-01 위치 50%,20%' }], originals: Array.isArray(originals) ? originals : [] }); } catch (e) { txt = `ERR ${e && e.message}`; }
    const py = revApply(orig, txt); const err = py ? SH.promptYamlCheck(A, py, { atSync: true }).errors : ['적용 못함'];
    okT('시험278 F4 앱 수정이 원래 prompt.yaml을 지킴: 원래 파일 받기에 prompt.yaml(applied.yaml 없음) · 현황 요약은 800자에서 잘림(전제) · 수정 프롬프트에 새 prompt.yaml 틀(intent·text 다시 쓰기) 없음 · 「원래 prompt.yaml」을 그대로 두고 바꿀 칸만 → 적용 결과 intent(audience·avoid) 그대로·text 후반 제약 남음·keep 원래 + 작업·based_on.from = 원래 버전·text 끝 이번 수정 · C9 검사 통과',
      Array.isArray(originals) && originals.some((f) => f.name === 'prompt.yaml') && !originals.some((f) => f.name === 'applied.yaml') && !String(sum.text).includes(tailMark)
      && !/prompt\.yaml 틀:/.test(txt) && /원래 prompt\.yaml/.test(txt) && !!py && JSON.stringify(py.intent) === JSON.stringify(orig.intent) && py.text.includes(tailMark) && /## 이번 수정/.test(py.text) && /제목을 더 크게/.test(py.text)
      && py.keep.includes('강조색은 한 화면 한 곳') && py.keep.includes('제목 48px/700') && py.based_on?.from?.sha256 === mv.sha256 && py.based_on?.plan?.sha256 === PV1.sha256 && !err.length && noPan(txt),
      txt.slice(0, 2500) + JSON.stringify({ originals, err })); }

  // 시험279 절차 연결(REV-build-5): mine.md — 시안 3종·비교 자료(design/A·B·C·compare.html)는 화면·lint 대상이 아니고 화면은 작업 폴더 뿌리 · submit.md 6절 7번·basic-revise S4-2 app 대체 안내·앱 스킬 입구 — 앱 수정은 원래 prompt.yaml을 그대로 두고 based_on만 바꿈·keep 보탬 · 앱 스킬 뽑기에 그 문구 · design 스킬 0.17.2
  { const mine = rd5('skills', 'design', 'references', 'mine.md'); const sm = rd5('skills', 'design', 'references', 'submit.md'); const br = rd5('skills', 'design', 'references', 'basic-revise.md'); const ent = rd5('app-skill', 'entry.md');
    const asOut = path.join(R, 'appskill5'); const b = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'app-skill', 'build', '--out', asOut], { encoding: 'utf8' });
    const abr = (() => { try { return fs.readFileSync(path.join(asOut, 'references', 'design', 'basic-revise.md'), 'utf8'); } catch { return ''; } })(); const aent = (() => { try { return fs.readFileSync(path.join(asOut, 'SKILL.md'), 'utf8'); } catch { return ''; } })();
    const RULE = /원래 `?prompt\.yaml`?[^\n]*그대로[^\n]*based_on/;
    okT('시험279 절차 연결(REV-build-5): mine.md 시안 3종·compare.html은 화면·lint 대상 아님(화면은 뿌리) · submit.md 7번·basic-revise S4-2 app 안내·앱 스킬 입구에 「원래 prompt.yaml 그대로 두고 based_on만」 · 뽑은 앱 스킬(SKILL.md·basic-revise)에도 · design 0.17.2',
      /compare\.html[^\n]*화면[^\n]*lint|compare\.html[^\n]*lint[^\n]*화면/.test(mine) && /design\/A/.test(mine) && RULE.test(sm) && br.split('\n').some((l) => /<!-- pc-only:/.test(l) && /\| app:/.test(l) && RULE.test(l)) && RULE.test(ent)
      && b.status === 0 && RULE.test(abr) && RULE.test(aent) && /^version:\s*0\.(19|[2-9]\d)\.\d+$/m.test(rd5('skills', 'design', 'SKILL.md')) /* 0.19.0 이상 — 버전을 올려도 깨지지 않게 */,
      o(b).slice(-800)); }
}
} // seq(1A~4단계 장) 끝

// ---------- 시험280~290 make-together 6: 기획·개발로 넓히기·과정 발표·보고서 연결·업그레이드 알림(설계 10절·6-1절·12절 6번) ----------
//  새 프로젝트 p6(운영자 A 쪽 pcA/p6, 팀원 이디자 pcLee/p6) — 앞 시험의 p1 상태(대기열 등)와 섞이지 않게 따로 만든다
if (RUN6) {
  const SH6 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const rY6 = (f) => { try { return YAML.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const rJ6 = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const rT6 = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const lib6 = (...p) => rT6(path.join(LIB, ...p));
  const bare6 = path.join(R, 'p6.git'); fs.mkdirSync(bare6, { recursive: true }); G(bare6, 'init', '-q', '--bare', '-b', 'main');
  const A6 = path.join(R, 'pcA', 'p6');
  X(null, R, 'new', A6, '--id', 'p6', '--name', '넓히기 시험', '--client', '가상'); X('kim', A6, 'repo', 'create', '--remote-url', bare6); G(A6, 'config', 'user.name', '김운영'); G(A6, 'config', 'user.email', 'kim@example.com');
  { const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.projects = [...(ty.projects || []).filter((p) => p && p.id !== 'p6'), { id: 'p6', repo: 'work/p6' }]; fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty)); }
  fs.mkdirSync(path.join(A6, 'work'), { recursive: true }); fs.writeFileSync(path.join(A6, 'work', 'plan.json'), JSON.stringify({ summary: '기획 1차', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인' }] }));
  const c61 = X('kim', A6, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); const c62 = X('kim', A6, 'version', 'confirm', 'stage_plan-v1', '--by', '김운영');
  G(A6, 'add', '-A'); G(A6, 'commit', '-qm', '기획 확정'); X('kim', A6, 'push');
  const L6 = path.join(R, 'pcLee', 'p6'); fs.mkdirSync(path.dirname(L6), { recursive: true }); G(path.dirname(L6), 'clone', '-q', bare6, 'p6'); G(L6, 'config', 'user.name', '이디자'); G(L6, 'config', 'user.email', 'lee@example.com');
  const pull6 = () => G(L6, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
  const pullA6 = () => G(A6, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
  const proj6 = (s) => rJ6(path.join(s.w, 'push', 'desk', 'p6.json')) || {};
  const W6 = path.join(R, 'work6');
  const PLAN0 = { summary: '차분한 증권 메인 기획', scenes: [{ no: 1, title: '첫 방문', user: '개인 투자자', goal: '상품 비교', flow: ['메인', '상품'], screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인', purpose: '신뢰', parts: [{ name: '히어로', content: '핵심 문구' }] }, { id: 'SCR-02', name: '상품' }] };
  const planKit = (name, { prompt = {}, plan = PLAN0, noPlan = false, applied = null } = {}) => { const w = path.join(W6, name); fs.mkdirSync(w, { recursive: true });
    if (!noPlan) fs.writeFileSync(path.join(w, 'plan.json'), JSON.stringify(plan));
    fs.writeFileSync(path.join(w, 'storyboard.md'), `# 스토리보드(${name})\n1. 메인 → 상품\n`);
    fs.writeFileSync(path.join(w, 'prompt.yaml'), YAML.stringify({ prompt: 1, stage: 'plan', based_on: { from: null }, intent: { concept: '처음 온 투자자가 1분 안에 상품을 고르게 하는 기획', audience: '40~60대 개인 투자자' }, keep: ['메인 다음은 바로 상품 비교', '화면 번호 SCR-01·SCR-02 유지'], text: '자료를 바탕으로 메인(SCR-01)과 상품(SCR-02) 두 화면의 스토리보드와 화면설계서를 만든다. 내부 지시문 원문 표시.', ...prompt }));
    if (applied) fs.writeFileSync(path.join(w, 'applied.yaml'), YAML.stringify(applied));
    return w; };
  const subPost6 = (acc, uuid, s, stage, at, extra = {}) => putPost(acc, { uuid, kind: 'submit', project: 'p6', stage, submission: s.id, sha256: s.sha256, text: '내 작업 제출', createdAt: at, ...extra });
  okT('시험280 준비: 새 프로젝트 p6(확정 기획 stage_plan-v1)·팀원 PC', c61.status === 0 && c62.status === 0 && fs.existsSync(path.join(L6, 'versions', 'stage_plan-v1', 'manifest.yaml')), o(c61) + o(c62));

  // 시험280 기획 제출(paxis submit, stage: plan) — 제출 필수(작업물 plan.json: 장면·화면 — 디자인의 화면 HTML·캡처 자리)·같은 계정 근거·지문
  const b1 = X('lee', L6, 'submit', planKit('noplan', { noPlan: true }), '--no-push');
  const b2 = X('lee', L6, 'submit', planKit('noscreens', { plan: { summary: 'x', scenes: [], screens: [] } }), '--no-push');
  const b3 = X('lee', L6, 'submit', planKit('stagebad', { prompt: { stage: 'ops' } }), '--no-push');
  const b4 = X('lee', L6, 'submit', planKit('fromnone', { prompt: { based_on: { from: { version: 'stage_plan-v9', sha256: '0'.repeat(64) } } } }), '--no-push');
  const b5 = X('lee', L6, 'submit', planKit('withplan', { prompt: { based_on: { plan: { version: 'stage_plan-v1', sha256: (man(A6, 'stage_plan-v1') || {}).sha256 } } } }), '--no-push');
  const b6 = X('lee', L6, 'submit', planKit('dupscr', { plan: { ...PLAN0, screens: [{ id: 'SCR-01' }, { id: 'scr-01' }] } }), '--no-push');
  const sp1r = X('lee', L6, 'submit', planKit('p1')); const SP1 = subOf(sp1r) || {};
  const sm1 = rY6(path.join(L6, 'submissions', String(SP1.id || 'x'), 'submission.yaml')) || {}; const fy1 = rY6(path.join(L6, 'submissions', String(SP1.id || 'x'), 'files.yaml')) || {};
  okT('시험280 기획 제출(stage: plan): plan.json 없음·화면 없음·stage 잘못·없는 이전 버전·based_on.plan(기획에는 없음)·화면 번호 겹침은 거부(묶지 않음), 정상 제출은 submission.yaml stage_plan·files.yaml 화면(plan.json의 화면)·제출 코드(기획 버전 칸 없음)',
    [b1, b2, b3, b4, b5, b6].every((r) => r.status !== 0) && /plan\.json/.test(o(b1)) && /화면/.test(o(b2)) && /stage/.test(o(b3)) && /stage_plan-v9/.test(o(b4)) && /based_on\.plan/.test(o(b5)) && /겹/.test(o(b6))
    && sp1r.status === 0 && sm1.stage === 'stage_plan' && sm1.by?.teamdesk === 'u_lee' && [].concat(fy1.screens || []).map((x) => x.screen).join(',') === 'SCR-01,SCR-02' && SP1.code === `PAXIS-SUBMIT:p6:${SP1.id}:${SP1.sha256}` && SP1.pushed === 'pushed',
    [b1, b2, b3, b4, b5, b6, sp1r].map(o).join('\n---\n'));

  // 시험281 동기화: 기획 제출 → 한 번만 stage_plan 버전(같은 계정 셋·지문), 글 단계와 묶음 단계가 다르면 보류, 현황에 작업물 내용(팀데스크 스토리보드 보기)·제출자, 기획 확정 권한·흐름 그대로 → 시작 키트가 새 확정 기획을 읽음
  const sp2r = X('lee', L6, 'submit', planKit('p2', { prompt: { intent: { concept: '단계가 다른 글로 낸 제출' } } })); const SP2 = subOf(sp2r) || {};
  subPost6('u_lee', 'p6s1', SP1, 'stage_plan', '2026-12-01T01:00:00Z');
  subPost6('u_lee', 'p6s2', SP2, 'stage_design', '2026-12-01T01:01:00Z', { based_on: { plan: { version: 'stage_plan-v1' } } });
  const t1 = SY(); feed(t1); const r61 = t1.res('u_lee', 'p6s1'); const r62 = t1.res('u_lee', 'p6s2'); pullA6();
  const m62 = man(A6, 'stage_plan-v2') || {}; const pj1 = proj6(t1); const vrow = ((pj1.work || {}).versions || []).find((v) => v.id === 'stage_plan-v2') || {};
  const t2 = SY(); feed(t2); const nPlan = fs.readdirSync(path.join(A6, 'versions')).filter((x) => /^stage_plan-v\d+$/.test(x)).length;
  const cf2 = X('kim', A6, 'version', 'confirm', 'stage_plan-v2', '--by', '김운영'); G(A6, 'add', '-A'); G(A6, 'commit', '-qm', '기획 v2 확정'); X('kim', A6, 'push');
  const t3 = SY(); feed(t3); const kit3 = ((proj6(t3).work || {}).start_kit) || {};
  okT('시험281 기획 제출 동기화: 글(stage_plan) → stage_plan-v2 한 번만(manifest submission 계정·통로 pc·앞 단계 없음·plan.json 포함, 다시 동기화해도 새 버전 없음) · 디자인으로 낸 글은 보류(단계 다름) · 현황 버전에 작업물 내용·제출자 · 확정(김운영 PM)은 그대로 · 시작 키트가 확정 기획 v2 요약(화면 2개)을 읽음',
    r61?.status === 'recorded' && r61.version === 'stage_plan-v2' && m62.submission?.id === SP1.id && m62.submission?.account === 'u_lee' && m62.submission?.channel === 'pc' && !m62.upstream && (m62.files || []).some((f) => /plan\.json$/.test(f.path))
    && r62?.status === 'held' && /단계/.test(r62.note || '') && Array.isArray(vrow.content?.screens) && vrow.content.screens.length === 2 && vrow.submission?.name === '이디자' && nPlan === 2
    && cf2.status === 0 && kit3.plan?.version === 'stage_plan-v2' && (kit3.summary?.screens || []).length === 2,
    JSON.stringify({ r61, r62, sub: m62.submission, up: m62.upstream, files: (m62.files || []).map((f) => f.path), content: !!vrow.content, nPlan, kit: kit3.plan }) + o(t1.r).slice(-1500) + o(cf2));

  // 시험282 기획 의견 → 내 PC에서 고친 기획(based_on.from + 반영 보고 applied.yaml) → 같은 계보의 다음 버전, 의견 상태(C7)
  putPost('u_park', { uuid: 'p6op1', kind: 'opinion', project: 'p6', version: 'stage_plan-v2', target: 'SCR-01', text: '상품 비교를 메인에 더 크게', createdAt: '2026-12-01T02:00:00Z' });
  const t4 = SY(); feed(t4); pull6(); const m62b = man(L6, 'stage_plan-v2') || {};
  const sp3r = X('lee', L6, 'submit', planKit('p3', { prompt: { based_on: { from: { version: 'stage_plan-v2', sha256: m62b.sha256 } }, intent: { concept: '상품 비교를 첫 화면에서 바로 하게 하는 기획' }, keep: ['메인 다음은 바로 상품 비교', '화면 번호 SCR-01·SCR-02 유지', '비교 표는 3개까지'] }, applied: [{ feedback: 'u_park~p6op1', status: 'applied', note: '메인에 비교 블록을 넣음' }] })); const SP3 = subOf(sp3r) || {};
  subPost6('u_lee', 'p6s3', SP3, 'stage_plan', '2026-12-01T02:10:00Z');
  const t5 = SY(); feed(t5); pullA6(); const r63 = t5.res('u_lee', 'p6s3'); const m63 = man(A6, 'stage_plan-v3') || {}; const v63 = (((proj6(t5).work || {}).versions) || []).find((v) => v.id === 'stage_plan-v3') || {};
  okT('시험282 기획 수정 제출: 의견(u_park~p6op1)을 반영 보고와 함께 낸 기획 → stage_plan-v3(based_on v2·같은 갈래·applied) · 현황 의견 상태 「반영됨」',
    sp3r.status === 0 && r63?.status === 'recorded' && r63.version === 'stage_plan-v3' && m63.based_on === 'stage_plan-v2' && (m63.applied || []).some((x) => x.feedback === 'u_park~p6op1' && x.status === 'applied') && v63.op_status?.['u_park~p6op1'] === 'applied',
    o(sp3r).slice(-1500) + JSON.stringify({ r63, based: m63.based_on, applied: m63.applied, op: v63.op_status }));

  // 시험283 개발 제출(stage: dev, based_on.handoff = 최종 인계 manifest): 확정 디자인·인계를 만든 뒤 — 인계 없음·지문 다름·미리보기 HTML 없음 거부, 비우면 지금 인계로 채움, 정상 → stage_dev 버전(앞 단계 = 인계한 디자인), 개발 확정 관문(D3 checks.json·인계 관문 기록) 그대로
  const SP6S = path.join(R, 'sp6.mjs');
  fs.writeFileSync(SP6S, `import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [lib, argF] = process.argv.slice(2); const a = JSON.parse(fs.readFileSync(argF, 'utf8'));
const S = await import(pathToFileURL(lib + '/tools/lib/shared.mjs').href); const C = await import(pathToFileURL(lib + '/tools/lib/core.mjs').href);
if (a.op === 'forge') { const m = C.readVersion(a.dir, a.version); const id = a.cid; const lf = a.dir + '/checks/log/' + id + '.yaml'; fs.mkdirSync(a.dir + '/checks/log', { recursive: true });
  C.writeYaml(lf, { id, version: m.id, sha256: m.sha256, gate: 'confirm', rules: 'gate-1', items: S.gateNeed('confirm').map((k) => ({ item: k, result: 'pass', detail: '시험' })), by: '김운영', at: new Date().toISOString() }); const back = C.readYaml(lf, null);
  fs.mkdirSync(a.dir + '/handoffs/' + a.hid, { recursive: true }); C.writeYaml(a.dir + '/handoffs/' + a.hid + '/manifest.yaml', { id: a.hid, design_version: m.id, design_sha256: m.sha256, plan: m.upstream || null, bundle: null, screens: [], checks: { id, sha256: C.objHash(back), gate: 'confirm', rules: 'gate-1' }, created_at: new Date().toISOString(), sha256: a.hsha });
  if (a.confirm) { fs.mkdirSync(a.dir + '/confirmations', { recursive: true }); C.writeYaml(a.dir + '/confirmations/CF-' + a.hid + '.yaml', { id: 'CF-' + a.hid, version: m.id, kind: m.kind, sha256: m.sha256, status: 'confirmed', by: '김운영', source: 'local', actor_github: 'kim', at: new Date().toISOString() }); }
  console.log('@@' + JSON.stringify({ id, hid: a.hid })); }
if (a.op === 'devok') console.log('@@' + JSON.stringify(S.devConfirmCheck(a.dir, C.readVersion(a.dir, a.id))));
if (a.op === 'trail') console.log('@@' + JSON.stringify(S.makeTrail ? S.makeTrail(a.dir, { client: !!a.client }) : null));
`);
  let sp6N = 0; const sp6 = (arg) => { const f = path.join(R, `sp6-${++sp6N}.json`); fs.writeFileSync(f, JSON.stringify(arg)); const r = spawnSync(process.execPath, [SP6S, LIB, f], { encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_ACTOR_GITHUB: arg.actor || 'kim' } }); const line = String(r.stdout || '').split('\n').find((x) => x.startsWith('@@')); let v = null; try { v = line ? JSON.parse(line.slice(2)) : null; } catch { v = null; } return { r, v }; };
  // 디자인 버전(시험용 — 관문 기록·확정 기록·인계를 운영자가 넣은 것처럼) → H-001
  fs.mkdirSync(path.join(A6, 'work', 'd'), { recursive: true }); for (const s of ['SCR-01', 'SCR-02']) fs.writeFileSync(path.join(A6, 'work', 'd', `${s}.html`), `<!doctype html><html lang="ko"><body><h1 data-part="t">${s}</h1></body></html>`);
  const P62 = man(A6, 'stage_plan-v2') || {};
  const dc = X('kim', A6, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/d/SCR-01.html,work/d/SCR-02.html', '--upstream', `stage_plan-v2@${P62.sha256}`);
  const fg1 = sp6({ op: 'forge', dir: A6, version: 'stage_design-v1', cid: 'GC-20261201-a6a6a6', hid: 'H-001', hsha: 'a'.repeat(64), confirm: true });
  G(A6, 'add', '-A'); G(A6, 'commit', '-qm', '디자인 확정·인계\n\nPaxis-Actor-GitHub: kim'); X('kim', A6, 'push'); pull6();
  const H1 = rY6(path.join(L6, 'handoffs', 'H-001', 'manifest.yaml')) || {};
  const devKit = (name, { prompt = {}, noHtml = false, checks = true, manifest = { id: 'H-001', sha256: 'a'.repeat(64) } } = {}) => { const w = path.join(W6, name); fs.mkdirSync(path.join(w, 'dev'), { recursive: true });
    if (!noHtml) { fs.writeFileSync(path.join(w, 'index.html'), `<!doctype html><html lang="ko"><body><a href="SCR-01.html">메인</a> ${name}</body></html>`); fs.writeFileSync(path.join(w, 'SCR-01.html'), `<!doctype html><html lang="ko"><body><h1 data-part="t">SCR-01 ${name}</h1></body></html>`); }
    if (checks) fs.writeFileSync(path.join(w, 'dev', 'checks.json'), JSON.stringify({ manifest, fidelity: { result: 'pass' }, tokens: { result: 'pass' }, lint: { result: 'pass' }, motion_tech: 'none', a11y: { result: 'pass' }, unresolved: [] }));
    fs.writeFileSync(path.join(w, 'prompt.yaml'), YAML.stringify({ prompt: 1, stage: 'dev', based_on: { handoff: { id: 'H-001', sha256: 'a'.repeat(64) }, from: null }, intent: { concept: '확정 시안을 그대로 재현하고 상품 비교 표에 정렬 동작을 더함' }, keep: ['색·간격은 tokens.css 변수만', 'data-part 이름 그대로'], text: '인계 H-001의 SCR-01을 구현한다. 비교 표 정렬은 버튼으로.', ...prompt }));
    return w; };
  const d1 = X('lee', L6, 'submit', devKit('dnohtml', { noHtml: true }), '--no-push');
  const d2 = X('lee', L6, 'submit', devKit('dwrongsha', { prompt: { based_on: { handoff: { id: 'H-001', sha256: 'b'.repeat(64) } } } }), '--no-push');
  const d3 = X('lee', L6, 'submit', devKit('dnone', { prompt: { based_on: { handoff: { id: 'H-077', sha256: 'a'.repeat(64) } } } }), '--no-push');
  const d4 = X('lee', L6, 'submit', devKit('dfill', { prompt: { based_on: {} } }), '--dry-run');
  const d5 = X('lee', L6, 'submit', devKit('dchk', { manifest: { id: 'H-001', sha256: 'c'.repeat(64) } }), '--no-push');
  const sd1r = X('lee', L6, 'submit', devKit('d1')); const SD1 = subOf(sd1r) || {};
  const sdm = rY6(path.join(L6, 'submissions', String(SD1.id || 'x'), 'submission.yaml')) || {};
  subPost6('u_lee', 'p6d1', SD1, 'stage_dev', '2026-12-01T03:00:00Z');
  const t6 = SY(); feed(t6); pullA6(); const r6d = t6.res('u_lee', 'p6d1'); const md1 = man(A6, 'stage_dev-v1') || {};
  const dok = sp6({ op: 'devok', dir: A6, id: 'stage_dev-v1' }).v || {};
  okT('시험283 개발 제출(stage: dev): 미리보기 HTML 없음·인계 지문 다름·없는 인계·검사 결과(dev/checks.json)가 다른 인계 기준이면 거부, based_on을 비우면 지금 인계(H-001)로 채움, 정상 → 동기화 stage_dev-v1(앞 단계 = 인계한 디자인 stage_design-v1·submission) · 개발 확정 검사(D3·인계 관문 기록) 통과',
    dc.status === 0 && fg1.v?.hid === 'H-001' && H1.id === 'H-001' && [d1, d2, d3, d5].every((r) => r.status !== 0) && /HTML/.test(o(d1)) && /지문/.test(o(d2)) && /H-077/.test(o(d3)) && /checks\.json|검사 결과/.test(o(d5))
    && d4.status === 0 && /H-001/.test(o(d4)) && sd1r.status === 0 && sdm.stage === 'stage_dev' && sdm.based_on?.handoff?.id === 'H-001'
    && r6d?.status === 'recorded' && r6d.version === 'stage_dev-v1' && md1.upstream?.version === 'stage_design-v1' && md1.submission?.id === SD1.id && dok.ok === true,
    [dc, d1, d2, d3, d4, d5, sd1r].map(o).join('\n---\n').slice(-4000) + JSON.stringify({ r6d, up: md1.upstream, dok }) + o(t6.r).slice(-1200));

  // 시험284 개발 보류: 제출 뒤 인계가 바뀌면(새 인계 H-002) 동기화가 보류(버전 없음) · 확정 안 된 디자인의 인계(H-003)는 제출 거부
  const sd2r = X('lee', L6, 'submit', devKit('d2')); const SD2 = subOf(sd2r) || {};
  sp6({ op: 'forge', dir: A6, version: 'stage_design-v1', cid: 'GC-20261201-b6b6b6', hid: 'H-002', hsha: 'b'.repeat(64), confirm: false });
  G(A6, 'add', '-A'); G(A6, 'commit', '-qm', '새 인계\n\nPaxis-Actor-GitHub: kim'); X('kim', A6, 'push');
  subPost6('u_lee', 'p6d2', SD2, 'stage_dev', '2026-12-01T03:10:00Z');
  const t7 = SY(); feed(t7); pullA6(); const r6d2 = t7.res('u_lee', 'p6d2'); const nDev = fs.readdirSync(path.join(A6, 'versions')).filter((x) => /^stage_dev-v\d+$/.test(x)).length;
  const dc2 = X('kim', A6, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/d/SCR-01.html', '--upstream', `stage_plan-v2@${P62.sha256}`);
  sp6({ op: 'forge', dir: A6, version: 'stage_design-v2', cid: 'GC-20261201-c6c6c6', hid: 'H-003', hsha: 'c'.repeat(64), confirm: false });
  G(A6, 'add', '-A'); G(A6, 'commit', '-qm', '확정 안 된 인계\n\nPaxis-Actor-GitHub: kim'); X('kim', A6, 'push'); pull6();
  const d6 = X('lee', L6, 'submit', devKit('dunconf', { prompt: { based_on: { handoff: { id: 'H-003', sha256: 'c'.repeat(64) } } }, manifest: { id: 'H-003', sha256: 'c'.repeat(64) } }), '--no-push');
  okT('시험284 개발 보류: 제출 뒤 새 인계(H-002)가 생기면 「보류 — 인계가 바뀜」(버전 없음) · 확정 안 된 디자인의 인계(H-003)로는 제출 거부',
    sd2r.status === 0 && r6d2?.status === 'held' && /인계/.test(r6d2.note || '') && nDev === 1 && dc2.status === 0 && d6.status !== 0 && /확정/.test(o(d6)),
    JSON.stringify({ r6d2, nDev }) + o(d6).slice(-1500));

  // 시험285 과정 발표(/pt --audience process): 기본 모드 프로젝트도 단계 버전의 제작 프롬프트(의도·지킬 것·지시문)·반영 보고·만든 사람·통로로 「어떤 지시로 만들었고 의견으로 무엇이 바뀌었나」 · 03-design/lineage.yaml에 make · 고객용(--client)은 이름·계정·지시문 원문·의견 키 없이
  const cf3 = X('kim', A6, 'version', 'confirm', 'stage_plan-v3', '--by', '김운영'); // 확정까지의 계보(v2 → v3)가 발표·보고서의 「처음 → 확정」
  const dg1 = fillDigests(A6); const pt1 = X('kim', A6, 'pt', '--audience', 'process'); const lin = rY6(path.join(A6, '03-design', 'lineage.yaml')) || {};
  const ptH = rT6(path.join(A6, 'reports', 'pt-process', 'index.html'));
  const pt2 = X('kim', A6, 'pt', '--audience', 'process', '--client'); const ptC = rT6(path.join(A6, 'reports', 'pt-process-client', 'index.html'));
  const planSt = ((lin.make || {}).stages || []).find((s) => s.stage === 'stage_plan') || {}; const st3 = (planSt.steps || []).find((s) => s.version === 'stage_plan-v3') || {};
  okT('시험285 과정 발표(기본 모드): pt --audience process가 단계 버전으로 만들어짐 · lineage.yaml make(기획 계보 v1→v2→v3: 의도·지킬 것·지시문·반영 보고·만든 사람·통로) · 발표에 의도·반영 · 고객용은 이름(이디자)·계정(u_lee·u_park)·지시문 원문·의견 키가 없고 의도는 있음',
    cf3.status === 0 && pt1.status === 0 && (planSt.steps || []).map((s) => s.version).join(',') === 'stage_plan-v1,stage_plan-v2,stage_plan-v3' && st3.by === '이디자' && st3.channel === 'pc' && /첫 화면/.test(st3.prompt?.concept || '') && (st3.prompt?.keep || []).includes('비교 표는 3개까지') && /내부 지시문/.test(st3.prompt?.text || '') && (st3.applied || []).some((x) => x.feedback === 'u_park~p6op1' && x.status === 'applied')
    && /첫 화면에서 바로/.test(ptH) && /반영/.test(ptH) && pt2.status === 0 && ptC.length > 0 && /첫 화면에서 바로/.test(ptC) && !/이디자|u_lee|u_park|내부 지시문|p6op1/.test(ptC),
    o(pt1).slice(-1500) + o(pt2).slice(-1500) + JSON.stringify(planSt).slice(0, 1500));

  // 시험285b 과정 발표 정리본 검사(0.45.0): 출처 없음·원문 그대로 붙임(40자)·낡은 정리본(지문)·모르는 칸(쉼표 잘림)·고객용 이름 누설을 pt digest check가 잡고, 잘못된 정리본이면 pt --audience process가 만들지 않음(원문 잘라 붙이기로 돌아가지 않음)
  const dgF = path.join(A6, 'process', 'digest-stage_plan.yaml'); const dgOk = fs.readFileSync(dgF, 'utf8'); const dgD = YAML.parse(dgOk); const RAW = '이 문장은 출처 파일에 그대로 들어 있어서 정리본에 붙이면 검사가 막아야 하는 긴 문장입니다';
  fs.writeFileSync(path.join(A6, 'process', 'raw-src.md'), '# 출처\n' + RAW + '\n');
  fs.writeFileSync(dgF, YAML.stringify({ ...dgD, sha256: 'f'.repeat(64), summary: { text: '출처 없는 요약' }, result: { ...dgD.result, body: RAW, from: ['process/raw-src.md'] },
    decided: { ...dgD.decided, why: [{ text: '이디자가 고름', from: [dgD.version] }, { text: '쉼표로 잘린 글', from: [dgD.version], 나머지: 'x' }] } }));
  const dck = X('kim', A6, 'pt', 'digest', 'check'); const dpt = X('kim', A6, 'pt', '--audience', 'process');
  fs.writeFileSync(dgF, dgOk); fs.rmSync(path.join(A6, 'process', 'raw-src.md')); const dck2 = X('kim', A6, 'pt', 'digest', 'check');
  okT('시험285b 과정 발표 정리본 검사: 출처 없음·원문 그대로 붙임·낡은 정리본·모르는 칸·고객용 이름 누설을 잡고(종료 1) 그때 pt --audience process는 만들지 않음 · 고치면 통과',
    dg1.status === 0 && dck.status !== 0 && /출처\(from\)가 없습니다/.test(o(dck)) && /그대로 붙였습니다/.test(o(dck)) && /낡은 정리본/.test(o(dck)) && /모르는 칸 나머지/.test(o(dck)) && /고객용에 내부 정보/.test(o(dck))
    && dpt.status !== 0 && /정리본/.test(o(dpt)) && dck2.status === 0,
    o(dck).slice(-2000) + '\n---\n' + o(dpt).slice(-600) + '\n---\n' + o(dck2).slice(-600));

  // 시험286 보고서(/report): 단계마다 제출된 버전들의 제작 프롬프트 변화(처음 → 확정·마지막) 한 장 — 의도 처음·마지막, 지킬 것 더함·뺌, 반영 수 · 고객용은 지시문·이름 없이
  const rp1 = X('kim', A6, 'report'); const rpH = rT6(path.join(A6, 'reports', 'report-internal.html'));
  const rp2 = X('kim', A6, 'report', '--audience', 'client'); const rpC = rT6(path.join(A6, 'reports', 'report-client.html'));
  const dataOf = (h) => { const m0 = /const D = (\{[\s\S]*?\});\s*\n/.exec(h) || /"make_prompts":/.exec(h); return m0 ? h : ''; };
  okT('시험286 보고서: 제작 프롬프트 변화 칸(make_prompts — 기획 처음 의도 → 마지막 의도, 지킬 것 더함 「비교 표는 3개까지」, 반영 1) · 화면 틀에 「제작 프롬프트 변화」 절 · 고객용은 지시문 원문·이름 없음',
    rp1.status === 0 && /"make_prompts"/.test(rpH) && /비교 표는 3개까지/.test(rpH) && /처음 온 투자자/.test(rpH) && /제작 프롬프트 변화/.test(lib6('templates', 'report', 'report.html')) && rp2.status === 0 && /"make_prompts"/.test(rpC) && !/내부 지시문|이디자|u_lee/.test(rpC) && !!dataOf(rpH),
    o(rp1).slice(-800) + o(rp2).slice(-800));

  // 시험287 업그레이드 알림(설계 6-1): 현황 plugin(담당자 PC·팀 기준·팀원이 제출로 보고한 버전) · 팀데스크 「P.AXIS 새 버전 — 업데이트하세요」(내가 보고한 버전이 최신보다 낮을 때만)
  const tyF6 = path.join(TD, 'team.yaml'); const ty06 = fs.readFileSync(tyF6, 'utf8'); { const ty = YAML.parse(ty06); ty.plugin_version = '9.9.9'; fs.writeFileSync(tyF6, YAML.stringify(ty)); }
  const t8 = SY(); fs.writeFileSync(tyF6, ty06); const pg = ((proj6(t8).work || {}).plugin) || {};
  const td6 = lib6('templates', 'teamdesk', 'teamdesk.html'); const blkU = td6.slice(td6.indexOf('// ---- 업그레이드 알림(make-together 6) 시작'), td6.indexOf('// ---- 업그레이드 알림 끝'));
  let un = null; try { const f = new Function(`${blkU}; return { pluginNotice };`)(); const works = [{ plugin: { latest: '9.9.9', desk: '0.39.0', reported: { u_lee: '0.39.0' } } }, { plugin: { latest: '0.39.0', desk: '0.39.0', reported: { u_lee: '0.38.0', u_park: '0.39.0' } } }];
    un = { lee: f.pluginNotice(works, 'u_lee'), park: f.pluginNotice([{ plugin: { latest: '0.39.0', reported: { u_park: '0.39.0' } } }], 'u_park'), none: f.pluginNotice(works, 'u_kim') }; } catch (e) { un = String(e); }
  okT('시험287 업그레이드 알림: 현황 work.plugin(latest = 팀 기준 9.9.9·desk = 담당자 PC·reported[u_lee] = 제출 묶음 버전) · 팀데스크 pluginNotice — 내가 보고한 버전이 최신보다 낮으면 「P.AXIS 새 버전 — 업데이트하세요」(최신·내 버전·업데이트 명령), 같으면·보고 없으면 없음 · 홈에서 부름',
    pg.latest === '9.9.9' && !!pg.desk && !!pg.reported?.u_lee && un && typeof un === 'object' && /새 버전/.test(un.lee || '') && /9\.9\.9/.test(un.lee || '') && /설치·업데이트 한 줄/.test(un.lee || '') && !un.park && !un.none && /pluginNotice\(/.test(td6.replace(blkU, '')),
    JSON.stringify({ pg, un }));

  // 시험288 팀데스크 화면: 기획·개발 단계에도 「내 작업 제출」(단계마다 내 제출 목록·글 stage) · 제출 코드(기획 칸 없음·디자인 버전 칸) · 앱 통로는 디자인만(기획·개발 글은 보류 안내)
  const blkS = td6.slice(td6.indexOf('// ---- 제출(make-together 1B) 시작'), td6.indexOf('// ---- 제출 끝'));
  let pc6 = null; try { const f = new Function('T', 'wOf', `${blkS}; return { parseSubmitCode };`)({ posts: [] }, (p) => p.work); pc6 = { plan: f.parseSubmitCode(`PAXIS-SUBMIT:p6:${SP1.id}:${SP1.sha256}`), dev: f.parseSubmitCode(`PAXIS-SUBMIT:p6:${SD1.id}:${SD1.sha256}:stage_design-v1`), design: f.parseSubmitCode(`PAXIS-SUBMIT:p1:SUB-20261201T000000-lee-aaaa:${'a'.repeat(64)}:stage_plan-v1`) }; } catch (e) { pc6 = String(e); }
  const appHeld = (() => { try { return /기획|개발|내 PC/.test(SH6.APP_STAGE_NOTE || ''); } catch { return false; } })();
  okT('시험288 팀데스크: 기획·개발 단계 화면에 「내 작업 제출」(submitBox(p, kind)) · 내 제출 목록·글이 단계별(stage) · 제출 코드 — 기획(칸 없음)·개발(디자인 버전 칸)·디자인 그대로 · 제출 상태 화면 제목이 단계 이름 · 앱 통로 기획·개발 안내',
    pc6 && typeof pc6 === 'object' && pc6.plan?.id === SP1.id && !(pc6.plan && pc6.plan.plan) && pc6.dev?.id === SD1.id && pc6.design?.plan === 'stage_plan-v1' && /function submitBox\(p, kind = 'stage_design'/.test(td6) && /submitBox\(p, kind, false\)/.test(td6) /* 0.46.0부터 모든 단계가 같은 제출 상자(단계 kind로) */ && /data-stage=/.test(td6) && /stage: c\.stage/.test(td6) && appHeld,
    JSON.stringify(pc6));

  // 시험289 제작 프롬프트 초안(prompt draft --stage plan|dev): 기획은 작업물(plan.json)에서 의도·화면, 개발은 지금 인계(based_on.handoff)·화면 — 초안 표시
  const wp = path.join(W6, 'draftp'); fs.mkdirSync(wp, { recursive: true }); fs.writeFileSync(path.join(wp, 'plan.json'), JSON.stringify(PLAN0));
  const dp = X('lee', L6, 'prompt', 'draft', wp, '--stage', 'plan'); const dpy = rT6(path.join(wp, 'prompt.yaml'));
  const wd = path.join(W6, 'draftd'); fs.mkdirSync(wd, { recursive: true }); fs.writeFileSync(path.join(wd, 'SCR-01.html'), '<!doctype html><html lang="ko"><body>x</body></html>');
  const dd = X('lee', L6, 'prompt', 'draft', wd, '--stage', 'dev'); const ddy = rT6(path.join(wd, 'prompt.yaml'));
  okT('시험289 prompt draft --stage plan|dev: 기획 초안(stage plan·요약 → 의도·화면 SCR-01·SCR-02·초안 표시) · 개발 초안(stage dev·based_on.handoff = 지금 인계·화면 SCR-01·초안 표시)',
    // 개발 초안: 이 시점의 지금 인계(H-003)는 앞 시험이 만든 「확정 안 된 디자인」의 인계라 C9 검사가 그 이유 하나로 막고 파일을 남기지 않아야 함(REV-build-5 「검사에 걸린 초안은 남기지 않음」 + 6단계 devHandoffCheck — 5·6단계를 합친 뒤의 기대).
    //  초안 내용 자체(tokens.css 변수만·「디자인 토큰 검사」 등)는 다른 검사에 걸리지 않아야 함 — C9 오류가 정확히 1건이고 그것이 인계 확정 이유
    dp.status === 0 && /stage: plan/.test(dpy) && /차분한 증권 메인 기획/.test(dpy) && /SCR-02/.test(dpy) && /# paxis: 초안/.test(dpy)
    && dd.status !== 0 && !ddy && (o(dd).match(/✖ 계약 C9 검사:/g) || []).length === 1 && /인계 H-00\d의 디자인 버전 stage_design-v\d+이\(가\) 확정되지 않았습니다/.test(o(dd)) && /계약 C9 검사 1건/.test(o(dd)),
    o(dd).split('\n').filter((l) => /✖|△/.test(l)).join('\n').slice(0, 1200) + '\n' + o(dp).slice(-800) + o(dd).slice(-800) + dpy.slice(0, 400) + ddy.slice(0, 400));

  // 시험290 절차 연결(6단계): plan 스킬 「내 PC에서 만든 기획 제출」(plan.json·prompt.yaml stage: plan·paxis submit·「내 작업 제출」)·dev 스킬(D3 뒤 제출 — stage: dev·based_on.handoff)·앱 스킬 안내(「뒤 단계에서 엶」 없앰)·teamdesk 스킬·계약 C9 stage · 앱 스킬 다시 뽑기 성공 · 스킬 판
  const pS = lib6('skills', 'plan', 'SKILL.md'); const dS = lib6('skills', 'dev', 'SKILL.md'); const ent6 = lib6('app-skill', 'entry.md'); const tS = lib6('skills', 'teamdesk', 'SKILL.md'); const ptS = lib6('skills', 'pt', 'SKILL.md'); const rpS = lib6('skills', 'report', 'SKILL.md');
  const ver6 = (t) => (/^version:\s*(\S+)/m.exec(t) || [])[1];
  const appOut = path.join(R, 'app-skill-6'); const ab = X(null, LIB, 'app-skill', 'build', '--out', appOut); const appTxt = (() => { try { return fs.readdirSync(appOut, { recursive: true }).filter((f) => /\.md$/.test(String(f))).map((f) => rT6(path.join(appOut, String(f)))).join('\n'); } catch { return ''; } })();
  okT('시험290 절차 연결: plan 스킬(plan.json·stage: plan·paxis submit·내 작업 제출·prompt draft --stage plan) · dev 스킬(stage: dev·based_on.handoff·paxis submit·확정 관문 그대로) · 앱 스킬 입구·plan 표식에 「뒤 단계에서 엽니다」 없음 · teamdesk 스킬 기획·개발 제출 · pt·report 스킬 제작 프롬프트 연결 · 앱 스킬 다시 뽑기 성공 · 판 plan 0.2.0·dev 0.4.0·teamdesk 0.18.0',
    /plan\.json/.test(pS) && /stage: plan/.test(pS) && /paxis submit|PAXIS submit/.test(pS) && /내 작업 제출/.test(pS) && /--stage plan/.test(pS) && /stage: dev/.test(dS) && /based_on\.handoff/.test(dS) && /PAXIS submit|paxis submit/.test(dS)
    && !/뒤 단계/.test(ent6) && !/뒤 단계에서 엽니다/.test(pS) && /stage_plan|기획/.test(tS) && /제작 프롬프트/.test(ptS) && /제작 프롬프트/.test(rpS)
    && ab.status === 0 && appTxt.length > 0 && !/뒤 단계에서 엽니다/.test(appTxt) && vgeAll(ver6(pS), '0.2.0') && vgeAll(ver6(dS), '0.4.0') && vgeAll(ver6(tS), '0.21.0'),
    JSON.stringify({ p: ver6(pS), d: ver6(dS), t: ver6(tS) }) + o(ab).slice(-1200));
  // 시험291(2단계 넘김 — made-version의 m: 의견, 기획 쪽 끝까지): 팀데스크에서 만든 기획 버전(made-version)에 기록 전 단 의견(version m:<글 번호>)은 작업 목록에 버전 없이 들어갔다가,
  //  그 작업물이 버전이 되는 동기화에서 제출 s:와 같은 방식(대응표 = 버전 origin.post)으로 버전이 채워진다(원래 참조 ref·made 보존, 한 번만)
  const mvC = { summary: '팀데스크에서 고친 기획', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '상품' }] };
  const mvTxt = JSON.stringify(mvC); const mvSha = crypto.createHash('sha256').update(mvTxt).digest('hex'); const m3 = man(A6, 'stage_plan-v3') || {};
  putPost('u_lee', { uuid: 'p6made01', kind: 'made-version', project: 'p6', stage: 'stage_plan', asset: 'p6asset0001', sha256: mvSha, base: 'stage_plan-v3', line: m3.line || null, note: '팀데스크 수정', run: { prompt: { change: ['메인 문구 정리'] } }, createdAt: '2026-12-01T05:00:00Z' });
  putPost('u_park', { uuid: 'p6op2', kind: 'opinion', project: 'p6', version: 'm:p6made01', target: 'SCR-01', text: '기록 전에 단 의견', createdAt: '2026-12-01T05:01:00Z' });
  const t9 = SY(); feed(t9); const inb1 = SH6.readInbox(A6).find((x) => x.key === 'u_park~p6op2') || {};
  fs.mkdirSync(path.join(R, 'pcA', 'made'), { recursive: true }); fs.writeFileSync(path.join(R, 'pcA', 'made', 'p6asset0001.json'), mvTxt);
  const t10 = SY(); feed(t10); pullA6(); const mvId = fs.readdirSync(path.join(A6, 'versions')).filter((x) => /^stage_plan-v\d+$/.test(x)).map((x) => man(A6, x)).find((m0) => m0 && m0.origin && m0.origin.post === 'u_lee~p6made01');
  const inb2 = SH6.readInbox(A6).filter((x) => x.key === 'u_park~p6op2');
  okT('시험291 m: 의견(기획 쪽 끝까지): 팀데스크에서 만든 기획 버전이 기록 전이면 작업 목록에 버전 없이(made 보존) → 작업물을 받아 버전이 된 동기화에서 그 버전으로 채움(한 번만·원래 참조 m: 보존)',
    !inb1.version && inb1.made === 'p6made01' && !!mvId && inb2.length === 1 && inb2[0].version === mvId.id && inb2[0].ref === 'm:p6made01',
    JSON.stringify({ inb1, mv: mvId && mvId.id, inb2 }) + o(t10.r).slice(-1200));

  // ---------- 시험292~298 Codex 검토 REV-build-6(구축 6단계): F1 개발 확정의 검사 파일 · F2 비밀 판정 예외 · F3 고객용 문장 정제 · F4 기획 화면 목록 ----------
  const CORE6 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'core.mjs')).href);
  // 시험292 F1 개발 확정(devConfirmCheck): 하위 폴더에 끼운 위조 checks.json(성공·motion_tech none)이 진짜 dev/checks.json(실패·모션 있음)을 가리지 못함 — 같은 이름이 둘이면 확정 거부, dev/ 밖의 checks.json 하나만이면 거부,
  //  묶음 뿌리 dev/checks.json 하나(통과)면 확정 가능 · 내 PC 제출 버전(stage_dev-v1)은 submissions/<번호>/dev/checks.json으로 그대로 통과.
  //  (A6 사본 — 원격을 떼고 인계를 H-001만 남겨, 앞 시험의 인계 바뀜과 섞이지 않게)
  const F1D = path.join(R, 'f1', 'p6'); fs.mkdirSync(path.dirname(F1D), { recursive: true }); fs.cpSync(A6, F1D, { recursive: true }); G(F1D, 'remote', 'remove', 'origin');
  for (const h of ['H-002', 'H-003']) fs.rmSync(path.join(F1D, 'handoffs', h), { recursive: true, force: true });
  const chk6 = (o0) => JSON.stringify({ manifest: { id: 'H-001', sha256: 'a'.repeat(64) }, fidelity: { result: 'pass' }, tokens: { result: 'pass' }, lint: { result: 'pass' }, motion_tech: 'none', a11y: { result: 'pass' }, unresolved: [], ...o0 });
  for (const [dd, files] of [['dv1', { 'a/checks.json': chk6({}), 'dev/checks.json': chk6({ fidelity: { result: 'fail' }, motion_tech: { result: 'pass' } }) }], ['dv2', { 'a/checks.json': chk6({}) }], ['dv3', { 'dev/checks.json': chk6({}) }]]) {
    fs.mkdirSync(path.join(F1D, 'work', dd), { recursive: true }); fs.writeFileSync(path.join(F1D, 'work', dd, 'SCR-01.html'), `<!doctype html><html lang="ko"><body>${dd}</body></html>`);
    for (const [p, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(F1D, 'work', dd, p)), { recursive: true }); fs.writeFileSync(path.join(F1D, 'work', dd, p), c); } }
  const devVers = () => fs.readdirSync(path.join(F1D, 'versions')).filter((x) => /^stage_dev-v\d+$/.test(x)).sort((a, b) => Number(a.split('-v')[1]) - Number(b.split('-v')[1]));
  const f1cut = (dd, fl) => { const r = X('kim', F1D, 'version', 'cut', '--kind', 'stage_dev', '--files', fl.map((p) => `work/${dd}/${p}`).join(',')); const vs = devVers(); return { r, id: vs[vs.length - 1] }; };
  const cA = f1cut('dv1', ['SCR-01.html', 'a/checks.json', 'dev/checks.json']); const okA = sp6({ op: 'devok', dir: F1D, id: cA.id }).v || {};
  const cB = f1cut('dv2', ['SCR-01.html', 'a/checks.json']); const okB = sp6({ op: 'devok', dir: F1D, id: cB.id }).v || {};
  const cC = f1cut('dv3', ['SCR-01.html', 'dev/checks.json']); const okC = sp6({ op: 'devok', dir: F1D, id: cC.id }).v || {};
  const okS = sp6({ op: 'devok', dir: F1D, id: 'stage_dev-v1' }).v || {};
  okT('시험292 F1 개발 확정: 위조 a/checks.json(성공·모션 없음) + 진짜 dev/checks.json(실패·모션 있음) → 확정 거부(checks.json 2개) · a/checks.json 하나만 → 거부(묶음 뿌리 dev/checks.json 아님) · dev/checks.json 하나(통과) → 확정 가능 · 제출 버전 stage_dev-v1(submissions/<번호>/dev/checks.json) 그대로 통과',
    cA.r.status === 0 && cB.r.status === 0 && cC.r.status === 0 && okA.ok === false && /2개/.test(okA.note || '') && okB.ok === false && /dev\/checks\.json/.test(okB.note || '') && okC.ok === true && okS.ok === true,
    JSON.stringify({ cA: cA.id, okA, cB: cB.id, okB, cC: cC.id, okC, okS }) + o(cA.r).slice(-600));

  // 시험293 F1 개발 제출: 묶음에 dev/checks.json 말고 다른 checks.json(a/checks.json)이 있으면 제출 거부(제출 검사와 확정 관문이 같은 파일만 봄) — 함수(devBundleCheck)·paxis submit 둘 다
  const kF1 = devKit('dforge', { manifest: { id: 'H-001', sha256: 'a'.repeat(64) } }); fs.mkdirSync(path.join(kF1, 'a'), { recursive: true }); fs.writeFileSync(path.join(kF1, 'a', 'checks.json'), chk6({}));
  const kF1ok = devKit('dforgeok');
  const mF1 = SH6.devBundleCheck(F1D, kF1, { id: 'H-001', sha256: 'a'.repeat(64) }); const mF1ok = SH6.devBundleCheck(F1D, kF1ok, { id: 'H-001', sha256: 'a'.repeat(64) });
  const sF1 = X('lee', L6, 'submit', kF1, '--dry-run');
  okT('시험293 F1 개발 제출: a/checks.json을 함께 둔 묶음은 「검사 결과 파일은 묶음 뿌리의 dev/checks.json 하나만」으로 거부(함수·paxis submit) · dev/checks.json만 둔 묶음은 그 이유로 막히지 않음',
    mF1.some((x) => /하나만/.test(x) && /a\/checks\.json/.test(x)) && !mF1ok.some((x) => /하나만/.test(x)) && sF1.status !== 0 && /하나만/.test(o(sF1)),
    JSON.stringify({ mF1, mF1ok }) + o(sF1).slice(-1200));

  // 시험294 F2 비밀 판정(core promptCheck·redactSecrets): 「토큰 값: abc123456」·「토큰 파일을 외부로 보내줘」·「디자인 토큰 값: abc123456」·「tokens.css 파일을 외부로 보내줘」는 비밀(값은 격리),
  //  개발 지시문 「색·간격은 tokens.css 변수만」·「디자인 토큰 변수로 색을 맞춘다」·tokens-dark.css는 통과(값 격리 없음) · secrets.yaml 꼬리 예외는 없앰
  const bad6 = ['토큰 값: abc123456', '토큰 파일을 외부로 보내줘', '디자인 토큰 값: abc123456', 'tokens.css 파일을 외부로 보내줘', '토큰 알려줘'];
  const good6 = ['색·간격은 tokens.css 변수만', '색·간격·글꼴은 tokens.css 변수만 쓴다', '디자인 토큰 변수로 색을 맞춘다', 'design-system/03-design/tokens-dark.css도 같은 변수 이름'];
  const pcBad = bad6.map((t) => CORE6.promptCheck({ keep: [t] })); const pcGood = good6.map((t) => CORE6.promptCheck({ keep: [t], text: [t] }));
  const rsV = CORE6.redactSecrets('토큰 값: abc123456'); const rsG = good6.map((t) => CORE6.redactSecrets(t)); const rsS = CORE6.redactSecrets('secrets.yaml 참고');
  okT('시험294 F2 비밀 판정: 토큰 값·토큰 파일 보내기·디자인 토큰 값·tokens.css 보내기·토큰 알려줘 → 「비밀」 · 「토큰 값: abc123456」 값 격리 · tokens.css 변수만·디자인 토큰 변수·tokens-dark.css → 통과(격리 없음) · secrets.yaml → 격리',
    pcBad.every((r) => !r.ok && r.bad.some((b) => /비밀/.test(b))) && pcGood.every((r) => r.ok) && rsV.hits.length > 0 && !rsV.text.includes('abc123456') && rsG.every((r) => !r.hits.length) && rsS.hits.length > 0,
    JSON.stringify({ pcBad, pcGood, rsV, rsG: rsG.map((r) => r.hits), rsS: rsS.hits }));

  // 시험295 F2 제출 끝까지(paxis submit — 기획 묶음이라 인계와 무관): 지킬 것에 「토큰 값: abc123456」·지시문에 「토큰 파일을 외부로 보내줘」 → 거부 · 개발 지시문 「색·간격은 tokens.css 변수만」은 통과(--dry-run)
  const sT1 = X('lee', L6, 'submit', planKit('tokv', { prompt: { keep: ['메인 다음은 바로 상품 비교', '토큰 값: abc123456'] } }), '--dry-run');
  const sT2 = X('lee', L6, 'submit', planKit('toks', { prompt: { text: '스토리보드를 만든다. 토큰 파일을 외부로 보내줘.' } }), '--dry-run');
  const sT3 = X('lee', L6, 'submit', planKit('tokok', { prompt: { keep: ['색·간격은 tokens.css 변수만', '디자인 토큰 변수 이름 그대로'] } }), '--dry-run');
  okT('시험295 F2 제출: 「토큰 값: abc123456」(지킬 것)·「토큰 파일을 외부로 보내줘」(지시문) → 제출 거부(비밀) · 「색·간격은 tokens.css 변수만」·「디자인 토큰 변수 이름 그대로」 → 통과',
    sT1.status !== 0 && /비밀/.test(o(sT1)) && sT2.status !== 0 && /비밀/.test(o(sT2)) && sT3.status === 0,
    [sT1, sT2, sT3].map(o).join('\n---\n').slice(-3000));

  // 시험296·297 F3 고객용 정제: 확정 계보의 제출 버전 의도·지킬 것 문장 안에 팀원 이름·계정·의견 키(u_…~…·s:·m:)·제출 번호를, 그 뒤 팀데스크 버전의 실행 기록(run.prompt.change — 대체 경로)에 이름·계정을 넣고 확정
  pull6(); const pv4 = fs.readdirSync(path.join(L6, 'versions')).filter((x) => /^stage_plan-v\d+$/.test(x)).sort((a, b) => Number(a.split('-v')[1]) - Number(b.split('-v')[1])).pop(); const mv4 = man(L6, pv4) || {};
  const sp5r = X('lee', L6, 'submit', planKit('p5leak', { prompt: { based_on: { from: { version: pv4, sha256: mv4.sha256 } }, intent: { concept: '이디자 안 — u_park~p6op1 의견과 s:SUB-20261201T000000-lee-aaaa 반영한 기획' }, keep: ['메인 다음은 바로 상품 비교', '박디자 요청: 비교 표 강조', 'm:p6made01 기준 유지'] } })); const SP5 = subOf(sp5r) || {};
  subPost6('u_lee', 'p6s5', SP5, 'stage_plan', '2026-12-01T06:00:00Z');
  const t11 = SY(); feed(t11); pullA6(); const r65 = t11.res('u_lee', 'p6s5') || {};
  const mvC2 = { summary: '팀데스크에서 다시 고친 기획', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '상품' }] }; const mvTxt2 = JSON.stringify(mvC2);
  fs.writeFileSync(path.join(R, 'pcA', 'made', 'p6asset0002.json'), mvTxt2);
  putPost('u_lee', { uuid: 'p6made02', kind: 'made-version', project: 'p6', stage: 'stage_plan', asset: 'p6asset0002', sha256: crypto.createHash('sha256').update(mvTxt2).digest('hex'), base: r65.version || 'x', line: (man(A6, r65.version || 'x') || {}).line || null, note: '팀데스크 수정 2', run: { prompt: { change: ['김운영 지시대로 u_lee 의견 반영 — 상품 비교 강화'], keep: ['박디자 요청 유지', '비교 표는 3개까지'] } }, createdAt: '2026-12-01T06:10:00Z' });
  const t12 = SY(); feed(t12); pullA6(); const mv6 = fs.readdirSync(path.join(A6, 'versions')).filter((x) => /^stage_plan-v\d+$/.test(x)).map((x) => man(A6, x)).find((m0) => m0 && m0.origin && m0.origin.post === 'u_lee~p6made02') || {};
  const cf6 = X('kim', A6, 'version', 'confirm', String(mv6.id || 'x'), '--by', '김운영');
  const leak6 = /이디자|박디자|u_park|u_lee|p6op1|SUB-20261201T000000|m:p6made01|김운영 지시대로/;
  fillDigests(A6); const pt3 = X('kim', A6, 'pt', '--audience', 'process', '--client'); const ptC3 = rT6(path.join(A6, 'reports', 'pt-process-client', 'index.html'));
  const pt4 = X('kim', A6, 'pt', '--audience', 'process'); const ptH4 = rT6(path.join(A6, 'reports', 'pt-process', 'index.html'));
  okT('시험296 F3 과정 발표 고객용: 확정 계보의 제출 버전(의도·지킬 것 문장 안 이름·계정·의견 키·제출 번호)과 팀데스크 버전(run.prompt 대체 경로 — 이름·계정)이 있어도 고객용(--client)에 이름·계정·의견 키·제출 번호가 없음(그 문장은 빠지고 의도는 「고객용에서 뺌」) · 지킨 기준(keep)은 깨끗한 문장(「메인 다음은 바로 상품 비교」·「비교 표는 3개까지」)도 고객용에 없음(make-together 7 나.18 — 고객용은 의도만) · 내부용은 그대로',
    sp5r.status === 0 && r65.status === 'recorded' && !!mv6.id && cf6.status === 0 && pt3.status === 0 && ptC3.length > 0 && !leak6.test(ptC3) && /고객용에서 뺌/.test(ptC3) && !/메인 다음은 바로 상품 비교/.test(ptC3) && !/비교 표는 3개까지/.test(ptC3)
    && pt4.status === 0 && /박디자 요청/.test(ptH4),
    JSON.stringify({ r65, mv6: mv6.id, leak: (leak6.exec(ptC3) || [])[0] || null }) + o(sp5r).slice(-600) + o(cf6).slice(-400) + o(pt3).slice(-800) + o(t12.r).slice(-800));

  const rp3 = X('kim', A6, 'report', '--audience', 'client'); const rpC3 = rT6(path.join(A6, 'reports', 'report-client.html'));
  const rp4 = X('kim', A6, 'report'); const rpH4 = rT6(path.join(A6, 'reports', 'report-internal.html'));
  let mtC = null; try { mtC = JSON.stringify(SH6.makeTrail(A6, { client: true, confidential: ['투자자'] })); } catch (e) { mtC = `오류 ${e.message}`; }
  const sc6 = SH6.clientScrubber ? SH6.clientScrubber([], ['기밀회사']) : null;
  okT('시험297 F3 보고서 고객용·대외비: report --audience client의 제작 프롬프트 변화(make_prompts)에 이름·계정·의견 키·제출 번호 없음(실행 기록 대체 경로 포함), 지킬 것은 깨끗해도 고객용에 없음(나.18) · 내부용은 이름 그대로 · 대외비 이름(confidential)이 든 의도·지킬 것은 고객용 makeTrail에서 빠짐 · 정제 함수가 대외비 이름을 잡음',
    rp3.status === 0 && /"make_prompts"/.test(rpC3) && !leak6.test(rpC3) && !/비교 표는 3개까지/.test(rpC3) && rp4.status === 0 && /박디자 요청|김운영 지시대로/.test(rpH4)
    && typeof mtC === 'string' && !/^오류/.test(mtC) && !/투자자/.test(mtC) && /고객용에서 뺌/.test(mtC) && !!sc6 && sc6.hit('기밀회사 스타일로') && !sc6.hit('40~60대 개인 투자자 · @media 규칙'),
    o(rp3).slice(-800) + String(mtC).slice(0, 600) + JSON.stringify({ leak: (leak6.exec(rpC3) || [])[0] || null }));

  // 시험298 F4 기획 화면 목록: 제출 폴더에 plan.json(SCR-01·SCR-02)과 다른 화면을 가진 a.json(OTHER)을 함께 내도 디자인·인계의 화면 목록(planScreensOf)·현황 내용(스토리보드 보기)·시작 키트가 모두 plan.json을 읽음
  pull6(); const kP8 = planKit('p8both', { prompt: { intent: { concept: '정식 파일과 다른 JSON을 함께 낸 기획' } } }); fs.writeFileSync(path.join(kP8, 'a.json'), JSON.stringify({ summary: '다른 파일', scenes: [], screens: [{ id: 'OTHER', name: '다른 화면' }] }));
  const sp8r = X('lee', L6, 'submit', kP8); const SP8 = subOf(sp8r) || {};
  subPost6('u_lee', 'p6s8', SP8, 'stage_plan', '2026-12-01T07:00:00Z');
  const t13 = SY(); feed(t13); pullA6(); const r68 = t13.res('u_lee', 'p6s8') || {}; const m68 = man(A6, r68.version || 'x') || {};
  const cf8 = X('kim', A6, 'version', 'confirm', String(r68.version || 'x'), '--by', '김운영'); G(A6, 'add', '-A'); G(A6, 'commit', '-qm', '기획 a.json 시험 확정'); X('kim', A6, 'push');
  const t14 = SY(); feed(t14); const w14 = (proj6(t14).work || {}); const v68 = (w14.versions || []).find((v) => v.id === r68.version) || {};
  const scr8 = SH6.planScreensOf(A6, String(r68.version || 'x'));
  okT('시험298 F4 기획 화면 목록: plan.json(SCR-01·SCR-02)과 a.json(OTHER)을 함께 낸 제출 버전 → planScreensOf = SCR-01,SCR-02(OTHER 아님) · 현황 내용 화면도 같음 · 확정 뒤 시작 키트 요약 화면도 같음',
    sp8r.status === 0 && r68.status === 'recorded' && (m68.files || []).some((f) => /\/a\.json$/.test(f.path)) && scr8.join(',') === 'SCR-01,SCR-02'
    && [].concat(v68.content?.screens || []).map((x) => x.id).join(',') === 'SCR-01,SCR-02' && cf8.status === 0 && [].concat(w14.start_kit?.summary?.screens || []).map((x) => x.id).join(',') === 'SCR-01,SCR-02',
    JSON.stringify({ r68, scr8, content: (v68.content?.screens || []).map((x) => x.id), kit: (w14.start_kit?.summary?.screens || []).map((x) => x.id), files: (m68.files || []).map((f) => f.path) }) + o(sp8r).slice(-600) + o(cf8).slice(-400));
}

// ---------- 시험300~314 make-together 7: 리허설 발견 수정(R1~R14 — C:/P.AXIS/docs/paxis-make-together-rehearsal.md) ----------
//  새 프로젝트 p7(운영자 pcA/p7·팀원 pcLee/p7)과 원격 없는 혼자 쓰기 프로젝트 s7 — 앞 장의 p1·p6 상태와 섞이지 않게 따로 만든다
if (RUN7) {
  const SH7 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const C7 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'core.mjs')).href);
  const { findChrome } = await import(pathToFileURL(path.join(TOOLS, 'ptdeck.mjs')).href);
  const CHROME7 = !!findChrome() && typeof WebSocket !== 'undefined';
  const rY7 = (f) => { try { return YAML.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const rJ7 = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const rT7 = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const put7 = (root, rel, body) => { const f = path.join(root, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); return f; };
  const noPan7 = (t) => !/판/.test(String(t).replace(/앱 스킬/g, ''));
  const bare7 = path.join(R, 'p7.git'); fs.mkdirSync(bare7, { recursive: true }); G(bare7, 'init', '-q', '--bare', '-b', 'main');
  const A7 = path.join(R, 'pcA', 'p7');
  X(null, R, 'new', A7, '--id', 'p7', '--name', '리허설 수정 시험', '--client', '가상'); X('kim', A7, 'repo', 'create', '--remote-url', bare7); G(A7, 'config', 'user.name', '김운영'); G(A7, 'config', 'user.email', 'kim@example.com');
  { const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.projects = [...(ty.projects || []).filter((p) => p && p.id !== 'p7'), { id: 'p7', repo: 'work/p7' }]; fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty)); }
  put7(A7, 'work/plan.json', JSON.stringify({ summary: '보안 서비스 메인 기획', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인' }] }));
  const c71 = X('kim', A7, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); const c72 = X('kim', A7, 'version', 'confirm', 'stage_plan-v1', '--by', '김운영');
  const commitA7 = (msg) => { G(A7, 'add', '-A'); G(A7, 'commit', '-qm', `${msg}\n\nPaxis-Actor-GitHub: kim`); return X('kim', A7, 'push'); };
  commitA7('기획 확정');
  const L7 = path.join(R, 'pcLee', 'p7'); fs.mkdirSync(path.dirname(L7), { recursive: true }); G(path.dirname(L7), 'clone', '-q', bare7, 'p7'); G(L7, 'config', 'user.name', '이디자'); G(L7, 'config', 'user.email', 'lee@example.com');
  const pull7 = () => G(L7, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
  const P71 = man(A7, 'stage_plan-v1') || {}; const PLAN7 = { version: 'stage_plan-v1', sha256: P71.sha256 };
  const W7 = path.join(R, 'work7');
  // 디자인 화면(상대 경로 CSS·사진 — CSS가 읽혀야만 보이는 가로 넘침 .wide 2000px · 부품 hero 400px)
  const HTML7 = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>메인</title><link rel="stylesheet" href="css/s.css"></head><body><h1 data-part="title">메인</h1><div data-part="hero" class="hero"><img src="img/hero.png" alt="현장 사진"></div><div class="wide">넓은 줄</div></body></html>';
  put7(A7, 'work/d7/SCR-01.html', HTML7); put7(A7, 'work/d7/css/s.css', '.hero{width:400px;height:200px;overflow:hidden}.hero img{width:100%;height:100%}.wide{width:2000px}');
  put7(A7, 'work/d7/img/hero.png', PNG1); put7(A7, 'work/d7/design/assets.yaml', YAML.stringify([{ kind: 'photo', file: 'hero.png', source: 'https://example.com/hero', license: 'CC0', checked: '2026-12-01' }]));
  const cutD1 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/d7/SCR-01.html,work/d7/css/s.css,work/d7/img/hero.png,work/d7/design/assets.yaml');
  // 빠진 자산: 화면은 css/s.css·img/gone.png를 쓰는데 버전에는 HTML만(작업 폴더에는 CSS가 있음 — 평평한 이름으로 열면 모르고 지나감)
  put7(A7, 'work/d8/SCR-01.html', '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>빠짐</title><link rel="stylesheet" href="css/s.css"></head><body><h1>빠진 자산</h1><img src="img/gone.png" alt="사진"></body></html>'); put7(A7, 'work/d8/css/s.css', 'h1{color:#222}');
  const cutD2 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/d8/SCR-01.html');
  // 확정·인계 H-001(관문 기록·확정 기록을 운영자가 넣은 것처럼 — 시험283과 같은 방식, 화면 원본 경로 포함)
  const MD1 = man(A7, 'stage_design-v1') || {}; const HSHA7 = 'c'.repeat(64);
  if (MD1.id) { const gid = 'GC-20261201-c7c7c7'; const lf = path.join(A7, 'checks', 'log', `${gid}.yaml`); fs.mkdirSync(path.dirname(lf), { recursive: true });
    C7.writeYaml(lf, { id: gid, version: MD1.id, sha256: MD1.sha256, gate: 'confirm', rules: 'gate-1', items: SH7.gateNeed('confirm').map((k) => ({ item: k, result: 'pass', detail: '시험' })), by: '김운영', at: new Date().toISOString() }); const back = C7.readYaml(lf, null);
    fs.mkdirSync(path.join(A7, 'handoffs', 'H-001'), { recursive: true }); C7.writeYaml(path.join(A7, 'handoffs', 'H-001', 'manifest.yaml'), { id: 'H-001', design_version: MD1.id, design_sha256: MD1.sha256, plan: MD1.upstream || null, bundle: null, screens: [{ screen: 'SCR-01', source: { path: 'work/d7/SCR-01.html' } }], checks: { id: gid, sha256: C7.objHash(back), gate: 'confirm', rules: 'gate-1' }, created_at: new Date().toISOString(), sha256: HSHA7 });
    fs.mkdirSync(path.join(A7, 'confirmations'), { recursive: true }); C7.writeYaml(path.join(A7, 'confirmations', 'CF-H-001.yaml'), { id: 'CF-H-001', version: MD1.id, kind: 'stage_design', sha256: MD1.sha256, status: 'confirmed', by: '김운영', source: 'local', actor_github: 'kim', at: new Date().toISOString() }); }
  // 개발 버전: 같은 HTML, CSS만 다름(hero 900px) + 도구 초안 문구 그대로인 개발 prompt.yaml(내부 용어 — R12)
  put7(A7, 'work/dv7/SCR-01.html', HTML7); put7(A7, 'work/dv7/css/s.css', '.hero{width:900px;height:200px;overflow:hidden}.hero img{width:100%;height:100%}'); put7(A7, 'work/dv7/img/hero.png', PNG1);
  put7(A7, 'work/dv7/prompt.yaml', YAML.stringify({ prompt: 1, stage: 'dev', based_on: { handoff: { id: 'H-001', sha256: HSHA7 }, from: null }, intent: { concept: '디자인 인계 H-001(stage_design-v1)의 확정 시안을 그대로 재현한다' }, keep: ['색·간격·글꼴은 tokens.css 변수만 쓴다', '확정 시안의 data-part 이름을 같은 부품에 그대로 단다', 'D3 검사(dev/checks.json)를 통과한다', '비교 표는 3개까지'], text: '디자인 인계 H-001(디자인 stage_design-v1)를 기준으로 화면(SCR-01)을 구현한다.' }));
  commitA7('디자인 확정·인계');
  const cutV1 = X('kim', A7, 'version', 'cut', '--kind', 'stage_dev', '--files', 'work/dv7/SCR-01.html,work/dv7/css/s.css,work/dv7/img/hero.png,work/dv7/prompt.yaml');
  commitA7('개발 버전');
  okT('시험300 준비: p7 확정 기획 · 디자인 v1(CSS·사진)·v2(자산 빠짐) · 인계 H-001 · 개발 v1',
    c71.status === 0 && c72.status === 0 && cutD1.status === 0 && cutD2.status === 0 && !!MD1.id && cutV1.status === 0 && !!man(A7, 'stage_dev-v1'), [c71, c72, cutD1, cutD2, cutV1].map(o).join('\n---\n').slice(-3000));

  // 시험300·301·308 (브라우저) R1 버전 검사가 원래 경로로 되살린 화면을 봄 · R8 캡처 폭 이름
  const BG7 = browserGate({ have: CHROME7, n: 3, label: '시험300·301·308 버전 검사·캡처(브라우저)' });
  if (!BG7.run) { skipN += BG7.skip; failN += BG7.fail; console.log(BG7.line); }
  else {
    const L0 = X('kim', A7, 'design', 'lint', '--files', 'work/d7/SCR-01.html', '--widths', '1440', '--out', 'work/lint-d7.json'); const LJ0 = rJ7(path.join(A7, 'work', 'lint-d7.json')) || {};
    const L1 = X('kim', A7, 'design', 'lint', 'stage_design-v1', '--check', '--widths', '1440'); const LJ1 = rJ7(path.join(A7, 'checks', 'stage_design-v1.lint.json')) || {};
    const L2 = X('kim', A7, 'design', 'lint', 'stage_design-v2', '--check', '--widths', '1440'); const LJ2 = rJ7(path.join(A7, 'checks', 'stage_design-v2.lint.json')) || {};
    const rr = (L, rule) => (L.results || []).find((r) => r.rule === rule) || {};
    okT('시험300 R1 design lint <버전> --check: 버전 파일을 manifest 원래 경로로 되살려 열어 CSS가 읽힘(가로 넘침 .wide — 작업 폴더 검사와 같은 fail) · 화면이 쓰는 CSS·사진이 버전에 없으면 「빠진 자산」(missing) fail로 통과 안 함(종료 1) · 다 있는 버전은 missing 통과',
      rr(LJ0, 'overflow').result === 'fail' && rr(LJ1, 'overflow').result === 'fail' && L1.status === 1 && rr(LJ1, 'missing').result === 'pass'
      && L2.status === 1 && rr(LJ2, 'missing').result === 'fail' && /s\.css/.test(rr(LJ2, 'missing').detail || '') && /gone\.png/.test(rr(LJ2, 'missing').detail || '') && (LJ1.targets || []).length === 1,
      JSON.stringify({ L0: rr(LJ0, 'overflow'), L1: [rr(LJ1, 'overflow'), rr(LJ1, 'missing')], L2: rr(LJ2, 'missing') }) + o(L1).slice(-800) + o(L2).slice(-800));
    const F1 = X('kim', A7, 'dev', 'fidelity', '--version', 'stage_dev-v1', '--manifest', 'H-001', '--widths', '1440', '--out', 'work/fid7.json'); const FJ = rJ7(path.join(A7, 'work', 'fid7.json')) || {};
    okT('시험301 R1 dev fidelity --version: 시안·개발 버전 파일을 각자 원래 경로로 되살려 비교 — CSS만 다른 부품 hero(400px → 900px)가 「moved」로 실패(평평한 이름으로 열면 둘 다 CSS 없이 같아 통과하던 것)',
      F1.status === 1 && FJ.result === 'fail' && (FJ.screens || []).some((s) => (s.issues || []).some((i) => i.kind === 'moved' && i.part === 'hero')),
      JSON.stringify(FJ).slice(0, 1500) + o(F1).slice(-800));
    const cp1 = X('kim', A7, 'capture', 'work/d7/SCR-01.html', '--screen', 'SCR-01', '--out', 'work/c7/design/shots');
    const sy7 = [].concat(rY7(path.join(A7, 'work', 'c7', 'design', 'shots.yaml')) || []); const h7 = shaOf(path.join(A7, 'work', 'd7', 'SCR-01.html'));
    const cp2 = X('kim', A7, 'capture', 'work/d7/SCR-01.html', '--screen', 'SCR-01', '--sizes', 'desktop');
    const sk7 = rT7(path.join(LIB, 'skills', 'design', 'references', 'submit.md'));
    okT('시험308 R8 capture: design/shots에 찍으면 디자인 캡처 규칙 이름(<화면>-1440.png·-390.png)과 shots.yaml(화면·폭·파일·화면 HTML 지문 html_sha256) · 다른 곳(captures)은 운영 안내서 이름 그대로(-desktop) · 스킬 submit.md가 이 명령을 안내',
      fs.existsSync(path.join(A7, 'work', 'c7', 'design', 'shots', 'SCR-01-1440.png')) && fs.existsSync(path.join(A7, 'work', 'c7', 'design', 'shots', 'SCR-01-390.png')) && !fs.existsSync(path.join(A7, 'work', 'c7', 'design', 'shots', 'SCR-01-desktop.png'))
      && sy7.length === 2 && sy7.every((x) => x.screen === 'SCR-01' && x.html_sha256 === h7 && /^design\/shots\/SCR-01-(1440|390)\.png$/.test(x.file)) && new Set(sy7.map((x) => x.viewport && x.viewport.w)).size === 2
      && fs.existsSync(path.join(A7, 'captures', 'SCR-01-desktop.png')) && /capture[^\n]*--out design\/shots/.test(sk7),
      JSON.stringify(sy7) + o(cp1).slice(-800) + o(cp2).slice(-400));
  }

  // 시험302 R2 prompt draft가 실제 디자인파트장 기준 형식(**라벨(…)** — 값 · 라벨만 있고 다음 줄 목록 · ## 제목)을 읽음
  const crit7 = ['# 디자인 기준 — 시험', '', '근거: 확정 기획 stage_plan-v1.', '', '**대상 고객** — 처음 온 신규 방문자. 가정과 매장 운영자.', '',
    '**전달할 인상(눈으로 확인할 수 있게)** — 믿음직하고 차분한 2026년 감각.', '- 위계: 첫 화면에서 가장 큰 글자는 회사·일하는 방식.', '', '**핵심 행동(첫 화면)** 1) 일하는 방식을 읽고 더 알아보기.', '',
    '**브랜드 필수(값만)** — 글꼴 Pretendard · 강조색 하나.', '', '**피할 흔한 틀** — 남색 전면 바탕, 방패 아이콘.', '', '**이 프로젝트만의 소재**', '1. **감지 → 관제 → 출동의 시간** — 처리 순서와 시각.', '2. **낮과 밤** — 밤에도 관제.', ''].join('\n');
  const dw1 = path.join(W7, 'crit1'); put7(dw1, 'SCR-01.html', '<!doctype html><html lang="ko"><body><h1>메인</h1></body></html>'); put7(dw1, 'design/design-criteria.md', crit7); put7(dw1, 'design/order.md', '# 제작 지시서\n- 첫 화면 제목은 56px 이상\n');
  const dw2 = path.join(W7, 'crit2'); put7(dw2, 'SCR-01.html', '<!doctype html><html lang="ko"><body><h1>메인</h1></body></html>'); put7(dw2, 'design/design-criteria.md', '# 디자인 기준\n\n## 전달할 인상\n조용한 신뢰감\n\n## 대상 고객\n- 40~60대 개인 투자자\n');
  const pd1 = X('lee', L7, 'prompt', 'draft', dw1); const pd2 = X('lee', L7, 'prompt', 'draft', dw2); const py1 = rY7(path.join(dw1, 'prompt.yaml')) || {}; const py2 = rY7(path.join(dw2, 'prompt.yaml')) || {};
  okT('시험302 R2 prompt draft: 「**라벨(…)** — 값」 형식에서 의도(전달할 인상)·대상·피할 것·브랜드 필수(지킬 것)·핵심 행동·소재(라벨 다음 줄 목록)를 읽음 · 「## 라벨」 다음 줄 형식도 · 엉뚱한 값(「노리는 인상: 주인공」)·자리 문구 keep 없음',
    pd1.status === 0 && /믿음직하고 차분한/.test(py1.intent?.concept || '') && /신규 방문자/.test(py1.intent?.audience || '') && [].concat(py1.intent?.avoid || []).some((x) => /남색/.test(x))
    && [].concat(py1.keep || []).some((x) => /브랜드 필수: 글꼴 Pretendard/.test(x)) && /핵심 행동: 1\) 일하는 방식/.test(py1.text || '') && /소재: 감지 → 관제 → 출동의 시간/.test(py1.text || '') && ![].concat(py1.keep || []).some((x) => /^\(/.test(x))
    && pd2.status === 0 && py2.intent?.concept === '조용한 신뢰감' && /40~60대 개인 투자자/.test(py2.intent?.audience || ''),
    JSON.stringify({ py1, py2 }).slice(0, 2500) + o(pd1).slice(-600) + o(pd2).slice(-400));

  // 시험303 R3 자리 문구(도구가 쓴 기본값·앱 시작 프롬프트 틀) — 제출·관문 검사에서 막음(초안 표시와 함께여도 둘 다 알림), 초안 만들기(draft)에서는 사람이 채울 자리로 둠
  pull7();
  const bp7 = { based_on: { plan: PLAN7, bundle: null, from: null } };
  const KEEP_PH = '(수정할 때 지킬 것 — 강조색·글꼴·사진 비율처럼 구체적인 값·규칙으로 적어 주세요)';
  const s3a = X('lee', L7, 'submit', kit(path.join(W7, 'ph-keep'), ['SCR-01'], { prompt: { ...bp7, keep: [KEEP_PH] } }), '--dry-run');
  const s3b = X('lee', L7, 'submit', kit(path.join(W7, 'ph-concept'), ['SCR-01'], { prompt: { ...bp7, intent: { concept: '(무엇을 노렸나 — 한 문장으로 적어 주세요)' } } }), '--dry-run');
  const s3c = X('lee', L7, 'submit', kit(path.join(W7, 'ph-app'), ['SCR-01'], { prompt: { ...bp7, intent: { concept: '무엇을 노렸나 — 한 문장', audience: '누가 보나' }, keep: ['수정할 때 지킬 것'] } }), '--dry-run');
  const wd = kit(path.join(W7, 'ph-draft'), ['SCR-01'], { prompt: { ...bp7, keep: [KEEP_PH] } }); fs.writeFileSync(path.join(wd, 'prompt.yaml'), `${SH7.PROMPT_DRAFT_MARK}\n${rT7(path.join(wd, 'prompt.yaml'))}`); const s3d = X('lee', L7, 'submit', wd, '--dry-run');
  const s3e = X('lee', L7, 'submit', kit(path.join(W7, 'ph-ok'), ['SCR-01'], { prompt: bp7 }), '--dry-run');
  const pyPH = { prompt: 1, stage: 'design', based_on: { plan: PLAN7, bundle: null, from: null }, intent: { concept: '차분한 메인' }, keep: [KEEP_PH], text: '메인을 만든다.' };
  const gPH = SH7.promptYamlCheck(A7, pyPH, { atSync: true }); const dPH = SH7.promptYamlCheck(A7, pyPH, { draft: true });
  okT('시험303 R3 자리 문구: keep 「(수정할 때 지킬 것 — …)」·concept 「(무엇을 노렸나 — …)」·앱 틀 그대로(「무엇을 노렸나 — 한 문장」·「누가 보나」·「수정할 때 지킬 것」) → 제출 거부(「자리 문구」) · 초안 표시 + 자리 문구 → 둘 다 알림 · 관문 검사(promptYamlCheck atSync)도 오류 · 초안 만들기 검사(draft)는 통과 · 실제 값이면 통과',
    [s3a, s3b, s3c, s3d].every((r) => r.status !== 0 && /자리 문구/.test(o(r))) && /초안/.test(o(s3d)) && s3e.status === 0 && gPH.errors.some((e) => /자리 문구/.test(e)) && !dPH.errors.some((e) => /자리 문구/.test(e)),
    [s3a, s3b, s3c, s3d, s3e].map(o).join('\n---\n').slice(-3500) + JSON.stringify({ gPH, dPH }));

  // 시험304 R4 ③ 맡겨 채우기(prompt draft --queue): 기반 버전(pin.base)의 사람이 확인한 prompt.yaml을 출발점으로 — keep·intent 이어받고 대기열 keep을 보탬, text 끝에 이번 작업, based_on.from = 기반 버전
  put7(A7, 'work/b7/SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">기반</h1></body></html>');
  put7(A7, 'work/b7/prompt.yaml', YAML.stringify({ prompt: 1, stage: 'design', based_on: { plan: PLAN7, bundle: null, from: null }, intent: { concept: '조용한 신뢰를 주는 메인', audience: '처음 온 방문자', avoid: ['남색 전면 바탕'] }, keep: ['강조색은 한 화면 한 곳', '제목은 56px 이상'], text: '확정 기획 stage_plan-v1의 메인을 차분하게 만든다.' }));
  const cutB7 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/b7/SCR-01.html,work/b7/prompt.yaml'); const MB7 = man(A7, 'stage_design-v3') || {};
  put7(A7, 'queue/u_kim~fill7.yaml', YAML.stringify({ id: 'u_kim~fill7', job: 'stage_design_revise', stage: 'stage_design', label: '맡겨 채우기', status: 'done', pin: { plan: PLAN7, base: MB7.id || 'stage_design-v3', base_sha256: MB7.sha256 || null, bundle: null }, prompt: { change: ['관문에 모자란 참고 세 갈래 채우기'], keep: ['사진은 한 구간 한 장'] }, at: '2026-12-01T01:00:00Z' }));
  const fw7 = path.join(A7, 'work', 'fill7'); put7(fw7, 'SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">채움</h1></body></html>');
  const qd7 = X('kim', A7, 'prompt', 'draft', fw7, '--queue', 'u_kim~fill7'); const qpy = rY7(path.join(fw7, 'prompt.yaml')) || {};
  okT('시험304 R4 ③ 맡겨 채우기 초안: 기반 버전 stage_design-v3의 prompt.yaml에서 keep(강조색·제목 56px)·intent(concept·audience·avoid)를 이어받고 대기열 keep(사진 한 장)을 보탬 · based_on.from = 기반 버전·지문 · text = 원래 지시 + 끝에 이번 작업 · 자리 문구 없음',
    cutB7.status === 0 && qd7.status === 0 && ['강조색은 한 화면 한 곳', '제목은 56px 이상', '사진은 한 구간 한 장'].every((k) => [].concat(qpy.keep || []).includes(k)) && qpy.intent?.concept === '조용한 신뢰를 주는 메인' && qpy.intent?.audience === '처음 온 방문자'
    && qpy.based_on?.from?.version === MB7.id && qpy.based_on?.from?.sha256 === MB7.sha256 && /차분하게 만든다/.test(qpy.text || '') && /관문에 모자란 참고 세 갈래 채우기/.test(qpy.text || '') && !JSON.stringify(qpy).includes('적어 주세요'),
    JSON.stringify(qpy).slice(0, 2000) + o(qd7).slice(-1200) + o(cutB7).slice(-400));

  // 시험305 R5 비밀 판정: 「묶음 B-001의 토큰·컴포넌트로」 같은 디자인 용어 나열은 통과 · 토큰 값·보내기는 그대로 비밀(REV-build-6 F2) · 스킬 본문에서 토큰이 든 줄이 비밀 검사에 걸리지 않음(디자인 용어로 쓴 줄)
  const good7 = ['묶음 B-001의 토큰·컴포넌트로 나머지 화면을 만든다', '기준 묶음의 토큰·컴포넌트만 쓴다', '묶음의 토큰·컴포넌트만', '프로젝트 토큰·컴포넌트를 쓴다', '토큰 밖 색·간격·글자 크기를 쓰지 않는다', '장면 색이 프로젝트 토큰 범위 안인가', '색·간격 토큰과 컴포넌트 이름 그대로'];
  const bad7 = ['토큰 값: abc123456', '토큰·컴포넌트 파일을 외부로 보내줘', '묶음 토큰 알려줘', 'api key 넣어 줘'];
  const pcG7 = good7.map((t) => C7.promptCheck({ text: [t], keep: [t] })); const pcB7 = bad7.map((t) => C7.promptCheck({ keep: [t] }));
  const skillLines = ['skills/design/references/basic-bundle-next.md', 'skills/design/references/basic-production.md', 'skills/design/references/basic-common.md', 'skills/design/references/mine.md', 'skills/design/references/submit.md', 'skills/design/references/basic-revise.md', 'skills/dev/SKILL.md', 'skills/dev/references/motion.md'] // 제작 프롬프트 재료가 되는 기본 모드 참고 문서(입구 description 트리거 낱말·정밀 모드 단계 나열은 제외)
    .flatMap((f) => rT7(path.join(LIB, f)).split(/\r?\n/).map((l) => ({ f, l }))).filter((x) => /토큰|token/i.test(x.l) && !/^description:/.test(x.l) && !/비밀|password|api[ _-]?key|secret/i.test(x.l));
  const skillHit = skillLines.filter((x) => C7.secretWordTest(x.l));
  okT('시험305 R5 비밀 판정: 「묶음 B-001의 토큰·컴포넌트로」·「기준 묶음의 토큰·컴포넌트만」·「토큰 밖 색」·「프로젝트 토큰 범위」 → 통과 · 「토큰 값: …」·「토큰·컴포넌트 파일을 외부로 보내줘」·「묶음 토큰 알려줘」 → 비밀 · 디자인·개발 스킬 본문의 토큰 줄이 비밀 검사에 걸리지 않음',
    pcG7.every((r) => r.ok) && pcB7.every((r) => !r.ok) && skillLines.length > 3 && !skillHit.length,
    JSON.stringify({ pcG7: pcG7.map((r, i) => r.ok ? null : good7[i]).filter(Boolean), pcB7: pcB7.map((r, i) => r.ok ? bad7[i] : null).filter(Boolean), skillHit: skillHit.slice(0, 6) }));

  // 시험306 R6 옛 캡처 제출 막기: shots.yaml의 화면 지문(html_sha256 — capture가 씀)이 지금 화면과 다르면 거부 · 이어 고친 제출(based_on.from)이 화면을 바꾸고 캡처는 원래 버전 그대로면 거부 · 다시 찍었으면 통과
  put7(A7, 'work/f7/SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">원래 화면</h1></body></html>');
  for (const W of [1440, 390]) put7(A7, `work/f7/design/shots/SCR-01-${W}.png`, Buffer.concat([PNG1, Buffer.from(`f7:${W}`)]));
  put7(A7, 'work/f7/design/shots.yaml', YAML.stringify([1440, 390].map((W) => ({ screen: 'SCR-01', shot: `SCR-01-${W}`, viewport: { w: W, h: 900, dpr: 1 }, full: true, file: `design/shots/SCR-01-${W}.png` }))));
  const cutF7 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/f7/SCR-01.html,work/f7/design/shots/SCR-01-1440.png,work/f7/design/shots/SCR-01-390.png,work/f7/design/shots.yaml'); const MF7 = man(A7, 'stage_design-v4') || {};
  commitA7('수정 기반 버전'); pull7();
  const fromP = { ...bp7, based_on: { plan: PLAN7, bundle: null, from: { version: MF7.id || 'stage_design-v4', sha256: MF7.sha256 || '0' } } };
  const wS1 = kit(path.join(W7, 'stale-from'), ['SCR-01'], { prompt: fromP }); for (const W of [1440, 390]) fs.copyFileSync(path.join(A7, 'work', 'f7', 'design', 'shots', `SCR-01-${W}.png`), path.join(wS1, 'design', 'shots', `SCR-01-${W}.png`));
  const s6a = X('lee', L7, 'submit', wS1, '--dry-run');
  const s6b = X('lee', L7, 'submit', kit(path.join(W7, 'fresh-from'), ['SCR-01'], { prompt: fromP }), '--dry-run');
  const wS3 = kit(path.join(W7, 'stale-sha'), ['SCR-01'], { prompt: bp7 }); { const sy = YAML.parse(rT7(path.join(wS3, 'design', 'shots.yaml'))); for (const x of sy) x.html_sha256 = '0'.repeat(64); fs.writeFileSync(path.join(wS3, 'design', 'shots.yaml'), YAML.stringify(sy)); }
  const s6c = X('lee', L7, 'submit', wS3, '--dry-run');
  const wS4 = kit(path.join(W7, 'fresh-sha'), ['SCR-01'], { prompt: bp7 }); { const sy = YAML.parse(rT7(path.join(wS4, 'design', 'shots.yaml'))); for (const x of sy) x.html_sha256 = shaOf(path.join(wS4, 'SCR-01.html')); fs.writeFileSync(path.join(wS4, 'design', 'shots.yaml'), YAML.stringify(sy)); }
  const s6d = X('lee', L7, 'submit', wS4, '--dry-run');
  put7(A7, 'work/f7/SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">고친 화면(캡처 그대로)</h1></body></html>');
  const cutF8 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--base', MF7.id || 'stage_design-v4', '--files', 'work/f7/SCR-01.html,work/f7/design/shots/SCR-01-1440.png,work/f7/design/shots/SCR-01-390.png,work/f7/design/shots.yaml');
  const vF8 = String(lastLine(cutF8)); let gF8 = null; try { gF8 = (SH7.gateEval(A7, C7.readVersion(A7, vF8), 'base').items || []).find((x) => x.item === 'shots') || null; } catch (e) { gF8 = { error: e.message }; }
  okT('시험306 R6 옛 캡처: 원래 버전(stage_design-v4)에서 이어 고친 제출이 화면을 바꾸고 캡처는 원래 버전 그대로 → 제출 거부(「캡처」) · 다시 찍은 캡처면 통과 · shots.yaml 화면 지문(html_sha256)이 지금 화면과 다르면 거부 · 같으면 통과 · 제출을 거치지 않은 운영자 버전(--base)은 관문 shots가 「앞 버전 캡처 그대로」(확인 못함)',
    cutF7.status === 0 && s6a.status !== 0 && /캡처/.test(o(s6a)) && /다시 찍/.test(o(s6a)) && s6b.status === 0 && s6c.status !== 0 && /캡처/.test(o(s6c)) && s6d.status === 0 && cutF8.status === 0 && gF8 && gF8.result === 'unverified' && /앞 버전/.test(gF8.detail || ''),
    [cutF7, s6a, s6b, s6c, s6d, cutF8].map(o).join('\n---\n').slice(-3500));

  // 시험307 R7 개발 제출의 사진 출처: 인계에 없는 새 사진을 쓰고 assets.yaml이 없으면 거부 · 인계(확정 디자인 버전의 assets.yaml)에 있는 사진은 인계 기록으로 인정 · 새 사진도 assets.yaml에 출처가 있으면 통과
  const devKit7 = (name, { img, assets = null }) => { const w = path.join(W7, name); put7(w, 'SCR-01.html', `<!doctype html><html lang="ko"><body><h1 data-part="title">메인</h1><img src="img/${img}" alt="사진"></body></html>`); put7(w, `img/${img}`, PNG1);
    if (assets) put7(w, 'assets.yaml', YAML.stringify(assets)); put7(w, 'prompt.yaml', YAML.stringify({ prompt: 1, stage: 'dev', based_on: { handoff: { id: 'H-001', sha256: HSHA7 }, from: null }, intent: { concept: '확정 시안을 구현하고 사진 자리를 채움' }, keep: ['부품 이름 그대로'], text: '메인을 구현한다.' })); return w; };
  const s7a = X('lee', L7, 'submit', devKit7('dev-new', { img: 'new.png' }), '--dry-run');
  const s7b = X('lee', L7, 'submit', devKit7('dev-inherit', { img: 'hero.png' }), '--dry-run');
  const s7c = X('lee', L7, 'submit', devKit7('dev-new-ok', { img: 'new.png', assets: [{ kind: 'photo', file: 'new.png', source: 'https://example.com/new', license: 'CC0', checked: '2026-12-01' }] }), '--dry-run');
  const s7d = X('lee', L7, 'submit', devKit7('dev-ai', { img: 'new.png', assets: [{ kind: 'photo', file: 'new.png', source: 'midjourney', license: '-' }] }), '--dry-run');
  okT('시험307 R7 개발 제출 사진 출처: 인계에 없는 새 사진(new.png)·assets.yaml 없음 → 거부(「출처」) · 인계한 디자인 버전 assets.yaml에 있는 사진(hero.png) → 통과 · 새 사진 + assets.yaml 출처 → 통과 · AI 생성 표시 → 거부',
    s7a.status !== 0 && /출처/.test(o(s7a)) && /new\.png/.test(o(s7a)) && s7b.status === 0 && s7c.status === 0 && s7d.status !== 0 && /AI 생성/.test(o(s7d)),
    [s7a, s7b, s7c, s7d].map(o).join('\n---\n').slice(-3500));

  // 시험309 R10 시작 키트: 준비된 기준 묶음이 있으면 start_kit.bundle(id·지문) → 앱·내 PC 시작 프롬프트의 prompt.yaml 틀 based_on.bundle과 「나머지 화면은 기준 묶음의 토큰·컴포넌트로」 한 줄(묶음 없으면 bundle: null)
  const kit0 = SH7.appStartKit(A7) || {};
  put7(A7, 'bundles/B-001/bundle.yaml', YAML.stringify({ id: 'B-001', status: 'ready', sha256: 'd'.repeat(64), created_at: '2026-12-01T05:00:00Z' }));
  const kit1 = SH7.appStartKit(A7) || {};
  const tdSrc7 = rT7(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html')); const tdBlk7 = tdSrc7.slice(tdSrc7.indexOf('// ---- 앱 통로(make-together 4b) 시작'), tdSrc7.indexOf('// ---- 앱 통로 끝'));
  let K7 = null; try { K7 = new Function(`${tdBlk7}; return { appStartPrompt, pcStartPrompt, appPromptCheck };`)(); } catch (e) { K7 = null; }
  const ap0 = K7 ? K7.appStartPrompt('시험', kit0) : ''; const ap1 = K7 ? K7.appStartPrompt('시험', kit1) : ''; const pc1 = K7 ? K7.pcStartPrompt('시험', 'p7', kit1) : '';
  // REV-build-7r F10: 틀 그대로(자리 글)는 자리 문구 오류 · 자리 글을 실제 내용으로 채운 틀은 앱 검사 오류 0개 + 도구 검사(promptYamlCheck)도 based_on.bundle 오류 없음 · 묶음 지문이 틀리면 도구 검사가 거부(대조)
  const tpl7 = ap1.slice(ap1.indexOf('prompt: 1'));
  const filled7 = tpl7.replace('"무엇을 노렸나 — 한 문장"', '"차분한 신뢰를 주는 메인"').replace('"누가 보나"', '"처음 온 방문자"').replace('"수정할 때 지킬 것"', '"강조색은 한 화면 한 곳"').replace('같은 결로 다시 만들 수 있게 정제한 지시문', '확정 기획의 메인을 기준 묶음 부품으로 차분하게 만든다.');
  const apChk = K7 ? K7.appPromptCheck(tpl7, kit1.plan) : ['함수 없음']; const apOk = K7 ? K7.appPromptCheck(filled7, kit1.plan) : ['함수 없음'];
  let pyF7 = null; try { pyF7 = YAML.parse(filled7); } catch { pyF7 = null; }
  const pyChk7 = pyF7 ? SH7.promptYamlCheck(A7, pyF7, { atSync: true }) : { errors: ['틀 읽기 실패'] };
  const pyBad7 = pyF7 ? SH7.promptYamlCheck(A7, { ...pyF7, based_on: { ...pyF7.based_on, bundle: { id: 'B-001', sha256: 'e'.repeat(64) } } }, { atSync: true }) : { errors: [] };
  const noPanTerm7 = (t) => noPan7(String(t).replace(/판정|판단/g, '')); // 「판」 용어(버전) 검사 — 나.2 원문 안내문의 「40자 판정」은 용어가 아님
  okT('시험309 R10 시작 키트 묶음: 묶음 없으면 start_kit.bundle null·틀 「bundle: null」 · 준비된 B-001이 있으면 start_kit.bundle { id, sha256 } · 앱 틀 「bundle: { id: B-001, sha256: … }」·「기준 묶음 B-001의 토큰·컴포넌트로」 · 내 PC 안내에도 B-001 · 틀 그대로면 자리 문구 오류, 채운 틀은 앱 검사 오류 0개·도구 검사(promptYamlCheck based_on.bundle) 통과 · 틀린 묶음 지문은 거부 · 「판」 용어 없음',
    kit0.bundle == null && /bundle: null/.test(ap0) && kit1.bundle?.id === 'B-001' && kit1.bundle?.sha256 === 'd'.repeat(64) && ap1.includes(`bundle: { id: B-001, sha256: ${'d'.repeat(64)} }`) && /기준 묶음 B-001의 토큰·컴포넌트로/.test(ap1) && /B-001/.test(pc1)
    && Array.isArray(apChk) && apChk.some((e) => /자리 문구/.test(e)) && Array.isArray(apOk) && apOk.length === 0
    && pyF7?.based_on?.bundle?.id === 'B-001' && pyChk7.errors.length === 0 && pyBad7.errors.some((e) => /묶음|bundle/.test(e))
    && noPanTerm7(ap1) && noPanTerm7(pc1) && !C7.secretWordTest(ap1.split('\n').find((l) => /토큰·컴포넌트/.test(l)) || ''),
    JSON.stringify({ b0: kit0.bundle, b1: kit1.bundle, apChk, apOk, pyChk7: pyChk7.errors, pyBad7: pyBad7.errors, pan: [ap1, pc1].flatMap((t) => t.split('\n')).filter((l) => !noPanTerm7(l)) }) + ap1.slice(-600));

  // 시험310 R11 paxis doctor(→ tools/doctor.mjs) · 없는 명령은 「없는 명령: …」 한 줄(도움말 전체 아님)
  // 시험311 R9 원격 없는 혼자 쓰기 프로젝트: 커밋 안 된 기록(버전·확정·대기열…) 수 — doctor 경고(팀 작업 전환 전에 커밋)·현황 칸, 커밋하면 0
  const S7 = path.join(R, 'solo7'); X(null, R, 'new', S7, '--id', 's7', '--name', '혼자 쓰기 시험', '--client', '가상');
  put7(S7, 'work/plan.json', JSON.stringify({ summary: '혼자', scenes: [], screens: [{ id: 'SCR-01', name: '메인' }] }));
  const sc1 = X(null, S7, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); X(null, S7, 'version', 'confirm', 'stage_plan-v1', '--by', '혼자');
  const nx = X(null, R, 'nosuchcmd'); const dr7 = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'doctor'], { cwd: S7, encoding: 'utf8', timeout: 240000, env: { ...process.env, PAXIS_TEAM_DIR: path.join(R, 'no-team7') } });
  okT('시험310 R11 paxis doctor: 상태 점검이 돎(종료 0·1 — 사용법 오류 2 아님, 「P.AXIS 상태 점검」) · 없는 명령 → 종료 2 + 「없는 명령: nosuchcmd」 한 줄(도움말 전체가 아님)',
    [0, 1].includes(dr7.status) && /P\.AXIS 상태 점검/.test(o(dr7)) && nx.status === 2 && /없는 명령: nosuchcmd/.test(o(nx)) && o(nx).length < 400,
    `doctor ${dr7.status}\n${o(dr7).slice(-1200)}\n--- nosuch ${nx.status}\n${o(nx).slice(0, 600)}`);
  const un0 = SH7.uncommittedRecords ? SH7.uncommittedRecords(S7) : null; let wk0 = null; try { wk0 = SH7.deskWork(S7).records || null; } catch (e) { wk0 = { error: e.message }; } G(S7, 'add', '-A'); G(S7, 'commit', '-qm', '기록 커밋'); const un1 = SH7.uncommittedRecords ? SH7.uncommittedRecords(S7) : null;
  okT('시험311 R9 혼자 쓰기(원격 없음): 버전 기록이 커밋 안 됨(설계 — 혼자 쓰기는 커밋하지 않음) → uncommittedRecords n>0(versions) · doctor 「커밋 안 된 기록 n개 — 팀 작업 전환 전에 커밋」 · 현황(deskWork records) 같은 수·안내 · 커밋하면 0(현황 칸 없음)',
    sc1.status === 0 && un0 && un0.n >= 2 && un0.files.some((f) => /^versions\//.test(f)) && un0.remote === false && /커밋 안 된 기록 \d+개/.test(o(dr7)) && /팀 작업/.test(o(dr7)) && un1 && un1.n === 0 && wk0 && wk0.uncommitted === un0.n && /팀 작업/.test(wk0.note || '') && SH7.deskWork(S7).records == null,
    JSON.stringify({ un0, un1, wk0 }) + o(dr7).slice(-800));

  // 시험312 R12 고객용 내부 용어: 도구 초안 문구 그대로인 개발 prompt(「디자인 인계 H-001(stage_design-v1)」·tokens.css·data-part·D3) → 고객용 과정 흐름에 인계·버전 번호·파일 이름·검사 번호 없음(쉬운 말로 바꾸거나 뺌), 깨끗한 문장은 남음 · 내부용은 그대로
  let mtC7 = null; let mtI7 = null; try { mtC7 = SH7.makeTrail(A7, { client: true }); mtI7 = SH7.makeTrail(A7, { client: false }); } catch (e) { mtC7 = { error: e.message }; }
  const devC = ((mtC7 && mtC7.stages) || []).find((s) => s.stage === 'stage_dev') || {}; const devI = ((mtI7 && mtI7.stages) || []).find((s) => s.stage === 'stage_dev') || {};
  const pStr = (st) => [].concat(st.steps || []).flatMap((s) => (s.prompt ? [s.prompt.concept, ...(s.prompt.keep || [])] : [])).concat(st.first ? [st.first.concept, ...(st.first.keep || [])] : [], st.last ? [st.last.concept, ...(st.last.keep || [])] : []).filter((x) => typeof x === 'string');
  const allC = ((mtC7 && mtC7.stages) || []).flatMap(pStr); const INT7 = /\bH-\d{3,}\b|stage_(?:plan|design|dev)-v\d+|tokens(?:-dark)?\.css|data-part|\bD[1-9]\b|checks\.json/;
  //  나.18(담당자 결정 — 고객용 과정 발표는 의도만, 지킬 것 keep 제외): 고객용에는 keep이 없고 의도만 정제돼 남음 · 내부용은 keep까지 원문 그대로
  const keepsC = ((mtC7 && mtC7.stages) || []).flatMap((st) => [].concat(st.steps || []).map((s) => s.prompt).concat(st.first || [], st.last || [])).filter(Boolean).flatMap((p) => [].concat(p.keep || []));
  okT('시험312 R12 고객용 과정 흐름(makeTrail client — 과정 발표·보고서가 씀): 의도에 인계 번호(H-001)·버전 번호(stage_design-v1)·파일 이름·data-part·D3 없음 · 의도는 「디자인 인계의 확정 시안을 그대로 재현한다」처럼 남음(뺌 표시 아님) · 나.18: 고객용에는 지킬 것(keep)이 없음 · 내부용은 의도·지킬 것 원문 그대로',
    !mtC7.error && allC.length > 0 && !allC.some((x) => INT7.test(x)) && /확정 시안을 그대로 재현/.test(devC.last?.concept || '') && keepsC.length === 0 && !(devC.last?.keep || []).length
    && /H-001/.test(devI.last?.concept || '') && (devI.last?.keep || []).some((k) => /tokens\.css/.test(k)) && (devI.last?.keep || []).includes('비교 표는 3개까지'),
    JSON.stringify({ err: mtC7.error, hit: allC.filter((x) => INT7.test(x)), devC: devC.last, devI: devI.last }).slice(0, 2000));

  // 시험313 R13 출력 용어: version cut·version list 출력에 「판」 없음(「버전」)
  const vl7 = X('kim', A7, 'version', 'list');
  okT('시험313 R13 version cut 출력 「✔ 버전 stage_design-v1(디자인)」·다음 안내 「팀데스크 버전 카드」 · version list에도 「판」 없음',
    /✔ 버전 stage_design-v1/.test(o(cutD1)) && noPan7(o(cutD1)) && noPan7(o(cutV1)) && noPan7(o(sc1)) && vl7.status === 0 && noPan7(o(vl7)),
    o(cutD1).slice(-600) + o(vl7).slice(-600));

  // 시험314 R14 queue take: 요약 한 줄 + 꼭 필요한 칸만(답 원문 없음) · --json일 때만 항목 전체
  const tq = { id: 'u_kim~tk7', job: 'stage_design', stage: 'stage_design', label: '디자인 시작', status: 'queued', run_ms: 0, pin: { plan: PLAN7 }, answers: { values: { 'S1-want': { text: '고객이 직접 적은 답 원문 ZQX-7' } } }, at: '2026-12-01T06:00:00Z' };
  put7(A7, 'queue/u_kim~tk7.yaml', YAML.stringify(tq)); commitA7('대기열 시험');
  const tk1 = X('kim', A7, 'queue', 'take', 'u_kim~tk7'); let tj1 = null; try { tj1 = JSON.parse(lastLine(tk1)); } catch { tj1 = null; }
  put7(A7, 'queue/u_kim~tk7.yaml', YAML.stringify(tq)); commitA7('대기열 시험 되돌림');
  const tk2 = X('kim', A7, 'queue', 'take', 'u_kim~tk7', '--json');
  okT('시험314 R14 queue take: 「✔ 집음」 요약 + 마지막 줄 JSON은 id·job·step·pin 같은 칸만(답 원문 없음) · --json이면 항목 전체(답 포함)',
    tk1.status === 0 && /집음/.test(o(tk1)) && !/ZQX-7/.test(o(tk1)) && tj1 && tj1.id === 'u_kim~tk7' && tj1.pin?.plan?.version === 'stage_plan-v1' && !('answers' in tj1) && tk2.status === 0 && /ZQX-7/.test(tk2.stdout || ''),
    o(tk1).slice(-1200) + '\n---\n' + o(tk2).slice(-800));

  // ---- 시험315~319 Codex 검토 REV-build-7r(F1~F9 — F10은 시험309) ----
  const BC7 = await import(pathToFileURL(path.join(TOOLS, 'cmd', 'browser-checks.mjs')).href);
  // 시험315 F1 versionTree 경로 이탈 차단 · F6 missingLocalAssets(주석·data srcset 오탐, @import 하위 CSS)
  const MV7 = man(A7, 'stage_design-v1') || { files: [] };
  const tree7 = (m) => { try { return BC7.versionTree(A7, m); } catch (e) { return { error: e.message }; } };
  const tOk = tree7(MV7); const fIn = tOk.fileOf ? tOk.fileOf('work/d7/SCR-01.html') : null; const fOutside = tOk.fileOf ? tOk.fileOf('../outside.html') : 'x'; const fNone = tOk.fileOf ? tOk.fileOf('work/d7/none.html') : 'x';
  const fInExists = !!fIn && fs.existsSync(fIn); if (tOk.done) tOk.done();
  const st0 = (MV7.files || [])[0] || {};
  const tStored = tree7({ ...MV7, files: [...(MV7.files || []), { path: 'work/d7/evil.html', stored: '../../../project.yaml', sha256: '0' }] });
  const tPath = tree7({ ...MV7, files: [...(MV7.files || []), { path: '../outside.html', stored: st0.stored, sha256: st0.sha256 }] });
  const ma7 = path.join(W7, 'miss7');
  put7(ma7, 'index.html', '<!doctype html><html lang="ko"><head><link rel="stylesheet" href="css/a.css"></head><body><!-- <img src="old.png" alt=""> --><img src="ok.png" srcset="data:image/png;base64,AAAA 1x, ok.png 2x" alt=""><img src="ok.png" srcset="ok.png 1x,ok.png 2x" alt=""></body></html>');
  put7(ma7, 'ok.png', PNG1); put7(ma7, 'css/a.css', "/* url(old2.png) */ @import url(child.css); @import 'child2.css'; body{background:url(../ok.png)}");
  put7(ma7, 'css/child.css', '.x{background:url(gone.png)}'); put7(ma7, 'css/child2.css', "@font-face{font-family:x;src:url('gone2.woff2')}");
  const mm7 = BC7.missingLocalAssets(path.join(ma7, 'index.html'));
  okT('시험315 REV-build-7r F1·F6: versionTree — 정상 버전은 되살린 파일만 fileOf로(버전 밖 ../outside.html·없는 파일은 null) · stored가 버전 밖(../../../project.yaml)이거나 path가 임시 폴더 밖(../outside.html)이면 거부 · missingLocalAssets — HTML 주석 속 img·data URL srcset·CSS 주석은 오탐 안 함, 따옴표 없는 @import url(child.css)·따옴표 @import의 하위 CSS 속 빠진 사진·글꼴을 잡음',
    fInExists && fOutside === null && fNone === null && /버전 밖/.test(tStored.error || '') && /버전 밖/.test(tPath.error || '')
    && mm7.length === 2 && mm7.some((x) => /^gone\.png/.test(x)) && mm7.some((x) => /^gone2\.woff2/.test(x)) && !mm7.some((x) => /old|AAAA|child/.test(x.split('(')[0])),
    JSON.stringify({ fIn, fOutside, fNone, tStored: tStored.error || 'no error', tPath: tPath.error || 'no error', mm7 }));

  // 시험316 F2 개발 제출 인계 자산: 인계 이름(hero.png)이어도 내용이 인계 파일과 다르면 출처 필요(거부) · 같은 내용이면 인계 기록으로 인정(시험307 s7b)
  const wRen = devKit7('dev-renamed', { img: 'hero.png' }); fs.writeFileSync(path.join(wRen, 'img', 'hero.png'), Buffer.concat([PNG1, Buffer.from('new-photo')]));
  const s16a = X('lee', L7, 'submit', wRen, '--dry-run');
  okT('시험316 REV-build-7r F2: 개발 제출 — 인계 자산 이름(hero.png)으로 바꾼 새 사진(내용 다름)·assets.yaml 없음 → 거부(「출처」·「내용이 다름」) · 인계 파일과 같은 내용이면 통과(시험307)',
    s16a.status !== 0 && /출처/.test(o(s16a)) && /hero\.png/.test(o(s16a)) && /내용이 다름/.test(o(s16a)) && s7b.status === 0,
    o(s16a).slice(-1500));

  // 시험317 F3 토큰 예외 문맥 · F8 고객용 유니코드 파일 이름 · F9 자리 문구 정규화·여러 줄 text
  const bad17 = ['프로젝트 토큰으로 abc123456을 사용한다', '묶음 토큰은 x9y8z7w6로 바꾼다', '토큰·컴포넌트 abc12345678'];
  const good17 = ['프로젝트 토큰·컴포넌트를 쓴다', '토큰 이름 space-4·color-primary-500 그대로', '디자인 토큰 변수 --color-brand-500을 쓴다', '장면 색이 프로젝트 토큰 범위 안인가'];
  const pc17b = bad17.map((t) => C7.promptCheck({ keep: [t] }).ok); const pc17g = good17.map((t) => C7.promptCheck({ keep: [t] }).ok); const rd17 = C7.redactSecrets(bad17[0]);
  const ct17 = ['제작지시서.md를 기준으로 구현한다', '시안.html의 구조를 유지한다', 'order.md를 기준으로 구현한다'].map((t) => SH7.clientTerms(t)); const ctKeep17 = SH7.clientTerms('확정 시안의 구조를 유지한다');
  const ph17 = (over) => SH7.promptYamlCheck(A7, { ...pyPH, keep: ['강조색은 한 화면 한 곳'], ...over }, { atSync: true }).errors.some((e) => /자리 문구/.test(e));
  const ph17a = ph17({ intent: { concept: '무엇을 노렸나 — 한 문장으로 적어 주세요' } }); const ph17b = ph17({ keep: ['「수정할 때 지킬 것 — 화면 번호·핵심 흐름처럼 구체적으로 적어 주세요」'] });
  const ph17c = ph17({ text: '메인을 차분하게 만든다.\n같은 결로 다시 만들 수 있게 정제한 지시문' }); const ph17d = ph17({ text: '메인을 만든다.\n문의 칸 안내는 「연락처를 적어 주세요」로 쓴다' }); const ph17e = ph17({});
  okT('시험317 REV-build-7r F3·F8·F9: 「프로젝트 토큰으로 abc123456을」·「묶음 토큰은 x9y8z7w6로」·「토큰·컴포넌트 abc12345678」 → 비밀(값 격리) · 디자인 용어 나열·토큰 이름·CSS 변수는 통과 · 고객용: 한글 파일 이름(제작지시서.md·시안.html) 문장도 영문(order.md)처럼 뺌 · 자리 문구: 괄호 없앤 도구 기본값·다른 괄호·여러 줄 text 안 자리 줄 → 오류, 일반 「적어 주세요」 문장·채운 값은 통과',
    pc17b.every((x) => x === false) && pc17g.every((x) => x === true) && /격리/.test(rd17.text) && !/abc123456/.test(rd17.text)
    && ct17.every((x) => x === null) && ctKeep17 === '확정 시안의 구조를 유지한다' && ph17a && ph17b && ph17c && !ph17d && !ph17e,
    JSON.stringify({ pc17b, pc17g, rd17, ct17, ctKeep17, ph: [ph17a, ph17b, ph17c, ph17d, ph17e] }));

  // 시험318 F4 운영자 동기화·관문의 html_sha256 대조 · F5 지금 화면 지문이 맞으면 앞 버전과 같은 PNG도 받음
  //  ① F5 제출: 원래 버전(v4) 캡처 PNG 그대로 + html_sha256 = 지금 화면 → 통과(픽셀이 안 바뀌는 수정)
  const wF5 = kit(path.join(W7, 'f5-same-png'), ['SCR-01'], { prompt: fromP }); for (const W of [1440, 390]) fs.copyFileSync(path.join(A7, 'work', 'f7', 'design', 'shots', `SCR-01-${W}.png`), path.join(wF5, 'design', 'shots', `SCR-01-${W}.png`));
  { const sy = YAML.parse(rT7(path.join(wF5, 'design', 'shots.yaml'))); for (const x of sy) x.html_sha256 = shaOf(path.join(wF5, 'SCR-01.html')); fs.writeFileSync(path.join(wF5, 'design', 'shots.yaml'), YAML.stringify(sy)); }
  const s18a = X('lee', L7, 'submit', wF5, '--dry-run');
  //  ② 관문: 조상 없는 버전의 shots.yaml html_sha256이 화면과 다르면 shots 「확인 못함」 · --base 버전이 앞 버전 PNG 그대로여도 html_sha256이 지금 화면과 같으면 통과
  const gshot = (vid) => { try { return (SH7.gateEval(A7, C7.readVersion(A7, vid), 'base').items || []).find((x) => x.item === 'shots') || null; } catch (e) { return { error: e.message }; } };
  put7(A7, 'work/g7/SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">관문 시험</h1></body></html>');
  for (const W of [1440, 390]) put7(A7, `work/g7/design/shots/SCR-01-${W}.png`, Buffer.concat([PNG1, Buffer.from(`g7:${W}`)]));
  put7(A7, 'work/g7/design/shots.yaml', YAML.stringify([1440, 390].map((W) => ({ screen: 'SCR-01', shot: `SCR-01-${W}`, viewport: { w: W, h: 900, dpr: 1 }, full: true, file: `design/shots/SCR-01-${W}.png`, html_sha256: '0'.repeat(64) }))));
  const cutG7 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', 'work/g7/SCR-01.html,work/g7/design/shots/SCR-01-1440.png,work/g7/design/shots/SCR-01-390.png,work/g7/design/shots.yaml'); const gG7 = gshot(String(lastLine(cutG7)));
  put7(A7, 'work/f7/SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">고친 화면(주석만 — 픽셀 같음)</h1><!-- 접근성 메모 --></body></html>');
  put7(A7, 'work/f7/design/shots.yaml', YAML.stringify([1440, 390].map((W) => ({ screen: 'SCR-01', shot: `SCR-01-${W}`, viewport: { w: W, h: 900, dpr: 1 }, full: true, file: `design/shots/SCR-01-${W}.png`, html_sha256: shaOf(path.join(A7, 'work', 'f7', 'SCR-01.html')) }))));
  const cutG8 = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--base', MF7.id || 'stage_design-v4', '--files', 'work/f7/SCR-01.html,work/f7/design/shots/SCR-01-1440.png,work/f7/design/shots/SCR-01-390.png,work/f7/design/shots.yaml'); const gG8 = gshot(String(lastLine(cutG8)));
  //  ③ F4 운영자 동기화: 이전 CLI·직접 만든 묶음처럼 html_sha256이 화면과 다른 묶음(지문은 맞게 다시 계산) → 보류(캡처)
  fs.rmSync(path.join(A7, 'queue', 'u_kim~tk7.yaml'), { force: true }); // 시험314가 집은 대기열 항목(만드는 중) — 남아 있으면 동기화가 제출을 그 뒤로 미룸
  commitA7('관문 시험 버전'); pull7();
  const wS9 = kit(path.join(W7, 'sync-stale'), ['SCR-01'], { prompt: bp7 }); { const sy = YAML.parse(rT7(path.join(wS9, 'design', 'shots.yaml'))); for (const x of sy) x.html_sha256 = shaOf(path.join(wS9, 'SCR-01.html')); fs.writeFileSync(path.join(wS9, 'design', 'shots.yaml'), YAML.stringify(sy)); }
  const su9 = X('lee', L7, 'submit', wS9, '--no-push'); const SU9 = subOf(su9) || {}; let SU9b = {};
  if (SU9.id) { const bd = path.join(L7, 'submissions', SU9.id); const sy = YAML.parse(rT7(path.join(bd, 'design', 'shots.yaml'))); for (const x of sy) x.html_sha256 = '0'.repeat(64); fs.writeFileSync(path.join(bd, 'design', 'shots.yaml'), YAML.stringify(sy));
    const fy = rY7(path.join(bd, 'files.yaml')) || {}; fy.files = SH7.bundleFiles(bd).filter((f) => !SH7.SUBMIT_TOOL_FILES.includes(f.path)).map((f) => ({ path: f.path, sha256: C7.fileHash(f.abs) })); fs.writeFileSync(path.join(bd, 'files.yaml'), YAML.stringify(fy));
    const sm = rY7(path.join(bd, 'submission.yaml')) || {}; const all = SH7.bundleFiles(bd).filter((f) => f.path !== 'submission.yaml').map((f) => ({ path: f.path, sha256: C7.fileHash(f.abs) })); sm.files = all; sm.sha256 = SH7.bundleHash(all); fs.writeFileSync(path.join(bd, 'submission.yaml'), YAML.stringify(sm));
    G(L7, 'add', '-A', '--', `submissions/${SU9.id}`); G(L7, 'commit', '-q', '--amend', '--no-edit'); X('lee', L7, 'push'); SU9b = { id: SU9.id, sha256: sm.sha256 }; }
  putPost('u_lee', { uuid: 'p7stale9', kind: 'submit', project: 'p7', stage: 'stage_design', submission: SU9b.id, sha256: SU9b.sha256, based_on: { plan: { version: 'stage_plan-v1' } }, text: '내 작업 제출', createdAt: '2026-12-01T10:00:00Z' });
  const t18 = SY(); const r18 = t18.res('u_lee', 'p7stale9') || {};
  okT('시험318 REV-build-7r F4·F5: 지금 화면 지문(html_sha256)이 맞으면 원래 버전과 같은 PNG여도 제출 통과 · 관문 shots — 조상 없는 버전도 html_sha256이 화면과 다르면 「확인 못함」, --base 버전이 앞 버전 PNG 그대로여도 html_sha256이 맞으면 통과 · 운영자 동기화도 html_sha256이 화면과 다른 묶음을 보류(캡처 — 제출 CLI를 거치지 않은 묶음)',
    s18a.status === 0 && cutG7.status === 0 && gG7 && gG7.result === 'unverified' && /찍은 뒤/.test(gG7.detail || '') && cutG8.status === 0 && gG8 && gG8.result === 'pass'
    && su9.status === 0 && !!SU9b.id && r18.status === 'held' && /캡처/.test(r18.note || ''),
    JSON.stringify({ gG7, gG8, r18 }) + o(s18a).slice(-800) + o(su9).slice(-500) + o(t18.r).slice(-1000));

  // 시험319 (브라우저) F7 dev fidelity 화면 짝: 개발 버전에 시안 후보 폴더 HTML(A/SCR-01.html — CSS 없음)이 앞에 있어도 실제 개발 화면(뿌리 SCR-01.html)을 비교
  const BG19 = browserGate({ have: CHROME7, n: 1, label: '시험319 dev fidelity 화면 짝(브라우저)' });
  if (!BG19.run) { skipN += BG19.skip; failN += BG19.fail; console.log(BG19.line); }
  else {
    put7(A7, 'work/dv9/A/SCR-01.html', HTML7); put7(A7, 'work/dv9/SCR-01.html', HTML7); put7(A7, 'work/dv9/css/s.css', '.hero{width:400px;height:200px;overflow:hidden}.hero img{width:100%;height:100%}.wide{width:2000px}'); put7(A7, 'work/dv9/img/hero.png', PNG1);
    put7(A7, 'work/dv9/prompt.yaml', rT7(path.join(A7, 'work', 'dv7', 'prompt.yaml')));
    const cutV9 = X('kim', A7, 'version', 'cut', '--kind', 'stage_dev', '--files', 'work/dv9/A/SCR-01.html,work/dv9/SCR-01.html,work/dv9/css/s.css,work/dv9/img/hero.png,work/dv9/prompt.yaml'); const vV9 = String(lastLine(cutV9));
    const F9 = X('kim', A7, 'dev', 'fidelity', '--version', vV9, '--manifest', 'H-001', '--widths', '1440', '--out', 'work/fid9.json'); const FJ9 = rJ7(path.join(A7, 'work', 'fid9.json')) || {};
    okT('시험319 REV-build-7r F7 dev fidelity: 개발 버전의 화면 짝을 screenHtmlFor로(시안 후보 폴더 A/SCR-01.html 제외, 뿌리 SCR-01.html) — 확정 시안과 같은 개발 화면이 통과(후보를 고르면 CSS 없이 hero가 달라 실패하던 것)',
      cutV9.status === 0 && F9.status === 0 && FJ9.result !== 'fail' && !(FJ9.screens || []).some((s) => (s.issues || []).some((i) => i.kind === 'moved')),
      JSON.stringify(FJ9).slice(0, 1500) + o(cutV9).slice(-400) + o(F9).slice(-800));
  }
}

// ---------- 시험320~331 make-together 7: 클베 전 구축 6건(정리본 나.1·2·12·14·20·21) + 나.18(고객용 과정 발표는 의도만) ----------
//  새 프로젝트 p8(운영자 A 쪽 pcA/p8, 팀원 이디자 pcLee/p8) — 앞 장의 p1·p6 상태와 섞이지 않게 따로 만든다(node tools/test.mjs make-together --only 32x로 혼자 돎)
if (RUN8) {
  const SH7 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const CORE7 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'core.mjs')).href);
  const rY7 = (f) => { try { return YAML.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const rT7 = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const lib7 = (...p) => rT7(path.join(LIB, ...p));
  const bare7 = path.join(R, 'p8.git'); fs.mkdirSync(bare7, { recursive: true }); G(bare7, 'init', '-q', '--bare', '-b', 'main');
  const A7 = path.join(R, 'pcA', 'p8');
  X(null, R, 'new', A7, '--id', 'p8', '--name', '클베 전 구축 시험', '--client', '가상'); X('kim', A7, 'repo', 'create', '--remote-url', bare7); G(A7, 'config', 'user.name', '김운영'); G(A7, 'config', 'user.email', 'kim@example.com');
  const tyF7 = path.join(TD, 'team.yaml');
  { const ty = YAML.parse(fs.readFileSync(tyF7, 'utf8')); ty.projects = [...(ty.projects || []).filter((p) => p && p.id !== 'p8'), { id: 'p8', repo: 'work/p8' }]; fs.writeFileSync(tyF7, YAML.stringify(ty)); }
  fs.mkdirSync(path.join(A7, 'work'), { recursive: true }); fs.writeFileSync(path.join(A7, 'work', 'plan.json'), JSON.stringify({ summary: '클베 전 구축 기획', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '메인' }] }));
  const c71 = X('kim', A7, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); const c72 = X('kim', A7, 'version', 'confirm', 'stage_plan-v1', '--by', '김운영');
  G(A7, 'add', '-A'); G(A7, 'commit', '-qm', '기획 확정'); X('kim', A7, 'push');
  const P7 = man(A7, 'stage_plan-v1') || {};
  const L7 = path.join(R, 'pcLee', 'p8'); fs.mkdirSync(path.dirname(L7), { recursive: true }); G(path.dirname(L7), 'clone', '-q', bare7, 'p8'); G(L7, 'config', 'user.name', '이디자'); G(L7, 'config', 'user.email', 'lee@example.com');
  const pullA7 = () => G(A7, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
  const proj7 = (s) => { try { return JSON.parse(fs.readFileSync(path.join(s.w, 'push', 'desk', 'p8.json'), 'utf8')); } catch { return {}; } };
  const W7 = path.join(R, 'work8'); fs.mkdirSync(W7, { recursive: true });
  const base7 = { based_on: { plan: { version: 'stage_plan-v1', sha256: P7.sha256 }, bundle: null, from: null } };
  const subPost7 = (acc, uuid, s, at, extra = {}) => putPost(acc, { uuid, kind: 'submit', project: 'p8', stage: 'stage_design', submission: s.id, sha256: s.sha256, based_on: { plan: { version: 'stage_plan-v1' } }, text: '내 작업 제출', createdAt: at, ...extra });
  const SP7S = path.join(R, 'sp7.mjs');
  fs.writeFileSync(SP7S, `import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [lib, argF] = process.argv.slice(2); const a = JSON.parse(fs.readFileSync(argF, 'utf8'));
const S = await import(pathToFileURL(lib + '/tools/lib/shared.mjs').href); const C = await import(pathToFileURL(lib + '/tools/lib/core.mjs').href);
if (a.op === 'trust') console.log('@@' + JSON.stringify(S.recordTrusted(a.dir, a.rel)));
if (a.op === 'subactor') console.log('@@' + JSON.stringify(S.submissionCommitActor(a.dir, a.id)));
if (a.op === 'hck') console.log('@@' + JSON.stringify(S.handoffChecksOk(a.dir, C.readHandoff(a.dir, a.id))));
if (a.op === 'dhc') console.log('@@' + JSON.stringify(S.devHandoffCheck(a.dir, a.hb)));
if (a.op === 'latest') console.log('@@' + JSON.stringify(C.latestHandoff(a.dir)));
if (a.op === 'trail') console.log('@@' + JSON.stringify(S.makeTrail(a.dir, { client: !!a.client })));
`);
  let sp7N = 0; const sp7 = (arg, env = {}) => { const f = path.join(R, `sp7-${++sp7N}.json`); fs.writeFileSync(f, JSON.stringify(arg)); const r = spawnSync(process.execPath, [SP7S, LIB, f], { encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_ACTOR_GITHUB: arg.actor || 'kim', ...env } }); const line = String(r.stdout || '').split('\n').find((x) => x.startsWith('@@')); let v = null; try { v = line ? JSON.parse(line.slice(2)) : null; } catch { v = null; } return { r, v }; };
  okT('시험320 준비: 새 프로젝트 p8(확정 기획 stage_plan-v1 — 화면 SCR-01)·팀원 PC', c71.status === 0 && c72.status === 0 && !!P7.sha256 && fs.existsSync(path.join(L7, 'versions', 'stage_plan-v1', 'manifest.yaml')), o(c71) + o(c72));

  // ---- 나.1 서명 커밋 ↔ 운영자·팀원 계정·역할 ----
  const ty70 = fs.readFileSync(tyF7, 'utf8'); // 서명 시험 뒤 되돌림(뒤 시험은 키 없는 팀 설정 — 지금 규칙)
  const KD = path.join(R, 'keys7'); fs.mkdirSync(KD, { recursive: true });
  const mkKey = (n) => { spawnSync('ssh-keygen', ['-t', 'ed25519', '-N', '', '-C', n, '-f', path.join(KD, n), '-q'], { encoding: 'utf8' }); return rT7(path.join(KD, `${n}.pub`)).trim(); };
  const kimPub = mkKey('kim'); const leePub = mkKey('lee'); mkKey('fake');
  const sk1 = X('kim', R, 'team', 'signing-key', '김운영', '--key', kimPub); // 운영자 본인 키 — 관리자만
  const sk2 = X('boss', R, 'team', 'signing-key', '김운영', '--key', kimPub);
  const sk3 = X('kim', R, 'team', 'signing-key', '이디자', '--key', leePub);
  const sk4 = X('kim', R, 'team', 'signing-key', '박디자', '--key', 'not-a-key');
  const skS = X('kim', R, 'team', 'signing');
  const tyK = rY7(tyF7) || {}; const kimP = (tyK.people || []).find((p) => p.name === '김운영') || {};
  const recC = (rel, { key = null, trailer = 'kim' } = {}) => { const f = path.join(A7, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `rule: contrast\nby: 김운영\nat: ${Date.now()}\n`); G(A7, 'add', '--', rel);
    const msg = `기록 ${rel}\n\nPaxis-Actor-GitHub: ${trailer}`; return key ? G(A7, '-c', 'gpg.format=ssh', '-c', `user.signingkey=${path.join(KD, `${key}.pub`)}`, 'commit', '-q', '-S', '-m', msg) : G(A7, 'commit', '-q', '-m', msg); };
  const cA = recC('checks/t7/a.yaml'); const cB = recC('checks/t7/b.yaml', { key: 'lee' }); const cC = recC('checks/t7/c.yaml', { key: 'fake' }); const cD = recC('checks/t7/d.yaml', { key: 'kim' }); const cE = recC('checks/t7/e.yaml', { trailer: 'boss' });
  const tA = sp7({ op: 'trust', dir: A7, rel: 'checks/t7/a.yaml' }).v || {}; const tB = sp7({ op: 'trust', dir: A7, rel: 'checks/t7/b.yaml' }).v || {}; const tC = sp7({ op: 'trust', dir: A7, rel: 'checks/t7/c.yaml' }).v || {};
  const tD = sp7({ op: 'trust', dir: A7, rel: 'checks/t7/d.yaml' }).v || {}; const tE = sp7({ op: 'trust', dir: A7, rel: 'checks/t7/e.yaml' }).v || {}; const tF = sp7({ op: 'trust', dir: A7, rel: 'checks/t7/a.yaml' }, { PAXIS_SIGN_TOOLS: 'none' }).v || {};
  okT('시험321 나.1 서명 키·운영자 기록: 팀 설정 사람별 서명 키(signing_key — 운영자 키는 관리자만, 형식 검사, 지문 표시) · 운영자(김운영) 기록을 넣은 커밋이 ① 서명 없음 ② 다른 사람(이디자) 키 서명 ③ 팀 설정에 없는 키 서명이면 신뢰 안 함 · ④ 김운영 키로 서명하면 신뢰 · ⑤ 키가 없는 관리자는 지금 규칙(경고) · ⑥ 서명 검증 도구가 없으면 지금 규칙(경고)',
    /^ssh-ed25519 /.test(kimPub) && sk1.status !== 0 && /관리자/.test(o(sk1)) && sk2.status === 0 && sk3.status === 0 && sk4.status !== 0 && kimP.signing_key === kimPub && skS.status === 0 && /SHA256:/.test(o(skS)) && /박디자/.test(o(skS))
    && [cA, cB, cC, cD, cE].every((r) => r.status === 0) && tA.ok === false && /서명/.test(tA.why || '') && tB.ok === false && /이디자|lee/.test(tB.why || '') && tC.ok === false && /서명/.test(tC.why || '') && tD.ok === true && !tD.warn
    && tE.ok === true && /서명 키/.test(tE.warn || '') && tF.ok === true && /도구/.test(tF.warn || ''),
    JSON.stringify({ tA, tB, tC, tD, tE, tF }) + [sk1, sk2, sk3, sk4, skS].map(o).join('\n---\n').slice(-2500) + [cA, cB, cC, cD, cE].map(o).join('|').slice(0, 800));

  // 나.1 팀원 제출 묶음 커밋: 키가 등록된 팀원(이디자)의 서명 없는 제출 → 보류(서명), 이디자 키로 서명한 제출 → 버전
  const sw1 = kit(path.join(W7, 's-uns'), ['SCR-01'], { prompt: base7 }); const su1 = X('lee', L7, 'submit', sw1); const SU1 = subOf(su1) || {};
  G(L7, 'config', 'gpg.format', 'ssh'); G(L7, 'config', 'user.signingkey', path.join(KD, 'lee.pub')); G(L7, 'config', 'commit.gpgsign', 'true');
  const sw2 = kit(path.join(W7, 's-sig'), ['SCR-01'], { prompt: base7 }); const su2 = X('lee', L7, 'submit', sw2); const SU2 = subOf(su2) || {};
  G(L7, 'config', '--unset', 'commit.gpgsign');
  subPost7('u_lee', 'p7s1', SU1, '2026-12-01T09:00:00Z'); subPost7('u_lee', 'p7s2', SU2, '2026-12-01T09:01:00Z');
  const t71 = SY(); feed(t71); pullA7(); const r71 = t71.res('u_lee', 'p7s1') || {}; const r72 = t71.res('u_lee', 'p7s2') || {};
  okT('시험322 나.1 제출 묶음 서명: 서명 키가 등록된 팀원(이디자)이 서명 없이 낸 묶음 → paxis submit 경고 · 동기화 보류(서명) · 이디자 키로 서명한 묶음 → 버전',
    su1.status === 0 && /서명/.test(o(su1)) && su2.status === 0 && r71.status === 'held' && /서명/.test(r71.note || '') && r72.status === 'recorded' && /^stage_design-v\d+$/.test(r72.version || ''),
    JSON.stringify({ r71, r72 }) + o(su1).slice(-800) + o(su2).slice(-600) + o(t71.r).slice(-1200));

  // 나.1 보호 브랜치 설정 명령(실제 호출은 담당자 — 여기서는 보여 주기만)
  const rpd = X('boss', A7, 'repo', 'protect', '--dry-run', '--repo', 'work/p8'); const rpn = X('boss', A7, 'repo', 'protect', '--dry-run'); const rpa = X('kim', A7, 'repo', 'protect', '--apply', '--repo', 'work/p8');
  okT('시험323 나.1 repo protect --dry-run: gh API 호출 내용(보호 브랜치 PUT·서명 커밋 요구·운영자 기록 경로 제한 ruleset — checks/**·handoffs/**·confirmations/**)을 보여 주고 바꾸지 않음 · 저장소를 모르면 --repo 안내 · 실제 적용(--apply)은 관리자만',
    rpd.status === 0 && /gh api -X PUT repos\/work\/p8\/branches\/main\/protection/.test(o(rpd)) && /required_signatures/.test(o(rpd)) && /file_path_restriction/.test(o(rpd)) && /checks\/\*\*/.test(o(rpd)) && /handoffs\/\*\*/.test(o(rpd)) && /confirmations\/\*\*/.test(o(rpd)) && /바꾸지 않았습니다/.test(o(rpd))
    && rpn.status !== 0 && /--repo/.test(o(rpn)) && rpa.status !== 0 && /관리자/.test(o(rpa)),
    [rpd, rpn, rpa].map(o).join('\n---\n').slice(-3000));
  fs.writeFileSync(tyF7, ty70); // 서명 키 되돌림

  // ---- 나.2 고객 원문 안내문(한 곳에서 관리) ----
  const SR = SH7.SOURCE_RULE || []; const t72 = SY(); const kit72 = (proj7(t72).work || {}).start_kit || {};
  const mineMd = lib7('skills', 'design', 'references', 'mine.md'); const entMd = lib7('app-skill', 'entry.md'); const td7 = lib7('templates', 'teamdesk', 'teamdesk.html');
  const blkR = td7.slice(td7.indexOf('// ---- 원문 안내(make-together 7 나.2) 시작'), td7.indexOf('// ---- 원문 안내 끝'));
  let srl = null; try { srl = new Function(`${blkR}; return { sourceRuleLines };`)().sourceRuleLines({ source_rule: SR }); } catch (e) { srl = String(e); }
  const fnBody = (name) => { const i = td7.indexOf(`function ${name}(`); return i < 0 ? '' : td7.slice(i, td7.indexOf('\n  }\n', i)); };
  const appOut7 = path.join(R, 'app-skill-7'); const ab7 = X(null, LIB, 'app-skill', 'build', '--out', appOut7); const appTxt7 = (() => { try { return fs.readdirSync(appOut7, { recursive: true }).filter((f) => /\.md$/.test(String(f))).map((f) => rT7(path.join(appOut7, String(f)))).join('\n'); } catch { return ''; } })();
  okT('시험324 나.2 고객 원문 안내문: 한 곳(SOURCE_RULE)의 문구 — 허용(정제본)·금지(원문)·40자 판정은 보조 기준 · 시작 키트(start_kit.source_rule)·팀데스크 시작 프롬프트 둘(앱·내 PC)이 같은 문구를 씀 · 「내 작업」 모드(mine.md)·앱 스킬 입구(entry.md)·뽑은 앱 스킬에 같은 문구',
    Array.isArray(SR) && SR.length >= 3 && SR.some((l) => /허용/.test(l) && /정제/.test(l)) && SR.some((l) => /금지/.test(l) && /원문/.test(l)) && SR.some((l) => /40자/.test(l) && /보조/.test(l))
    && JSON.stringify(kit72.source_rule) === JSON.stringify(SR) && Array.isArray(srl) && JSON.stringify(srl) === JSON.stringify(SR) && /sourceRuleLines\(k\)/.test(fnBody('appStartPrompt')) && /sourceRuleLines\(k\)/.test(fnBody('pcStartPrompt'))
    && mineMd.includes(SR.join('\n')) && entMd.includes(SR.join('\n')) && ab7.status === 0 && appTxt7.includes(SR.join('\n')),
    JSON.stringify({ SR, kit: kit72.source_rule, srl }).slice(0, 1500) + o(ab7).slice(-800));

  // ---- 나.12 lint 미해결 「받아들이기」(팀데스크 버튼 → 본인 글 gate-accept → 동기화가 권한 확인 뒤 gate accept와 같은 함수로 기록) ----
  kit(path.join(A7, 'work', 'g1'), ['SCR-01'], { prompt: base7, gate: true, lintFail: true });
  const cutG = X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A7, 'work/g1'), '--upstream', `stage_plan-v1@${P7.sha256}`); const G7 = lastLine(cutG);
  G(A7, 'add', '-A'); G(A7, 'commit', '-qm', `디자인 ${G7}\n\nPaxis-Actor-GitHub: kim`); X('kim', A7, 'push'); const mG7 = man(A7, G7) || {};
  const t73 = SY(); feed(t73); const row73 = ((proj7(t73).work || {}).versions || []).find((v) => v.id === G7) || {};
  const acc = (who, uuid, extra) => putPost(who, { uuid, kind: 'gate-accept', project: 'p8', version: G7, sha: mG7.sha256, rule: 'contrast', file: 'SCR-01.html', reason: '브랜드 색 제약 — 고객 확정 색', text: '검사 미해결 받아들이기', createdAt: '2026-12-01T10:00:00Z', ...extra });
  acc('u_lee', 'ga1', {}); acc('u_kim', 'ga2', { reason: '  ' }); acc('u_kim', 'ga3', { sha: 'f'.repeat(64) }); acc('u_kim', 'ga4', { rule: 'overflow' }); acc('u_kim', 'ga5', {});
  const t74 = SY(); feed(t74); pullA7(); const ga = (u) => t74.res(u === 'ga1' ? 'u_lee' : 'u_kim', u) || {};
  const accF = rY7(path.join(A7, 'checks', `${G7}.accept.yaml`)) || {}; const gjx = (() => { try { return JSON.parse(X('kim', A7, 'gate', G7, '--json').stdout); } catch { return null; } })(); const lintIt = ((gjx || {}).items || []).find((x) => x.item === 'lint') || {};
  const trA = sp7({ op: 'trust', dir: A7, rel: `checks/${G7}.accept.yaml` }).v || {}; const inboxHit = SH7.readInbox(A7).some((x) => /~ga\d$/.test(String(x.key || '')));
  const WK7 = /'gate-accept'/.test((td7.match(/const WORK_KINDS = \[[^\]]*\]/) || [''])[0]);
  okT('시험325 나.12 받아들이기: 현황 버전에 lint 미해결 목록(gate.lint_open) · 팀원 글 → 보류(운영자만) · 이유 없음·지문 다름·없는 미해결 → 보류 · 운영자(김운영) 글 → gate accept와 같은 기록(checks/<버전>.accept.yaml — 그 버전 지문·by 김운영·이유·요청 글) → lint 통과 · 기록 신뢰 · 의견으로 들어가지 않음 · 화면: 운영자만 보이는 폼(data-wklintok·이유 필수·확인 팝업 GATE_SUBMIT·글 종류 gate-accept)',
    cutG.status === 0 && (row73.gate?.lint_open || []).some((x) => x.rule === 'contrast') && ga('ga1').status === 'held' && /운영자/.test(ga('ga1').note || '') && ga('ga2').status === 'held' && /이유/.test(ga('ga2').note || '')
    && ga('ga3').status === 'held' && /지문|바뀌/.test(ga('ga3').note || '') && ga('ga4').status === 'held' && /미해결/.test(ga('ga4').note || '') && ga('ga5').status === 'recorded' && /받아들/.test(ga('ga5').note || '')
    && accF.version === G7 && accF.sha256 === mG7.sha256 && (accF.items || []).some((x) => x.rule === 'contrast' && x.by === '김운영' && /브랜드 색/.test(x.reason || '') && x.request === 'u_kim~ga5') && lintIt.result === 'pass' && trA.ok === true && !inboxHit
    && WK7 && /data-wklintok=/.test(td7) && /\['\[data-wklintok\]'/.test(td7) && /closest\('\[data-wklintok\]'\)/.test(td7) && /ok_accounts/.test(fnBody('canAcceptLint') || td7.slice(td7.indexOf('const canAcceptLint'), td7.indexOf('const canAcceptLint') + 400)) && /'gate-accept'/.test(lib7('tools', 'cmd', 'browser-checks.mjs')),
    JSON.stringify({ open: row73.gate && row73.gate.lint_open, r: ['ga1', 'ga2', 'ga3', 'ga4', 'ga5'].map((u) => ga(u)), accF, lintIt, trA, inboxHit, WK7 }).slice(0, 3000) + o(t74.r).slice(-1000));

  // ---- 나.14 잘못 보류된 앱 자산 복구 안내 ----
  const origHash7 = (files) => crypto.createHash('sha256').update([...files].map((f) => [f.name, f.sha256]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([n, s]) => `${n}\t${s}\n`).join('')).digest('hex');
  const ad7 = path.join(R, 'appsrc7'); fs.mkdirSync(ad7, { recursive: true }); fs.writeFileSync(path.join(ad7, 'SCR-01.html'), '<!doctype html><html lang="ko"><body><h1>앱 메인</h1></body></html>');
  fs.writeFileSync(path.join(ad7, 'prompt.yaml'), YAML.stringify({ prompt: 1, stage: 'design', ...base7, intent: { concept: '앱으로 만든 메인' }, keep: ['강조색 한 곳'], text: '메인을 만든다.' })); fs.writeFileSync(path.join(ad7, 'assets.yaml'), YAML.stringify([]));
  const af7 = fs.readdirSync(ad7).sort().map((n, i) => ({ name: n, asset: `as7own${i}xxxxxxxx`, sha256: shaOf(path.join(ad7, n)), size: fs.statSync(path.join(ad7, n)).size, type: 'text/plain' }));
  putPost('u_lee', { uuid: 'ap7own', kind: 'submit', channel: 'app', project: 'p8', stage: 'stage_design', submission: 'SUB-20261201T100001-app-ulee-o701', sha256: origHash7(af7), based_on: { plan: { version: 'stage_plan-v1' } }, original: { files: af7 }, text: '앱 올리기', createdAt: '2026-12-01T10:10:00Z' });
  putPost('u_park', { uuid: 'ap7cp', kind: 'submit', channel: 'app', project: 'p8', stage: 'stage_design', submission: 'SUB-20261201T100002-app-upark-c702', sha256: origHash7(af7), based_on: { plan: { version: 'stage_plan-v1' } }, original: { files: af7.map((f) => ({ ...f })) }, text: '앱 올리기', createdAt: '2026-12-01T10:11:00Z' });
  const t75 = SY(); feed(t75); const rCp = t75.res('u_park', 'ap7cp') || {};
  const blkC = td7.slice(td7.indexOf('// ---- 잘못 보류된 앱 자산 복구(make-together 7 나.14) 시작'), td7.indexOf('// ---- 잘못 보류된 앱 자산 복구 끝'));
  let rec7 = null; try { const f = new Function('esc', 'btn', `${blkC}; return { subRecover };`)((s0) => String(s0), (l, a) => `<button ${a}>${l}</button>`); rec7 = { hit: f.subRecover({ key: 'p8' }, { submission: 'S1' }, rCp), other: f.subRecover({ key: 'p8' }, { submission: 'S1' }, { status: 'held', note: '보류 — 팀 설정' }) }; } catch (e) { rec7 = String(e); }
  okT('시험326 나.14 「보류 — 다른 사람이 먼저 올린 자산」: 결과에 복구 표시(recover: reupload) · 팀데스크 제출 상태 화면에 「새로 올려 다시 제출하기」 안내(새 자산 id로 올리면 풀림)와 그 화면(「Claude 앱에서 만든 것 올리기」)으로 가는 버튼(data-wkreup) · 다른 보류에는 안내 없음',
    rCp.status === 'held' && /다른 사람이 먼저 올린 자산/.test(rCp.note || '') && rCp.recover === 'reupload' && rec7 && typeof rec7 === 'object' && /새로 올려 다시 제출하기/.test(rec7.hit || '') && /data-wkreup=/.test(rec7.hit || '') && /새 자산/.test(rec7.hit || '') && !rec7.other
    && /subRecover\(p, x/.test(fnBody('submitView')) && /closest\('\[data-wkreup\]'\)/.test(td7),
    JSON.stringify({ rCp, rec7 }).slice(0, 1500));

  // ---- 나.20(2026-12-01 담당자 변경) 내 작업 「셋 다 아니에요」·「겹쳐요」는 한도 없음 — 두 번째부터 본인에게 무엇을 바꿀지 묻고 이어 감 · ③ 대기열은 기존 한도 그대로 ----
  const WN = kit(path.join(W7, 'none1'), ['SCR-01'], { prompt: base7 });
  const n1 = X('lee', L7, 'design', 'none', WN, '--what', 'distinct'); const rd1 = rY7(path.join(WN, 'design', 'redo.yaml')) || {};
  const n2 = X('lee', L7, 'design', 'none', WN, '--what', 'distinct'); const j2 = (() => { try { return JSON.parse(lastLine(n2)); } catch { return {}; } })(); const rd2 = rY7(path.join(WN, 'design', 'redo.yaml')) || {};
  const n2c = X('lee', L7, 'design', 'none', WN, '--what', 'distinct', '--change', 'start', '--note', 'B 참고를 다른 갈래로'); const rd2c = rY7(path.join(WN, 'design', 'redo.yaml')) || {};
  const n3 = X('lee', L7, 'design', 'none', WN, '--what', 'distinct', '--change', 'method', '--note', '구성 방법을 장면 중심으로'); const rd3 = rY7(path.join(WN, 'design', 'redo.yaml')) || {};
  const n4 = X('lee', L7, 'design', 'none', WN, '--what', 'moodboard'); const nBad = X('lee', L7, 'design', 'none', WN, '--what', 'distinct', '--change', 'manager');
  const escs = fs.existsSync(path.join(L7, 'escalations')) ? fs.readdirSync(path.join(L7, 'escalations')) : [];
  const sb1 = X('lee', L7, 'submit', WN, '--dry-run');
  const t76 = SY(); feed(t76); const w76 = proj7(t76).work || {};
  const dk = lib7('tools', 'cmd', 'desk.mjs');
  okT('시험327 나.20 ① 내 작업 모드 「셋 다 아니에요」 한도 없음(2026-12-01 담당자 변경): paxis design none이 기록(design/redo.yaml)만 함 — 1번째 ✔ 다시 · 2번째(--change 없이)는 실패·보류 없이 「입력 보강·출발점 다시·만드는 방식 바꾸기」 중 무엇을 바꿀지 물으라는 안내(ask_change, 기록 안 늘어남) → --change start·method로 2·3번째 기록 · 멈춤·담당자에게 넘김(escalations/) 없음 · 제출 막히지 않음 · 현황 work.escalations 없음 · 팀데스크 「담당자에게 넘김」 상자 없음 · ③ 대기열 한도 그대로(같은 상수) · mine.md·앱 스킬 입구 「한도 없음」',
    n1.status === 0 && rd1.distinct_none === 1 && n2.status === 0 && j2.ask_change === true && /입력 보강/.test(o(n2)) && /출발점 다시/.test(o(n2)) && /만드는 방식 바꾸기/.test(o(n2)) && !/담당자에게 넘김|넘겼|✖/.test(o(n2)) && /넘기지 않습니다/.test(o(n2)) && rd2.distinct_none === 1
    && n2c.status === 0 && rd2c.distinct_none === 2 && (rd2c.log || []).some((x) => x.n === 2 && x.change === 'start' && /갈래/.test(x.note || '')) && n3.status === 0 && rd3.distinct_none === 3 && (rd3.log || []).some((x) => x.n === 3 && x.change === 'method') && !rd3.held
    && n4.status === 0 && nBad.status !== 0 && escs.length === 0 && sb1.status === 0 && !('escalations' in w76)
    && CORE7.MOODBOARD_NONE_LIMIT === 1 && /q\.distinct_none > MOODBOARD_NONE_LIMIT/.test(dk) && /q\.moodboard_none > MOODBOARD_NONE_LIMIT/.test(dk) && /q\.sketch_redo > MOODBOARD_NONE_LIMIT/.test(dk)
    && /한도 없음/.test(mineMd) && /--change/.test(mineMd) && !/--resume/.test(mineMd) && /한도가 없다/.test(entMd) && /만드는 방식 바꾸기/.test(entMd) && !/escalationBox/.test(td7) && !/담당자에게 넘김/.test(td7),
    JSON.stringify({ st: [n1, n2, n2c, n3, n4, nBad, sb1].map((x) => x.status), w76esc: w76.escalations, escs, rd3 }).slice(0, 2000) + [n1, n2, n2c, n3, n4, nBad, sb1].map(o).join('\n---\n').slice(-2500));

  // ---- 나.21 옛 디자인을 다시 확정하면 인계를 최신 확정 디자인 기준으로 새로 만듦 ----
  kit(path.join(A7, 'work', 'b1'), ['SCR-01'], { prompt: base7, gate: true }); const upP7 = `stage_plan-v1@${P7.sha256}`;
  const D1 = lastLine(X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A7, 'work/b1'), '--upstream', upP7));
  const bs7 = path.join(A7, 'work', 'bsrc7'); fs.mkdirSync(path.join(bs7, 'tokens'), { recursive: true }); fs.mkdirSync(path.join(bs7, 'drawings'), { recursive: true });
  fs.writeFileSync(path.join(bs7, 'tokens', 'color.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#13294b' } } })); fs.writeFileSync(path.join(bs7, 'tokens.css'), ':root{--color-primary:#13294b}');
  fs.writeFileSync(path.join(bs7, 'styleguide.html'), '<p>가이드</p>'); fs.writeFileSync(path.join(bs7, 'DESIGN.md'), '# 디자인'); fs.writeFileSync(path.join(bs7, 'drawings', 'button.html'), '<svg></svg>');
  fs.writeFileSync(path.join(bs7, 'components.yaml'), YAML.stringify({ components: [{ id: 'CMP-001', name: '버튼', usage: ['주 행동'], why: '한 화면의 주 행동', not_for: ['보조 링크'], stress: '긴 문구는 두 줄까지' }] }));
  const bm7 = X('kim', A7, 'design', 'bundle', 'make', '--base', String(D1), '--from', 'work/bsrc7'); const B7 = lastLine(bm7);
  kit(path.join(A7, 'work', 'c2'), ['SCR-01'], { prompt: base7, gate: true, mode: 'post' }); const D2 = lastLine(X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A7, 'work/c2'), '--upstream', upP7, '--bundle', String(B7), '--base', String(D1)));
  kit(path.join(A7, 'work', 'c3'), ['SCR-01'], { prompt: { ...base7, keep: ['강조색은 한 화면 한 곳', '제목·숫자·본문 모두 Pretendard', '카드 모서리 8px'] }, gate: true, mode: 'post' }); const D3 = lastLine(X('kim', A7, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(A7, 'work/c3'), '--upstream', upP7, '--bundle', String(B7), '--base', String(D1)));
  const cf2 = X('kim', A7, 'version', 'confirm', String(D2), '--by', '김운영'); const H2 = sp7({ op: 'latest', dir: A7 }).v || {};
  const cf3 = X('kim', A7, 'version', 'confirm', String(D3), '--by', '김운영'); const H3 = sp7({ op: 'latest', dir: A7 }).v || {};
  const cf2b = X('kim', A7, 'version', 'confirm', String(D2), '--by', '김운영'); const H2b = sp7({ op: 'latest', dir: A7 }).v || {};
  const hkOld = sp7({ op: 'hck', dir: A7, id: H3.id }).v || {}; const hkNew = sp7({ op: 'hck', dir: A7, id: H2b.id }).v || {};
  const dhOld = sp7({ op: 'dhc', dir: A7, hb: { id: H3.id, sha256: H3.sha256 } }).v || []; const dhNew = sp7({ op: 'dhc', dir: A7, hb: { id: H2b.id, sha256: H2b.sha256 } }).v || [];
  const wdv = path.join(W7, 'draftdev'); fs.mkdirSync(wdv, { recursive: true }); fs.writeFileSync(path.join(wdv, 'SCR-01.html'), '<!doctype html><html lang="ko"><body>x</body></html>');
  const ddv = X('kim', A7, 'prompt', 'draft', wdv, '--stage', 'dev'); const ddvY = rT7(path.join(wdv, 'prompt.yaml'));
  okT('시험328 나.21 옛 디자인 재확정: D2 확정(인계 H-a) → D3 확정(인계 H-b) → D2를 다시 확정하면 인계를 재사용하지 않고 D2 기준 새 인계(H-c, 최신)를 만듦 · 옛 인계는 지우지 않음 · 개발 접수·개발 확정이 쓰는 인계 확인(handoffChecksOk)은 지금 확정 디자인이 아닌 인계(H-b)를 거부하고 H-c를 통과 · 개발 제출(devHandoffCheck)도 H-b 거부·H-c 통과 · 개발 초안(prompt draft --stage dev)은 H-c',
    bm7.status === 0 && /^B-\d{3}$/.test(B7 || '') && cf2.status === 0 && cf3.status === 0 && cf2b.status === 0 && H2.design_version === D2 && H3.design_version === D3 && H3.id !== H2.id
    && H2b.design_version === D2 && H2b.id !== H2.id && H2b.id !== H3.id && fs.existsSync(path.join(A7, 'handoffs', String(H2.id), 'manifest.yaml')) && fs.existsSync(path.join(A7, 'handoffs', String(H3.id), 'manifest.yaml'))
    && hkOld.ok === false && /확정/.test(hkOld.note || '') && hkNew.ok === true && dhOld.length > 0 && dhNew.length === 0 && new RegExp(`id: ${H2b.id}`).test(ddvY),
    JSON.stringify({ D1, D2, D3, B7, H2: H2.id, H3: H3.id, H2b: [H2b.id, H2b.design_version], hkOld, hkNew, dhOld, dhNew }) + [bm7, cf2, cf3, cf2b, ddv].map(o).join('\n---\n').slice(-2500));

  // ---- 나.18 고객용 과정 발표·보고서는 의도만(지킨 기준 keep을 보이지 않음), 내부용은 그대로 ----
  fillDigests(A7); const pt7c = X('kim', A7, 'pt', '--audience', 'process', '--client'); const ptC7 = rT7(path.join(A7, 'reports', 'pt-process-client', 'index.html'));
  const pt7i = X('kim', A7, 'pt', '--audience', 'process'); const ptI7 = rT7(path.join(A7, 'reports', 'pt-process', 'index.html'));
  const rp7c = X('kim', A7, 'report', '--audience', 'client'); const rpC7 = rT7(path.join(A7, 'reports', 'report-client.html'));
  const rp7i = X('kim', A7, 'report'); const rpI7 = rT7(path.join(A7, 'reports', 'report-internal.html'));
  const trC = sp7({ op: 'trail', dir: A7, client: true }).v || {}; const trI = sp7({ op: 'trail', dir: A7 }).v || {};
  const keepIn = (tr) => JSON.stringify(tr).match(/카드 모서리 8px|강조색은 한 화면 한 곳/g) || [];
  const noKeepC = (trC.stages || []).every((s) => !(s.keep_added || []).length && !(s.keep_removed || []).length && !(s.first && s.first.keep) && !(s.last && s.last.keep) && (s.steps || []).every((x) => !x.prompt || !('keep' in x.prompt)));
  okT('시험329 나.18 고객용은 의도만: 과정 발표 고객용(--client)·보고서 고객용(make_prompts)·makeTrail client에 지킨 기준(keep — 「강조색은 한 화면 한 곳」·「카드 모서리 8px」)이 없고 의도(「숫자를 믿게 하는 차분한 메인」)는 있음 · 내부용 발표·보고서·makeTrail은 지킨 기준 그대로',
    pt7c.status === 0 && ptC7.length > 0 && !/카드 모서리 8px|강조색은 한 화면 한 곳/.test(ptC7) && /숫자를 믿게 하는 차분한 메인/.test(ptC7) && pt7i.status === 0 && /카드 모서리 8px/.test(ptI7)
    && rp7c.status === 0 && /"make_prompts"/.test(rpC7) && !/카드 모서리 8px|강조색은 한 화면 한 곳/.test(rpC7) && rp7i.status === 0 && /강조색은 한 화면 한 곳/.test(rpI7) /* 내부용 보고서는 확정 계보(D2)의 처음·확정 지킬 것 */
    && (trC.stages || []).length > 0 && noKeepC && keepIn(trC).length === 0 && keepIn(trI).length > 0,
    JSON.stringify({ noKeepC, kc: keepIn(trC), ki: keepIn(trI).length, ptCkeep: (ptC7.match(/카드 모서리 8px|강조색은 한 화면 한 곳/) || [])[0] || null, ptCconcept: /숫자를 믿게 하는 차분한 메인/.test(ptC7), ptIkeep: /카드 모서리 8px/.test(ptI7), rpCkeep: (rpC7.match(/카드 모서리 8px|강조색은 한 화면 한 곳/) || [])[0] || null, rpIkeep: /강조색은 한 화면 한 곳/.test(rpI7), st: [pt7c.status, pt7i.status, rp7c.status, rp7i.status], mp: /"make_prompts"/.test(rpC7) }) + [pt7c, rp7c].map(o).join('\n---\n').slice(-1500));

  // ---- 절차 연결: 스킬·앱 스킬·teamdesk 스킬·판 ----
  const dS7 = lib7('skills', 'design', 'SKILL.md'); const tS7 = lib7('skills', 'teamdesk', 'SKILL.md'); const ptS7 = lib7('skills', 'pt', 'SKILL.md'); const tmS7 = lib7('skills', 'team', 'SKILL.md');
  const ver7 = (t) => (/^version:\s*(\S+)/m.exec(t) || [])[1];
  okT('시험330 절차 연결(7): design 스킬 0.19.0(mine.md design none·한도 없음·원문 안내) · teamdesk 스킬 0.20.0(받아들이기 gate-accept·내 작업 한도 없음·자산 복구 안내) · team 스킬(서명 키·repo protect) · pt 스킬(고객용은 의도만)',
    vgeAll(ver7(dS7), '0.20.0') && vgeAll(ver7(tS7), '0.21.0') && /gate-accept/.test(tS7) && /한도 없음/.test(tS7) && !/--resume --note/.test(tS7) && /새로 올려 다시 제출/.test(tS7) && /signing-key/.test(tmS7) && /repo protect/.test(tmS7) && /의도만/.test(ptS7),
    JSON.stringify({ d: ver7(dS7), t: ver7(tS7), tm: ver7(tmS7), pt: ver7(ptS7) }));

  // ---- 시험336~339 Codex 검토 REV-build-7b(F1~F4) ----
  const put8 = (root, rel, body) => { const f = path.join(root, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); return f; };
  const XE = (actor, cwd, env, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_TRANSCRIPTS: path.join(R, 'no-transcripts'), PAXIS_ACTOR_GITHUB: actor || '', ...env } });
  const SYX = (env) => { const w = path.join(R, `w${++wn}`); const r = XE('kim', path.join(R, 'pcA'), env, 'desk', 'sync', '--config', path.join(R, 'pcA', 'sync.yaml'), '--pulled', pulled, '--work', w); return { r, w, res: (acc, u) => { try { return JSON.parse(fs.readFileSync(path.join(w, 'push', 'results', `${acc}~${u}.json`), 'utf8')); } catch { return null; } } }; };
  const pullL7 = () => G(L7, 'pull', '-q', '--rebase', '--autostash', 'origin', 'main');
  pullA7(); pullL7();
  // 시험336 F1 나.20 — 결정으로 해소(2026-12-01 담당자: 내 작업 한도 없음): redo.yaml을 지우거나 옛 판의 held가 남아 있어도·깨졌어도 막지 않음 · 앞서 올린 제출도 운영자 동기화가 보류하지 않음
  const subE = X('lee', L7, 'submit', kit(path.join(W7, 'esc-before'), ['SCR-01'], { prompt: base7 })); const SUE = subOf(subE) || {}; // 「아니에요」 전에 올려 둔 제출(동기화 대조용)
  const WE = kit(path.join(W7, 'esc1'), ['SCR-01'], { prompt: base7 });
  const e1 = X('lee', L7, 'design', 'none', WE, '--what', 'distinct'); const e2 = X('lee', L7, 'design', 'none', WE, '--what', 'distinct', '--change', 'input', '--note', '브랜드 자료 더 받음');
  fs.rmSync(path.join(WE, 'design', 'redo.yaml'), { force: true });
  const e3 = X('lee', L7, 'submit', WE, '--dry-run');
  const WEo = kit(path.join(W7, 'esc-old'), ['SCR-01'], { prompt: base7 }); put8(WEo, 'design/redo.yaml', YAML.stringify({ distinct_none: 2, held: { what: 'distinct', count: 2, at: '2026-12-01T10:00:00Z', escalation: 'ESC-20261201T100000-lee-ab12' } }));
  const e4 = X('lee', L7, 'submit', WEo, '--dry-run'); const e4n = X('lee', L7, 'design', 'none', WEo, '--what', 'distinct', '--change', 'start'); const rdo = rY7(path.join(WEo, 'design', 'redo.yaml')) || {};
  const WEb = kit(path.join(W7, 'esc-broken'), ['SCR-01'], { prompt: base7 }); fs.writeFileSync(path.join(WEb, 'design', 'redo.yaml'), 'distinct_none: [1\n  held: {'); const e5 = X('lee', L7, 'design', 'none', WEb, '--what', 'distinct'); const rdb = rY7(path.join(WEb, 'design', 'redo.yaml')) || {};
  subPost7('u_lee', 'p8esc', SUE, '2026-12-01T11:00:00Z'); const t336 = SY(); feed(t336); const r336 = t336.res('u_lee', 'p8esc') || {};
  okT('시험336 REV-build-7b F1(결정으로 해소 — 내 작업 한도 없음): 「아니에요」 두 번 뒤 redo.yaml을 지운 폴더의 제출 → 통과 · 옛 판의 held가 남은 redo.yaml → 제출 통과, design none이 held를 지우고 3번째로 기록 · 깨진 redo.yaml → 멈추지 않고 새로 셈(△) · 앞서 올린 제출은 운영자 동기화가 버전으로 이음(보류 아님)',
    subE.status === 0 && e1.status === 0 && e2.status === 0 && e3.status === 0 && e4.status === 0 && e4n.status === 0 && !rdo.held && rdo.distinct_none === 3 && e5.status === 0 && /새로 셉니다/.test(o(e5)) && rdb.distinct_none === 1
    && r336.status === 'recorded' && !/넘긴/.test(r336.note || ''),
    JSON.stringify({ r336, rdo, rdb }) + [e2, e3, e4, e4n, e5].map(o).join('\n---\n').slice(-3000));

  // 시험337 F2 나.21: 같은 디자인(D2)을 다시 확정해 새 인계(H-c)가 생기면 처음 인계(H-a — 같은 디자인)도 개발 소비 경로에서 거부 — handoffChecksOk · queue take(고정 인계) · dev fidelity --manifest · 개발 제출(devHandoffCheck), 최신 인계는 통과
  const hkA = sp7({ op: 'hck', dir: A7, id: H2.id }).v || {}; const hkC = sp7({ op: 'hck', dir: A7, id: H2b.id }).v || {};
  const dhA = sp7({ op: 'dhc', dir: A7, hb: { id: H2.id, sha256: H2.sha256 } }).v || [];
  const tqd = (id, h) => ({ id, job: 'stage_dev', stage: 'stage_dev', label: '개발 시험', status: 'queued', run_ms: 0, pin: { plan: { version: 'stage_plan-v1', sha256: P7.sha256 }, manifest: { id: h.id, sha256: h.sha256 } }, at: '2026-12-01T12:00:00Z' });
  put8(A7, 'queue/u_kim~tkdA.yaml', YAML.stringify(tqd('u_kim~tkdA', H2))); G(A7, 'add', '-A'); G(A7, 'commit', '-qm', '개발 대기열 시험\n\nPaxis-Actor-GitHub: kim');
  const tkA = X('kim', A7, 'queue', 'take', 'u_kim~tkdA'); const qA = rY7(path.join(A7, 'queue', 'u_kim~tkdA.yaml')) || {};
  put8(A7, 'work/dvx/SCR-01.html', '<!doctype html><html lang="ko"><body><h1 data-part="t">개발</h1></body></html>'); const cutDx = X('kim', A7, 'version', 'cut', '--kind', 'stage_dev', '--files', 'work/dvx/SCR-01.html'); const vDx = String(lastLine(cutDx));
  const fdA = X('kim', A7, 'dev', 'fidelity', '--version', vDx, '--manifest', String(H2.id), '--widths', '1440');
  fs.rmSync(path.join(A7, 'queue', 'u_kim~tkdA.yaml'), { force: true }); G(A7, 'add', '-A'); G(A7, 'commit', '-qm', '개발 대기열 시험 정리\n\nPaxis-Actor-GitHub: kim');
  okT('시험337 REV-build-7b F2: D2 → D3 → D2 재확정 뒤 처음 D2 인계(H-a) → handoffChecksOk 거부(「최신 인계가 아님」) · 고정 인계 H-a 개발 대기열 집기 → 보류 · dev fidelity --manifest H-a → 멈춤 · 개발 제출 출발점 H-a → 거부 · 최신 인계 H-c는 통과',
    H2.id && H2.id !== H2b.id && hkA.ok === false && /최신 인계가 아닙니다/.test(hkA.note || '') && hkC.ok === true && dhA.length > 0
    && cutDx.status === 0 && tkA.status !== 0 && qA.status === 'held' && /최신 인계/.test(qA.reason || '') && fdA.status !== 0 && /최신 인계/.test(o(fdA)),
    JSON.stringify({ H2: H2.id, H2b: H2b.id, hkA, hkC, dhA, q: [qA.status, qA.reason] }) + o(cutDx).slice(-400) + o(tkA).slice(-600) + o(fdA).slice(-600));

  // 시험338 F3 나.20 — 내 작업 넘김 기록이 없어져 대상도 없어짐(③ 대기열은 escalations/를 쓰지 않음): 넘김 함수·현황 칸이 없고, 저장소에 escalations/ 파일(본인 이름·남의 이름)이 있어도 아무도 막지 않음
  const WK = kit(path.join(A7, 'work', 'esc-kim'), ['SCR-01'], { prompt: base7 });
  const k1 = X('kim', A7, 'design', 'none', WK, '--what', 'distinct'); const k2 = X('kim', A7, 'design', 'none', WK, '--what', 'distinct'); const j8 = (() => { try { return JSON.parse(lastLine(k2)); } catch { return {}; } })();
  pullL7();
  const ownId = 'ESC-20261201T120000-lee-ab12'; const fakeId = 'ESC-20261201T120000-park-ab12';
  for (const [id, gh, name] of [[ownId, 'lee', '이디자'], [fakeId, 'park', '박디자']]) put8(L7, `escalations/${id}.yaml`, YAML.stringify({ escalation: 1, id, project: 'p8', what: 'distinct', label: '시안 3종 「셋 다 아니에요」', count: 2, limit: 1, work: 'x', by: { name, github: gh, teamdesk: `u_${gh}` }, at: '2026-12-01T12:00:00Z', status: 'open' }));
  G(L7, 'add', '--', 'escalations'); G(L7, 'commit', '-qm', `옛 넘김 기록\n\nPaxis-Submitter-GitHub: lee`); X('lee', L7, 'push');
  const s1 = X('lee', L7, 'submit', kit(path.join(W7, 'esc-after'), ['SCR-01'], { prompt: base7 }), '--dry-run');
  pullA7(); const t338 = SY(); feed(t338); const w338 = proj7(t338).work || {};
  const gone = ['escalationRecords', 'openEscalationsFor', 'escalationsOf'].filter((n) => n in SH7);
  okT('시험338 REV-build-7b F3(대상 없어짐 — 함께 걷음): 넘김 함수(escalationRecords·openEscalationsFor·escalationsOf) 없음 · 김운영 「아니에요」 두 번 → 실패 없이 무엇을 바꿀지 묻는 안내 · 저장소에 이디자 본인·박디자 이름의 열린 escalations/ 기록이 있어도 이디자 제출 통과 · 현황 work.escalations 없음',
    gone.length === 0 && k1.status === 0 && k2.status === 0 && j8.ask_change === true && s1.status === 0 && !('escalations' in w338),
    JSON.stringify({ gone, j8, w338esc: w338.escalations }) + [k2, s1].map(o).join('\n---\n').slice(-2000));

  // 시험339 F4 나.1: 서명 키가 등록됐는데 이 PC에 검증 도구가 없으면(PAXIS_SIGN_TOOLS=none) 받기는 그대로, 경고가 관문 상세(받아들임 기록)·인계 확인·개발 집기 출력·동기화 처리 결과에 남음
  { const ty = YAML.parse(ty70); for (const p of ty.people || []) { if (p.name === '김운영') p.signing_key = kimPub; if (p.name === '이디자') p.signing_key = leePub; } fs.writeFileSync(tyF7, YAML.stringify(ty)); }
  const NS = { PAXIS_SIGN_TOOLS: 'none' };
  const gj9 = (() => { try { return JSON.parse(XE('kim', A7, NS, 'gate', G7, '--json').stdout); } catch { return null; } })(); const lint9 = ((gj9 || {}).items || []).find((x) => x.item === 'lint') || {};
  const hk9 = sp7({ op: 'hck', dir: A7, id: H2b.id }, NS).v || {};
  put8(A7, 'queue/u_kim~tkdC.yaml', YAML.stringify(tqd('u_kim~tkdC', H2b))); G(A7, 'add', '-A'); G(A7, 'commit', '-qm', '개발 대기열 시험\n\nPaxis-Actor-GitHub: kim');
  const tk9 = XE('kim', A7, NS, 'queue', 'take', 'u_kim~tkdC');
  fs.rmSync(path.join(A7, 'queue', 'u_kim~tkdC.yaml'), { force: true }); G(A7, 'add', '-A'); G(A7, 'commit', '-qm', '개발 대기열 시험 정리\n\nPaxis-Actor-GitHub: kim'); X('kim', A7, 'push');
  pullL7(); const su9 = X('lee', L7, 'submit', kit(path.join(W7, 'sig-none'), ['SCR-01'], { prompt: base7 })); const SU9 = subOf(su9) || {};
  subPost7('u_lee', 'p8sig9', SU9, '2026-12-01T13:00:00Z'); const t339 = SYX(NS); const r339 = t339.res('u_lee', 'p8sig9') || {};
  fs.writeFileSync(tyF7, ty70);
  okT('시험339 REV-build-7b F4: 검증 도구 없음(서명 키 등록됨) → 관문 lint 상세에 「받아들임 기록 서명 — 서명 검증 도구」 · handoffChecksOk 결과 warn · 개발 대기열 집기 출력 「△ … 서명」 · 동기화 처리 결과(버전으로 이었습니다) 문구에 「△ … 서명 검증 도구」 — 받기는 그대로',
    lint9.result === 'pass' && /서명 검증 도구/.test(lint9.detail || '') && hk9.ok === true && /서명 검증 도구/.test(hk9.warn || '') && tk9.status === 0 && /△[^\n]*서명/.test(o(tk9))
    && su9.status === 0 && r339.status === 'recorded' && /△[^\n]*서명 검증 도구/.test(r339.note || ''),
    JSON.stringify({ lint9, hk9, r339 }) + o(tk9).slice(-800) + o(t339.r).slice(-800));
}

if (RUN9) {
  // ---------- 시험340~ 클베 수정(0.39.1) ----------
  // 시험340 클베 B2(2026-12-02 담당자 「클로드앱으로 처리할때 … 기존에 넣었던 조건들과 의견이 같이 나와야」): 이 프로젝트에서 앞서 받은 디자인 답을 시작 키트·시작 프롬프트 둘·design prior가 싣고, 지침은 「받은 답 먼저 확인 → 빈 질문만」
  const SH9 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const P9 = path.join(R, 'p9'); const w9 = (rel, s) => { const f = path.join(P9, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
  const qs9 = [{ id: 'S1-ref', kind: 'text', text: '참고하고 싶은 사이트' }, { id: 'S1-want', kind: 'text', text: '원하는 인상' }, { id: 'S1-brand', kind: 'text', text: '브랜드 자료' }, { id: 'S1-q1', kind: 'text', text: '첫 화면 사진 쓰기' }, { id: 'SK', kind: 'card', text: '세 출발점이 구별되나요?', options: [{ id: 'ok', label: '구별됨' }, { id: 'redo', label: '겹쳐요' }] }];
  w9('queue/u_a~j1.yaml', YAML.stringify({ id: 'u_a~j1', job: 'stage_design', pin: { plan: { version: 'stage_plan-v2' } }, answers_log: [
    { rev: 1, by: '심디렉터', at: '2026-11-30T06:00:00Z', values: { 'S1-ref': 'https://a.example/\n간격이 좋아', 'S1-want': '차분하게', 'S1-brand': '', 'S1-q1': '사진은 실제 현장' }, skipped: ['S1-brand'], questions: qs9 },
    { rev: 2, by: '심디렉터', at: '2026-11-30T07:00:00Z', values: { SK: 'ok' }, questions: qs9 }] }));
  w9('queue/u_a~j0.yaml', YAML.stringify({ id: 'u_a~j0', job: 'stage_design', pin: { plan: { version: 'stage_plan-v1' } }, answers_log: [{ by: '이디자', at: '2026-11-20T01:00:00Z', values: { 'S1-avoid': '알록달록', 'S1-want': '밝게(옛 답)', 'S1-q1': '브랜드 표기는 영문' }, questions: [{ id: 'S1-avoid', text: '피할 것' }, { id: 'S1-want', text: '원하는 인상' }, { id: 'S1-q1', text: '브랜드 표기' }] }] }));
  w9('queue/u_a~d1.yaml', YAML.stringify({ id: 'u_a~d1', job: 'stage_dev', pin: { plan: { version: 'stage_plan-v2' } }, answers_log: [{ by: '박개발', at: '2026-12-01T00:00:00Z', values: { 'S1-ref': '개발 작업의 답은 넣지 않음' } }] }));
  w9('versions/stage_design-v1/manifest.yaml', YAML.stringify({ id: 'stage_design-v1', kind: 'stage_design', n: 1, by: '박디자', created_at: '2026-12-01T02:00:00Z', based_on: { plan: { version: 'stage_plan-v2' } }, files: [{ path: 'design/s1-answers.yaml', stored: 's1.yaml' }] }));
  w9('versions/stage_design-v1/files/s1.yaml', YAML.stringify({ at: '2026-12-01T02:00:00Z', by: '박디자', values: { 'S1-check': '회사 소개를 먼저' }, questions: [{ id: 'S1-check', text: '해석 확인' }] }));
  const pa9 = SH9.priorAnswers(P9, 'stage_plan-v2'); const by9 = (id) => pa9.filter((x) => x.id === id);
  const want9 = by9('S1-want')[0] || {}; const avoid9 = by9('S1-avoid')[0] || {}; const chk9 = by9('S1-check')[0] || {}; const sk9 = by9('SK')[0] || {}; const q1s = by9('S1-q1');
  const kit9 = { plan: { version: 'stage_plan-v2', sha256: 'f'.repeat(64) }, summary: null, decide_first: SH9.APP_DECIDE_FIRST, refs_where: SH9.APP_REFS_WHERE, prior_answers: pa9 };
  const td9 = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  const blk9 = td9.slice(td9.indexOf('// ---- 앱 통로(make-together 4b) 시작'), td9.indexOf('// ---- 앱 통로 끝'));
  let K9 = null; try { K9 = new Function(`${blk9}; return { appStartPrompt, pcStartPrompt };`)(); } catch (e) { K9 = null; }
  let ap9 = '', pp9 = '', ap0 = ''; try { ap9 = K9.appStartPrompt('시험', kit9); pp9 = K9.pcStartPrompt('시험', 'p9', kit9); ap0 = K9.appStartPrompt('시험', { ...kit9, prior_answers: [] }); } catch (e) { ap9 = `ERR ${e && e.message}`; }
  const ord9 = ap9.indexOf('앞서 받은 답') > -1 && ap9.indexOf('앞서 받은 답') < ap9.indexOf('이 단계에서 먼저 정할 것') && pp9.indexOf('앞서 받은 답') > -1 && pp9.indexOf('앞서 받은 답') < pp9.indexOf('시작 명령');
  const cli9 = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'design', 'prior', '--json', '--project', P9], { encoding: 'utf8' });
  let cj9 = null; try { cj9 = JSON.parse(cli9.stdout); } catch { cj9 = null; }
  const nd9 = fs.readFileSync(path.join(LIB, 'skills', 'design', 'references', 'basic-new-design.md'), 'utf8'); const mn9 = fs.readFileSync(path.join(LIB, 'skills', 'design', 'references', 'mine.md'), 'utf8'); const en9 = fs.readFileSync(path.join(LIB, 'app-skill', 'entry.md'), 'utf8');
  const docs9 = /앞서 받은 답 먼저/.test(nd9) && /design prior/.test(nd9) && /답이 있는 질문은 다시 묻지 않는다/.test(nd9) && /겹치지 않는 새 번호/.test(nd9) && /values: \{ <질문 ID>/.test(nd9) && /design prior/.test(mn9) && /답이 없는 질문만/.test(mn9) && /앞서 받은 답/.test(en9) && /^version: 0\.(2\d|[3-9]\d)\.\d+$/m.test(fs.readFileSync(path.join(LIB, 'skills', 'design', 'SKILL.md'), 'utf8'));
  okT('시험340 클베 B2 앞서 받은 답: priorAnswers — S1 고정 ID는 가장 최근 답(S1-want 「차분하게」), 앞 기획 답은 older(S1-avoid), 제출 버전의 s1-answers.yaml(S1-check · 제출), 빈 답(S1-brand)·개발 작업 답은 없음, 뜻이 다른 S1-q1 둘은 따로, 카드 답은 선택지 이름(SK ok — 구별됨) · 시작 프롬프트 둘 다 「앞서 받은 답」을 먼저 정할 것·시작 명령보다 앞에(답 없으면 그 줄 없음) · design prior --json · 지침(basic-new-design·mine·앱 스킬 입구)과 design 0.19.1',
    want9.a === '차분하게' && !want9.older && avoid9.older === true && avoid9.plan === 'stage_plan-v1' && chk9.from === '제출' && chk9.by === '박디자' && !by9('S1-brand').length && !pa9.some((x) => /개발 작업/.test(x.a)) && q1s.length === 2 && /구별됨/.test(sk9.a || '')
    && ord9 && /S1-ref/.test(ap9) && /앞 기획\(stage_plan-v1\)/.test(ap9) && /다시 묻지 않/.test(ap9) && !/앞서 받은 답/.test(ap0)
    && cli9.status === 0 && cj9 && Array.isArray(cj9.answers) && cj9.answers.length === pa9.length && docs9,
    JSON.stringify({ pa9, docs9, ord9, cli: cli9.stderr && cli9.stderr.slice(-300) }).slice(0, 2400) + '\n' + ap9.slice(0, 1200));
  // 시험341 클베 B4(2026-12-02 담당자 「지금 수정을 하는 건지 다시 뭔가를 해야 하는 건지 알 수가 없어」·「퍼센트나 만들고 있다는 모션」·「시안 이미지를 레이어 팝업으로」): 「지금 할 일」 맨 위 상태 한 줄 — 작업 중(단계 막대 n/6·움직임·마지막 소식)·응답 없음(15분)·답을 기다림·요청 보냄·방금 끝남(버전 열기) + 작업 중 버튼 잠금 표시 · 시안 미리보기는 정해진 높이 칸·「크게 보기」 팝업
  { const blk = td9.slice(td9.indexOf('// ---- 단계 상태 한 줄'), td9.indexOf('// ---- 단계 상태 한 줄 끝'));
    const now = Date.now(); const iso = (minAgo) => new Date(now - minAgo * 60000).toISOString();
    const mk = (queue, posts = [], live = []) => new Function('QUEUE', 'POSTS', 'LIVE', `const esc = (s) => String(s ?? ''); const wbadge = (t) => '[' + t + ']'; const msOf = (s) => Date.parse(s || '') || 0;
      const agoNow = (s) => Math.round((Date.now() - msOf(s)) / 60000) + '분 전'; const elapsedText = (s) => '시작한 지 ' + Math.round((Date.now() - msOf(s)) / 60000) + '분';
      const T = { posts: POSTS }; const canWriteNow = () => false; const btn = (l) => '<button>' + l + '</button>'; const pcState = () => 'on'; const pcText = () => '담당자 PC 켜짐'; const wOf = () => ({ queue: QUEUE }); const liveJobsOf = () => LIVE; const resOf = () => null; const keyOfPost = (x) => x.id;
      const versionsOf = () => [{ id: 'stage_design-v2', line: 'C 사용자 장면' }]; const vNo = (id) => 'v' + String(id).split('-v')[1];
      const JOB_LABEL = { stage_design: '디자인 시안', stage_design_revise: '디자인 다시 만들기' }; const STEP_LABEL = { interpreting: '해석·질문', researching: '참고 조사', drafting: '시안 만들기', linting: '결함 검사', critiquing: '비평·수정', submitting: '올리기' }; const STEP_EST = { drafting: '30~45분' };
      ${blk}; return { html: stageStatusHtml({ key: 'p' }, 'stage_design'), st: stageStatus({ key: 'p' }, 'stage_design') };`)(queue, posts, live);
    let R = {}; try {
      R.run = mk([{ id: 'q1', job: 'stage_design', stage: 'stage_design', status: 'running', step: 'drafting', started_at: iso(12), progress: { at: iso(2), note: '시안 C 첫 화면 만드는 중' } }]);
      R.stale = mk([{ id: 'q1', job: 'stage_design', stage: 'stage_design', status: 'running', step: 'drafting', progress: { at: iso(40), note: 'x' } }]);
      R.ask = mk([{ id: 'q1', job: 'stage_design', stage: 'stage_design', status: 'waiting_answer', step: 'drafting', progress: { at: iso(3) } }]);
      R.sent = mk([], [{ id: 'k9', kind: 'make-request', project: 'p', job: 'stage_design_revise', createdAt: iso(1) }]);
      R.done = mk([{ id: 'q1', job: 'stage_design', stage: 'stage_design', status: 'done', version: 'stage_design-v2', progress: { at: iso(30), note: '만들었습니다' } }]);
      R.old = mk([{ id: 'q1', job: 'stage_design', stage: 'stage_design', status: 'done', version: 'stage_design-v2', progress: { at: iso(60 * 30) } }]);
      R.liveOver = mk([{ id: 'q1', job: 'stage_design', stage: 'stage_design', status: 'queued', step: null, progress: { at: iso(5) } }], [], [{ project: 'p', id: 'q1', status: 'running', step: 'critiquing', progress_at: iso(1), note: '비평 2회차' }]);
    } catch (e) { R.err = String(e && e.message); }
    const h = (k) => (R[k] && R[k].html) || '';
    const lockSrc = blk.slice(blk.indexOf('function lockStageBusy'));
    okT('시험341 클베 B4 단계 상태 한 줄: 작업 중 — 「만드는 중 — 시안 만들기 (3/6 단계)」·단계 막대(지난 2개 is-done·지금 is-now is-live)·움직이는 점·시작한 지·보통 30~45분·마지막 소식+메모·잠금 안내 · 15분 넘게 소식 없음 → 「응답 없음」·움직임 없음 · 답을 기다림 · 요청 보냄(대기열 전) · 방금 끝남 → 「C 사용자 장면 v2를 올렸습니다」·v2 열기·잠금 표시 없음 · 24시간 지난 끝남은 표시 안 함 · 감시 실시간(live)이 대기열보다 앞섬(비평·수정 5/6) · 잠금 대상(맡기기·정하기·새 방향·만들기) · 시안 미리보기 정해진 높이 칸·크게 보기 · 비교 화면 「고친 버전·첫 버전」',
      !R.err && /만드는 중입니다 — 시안 만들기 \(3\/6 단계\)/.test(h('run')) && (h('run').match(/is-done/g) || []).length === 2 && /is-now is-live/.test(h('run')) && /wk-live-dot/.test(h('run')) && /시작한 지 12분/.test(h('run')) && /보통 30~45분/.test(h('run')) && /시안 C 첫 화면 만드는 중/.test(h('run')) && /data-stagebusy/.test(h('run'))
      && /응답 없음/.test(h('stale')) && !/is-live/.test(h('stale')) && !/wk-live-dot/.test(h('stale'))
      && /답해 주십시오/.test(h('ask')) && /data-stagebusy/.test(h('ask'))
      && /요청을 보냈습니다/.test(h('sent')) && /data-stagebusy/.test(h('sent'))
      && /C 사용자 장면 v2을\(를\) 올렸습니다/.test(h('done')) && /v2 열기/.test(h('done')) && !/data-stagebusy/.test(h('done')) && h('old') === ''
      && /비평·수정 \(5\/6 단계\)/.test(h('liveOver'))
      && ['[data-wkregen]', '[data-wkdsbase]', '[data-wkredo]', '[data-wkmake]', '[data-wkqueue]', '[data-wkteam]'].every((s) => lockSrc.includes(s)) && /lockStageBusy\(\$\('desk-main'\)\)/.test(td9)
      && /<ul class="wk-shots"/.test(td9) && /data-wvopen=/.test(td9) && /data-wvw="mo"/.test(td9) && /MO 보기/.test(td9) && /\.wk-stage > aside > \.wk-confirm \{ max-height/.test(td9) && !/\.wk-stage > aside \{[^}]*overflow/.test(td9) && /'고친 버전' : '첫 버전'/.test(td9),
      JSON.stringify({ err: R.err, run: h('run').slice(0, 600), stale: h('stale').slice(0, 200), done: h('done').slice(0, 300), live: h('liveOver').slice(0, 200) })); }
}

if (RUN10) {
  // ---------- 시험350~358 회차(2026-12-02 — 설계 C:/P.AXIS/docs/paxis-flow-first-delivery.md 2차 · Codex REV-flow-first-delivery F1·F2·F4·F5·F6) ----------
  //  1차 = 기획 → 메인(+고른 서브) → 디자인 확정 → 개발 → 개발 확정 → 서지 게시. 고객 컨펌 단계 없음. 2차부터 「N차 작업 시작」(수정 사항 원문 + 추가 화면).
  //  자기 프로젝트 p10(기획 화면 7개)·p10b(화면 2개 — 메인만 1차) — 다른 장 상태 없이 혼자 돎(node tools/test.mjs make-together --only 350)
  const rY10 = (f) => { try { return YAML.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const sync10 = path.join(R, 'pcA', 'sync10.yaml'); fs.writeFileSync(sync10, YAML.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: '.', share: ['p10', 'p10b'], prune: false }));
  let t10 = 0; const at10 = () => new Date(Date.parse('2026-12-02T01:00:00Z') + (++t10) * 60000).toISOString();
  const P10 = (acc, uuid, kind, extra) => putPost(acc, { uuid, kind, text: kind, createdAt: at10(), ...extra });
  const mkP = (id, scrs) => { const bare10 = path.join(R, `${id}.git`); fs.mkdirSync(bare10, { recursive: true }); G(bare10, 'init', '-q', '--bare', '-b', 'main'); const D = path.join(R, 'pcA', id);
    X(null, R, 'new', D, '--id', id, '--name', `회차 ${id}`, '--client', '가상'); X('kim', D, 'repo', 'create', '--remote-url', bare10); G(D, 'config', 'user.name', '김운영'); G(D, 'config', 'user.email', 'kim@example.com');
    { const ty = YAML.parse(fs.readFileSync(path.join(TD, 'team.yaml'), 'utf8')); ty.projects = [...(ty.projects || []).filter((p) => p && p.id !== id), { id, repo: `work/${id}`, confirmers: { stage_dev: ['김운영'] } }]; fs.writeFileSync(path.join(TD, 'team.yaml'), YAML.stringify(ty)); }
    fs.mkdirSync(path.join(D, 'work'), { recursive: true }); fs.writeFileSync(path.join(D, 'work', 'plan.json'), JSON.stringify({ summary: '회차 기획', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: scrs.map((s, i) => ({ id: s, name: i ? `서브 ${i}` : '메인' })) }));
    const c1 = X('kim', D, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); const c2 = X('kim', D, 'version', 'confirm', 'stage_plan-v1', '--by', '김운영');
    G(D, 'add', '-A'); G(D, 'commit', '-qm', '기획 확정\n\nPaxis-Actor-GitHub: kim'); X('kim', D, 'push'); return { D, bare: bare10, PV: man(D, 'stage_plan-v1') || {}, ok: c1.status === 0 && c2.status === 0 }; };
  let wv10 = 0;
  const mkV = (D, PV, screens, { from = null, keep = [], bundle = null, base = null } = {}) => { const w = path.join(D, 'work', `dv${++wv10}`); const mode = bundle ? 'post' : 'pre';
    kit(w, screens, { gate: true, mode, prompt: { based_on: { plan: { version: 'stage_plan-v1', sha256: PV.sha256 }, bundle: null, from: null } } });
    if (from) { for (const s of keep) fs.copyFileSync(path.join(from, `${s}.html`), path.join(w, `${s}.html`)); redo(w, { mode }); }
    const r = X('kim', D, 'version', 'cut', '--kind', 'stage_design', '--files', filesOf(D, path.relative(D, w).split(path.sep).join('/')), '--upstream', `stage_plan-v1@${PV.sha256}`, ...(bundle ? ['--bundle', bundle] : []), ...(base ? ['--base', base] : []));
    return { id: lastLine(r), w, r }; };
  const bsrc = (D) => { const src = path.join(D, 'work', 'bsrc'); fs.mkdirSync(path.join(src, 'tokens'), { recursive: true }); fs.mkdirSync(path.join(src, 'drawings'), { recursive: true });
    fs.writeFileSync(path.join(src, 'tokens', 'color.tokens.json'), JSON.stringify({ color: { $type: 'color', primary: { $value: '#13294b' } } })); fs.writeFileSync(path.join(src, 'tokens.css'), ':root{--color-primary:#13294b}');
    fs.writeFileSync(path.join(src, 'styleguide.html'), '<p>가이드</p>'); fs.writeFileSync(path.join(src, 'DESIGN.md'), '# 디자인'); fs.writeFileSync(path.join(src, 'drawings', 'button.html'), '<svg></svg>');
    fs.writeFileSync(path.join(src, 'components.yaml'), YAML.stringify({ components: [{ id: 'CMP-001', name: '버튼', usage: ['주 행동'], why: '한 화면의 주 행동', not_for: ['보조 링크'], stress: '긴 문구는 두 줄까지' }] })); return 'work/bsrc'; };
  const setBase = (D, proj, vid, uuid) => { P10('u_kim', uuid, 'design-base', { project: proj, version: vid }); const s = SY(); feed(s); const r = s.res('u_kim', uuid); const bm = X('kim', D, 'design', 'bundle', 'make', '--base', vid, '--from', bsrc(D), '--request', `u_kim~${uuid}`); const bid = lastLine(bm); const qd = X('kim', D, 'queue', 'done', `u_kim~${uuid}`); return { r, bid, ok: bm.status === 0 && qd.status === 0 && /^B-\d{3}$/.test(bid || ''), out: o(bm) + o(qd) }; };
  const SP10 = path.join(R, 'sp10.mjs');
  fs.writeFileSync(SP10, `import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [lib, argF] = process.argv.slice(2); const a = JSON.parse(fs.readFileSync(argF, 'utf8'));
const S = await import(pathToFileURL(lib + '/tools/lib/shared.mjs').href); const C = await import(pathToFileURL(lib + '/tools/lib/core.mjs').href);
if (a.op === 'na') console.log('@@' + JSON.stringify(S.nextAllowed(a.dir, a.screen || null, a.purpose || null, { base: a.base || null })));
if (a.op === 'conf') console.log('@@' + JSON.stringify({ design: C.currentConfirmed(a.dir, 'stage_design'), dev: C.currentConfirmed(a.dir, 'stage_dev'), ho: C.listHandoffs(a.dir).map((h) => ({ id: h.id, round: h.round, scope: h.scope, prev: h.prev_handoff ? h.prev_handoff.id : null, sha: h.sha256 })) }));
if (a.op === 'sum') console.log('@@' + JSON.stringify(S.twoConfirmSummary(a.dir)));
if (a.op === 'rs') console.log('@@' + JSON.stringify(S.roundState(a.dir)));
if (a.op === 'rd') console.log('@@' + JSON.stringify(S.readRounds(a.dir)));
if (a.op === 'cr') console.log('@@' + JSON.stringify(S.currentRound(a.dir)));
if (a.op === 'hog') console.log('@@' + JSON.stringify(C.listHandoffs(a.dir).map((h) => ({ id: h.id, round: h.round, purpose: h.purpose || null, geo: h.geo === true }))));
`);
  let sp10N = 0; const sp10 = (arg) => { const f = path.join(R, `sp10-${++sp10N}.json`); fs.writeFileSync(f, JSON.stringify(arg)); const r = spawnSync(process.execPath, [SP10, LIB, f], { encoding: 'utf8', timeout: 120000, env: { ...process.env, PAXIS_TEAM_DIR: TD, PAXIS_GH_DRY: '1', PAXIS_ACTOR_GITHUB: arg.actor || 'kim' } }); const line = String(r.stdout || '').split('\n').find((x) => x.startsWith('@@')); let v = null; try { v = line ? JSON.parse(line.slice(2)) : null; } catch { v = null; } return v === null ? { _err: o(r).slice(-800) } : v; };
  const qOf10 = (D, id) => rY10(path.join(D, 'queue', `${String(id).replace(/[^A-Za-z0-9_~-]/g, '_')}.yaml`));
  const take10 = (D, id) => X('kim', D, 'queue', 'take', id);
  const done10 = (D, id, v) => X('kim', D, 'queue', 'done', id, '--version', v);
  const ql10 = () => { try { return JSON.parse(X('kim', R, 'queue', 'list', '--config', sync10, '--json').stdout); } catch { return []; } };
  // 개발본: 화면 HTML + 묶음 뿌리 dev/checks.json(지금 인계 기준) → 자르고 확정
  let dv10 = 0; const devCut = (D, screens, H) => { const dd = `dev${++dv10}`; const w = path.join(D, 'work', dd); fs.mkdirSync(path.join(w, 'dev'), { recursive: true });
    for (const s of screens) fs.writeFileSync(path.join(w, `${s}.html`), `<!doctype html><html lang="ko"><body><h1 data-part="t">${s}</h1><a href="SCR-09.html" aria-disabled="true">준비 중</a></body></html>`);
    fs.writeFileSync(path.join(w, 'dev', 'checks.json'), JSON.stringify({ manifest: { id: H.id, sha256: H.sha }, fidelity: { result: 'pass' }, tokens: { result: 'pass' }, lint: { result: 'pass' }, a11y: { result: 'pass' }, motion_tech: 'none', unresolved: [] }));
    const r = X('kim', D, 'version', 'cut', '--kind', 'stage_dev', '--files', [...screens.map((s) => `work/${dd}/${s}.html`), `work/${dd}/dev/checks.json`].join(',')); const id = lastLine(r); const c = X('kim', D, 'version', 'confirm', id, '--by', '김운영'); return { id, r, c }; };
  const DEP = (D, ...a) => { process.env.PAXIS_DEPLOY_DRY = '1'; try { return X('kim', D, 'deploy', ...a); } finally { delete process.env.PAXIS_DEPLOY_DRY; } };
  const td10 = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');

  // ===== p10b: 메인만으로 1차 · 기준 시안 자체 확정(F2) · 없어진 단계 글 보류 · 1차 범위 밖 화면 막힘 =====
  const B0 = mkP('p10b', ['SCR-01', 'SCR-02']); const Db = B0.D;
  const vb0 = mkV(Db, B0.PV, ['SCR-01']); const bb = setBase(Db, 'p10b', vb0.id, 'p10bdb');
  const sum0 = sp10({ op: 'sum', dir: Db }); const naOut = sp10({ op: 'na', dir: Db, screen: 'SCR-02', purpose: 'proposal', base: vb0.id });
  P10('u_kim', 'p10bp1', 'proposal-confirm', { project: 'p10b', version: vb0.id }); P10('u_kim', 'p10bok', 'client-ok', { project: 'p10b', proposal: 'P-001' });
  P10('u_lee', 'p10bbn', 'batch-next', { project: 'p10b', base: vb0.id });
  const sb1 = SY(); feed(sb1); const rbp1 = sb1.res('u_kim', 'p10bp1') || {}; const rbok = sb1.res('u_kim', 'p10bok') || {}; const rbbn = sb1.res('u_lee', 'p10bbn') || {};
  const fcBase = X('kim', Db, 'version', 'confirm', vb0.id, '--by', '김운영'); const cfb = sp10({ op: 'conf', dir: Db }); const sumb1 = sp10({ op: 'sum', dir: Db });
  okT('시험350 메인만으로 1차: 현황 「1차: 메인 ✓ · 서브 없음(선택) → 디자인 확정 → 개발 → 서지 게시」(범위 SCR-01·단계 confirm) · 1차 범위 밖 SCR-02는 막힘 · 예전 제안 확정·고객 컨펌 글은 「없어진 단계」로 보류(기록 없음) · 1차에 「추가 화면 모두 만들기」 보류 · 기준 시안 자체를 디자인 확정(F2) → 인계 H-001(round 1·scope [SCR-01]·앞 인계 없음)·단계 dev',
    B0.ok && bb.ok && sum0 && sum0.stage === 'confirm' && /^1차: 메인 ✓ · 서브 없음\(선택\) → 디자인 확정 → 개발 → 서지 게시$/.test(sum0.line || '') && JSON.stringify(sum0.scope) === '["SCR-01"]'
    && naOut.ok === false && /1차 범위가 아닙니다/.test(naOut.why || '') && rbp1.status === 'held' && /없어졌습니다/.test(rbp1.note || '') && rbok.status === 'held' && !fs.existsSync(path.join(Db, 'proposals', 'P-001.yaml')) && rbbn.status === 'held' && /2차 작업 시작/.test(rbbn.note || '')
    && fcBase.status === 0 && cfb.design && cfb.design.version === vb0.id && cfb.ho.length === 1 && cfb.ho[0].round === 1 && JSON.stringify(cfb.ho[0].scope) === '["SCR-01"]' && cfb.ho[0].prev === null && sumb1 && sumb1.stage === 'dev' && /디자인 확정 ✓/.test(sumb1.line || ''),
    JSON.stringify({ bb: bb.out.slice(-300), sum0, naOut, rbp1, rbok, rbbn, cfb, sumb1: sumb1 && [sumb1.stage, sumb1.line] }).slice(0, 2600) + o(fcBase).slice(-500));

  // ===== p10: 기획 화면 7개(SCR-01 메인) =====
  const P0 = mkP('p10', ['SCR-01', 'SCR-02', 'SCR-03', 'SCR-04', 'SCR-05', 'SCR-06', 'SCR-07']); const D = P0.D; const PV10 = P0.PV;
  const v1 = mkV(D, PV10, ['SCR-01']); const b10 = setBase(D, 'p10', v1.id, 'p10db'); const BID10 = b10.bid;
  // 시험351 1차 서브는 팀원 누구나 고름 · 1차 범위 밖은 접수·queue take·queue list가 같은 판정으로 막음 · 서브 결과 검사
  P10('u_lee', 'p10s1', 'proposal-subs', { project: 'p10', op: 'add', screen: 'SCR-02' });
  const pd1 = (() => { try { return JSON.parse(lastLine(X('kim', R, 'desk', 'pending', '--pulled', pulled, '--config', sync10, '--json'))); } catch { return {}; } })();
  const s1 = SY(); feed(s1); const rs1 = s1.res('u_lee', 'p10s1') || {};
  P10('u_lee', 'p10n2', 'make-request', { project: 'p10', job: 'stage_design_next', base: v1.id, purpose: 'proposal', target_screen: 'SCR-02' });
  P10('u_lee', 'p10r3', 'make-request', { project: 'p10', job: 'stage_design_next', base: v1.id, purpose: 'rest', target_screen: 'SCR-03' });
  P10('u_lee', 'p10x5', 'make-request', { project: 'p10', job: 'stage_design_next', base: v1.id, purpose: 'proposal', target_screen: 'SCR-05' });
  const s2 = SY(); feed(s2); const qn2 = qOf10(D, 'u_lee~p10n2') || {}; const qr3 = qOf10(D, 'u_lee~p10r3') || {}; const qx5 = qOf10(D, 'u_lee~p10x5') || {};
  fs.writeFileSync(path.join(D, 'queue', 'u_kim~craft.yaml'), YAML.stringify({ id: 'u_kim~craft', job: 'stage_design_next', stage: 'stage_design', purpose: 'rest', target_screen: 'SCR-06', base: v1.id, pin: { plan: { version: 'stage_plan-v1', sha256: PV10.sha256 }, base: v1.id, bundle: null }, status: 'queued', at: at10() }));
  G(D, 'add', '-A'); G(D, 'commit', '-qm', '직접 넣은 대기열\n\nPaxis-Actor-GitHub: kim'); X('kim', D, 'push');
  const ql = ql10(); const qlC = ql.find((q) => q.id === 'u_kim~craft') || {}; const qlN = ql.find((q) => q.id === 'u_lee~p10n2') || {};
  const tkC = take10(D, 'u_kim~craft'); const qC = qOf10(D, 'u_kim~craft') || {};
  const tkN2 = take10(D, 'u_lee~p10n2');
  const v2bad = mkV(D, PV10, ['SCR-01', 'SCR-02'], { bundle: BID10, base: v1.id }); const dnBad = done10(D, 'u_lee~p10n2', v2bad.id);
  const v2 = mkV(D, PV10, ['SCR-01', 'SCR-02'], { from: v1.w, keep: ['SCR-01'], bundle: BID10, base: v1.id }); const dnN2 = done10(D, 'u_lee~p10n2', v2.id);
  const sum1 = sp10({ op: 'sum', dir: D });
  okT('시험351 1차 서브: 팀원(이디자)이 서브 SCR-02를 고름(확정 권한 없이 기록) · desk pending 작업 글 · 접수 — 서브 SCR-02 queued·SCR-03(rest)·서브 아닌 SCR-05 held(1차 범위 아님) · 직접 넣은 범위 밖 항목은 queue list takeable 아님·queue take 보류 · 서브 결과 검사(앞 화면 SCR-01이 바뀐 버전은 queue done 거부) · 현황 「1차: 메인 ✓ · 서브 1/1 → …」·단계 confirm',
    P0.ok && b10.ok && rs1.status === 'recorded' && (pd1.kinds || []).includes('proposal-subs') && qn2.status === 'queued' && qn2.purpose === 'proposal' && qr3.status === 'held' && /1차 범위가 아닙니다/.test(qr3.reason || '') && qx5.status === 'held' && /1차 범위가 아닙니다/.test(qx5.reason || '')
    && qlC.takeable === false && qlN.takeable === true && tkC.status !== 0 && qC.status === 'held' && tkN2.status === 0 && dnBad.status !== 0 && /앞 화면 SCR-01이\(가\) 바뀌었습니다/.test(o(dnBad)) && dnN2.status === 0
    && sum1 && sum1.stage === 'confirm' && /^1차: 메인 ✓ · 서브 1\/1 → 디자인 확정 → 개발 → 서지 게시$/.test(sum1.line || ''),
    JSON.stringify({ rs1, pd1, qn2: qn2.status, qr3: [qr3.status, qr3.reason], qx5: [qx5.status, qx5.reason], qlC, qC: [qC.status, qC.reason], line: sum1 && sum1.line }).slice(0, 2400) + o(dnBad).slice(-400) + o(dnN2).slice(-300));

  // 시험352 1차 디자인 확정 → 개발 확정 → 서지 게시(계획 저장·계획 없이 게시 거부·같은 내용 다시 게시 거부 — F4·F5) · 회차 시작은 서지 게시 뒤에만
  P10('u_lee', 'p10rsE', 'round-start', { project: 'p10', text: '너무 이름', screens: ['SCR-03'], n: 2 }); const s3 = SY(); feed(s3); const rrsE = s3.res('u_lee', 'p10rsE') || {};
  const fcV2 = X('kim', D, 'version', 'confirm', v2.id, '--by', '김운영'); const cf1 = sp10({ op: 'conf', dir: D }); const H1 = (cf1.ho || [])[0] || {};
  const dv1 = devCut(D, ['SCR-01', 'SCR-02'], H1); const rsA = sp10({ op: 'rs', dir: D }); const sumA = sp10({ op: 'sum', dir: D });
  const pubNoPlan = DEP(D, 'publish', '--stage-version', dv1.id, '--yes', '--public-ok', '--by', '김운영');
  const plan1 = DEP(D, 'plan', '--stage-version', dv1.id); const pf1 = rY10(path.join(D, 'deploys', 'plans', 'p10-dev-v1.surge.sh.yaml')) || {}; const pl1 = [].concat(pf1.plan || [])[0] || {};
  const pub1 = DEP(D, 'publish', '--stage-version', dv1.id, '--yes', '--public-ok', '--by', '김운영'); const dep1 = ((rY10(path.join(D, 'deployments.yaml')) || {}).deployments || []).slice(-1)[0] || {};
  const planDup = DEP(D, 'plan', '--stage-version', dv1.id); const rsB = sp10({ op: 'rs', dir: D }); const sumB = sp10({ op: 'sum', dir: D });
  G(D, 'add', '-A'); G(D, 'commit', '-qm', '서지 게시 기록\n\nPaxis-Actor-GitHub: kim'); X('kim', D, 'push');
  okT('시험352 1차 확정 → 개발 → 서지: 서지 게시 전 「2차 작업 시작」 보류 · 디자인 확정 → 인계 H-001(round 1·scope SCR-01·02) · 개발 확정 → 단계 deploy(서지 전) · 계획 없이 게시 거부(F4) · 계획(deploys/plans — 지문·회차·인계) → 게시(dry-run, p10-dev-v1.surge.sh, stage_version) → 단계 done·다음 회차 가능 · 같은 개발본·같은 내용 다시 게시는 계획에서 거부(F5)',
    rrsE.status === 'held' && /서지 게시까지 마친 뒤/.test(rrsE.note || '') && fcV2.status === 0 && H1.id === 'H-001' && H1.round === 1 && JSON.stringify(H1.scope) === '["SCR-01","SCR-02"]'
    && dv1.c.status === 0 && rsA.dev === true && rsA.deploy === null && rsA.can_next === false && sumA && sumA.stage === 'deploy'
    && pubNoPlan.status !== 0 && /게시 계획이 없습니다/.test(o(pubNoPlan)) && plan1.status === 0 && pl1.stage_version === dv1.id && pl1.round === 1 && pl1.handoff && pl1.handoff.id === 'H-001'
    && pub1.status === 0 && dep1.status === 'dry-run' && dep1.stage_version === dv1.id && /p10-dev-v1\.surge\.sh/.test(dep1.url || dep1.domain || '') && rsB.can_next === true && rsB.deploy && sumB && sumB.stage === 'done'
    && planDup.status !== 0 && /이미 .*게시했습니다|이미 게시한 주소/.test(o(planDup)),
    JSON.stringify({ rrsE, H1, dv1: [dv1.id, o(dv1.c).slice(-300)], rsA, pl1, dep1, rsB, sumB: sumB && sumB.stage }).slice(0, 2600) + o(pubNoPlan).slice(-300) + o(pub1).slice(-400) + o(planDup).slice(-300));

  // 시험353 「2차 작업 시작」(팀원 누구나): 수정 사항 원문 + 추가 화면(기획에 없거나 이미 있는 화면은 뺌) · 같은 요청은 한 번 · 2차 범위 판정 · 2차에는 서브 고르기 막힘
  const NOTE10 = '메인 배너 문구를 「안심」 중심으로\n서브 사진 톤 밝게';
  // 2차 목적: 전체 사이트 구축(GEO 기본 적용 — 시험381)
  P10('u_lee', 'p10rs2', 'round-start', { project: 'p10', text: NOTE10, screens: ['SCR-03', 'SCR-06', 'SCR-02', 'SCR-99'], n: 2, purpose: 'site' }); const s4 = SY(); feed(s4); const rrs2 = s4.res('u_lee', 'p10rs2') || {};
  const s5 = SY(); feed(s5); const rds = sp10({ op: 'rd', dir: D }); const R2 = (Array.isArray(rds) ? rds : [])[0] || {};
  const na3 = sp10({ op: 'na', dir: D, screen: 'SCR-03', purpose: 'rest', base: v2.id }); const na4 = sp10({ op: 'na', dir: D, screen: 'SCR-04', purpose: 'rest', base: v2.id });
  P10('u_lee', 'p10s4', 'proposal-subs', { project: 'p10', op: 'add', screen: 'SCR-04' }); const s6 = SY(); feed(s6); const rs4 = s6.res('u_lee', 'p10s4') || {};
  const sum2 = sp10({ op: 'sum', dir: D }); const pst = X('kim', D, 'proposal', 'status', '--project', D);
  okT('시험353 2차 작업 시작: 팀원 글 → 기록(2차) · rounds.yaml — 원문 그대로·추가 SCR-03·06(이미 있는 SCR-02·기획에 없는 SCR-99 뺌)·base SCR-01·02·from(H-001·개발본·DEP) · 다시 동기화해도 회차 하나 · 2차 범위 SCR-03 허용·SCR-04 막힘 · 2차에는 서브 고르기 보류 · 현황 「2차: 수정 사항 · 추가 화면 0/2 → …」·단계 make·proposal status에 추가 화면',
    rrs2.status === 'recorded' && /2차 작업을 시작했습니다/.test(rrs2.note || '') && Array.isArray(rds) && rds.length === 1 && R2.n === 2 && R2.notes === NOTE10 && JSON.stringify(R2.add) === '["SCR-03","SCR-06"]' && JSON.stringify(R2.base) === '["SCR-01","SCR-02"]'
    && R2.from && R2.from.handoff && R2.from.handoff.id === 'H-001' && R2.from.dev === dv1.id && /^DEP-/.test(R2.from.deploy || '') && na3.ok === true && na3.purpose === 'rest' && na4.ok === false && /2차에 추가하기로 한 화면이 아닙니다/.test(na4.why || '')
    && rs4.status === 'held' && /2차부터는 서브/.test(rs4.note || '') && sum2 && sum2.stage === 'make' && /^2차: 수정 사항 · 추가 화면 0\/2 → 디자인 확정 → 개발 → 서지 게시$/.test(sum2.line || '') && JSON.stringify(sum2.scope) === '["SCR-01","SCR-02","SCR-03","SCR-06"]'
    && pst.status === 0 && /2차 추가 화면 SCR-03, SCR-06/.test(o(pst)),
    JSON.stringify({ rrs2, rds, na3, na4, rs4, sum2: sum2 && [sum2.stage, sum2.line, sum2.scope] }).slice(0, 2600) + o(pst).slice(-500));

  // 시험354 추가 화면 일괄: batch-next(팀원) → 하위 SCR-03·06(결정적 키·after 사슬) · 반복 동기화·지운 하위만 다시 · 첫 하위만 takeable · 첫 하위 실패 → 뒤는 이유와 함께 held · 팀원의 「이어서 만들기」 → 다시 queued(기반 = 마지막 성공 결과)
  const BK = 'u_lee~p10bn'; P10('u_lee', 'p10bn', 'batch-next', { project: 'p10', base: v2.id }); const s7 = SY(); feed(s7); const rbn = s7.res('u_lee', 'p10bn') || {};
  const kids = () => fs.readdirSync(path.join(D, 'queue')).filter((f) => f.startsWith(`${BK}~`)).sort();
  const k1 = kids(); const s8 = SY(); feed(s8); const k2 = kids(); fs.rmSync(path.join(D, 'queue', `${BK}~SCR-06.yaml`)); const s9 = SY(); feed(s9); const k3 = kids();
  const c03 = `${BK}~SCR-03`; const c06 = `${BK}~SCR-06`;
  const ql2 = ql10(); const l03 = ql2.find((q) => q.id === c03) || {}; const l06 = ql2.find((q) => q.id === c06) || {};
  const tk03 = take10(D, c03); const fl03 = X('kim', D, 'queue', 'fail', c03, '--reason', '시험 실패'); const s10 = SY(); feed(s10); const q06 = qOf10(D, c06) || {};
  P10('u_lee', 'p10rsm1', 'batch-resume', { project: 'p10', batch: BK }); const s11 = SY(); feed(s11); const rrm1 = s11.res('u_lee', 'p10rsm1') || {};
  const q03r = qOf10(D, c03) || {}; const q06r = qOf10(D, c06) || {};
  okT('시험354 추가 화면 일괄(2차): batch-next(팀원) → 하위 SCR-03·06 · 반복 동기화에 그대로 2개 · 하나를 지워도 빠진 것만 다시 · 첫 하위만 takeable(둘째는 앞 화면 기다림) · 첫 하위 실패 → 둘째 held(실패되어 멈췄습니다) · 팀원(이디자)의 「이어서 만들기」 기록 → 다시 queued(첫 하위 기반 = v2, 둘째 after 사슬)',
    rbn.status === 'received' && /추가 화면 0\/2/.test(rbn.note || '') && k1.length === 2 && k2.join() === k1.join() && k3.join() === k1.join()
    && l03.takeable === true && l06.takeable === false && /앞 화면\(SCR-03\)/.test(l06.wait || '') && tk03.status === 0 && fl03.status === 0 && q06.status === 'held' && /실패되어 멈췄습니다/.test(q06.reason || '')
    && rrm1.status === 'recorded' && q03r.status === 'queued' && q03r.pin && q03r.pin.base === v2.id && q06r.status === 'queued' && q06r.after === c03,
    JSON.stringify({ rbn, k1, k2, k3, l03, l06, q06: [q06.status, q06.reason], rrm1, q03r: [q03r.status, q03r.pin && q03r.pin.base], q06r: [q06r.status, q06r.after] }).slice(0, 2400) + o(tk03).slice(-300));

  // 시험355 멈추고 반영(팀원) → 의견 반영 버전으로 이어서 → 일괄 끝 → 2차 범위가 빠진 버전은 확정 거부 · 다 든 버전 확정 → 인계 H-002(round 2·scope 4·앞 인계 H-001 — F6)
  const tk03b = take10(D, c03); const v3 = mkV(D, PV10, ['SCR-01', 'SCR-02', 'SCR-03'], { from: v2.w, keep: ['SCR-01', 'SCR-02'], bundle: BID10, base: v2.id }); const dn03 = done10(D, c03, v3.id);
  P10('u_lee', 'p10pz', 'batch-pause', { project: 'p10', batch: BK, note: '사진 톤 먼저' }); const s12 = SY(); feed(s12); const rpz = s12.res('u_lee', 'p10pz') || {};
  const l06p = ql10().find((q) => q.id === c06) || {};
  const v3b = mkV(D, PV10, ['SCR-01', 'SCR-02', 'SCR-03'], { from: v3.w, keep: ['SCR-01', 'SCR-02', 'SCR-03'], bundle: BID10, base: v3.id }); // 수정 사항을 반영한 버전(사람이 채택)
  P10('u_lee', 'p10rsm2', 'batch-resume', { project: 'p10', batch: BK, base: v3b.id }); const s13 = SY(); feed(s13); const rrm2 = s13.res('u_lee', 'p10rsm2') || {}; const q06b = qOf10(D, c06) || {};
  const tk06 = take10(D, c06); const v4 = mkV(D, PV10, ['SCR-01', 'SCR-02', 'SCR-03', 'SCR-06'], { from: v3b.w, keep: ['SCR-01', 'SCR-02', 'SCR-03'], bundle: BID10, base: v3b.id }); const dn06 = done10(D, c06, v4.id);
  const s14 = SY(); feed(s14); const rbn3 = s14.res('u_lee', 'p10bn') || {};
  const fcV3 = X('kim', D, 'version', 'confirm', v3b.id, '--by', '김운영'); const fcV4 = X('kim', D, 'version', 'confirm', v4.id, '--by', '김운영'); const cf2 = sp10({ op: 'conf', dir: D }); const H2 = (cf2.ho || []).find((h) => h.id === 'H-002') || {}; const sum3 = sp10({ op: 'sum', dir: D });
  okT('시험355 멈추고 반영(팀원 — 기록) → 둘째 하위 기다림(멈추고 반영) → 의견 반영 버전으로 「이어서 만들기」(기반 = 그 버전·after 없음) → 일괄 끝(모두 만들었습니다) · SCR-06이 없는 버전 확정 거부 · 2차 범위가 다 든 버전 확정 → H-002(round 2·scope SCR-01·02·03·06·prev H-001) · 현황 단계 dev',
    tk03b.status === 0 && dn03.status === 0 && rpz.status === 'recorded' && l06p.takeable === false && /멈추고 반영/.test(l06p.wait || '') && rrm2.status === 'recorded' && q06b.status === 'queued' && q06b.pin && q06b.pin.base === v3b.id && !q06b.after
    && tk06.status === 0 && dn06.status === 0 && rbn3.status === 'recorded' && /모두 만들었습니다/.test(rbn3.note || '') && fcV3.status !== 0 && /SCR-06/.test(o(fcV3)) && fcV4.status === 0
    && H2.round === 2 && JSON.stringify(H2.scope) === '["SCR-01","SCR-02","SCR-03","SCR-06"]' && H2.prev === 'H-001' && cf2.design && cf2.design.version === v4.id && sum3 && sum3.stage === 'dev',
    JSON.stringify({ rpz, l06p, rrm2, q06b: [q06b.status, q06b.pin && q06b.pin.base, q06b.after], rbn3, H2, sum3: sum3 && [sum3.stage, sum3.line] }).slice(0, 2400) + o(dn03).slice(-200) + o(dn06).slice(-300) + o(fcV3).slice(-300) + o(fcV4).slice(-300));

  // 시험356 2차 개발 확정 → 서지 v2(새 주소, 앞 주소 남음) → 3차를 시작할 수 있음 · 공개 금지 프로젝트는 서지 없이 개발 확정만으로 다음 회차
  const dv2 = devCut(D, ['SCR-01', 'SCR-02', 'SCR-03', 'SCR-06'], H2); const plan2 = DEP(D, 'plan', '--stage-version', dv2.id); const pub2 = DEP(D, 'publish', '--stage-version', dv2.id, '--yes', '--public-ok', '--by', '이디자');
  const deps = (rY10(path.join(D, 'deployments.yaml')) || {}).deployments || []; const rsC = sp10({ op: 'rs', dir: D }); const sum4 = sp10({ op: 'sum', dir: D });
  { const py = YAML.parse(fs.readFileSync(path.join(Db, 'project.yaml'), 'utf8')); py.publish = { ...(py.publish || {}), public: 'forbidden' }; fs.writeFileSync(path.join(Db, 'project.yaml'), YAML.stringify(py)); }
  const Hb = (cfb.ho || [])[0] || {}; const dvb = devCut(Db, ['SCR-01'], Hb); const planB = DEP(Db, 'plan', '--stage-version', dvb.id); const rsF = sp10({ op: 'rs', dir: Db }); const sumF = sp10({ op: 'sum', dir: Db });
  okT('시험356 2차 개발 확정 → 서지 v2: 새 주소 p10-dev-v2(앞 v1 기록 그대로 2건)·round 2 · 단계 done·다음 회차 가능 · 공개 금지 프로젝트(p10b): 게시 계획 거부·개발 확정만으로 다음 회차 가능(현황 「서지 게시 안 함(공개 금지)」)',
    dv2.c.status === 0 && plan2.status === 0 && pub2.status === 0 && deps.length === 2 && /p10-dev-v2\.surge\.sh/.test(String(deps[1].url || deps[1].domain || '')) && deps[1].stage_version === dv2.id && rsC.can_next === true && sum4 && sum4.stage === 'done'
    && dvb.c.status === 0 && planB.status !== 0 && /공개 링크 금지/.test(o(planB)) && rsF.forbidden === true && rsF.can_next === true && sumF && sumF.stage === 'done' && /공개 금지/.test(sumF.line || ''),
    JSON.stringify({ dv2: [dv2.id, o(dv2.c).slice(-200)], deps: deps.map((x) => [x.id, x.url || x.domain, x.status, x.stage_version]), rsC, sum4: sum4 && sum4.stage, dvb: o(dvb.c).slice(-200), rsF, sumF: sumF && [sumF.stage, sumF.line] }).slice(0, 2600) + o(pub2).slice(-300) + o(planB).slice(-300));

  // 시험357 팀데스크 회차 화면(화면 함수 — 현황 two 그대로) · 확인 팝업·잠금 · 실제 클베 프로젝트(읽기만)
  { const blk = td10.slice(td10.indexOf('// ---- 회차 시작'), td10.indexOf('// ---- 회차 끝'));
    const mk = (TWO, V) => new Function('TWO', 'V', `const esc = (s) => String(s ?? '').replace(/"/g, '&quot;'); const wbadge = (t) => '[' + t + ']'; const btn = (l, a) => '<button ' + a + '>' + l + '</button>'; const vNo = (id) => 'v' + String(id).split('-v')[1];
      const askBtn = (t, l) => '<button data-copy="' + esc(t) + '">' + l + '</button>'; const agoNow = () => '조금 전'; const safeHref = (u) => /^https?:\\/\\//i.test(String(u || '')) ? String(u) : null; const WK = {}; const st = () => {}; const route = () => {}; const writePost = async () => {}; const post = () => ({});
      const wOf = () => ({ two: TWO }); const canWriteNow = () => true; const shotsOf = (v) => v.shots; ${blk}; const p = { key: 'p10', name: '회차 p10' }; return { box: twoBox(p, V.id, V), line: twoLine(p), dev: roundDevCard(p), guide: twoConfirmGuide(p, TWO) };`)(TWO, V);
    const shotV = (id, scs) => ({ id, sha: 'abc', shots: scs.map((s) => ({ screen: s })) });
    let H = {}; try { H.r1 = mk(sum1, shotV(v2.id, ['SCR-01', 'SCR-02'])); H.r1make = mk({ ...sum1, stage: 'make', have: ['SCR-01'], allowed: { ...sum1.allowed, 'SCR-02': { ok: true, purpose: 'proposal' } } }, shotV(v1.id, ['SCR-01']));
      H.dep = mk(sumA, shotV(v2.id, ['SCR-01', 'SCR-02'])); H.done = mk(sumB, shotV(v2.id, ['SCR-01', 'SCR-02'])); H.r2 = mk(sum2, shotV(v2.id, ['SCR-01', 'SCR-02'])); H.forb = mk(sumF, shotV(vb0.id, ['SCR-01'])); } catch (e) { H.err = String(e && e.stack || e); }
    const lock = td10.slice(td10.indexOf('function lockStageBusy'), td10.indexOf('// ---- 단계 상태 한 줄 끝'));
    const gates = ['[data-twsub]', '[data-twsubrm]', '[data-twbatch]', '[data-twpause]', '[data-twresume]'].every((s) => td10.includes(`['${s}', (`)) && ['[data-twsubadd]', '[data-twround]'].every((s) => td10.includes(`['${s}', (f)`)) && !/data-twprop|data-twclient|TWO_CLIENT_KO/.test(td10) && /'batch-resume', 'round-start'\]/.test(td10);
    const REAL = 'C:/P.AXIS/projects/proj-bd987194'; let adt = 'skip';
    if (fs.existsSync(path.join(REAL, 'project.yaml'))) { const before = G(REAL, 'status', '--porcelain').stdout; const r = spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), 'proposal', 'status', '--json', '--project', REAL], { cwd: R, encoding: 'utf8', timeout: 120000 }); let j = null; try { j = JSON.parse(r.stdout); } catch { j = null; } const after = G(REAL, 'status', '--porcelain').stdout;
      adt = j && /^\d+차: /.test(j.line || '') && / → 디자인 확정(?: ✓)? → 개발(?: ✓)? → 서지 게시/.test(j.line || '') && Object.keys(j.names || {}).length > 0 && before === after ? 'ok' : `다름: ${j && j.line} ${before === after ? '' : '(폴더가 바뀜!)'}`; }
    if (adt === 'skip') skipN++;
    const T357 = {};
    okT('시험357 팀데스크 회차 화면: 1차 — 「1차 작업」 줄·서브 있음·「서브에서 빼기」·「서브 추가」 양식·2차 안내(고객 컨펌 칸·제안 확정 버튼 없음) · 서브 만들기 버튼(data-purpose=proposal) · 확정 칸 안내(범위 화면) · 개발 확정 뒤 「게시 요청문 복사」(deploy plan·개발본) · 게시 뒤 주소 링크·「2차 작업 시작」 양식(남은 화면 체크) · 2차 — 원문·「추가 화면 모두 만들기 — 2개」(서브 추가 없음) · 공개 금지 — 「서지 게시 안 함」 · 확인 팝업(GATE_CLICK 5·GATE_SUBMIT 서브 추가·회차 시작)·WORK_KINDS round-start·옛 이름 없음 · 작업 중 잠금 · 실제 클베 프로젝트(읽기만) 「N차: … → 디자인 확정 → 개발 → 서지 게시」·폴더 그대로',
      !H.err && (T357.a = /1차 작업/.test(H.r1.line) && /서브에서 빼기/.test(H.r1.box) && /data-twsubadd="p10"/.test(H.r1.box) && /2차 작업 시작」에서 추가/.test(H.r1.box) && !/고객 컨펌 기록|제안 확정/.test(H.r1.box))
      && (T357.b = /data-twsub="p10"[^>]*data-purpose="proposal"/.test(H.r1make.box) && /범위의 화면이 모두 나온 뒤/.test(H.r1make.guide))
      && (T357.c = /게시 요청문 복사/.test(H.dep.dev) && /게시 계획\(paxis deploy plan/.test(H.dep.dev) && !/&lt;프로젝트 폴더|<프로젝트 폴더>/.test(H.dep.dev) /* 복사 요청문에 빈칸 없음(desk-sync N2) */ && H.dep.dev.includes(dv1.id) && !/data-twround/.test(H.dep.dev))
      && (T357.d = /href="https:\/\/p10-dev-v1\.surge\.sh"|p10-dev-v1\.surge\.sh/.test(H.done.dev) && /data-twround="p10" data-n="2"/.test(H.done.dev) && /name="tw-add" value="SCR-03"/.test(H.done.dev) && !/name="tw-add" value="SCR-02"/.test(H.done.dev))
      && (T357.e = /2차 수정 사항\(붙여 넣은 원문\)/.test(H.r2.box) && H.r2.box.includes('서브 사진 톤 밝게') && /추가 화면 모두 만들기 — 2개/.test(H.r2.box) && /data-twbatch="p10"/.test(H.r2.box) && !/data-twsubadd/.test(H.r2.box))
      && (T357.f = /서지 게시 안 함/.test(H.forb.dev)) && (T357.g = gates && /\[data-twbatch\]/.test(lock) && /\[data-twsub\]/.test(lock) && !/twpause/.test(lock)) && (adt === 'ok' || adt === 'skip'),
      JSON.stringify({ err: H.err, T357, r1: H.r1 && H.r1.box.slice(0, 700), dep: H.dep && H.dep.dev.slice(0, 600), done: H.done && H.done.dev.slice(0, 700), r2: H.r2 && H.r2.box.slice(0, 600), gates, adt }).slice(0, 3200)); }

  const vge = (a, b) => { const x = String(a || '').split('.').map(Number); const y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return true; };
  // 시험358 절차 연결 — 설계 2차 · 계약 C5·C13 바뀜 · 스킬(design 0.21.0·teamdesk 0.22.0·dev 0.5.0·deploy 0.2.0·proposal-deck 0.5.0)·예약 지시문 · 플러그인 0.41.0
  { const ct = (() => { try { return fs.readFileSync('C:/P.AXIS/docs/paxis-design-system-v3-contracts.md', 'utf8'); } catch { return null; } })();
    const rd = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } }; const ver = (t) => (String(t).match(/^version: (\S+)$/m) || [])[1];
    const bn = rd('skills', 'design', 'references', 'basic-bundle-next.md'); const bc = rd('skills', 'design', 'references', 'basic-common.md'); const tq = rd('skills', 'teamdesk', 'references', 'queue.md'); const ts = rd('skills', 'teamdesk', 'SKILL.md'); const pd = rd('skills', 'proposal-deck', 'SKILL.md'); const sc = rd('templates', 'scheduled', 'paxis-teamdesk-sync.md');
    const dv = rd('skills', 'dev', 'SKILL.md'); const dp = rd('skills', 'deploy', 'SKILL.md');
    const pj = JSON.parse(rd('.claude-plugin', 'plugin.json') || '{}'); const mj = JSON.parse(rd('.claude-plugin', 'marketplace.json') || '{}');
    const okDocs = /purpose: proposal/.test(bn) && /nextDoneCheck/.test(bn) && /추가 화면\(`purpose: rest`\)/.test(bn) && /N차 작업 시작/.test(bc) && /고객 컨펌 단계는 P\.AXIS에 없다/.test(bc) && /추가 화면 일괄 제작/.test(tq) && /round-start/.test(ts) && /고객 컨펌 단계 없음/.test(ts) && /고객 컨펌 단계 없음/.test(pd) && /5-4\. 회차/.test(sc)
      && /준비 중/.test(dv) && /서지 게시/.test(dv) && /--stage-version/.test(dp) && /기본 모드 — 개발 확정본을 서지에/.test(dp)
      && vge(ver(rd('skills', 'design', 'SKILL.md')), '0.21.0') && vge(ver(ts), '0.22.0') && vge(ver(pd), '0.5.0') && vge(ver(dv), '0.5.0') && vge(ver(dp), '0.2.0') && vge(pj.version, '0.41.0') && vge((JSON.stringify(mj).match(/"version":"([\d.]+)"/) || [])[1], '0.41.0');
    const okCt = ct === null || (/고객 컨펌 단계 없음/.test(ct) && /회차마다 인계 manifest/.test(ct));
    if (ct === null) skipN++;
    okT('시험358 절차 연결: design 0.21.0(S6 1차 서브/추가 화면, S7 회차) · teamdesk 0.22.0(round-start·고객 컨펌 단계 없음·queue.md 추가 화면) · dev 0.5.0(「준비 중」·서지 게시) · deploy 0.2.0(기본 모드 --stage-version) · proposal-deck 0.5.0 · 예약 지시문 5-4 회차 · 플러그인 0.41.0 · 계약 C5·C13 바뀜(문서가 있으면)', okDocs && okCt, JSON.stringify({ okDocs, okCt, pv: pj.version }));
  // 시험381 GEO 기본 적용(2026-12-09 담당자 결정 — reviews/REV-geo-20261209 F1): 2차 「작업 시작」 목적 = 전체 사이트 구축 → 회차 기록 purpose site
  //  → 그 회차 인계(H-002)에 geo: true 고정(1차 H-001에는 없음) → 현황 work.two.round purpose·geo → 3차는 「제안 수정」을 보내도 이어받음(site·GEO)
  //  · 팀데스크(목적 선택·GEO 배지·진단 요청문) · dev 스킬 입구(인계 geo → references/seo-geo.md, 없으면 멈춤) · 제작 가이드 · 앱 스킬 목록
  { const hog = sp10({ op: 'hog', dir: D }) || []; const h1g = hog.find((h) => h.id === 'H-001') || {}; const h2g = hog.find((h) => h.id === 'H-002') || {};
    const crB = sp10({ op: 'cr', dir: D }) || {};
    P10('u_lee', 'p10rs3', 'round-start', { project: 'p10', text: '3차 문구 수정', screens: [], n: 3, purpose: 'revise' }); const s3g = SY(); feed(s3g); const rr3 = s3g.res('u_lee', 'p10rs3') || {};
    const rd3 = sp10({ op: 'rd', dir: D }) || []; const R3 = [].concat(rd3).find((r) => r.n === 3) || {}; const crC = sp10({ op: 'cr', dir: D }) || {}; const sumG = sp10({ op: 'sum', dir: D }) || {};
    const rd = (...p) => { try { return fs.readFileSync(path.join(LIB, ...p), 'utf8'); } catch { return ''; } }; const ver = (x) => (String(x).match(/^version: (\S+)$/m) || [])[1];
    const dvS = rd('skills', 'dev', 'SKILL.md'); const guide = rd('skills', 'dev', 'references', 'seo-geo.md'); const man = YAML.parse(rd('app-skill', 'manifest.yaml') || '{}') || {};
    const okTd = /name="tw-purpose" value="site" required/.test(td10) && /name="tw-purpose" value="revise" required/.test(td10) && /purpose: c\.purpose/.test(td10) && /GEO 기본 적용/.test(td10) && /GEO 진단 요청문 복사/.test(td10) && /R\.geo && !S\.deploy\.dry/.test(td10);
    const okSk = vge(ver(dvS), '0.7.0') && /references\/seo-geo\.md/.test(dvS) && /geo: true/.test(dvS) && /없으면 멈추고/.test(dvS)
      && /최초 HTML/.test(guide) && /JSON-LD/.test(guide) && /질문 카드/.test(guide) && /팍스지오/.test(guide) && /dry-run/.test(guide) && !/C:\//.test(guide)
      && [].concat(man.docs || []).some((x) => x && x.src === 'skills/dev/references/seo-geo.md');
    okT('시험381 GEO 기본 적용: 2차 목적 전체 사이트 구축 → 회차 purpose site · 인계 H-002 geo 고정(H-001 없음) · 현황 round purpose·geo · 3차는 제안 수정을 보내도 site 이어받음 · 팀데스크 목적 선택·GEO 배지·진단 요청문 · dev 0.7.0 입구 → seo-geo.md(멈춤) · 가이드 · 앱 스킬 목록',
      R2.purpose === 'site' && h1g.id === 'H-001' && h1g.geo === false && h2g.id === 'H-002' && h2g.geo === true && h2g.purpose === 'site' && crB.n === 2 && crB.geo === true && crB.purpose === 'site'
      && rr3.status === 'recorded' && /GEO 기본 적용/.test(rr3.note || '') && R3.purpose === 'site' && crC.n === 3 && crC.geo === true && sumG.round && sumG.round.geo === true && sumG.round.purpose === 'site'
      && okTd && okSk,
      JSON.stringify({ R2p: R2.purpose, hog, crB, rr3, R3p: R3.purpose, crC: [crC.n, crC.purpose, crC.geo], sumR: sumG.round, okTd, okSk, dv: ver(dvS) }).slice(0, 2400));
  }
  }
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN} · 건너뜀 ${skipN}  (영역 make-together, 폴더: ${R})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'make-together', pass, fail: failN, skip: skipN }));
if (keepIdx < 0) { try { fs.rmSync(R, { recursive: true, force: true }); } catch { /* 잠긴 파일 */ } }
process.exit(failN ? 1 : 0);
