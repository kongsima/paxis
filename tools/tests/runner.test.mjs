#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「runner」 — 자가 시험 실행기·영향 지도·함수 단위 영향 계산·명령 분기의 회귀 시험(2026-11-27 효율화, Codex 검토 1단계 F1~F3·3단계 F1·F2).
// 실행: node tools/test.mjs runner (단독: node tools/tests/runner.test.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { toolImpact, rangesFromDiff } from './impact.mjs';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.resolve(TOOLS, '..');
let pass = 0, failN = 0;
const ok = (cond, name, more = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(more).slice(-1500)}`}`); };
const node = (args, opts = {}) => spawnSync(process.execPath, args, { cwd: LIB, encoding: 'utf8', ...opts });
const why = (files) => { const r = node([path.join(TOOLS, 'test.mjs'), '--why', '--files', files]); const head = (r.stdout.split('\n')[0] || ''); const m = head.match(/— (.*) \((\d+)\/(\d+)개 영역\)/); return { all: m && m[2] === m[3], areas: m ? (m[1] === '전체' || m[1] === '없음' ? [] : m[1].split(', ')) : null, out: r.stdout + r.stderr }; };
const AREAS = fs.readdirSync(path.join(TOOLS, 'tests')).filter((f) => f.endsWith('.test.mjs')).map((f) => f.replace('.test.mjs', ''));

// 1) 영향 지도 고르기
{
  const a = why('skills/design/SKILL.md'); const b = why('evals/closed-beta/README.md'); const c = why('tools/paxis.mjs'); const d = why('docs-없는-경로/x.md'); const e = why('skills/design/references/example.tokens.json'); const f = why('tools/ptdeck.mjs');
  ok(a.areas && a.areas.join() === 'app-skill,basic-mode-3,plan-docs,release' && b.areas && b.areas.join() === 'release' && c.all && d.all && e.areas && e.areas.includes('precise-flow') && f.areas && f.areas.includes('gap-fill'),
    '영향 지도: 스킬 본문 → basic-mode-3+app-skill(앱 스킬 추출)+plan-docs(기획 문서)+release, 진행표 → release만, 도구 입구·지도에 없는 경로 → 전체, 디자인 예시 토큰 → precise-flow 포함, ptdeck → gap-fill 포함', [a, b, c, d, e, f].map((x) => x.out).join('\n---\n'));
}
// 2) 함수 단위 영향: 한 함수의 줄만 바뀌면 그 명령의 영역만, 선언 줄을 지우면 파일 전체(→ 전체)
{
  const file = 'cmd/team.mjs'; const L = fs.readFileSync(path.join(TOOLS, file), 'utf8').split('\n'); const n = L.findIndex((l) => /^export function /.test(l)) + 1;
  const r1 = toolImpact(LIB, new Map([[`tools/${file}`, [[n + 1, n + 1]]]]), AREAS);
  const del = rangesFromDiff('@@ -10,3 +9,0 @@\n-export function gone() {\n-  return 1;\n-}\n'); const mod = rangesFromDiff('@@ -20 +20 @@\n-  const a = 1;\n+  const a = 2;\n');
  const r2 = toolImpact(LIB, new Map([['tools/cmd/team.mjs', 'all']]), AREAS);
  ok(r1 && r1.areas && r1.areas.length < AREAS.length && r1.areas.includes('ui-tokens') && del === 'all' && Array.isArray(mod) && mod[0][0] === 20 && r2 && (r2.areas === null || r2.areas.length >= r1.areas.length),
    '함수 단위 영향: 함수 한 줄 → 그 명령 영역만(도구 원본을 읽는 영역 포함), 선언 줄을 지운 변경 → 파일 전체, 보통 수정 → 줄 범위', JSON.stringify({ r1, del, mod, r2: r2 && r2.areas && r2.areas.length }));
}
// 3) 명령 분기: 객체가 원래 가진 이름(constructor·toString·__proto__)도 알 수 없는 명령처럼 사용법 안내(종료 2)
{
  const codes = ['constructor', 'toString', '__proto__', 'hasOwnProperty', '없는명령'].map((c) => node([path.join(TOOLS, 'paxis.mjs'), c]).status);
  ok(codes.every((c) => c === 2), '명령 분기: 상속 이름·없는 명령 → 사용법 안내(종료 2)', JSON.stringify(codes));
}
// 4) 실행기 끝맺음: 작은 영역 하나를 돌려 요약·종료 코드 0·실행 기록(last.json)까지(1단계 F1)
{
  const r = node([path.join(TOOLS, 'test.mjs'), 'ui-tokens']); const out = r.stdout + r.stderr;
  ok(r.status === 0 && /결과: 통과 \d+ · 실패 0/.test(out) && /영역별 시간:/.test(out) && !/ReferenceError/.test(out), '실행기 끝맺음: 요약·영역별 시간·종료 코드 0', out);
}
// 5) 모듈 순환 금지: 명령 모듈은 다른 명령 모듈을 불러오지 않고(공유 선언은 lib/shared.mjs), shared·core는 명령 모듈을 불러오지 않음(3단계 F3 후속)
{
  const cmdDir = path.join(TOOLS, 'cmd'); const bad = [];
  for (const f of fs.readdirSync(cmdDir).filter((x) => x.endsWith('.mjs'))) if (/from '\.\/[\w-]+\.mjs'/.test(fs.readFileSync(path.join(cmdDir, f), 'utf8'))) bad.push('cmd/' + f);
  for (const f of ['core.mjs', 'shared.mjs']) if (/from '\.\.\/cmd\//.test(fs.readFileSync(path.join(TOOLS, 'lib', f), 'utf8'))) bad.push('lib/' + f);
  const sh = fs.readFileSync(path.join(TOOLS, 'lib', 'shared.mjs'), 'utf8'); const coreTxt = fs.readFileSync(path.join(TOOLS, 'lib', 'core.mjs'), 'utf8');
  ok(!bad.length && !/from '\.\/shared\.mjs'/.test(coreTxt) && /from '\.\/core\.mjs'/.test(sh), '모듈 순환 금지: 명령 모듈끼리 불러오지 않음 · shared·core는 명령 모듈을 부르지 않음 · core는 shared를 부르지 않음', JSON.stringify(bad));
}

// 6) 건너뜀 집계(Codex 검토 REV-build-4 F8): 브라우저가 없어 못 돈 시험은 통과가 아니라 건너뜀으로 따로 — 브라우저가 있어야 하는 실행(PAXIS_REQUIRE_BROWSER=1·--all)에서는 실패
{
  let T = null; try { T = await import('./tally.mjs'); } catch (e) { T = { err: String(e && e.message || e) }; }
  let c = null; try {
    const g1 = T.browserGate({ have: false, n: 7, label: '시험X', require: false }); const g2 = T.browserGate({ have: false, n: 7, label: '시험X', require: true }); const g3 = T.browserGate({ have: true, n: 7, label: '시험X', require: true });
    const t = T.tally([{ pass: 3, fail: 0, skip: 7, code: 0 }, { pass: 2, fail: 1, code: 1 }, { pass: 0, fail: 0, code: 1 }]);
    c = { g1, g2, g3, t };
  } catch (e) { c = { err: String(e && e.message || e), T: T && T.err }; }
  const tm = fs.readFileSync(path.join(TOOLS, 'test.mjs'), 'utf8'); const mt = fs.readFileSync(path.join(TOOLS, 'tests', 'make-together.test.mjs'), 'utf8');
  const r = node([path.join(TOOLS, 'test.mjs'), 'ui-tokens']); const out = r.stdout + r.stderr;
  ok(c && !c.err && c.g1.run === false && c.g1.skip === 7 && !c.g1.fail && /건너뜀/.test(c.g1.line) && !/^✖/.test(c.g1.line) && c.g2.run === false && c.g2.fail === 7 && /^✖/.test(c.g2.line) && c.g3.run === true
    && c.t.pass === 5 && c.t.fail === 2 && c.t.skip === 7 && /PAXIS_REQUIRE_BROWSER/.test(tm) && /건너뜀/.test(tm) && !/pass \+= 7/.test(mt) && /browserGate\(/.test(mt) && /결과: 통과 \d+ · 실패 0 · 건너뜀 0/.test(out),
  '건너뜀 집계: 브라우저 없으면 통과가 아니라 건너뜀 n(✖ 줄 아님) · 브라우저가 있어야 하는 실행이면 실패 n · 브라우저 있으면 실행 · 실행기 합계에 건너뜀을 따로(결과 줄 「건너뜀 n」) · --all은 PAXIS_REQUIRE_BROWSER=1로 영역을 돌림 · 앱 통로 격리 시험이 이 함수를 씀', JSON.stringify(c) + out.slice(-600));
}
// 7) 전체 시험은 맨 마지막 한 번(2026-12-01 담당자 지시 — 체계로): --all은 --final과 함께만 · --final은 커밋 안 된 변경·다른 시험 실행이 있으면 거부 · 기록(git 공용 폴더)을 release ready가 확인
{
  const os = await import('node:os'); const F = await import('../lib/final-test.mjs');
  const a1 = node([path.join(TOOLS, 'test.mjs'), '--all']); const a2 = node([path.join(TOOLS, 'test.mjs'), '--final', 'ui-tokens']); const a3 = { status: /'--all', '--final'/.test(fs.readFileSync(path.join(TOOLS, 'selftest.mjs'), 'utf8')) ? 0 : 1 };
  // 임시 git 저장소에서 기록·확인 함수
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-final-')); const g = (...x) => spawnSync('git', x, { cwd: R, encoding: 'utf8' });
  g('init', '-q'); g('config', 'user.name', 't'); g('config', 'user.email', 't@example.com'); fs.writeFileSync(path.join(R, 'a.txt'), '1'); g('add', '-A'); g('commit', '-qm', 'a');
  const s0 = F.finalStatus(R); const head = F.headOf(R);
  F.writeFinal(R, { head, at: '2026-12-01T00:00:00Z', ok: false, pass: 1, fail: 1 }); const s1 = F.finalStatus(R);
  F.writeFinal(R, { head, at: '2026-12-01T01:00:00Z', ok: true, pass: 2, fail: 0 }); const s2 = F.finalStatus(R);
  fs.writeFileSync(path.join(R, 'a.txt'), '2'); const s3 = F.finalStatus(R); g('commit', '-qam', 'b'); const s4 = F.finalStatus(R);
  // ② 전체 시험 뒤 그 시험만 고치고 고친 영역만 다시: 조상 커밋 전체 시험(실패 영역 ui-tokens) → 스킬 본문만 고친 새 커밋 → 바뀐 곳 영역(지도: app-skill·basic-mode-3·plan-docs·release)+실패 영역이 지금 커밋에서 다시 통과해야 확인
  const hB = F.headOf(R); F.writeFinal(R, { head: hB, at: '2026-12-01T02:00:00Z', ok: false, pass: 9, fail: 1, failed: ['ui-tokens'] });
  fs.mkdirSync(path.join(R, 'skills', 'design'), { recursive: true }); fs.writeFileSync(path.join(R, 'skills', 'design', 'SKILL.md'), 'x'); g('add', '-A'); g('commit', '-qm', 'c'); const hC = F.headOf(R);
  const need = F.areasFor(LIB, ['skills/design/SKILL.md']);
  F.writeFinal(R, { kind: 'areas', head: hC, at: '2026-12-01T03:00:00Z', dirty: false, areas: ['app-skill', 'basic-mode-3', 'plan-docs'].map((area) => ({ area, pass: 1, fail: 0, code: 0 })) }); const s5 = F.finalStatus(R, { lib: LIB });
  F.writeFinal(R, { kind: 'areas', head: hC, at: '2026-12-01T03:10:00Z', dirty: false, areas: ['release', 'ui-tokens'].map((area) => ({ area, pass: 1, fail: 0, code: 0 })) }); const s6 = F.finalStatus(R, { lib: LIB });
  const s7 = F.areasFor(LIB, ['tools/paxis.mjs']);
  const recF = F.finalRecordPath(R); const inGit = !!recF && recF.replace(/\\/g, '/').includes('/.git/');
  // 살아 있는 다른 실행(.owner) — 이 프로세스 번호로 가짜 실행 폴더를 만들어 보이는지, 죽은 번호는 안 보이는지
  const fake = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-test-run-')); fs.writeFileSync(path.join(fake, '.owner'), `${process.pid}\n${JSON.stringify({ areas: ['ui-tokens'], final: false })}`);
  const dead = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-test-run-')); fs.writeFileSync(path.join(dead, '.owner'), '999999\n{}');
  const live = F.liveRuns(-1); const seeLive = live.some((x) => x.dir === fake && (x.areas || []).includes('ui-tokens')); const seeDead = live.some((x) => x.dir === dead);
  const a4 = node([path.join(TOOLS, 'test.mjs'), 'ui-tokens']); // 같은 영역이 돌고 있으면 알림(막지는 않음)
  for (const d of [fake, dead, R]) fs.rmSync(d, { recursive: true, force: true });
  const rr = node([path.join(TOOLS, 'paxis.mjs'), 'release', 'ready']); const tm = fs.readFileSync(path.join(TOOLS, 'test.mjs'), 'utf8'); const dk = fs.readFileSync(path.join(TOOLS, 'cmd', 'desk.mjs'), 'utf8');
  const cl = fs.readFileSync(path.join(LIB, 'CLAUDE.md'), 'utf8');
  ok(a1.status === 2 && /담당자가 요청할 때만/.test(a1.stderr) && /--all --final/.test(a1.stderr) && a2.status === 2 && /--all과 함께만/.test(a2.stderr) && a3.status === 0
    && Array.isArray(need) && need.join() === 'app-skill,basic-mode-3,plan-docs,release' && !s5.ok && /release, ui-tokens|ui-tokens/.test(s5.why) && s6.ok && /다시 통과/.test(s6.why) && s7 === null
    && !s0.ok && /기록이 없습니다/.test(s0.why) && !s1.ok && /실패로/.test(s1.why) && s2.ok && !s3.ok && /커밋하지 않은 변경/.test(s3.why) && !s4.ok && inGit
    && seeLive && !seeDead && a4.status === 0 && /같은 영역을 다른 시험 실행이/.test(a4.stdout)
    && rr.status === 0 && /△ 전체 시험/.test(rr.stdout + rr.stderr) && /알림만/.test(rr.stdout + rr.stderr) && /커밋하지 않은 변경 \$\{d\.length\}개가 있어 전체 시험을 시작하지 않습니다/.test(tm) && /다른 시험 실행이 돌고 있어 전체 시험을 시작하지 않습니다/.test(tm) && /writeFinal\(LIB/.test(tm)
    && /sub === 'ready'/.test(dk) && !/공개 묶음을 만들지 않았습니다 — \$\{st\.why\}/.test(dk),
  '전체 시험 체계(2026-12-02 담당자가 요청할 때만): --all만 → 거부(요청할 때만·--all --final 안내) · --final만 → 거부 · selftest 입구는 --all --final · 기록 없음·실패 기록·통과 뒤 바뀐 파일·새 커밋 → 확인 실패, 지금 커밋 통과 기록 → 확인 · 기록은 git 공용 폴더(.git 안 — 커밋 안 됨) · 살아 있는 실행만 보임(죽은 번호 안 보임)·같은 영역이면 알림 · --final은 커밋 안 된 변경·다른 실행이면 시작 안 함·끝나면 기록 · release ready는 기록이 없어도 알림만(종료 0)·export도 막지 않음 · CLAUDE.md 5번',
    JSON.stringify({ need, s5: s5.why, s6: s6.why, s7, a1: a1.stderr.slice(0, 200), a2: a2.stderr.slice(0, 200), a3: a3.status, s0, s1: s1.why, s2: s2.why, s3: s3.why, s4: s4.why, recF, seeLive, seeDead, a4: a4.stdout.slice(0, 300), rr: (rr.stdout + rr.stderr).slice(0, 300) }));
  ok(/--all --final/.test(cl) && /담당자가 요청할 때만/.test(cl) && /시험으로 메우지 않는다/.test(cl) && /실제 데이터로 직접 돌려 확인/.test(cl) && /--only/.test(cl), '저장소 규칙(CLAUDE.md 5번, 2026-12-02): 만들 때 실제 데이터로 확인·평소엔 고친 기능의 짧은 시험(--only), 전체(정합성) 시험(--all --final)은 담당자가 요청할 때만', cl.split('\n').find((l) => /^5\./.test(l)) || '');
}

// 8) CI 영역 나누기(2026-12-08): --why --json은 JSON 한 줄만 내고, 고른 영역·전체 여부가 글 출력(--why)과 같음 — .github/workflows/selftest.yml이 이 목록으로 영역마다 작업을 나눠 동시에 돌림
{
  const j = (files) => { const r = node([path.join(TOOLS, 'test.mjs'), '--why', '--json', '--files', files]); try { return { v: JSON.parse(r.stdout.trim()), lines: r.stdout.trim().split('\n').length, out: r.stdout + r.stderr }; } catch { return { v: null, out: r.stdout + r.stderr }; } };
  const cases = ['skills/design/SKILL.md', 'tools/paxis.mjs', 'evals/closed-beta/README.md'].map((f) => ({ f, t: why(f), j: j(f) }));
  ok(cases.every((c) => c.j.v && c.j.lines === 1 && Array.isArray(c.j.v.areas) && Array.isArray(c.j.v.why) && c.j.v.all === !!c.t.all && (c.t.all ? c.j.v.areas.length === AREAS.length : c.j.v.areas.join() === c.t.areas.join())),
    'CI 영역 목록: --why --json → JSON 한 줄(all·areas·why), 고른 영역·전체 여부가 --why 글 출력과 같음', cases.map((c) => c.j.out).join('\n---\n'));
}

// 9) CI 묶음(2026-12-08): make-together는 장 단위 --only 묶음으로 나뉘어 jobs에 나오고, 묶음들이 그 영역의 모든 장(1A~4단계 끝까지 + 따로 도는 장 RUNn)을 덮음 — 장이 늘었는데 묶음에 안 넣으면 CI에서 빠짐
{
  const r = node([path.join(TOOLS, 'test.mjs'), '--why', '--json', '--files', 'tools/tests/make-together.test.mjs']); let v = null; try { v = JSON.parse(r.stdout.trim()); } catch { /* 아래에서 실패 */ }
  const src = fs.readFileSync(path.join(TOOLS, 'tests', 'make-together.test.mjs'), 'utf8');
  const cm = src.match(/const chapterOf = (\(n\) => \(.*?\));\n/); const chapterOf = cm ? new Function(`return ${cm[1]}`)() : null;
  const need = [4, ...[...src.matchAll(/^const RUN(\d+) = /gm)].map((m) => Number(m[1]))];
  const mt = v ? v.jobs.filter((x) => x.area === 'make-together') : []; const got = new Set(mt.flatMap((x) => x.only.split(',').map(Number)).map((n) => chapterOf && chapterOf(n)));
  const rel = v ? v.jobs.find((x) => x.area === 'release') : null;
  ok(!!v && !!chapterOf && mt.length >= 2 && mt.every((x) => /^\d{3}(,\d{3})*$/.test(x.only)) && need.length > 1 && need.every((c) => got.has(c)) && !!rel && rel.only === '' && v.areas.join() === 'make-together,release',
    'CI 묶음: make-together → 장 단위 --only 묶음 여럿(1A~4단계·따로 도는 장 모두 덮음), 다른 영역은 한 작업', JSON.stringify({ need, got: [...got], jobs: v && v.jobs, out: r.stdout.slice(0, 300) + r.stderr.slice(0, 300) }));
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 runner)`);
console.log('@@RESULT ' + JSON.stringify({ area: 'runner', pass, fail: failN }));
process.exit(failN ? 1 : 0);
