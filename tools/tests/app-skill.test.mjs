#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「app-skill」 — make-together 4a 「P.AXIS 앱」 추출(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 4-1절·12절 4단계 「앱 스킬 합격」).
// 실행: node tools/test.mjs app-skill (단독: node tools/tests/app-skill.test.mjs [--keep <폴더>])
// 원본 스킬을 건드리는 시험(한 글자 바꾸기·표식 없는 명령 넣기)은 라이브러리 사본(--lib)에서만 한다 — 저장소 원본은 읽기만.
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.resolve(TOOLS, '..');
const keepIdx = process.argv.indexOf('--keep');
const target = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-app-skill-'));
fs.mkdirSync(target, { recursive: true });

let pass = 0, failN = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond || !detail ? '' : `\n   ${String(detail).slice(0, 1500)}`}`); return cond; };
const px = (...args) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...args], { encoding: 'utf8', cwd: target });
const out = (r) => `${r.stdout || ''}${r.stderr || ''}`;
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const walk = (d, rel = '') => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), rel ? `${rel}/${e.name}` : e.name) : [rel ? `${rel}/${e.name}` : e.name]) : [];
const NOTICE = '이 부분은 제출하면 작업 PC가 합니다';
const MARK_OPEN = /^\s*<!--\s*pc-only(?::.*)?-->\s*$/, MARK_CLOSE = /^\s*<!--\s*\/pc-only\s*-->\s*$/;
// 원본에서 pc-only 구간 밖에 있는 줄(앞 frontmatter 제외)
const keptLines = (text) => { const ls = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').split(/\r?\n/); const r = []; let inBlk = false; for (const l of ls) { if (MARK_OPEN.test(l)) { inBlk = true; continue; } if (MARK_CLOSE.test(l)) { inBlk = false; continue; } if (!inBlk) r.push(l); } return r; };
const headingCount = (lines) => { let fence = false, n = 0; for (const l of lines) { if (/^\s*(```|~~~)/.test(l)) { fence = !fence; continue; } if (!fence && /^#{1,6}\s/.test(l)) n++; } return n; };

// 라이브러리 사본(원본을 바꾸는 시험용) — 앱 스킬이 읽는 것만
const copyLib = (name) => { const d = path.join(target, name); for (const p of ['skills', 'agents', '.claude-plugin', 'app-skill', 'templates/doc/plan', 'schemas']) if (fs.existsSync(path.join(LIB, p))) fs.cpSync(path.join(LIB, p), path.join(d, p), { recursive: true }); return d; }; // templates/doc/plan·schemas: 앱 스킬의 기획 문서 절 원본(2026-12-07)

const manifestPath = path.join(LIB, 'app-skill', 'manifest.yaml');
ok('A0 포함 목록(app-skill/manifest.yaml)이 있음', fs.existsSync(manifestPath));
const man = fs.existsSync(manifestPath) ? YAML.parse(fs.readFileSync(manifestPath, 'utf8')) || {} : {};
const docs = Array.isArray(man.docs) ? man.docs : [];

// ---------- 1. 뽑기 ----------
const OUT1 = path.join(target, 'out1');
const b1 = px('app-skill', 'build', '--out', OUT1);
ok('A1 app-skill build — 종료 0', b1.status === 0, out(b1));
const SK = path.join(OUT1, 'SKILL.md');
const skill = fs.existsSync(SK) ? fs.readFileSync(SK, 'utf8') : '';
const fm = (skill.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1];
const fmY = fm ? YAML.parse(fm) : {};
ok('A2 SKILL.md frontmatter name·description(조직 스킬 형식)', /^[a-z0-9-]{1,64}$/.test(String(fmY?.name || '')) && typeof fmY?.description === 'string' && fmY.description.length > 20 && fmY.description.length <= 1024, JSON.stringify(fmY));

// ---------- 2. 필수 참고 지침이 모두 들어 있음(포함 목록 대비) ----------
ok('A3 포함 목록에 디자인 필수 참고 문서가 다 있음', ['skills/design/SKILL.md', 'skills/design/references/basic-common.md', 'skills/design/references/basic-new-design.md', 'skills/design/references/basic-production.md', 'skills/design/references/research.md', 'skills/design/references/sources.md', 'skills/design/references/critique.md', 'skills/design/references/submit.md', 'agents/design-lead.md', 'skills/plan/SKILL.md', 'skills/dev/SKILL.md'].every((s) => docs.some((d) => d.src === s)), docs.map((d) => d.src).join(', '));
{
  const covered = [...(man.skills || []).flatMap((s) => walk(path.join(LIB, 'skills', s)).map((f) => `skills/${s}/${f}`)), ...(man.agents || []).map((a) => `agents/${a}.md`)].filter((f) => /\.(md|ya?ml|json|html?)$/i.test(f));
  const listed = new Set([...docs.map((d) => d.src), ...(man.exclude || []).map((e) => e.src)]);
  const miss = covered.filter((f) => !listed.has(f));
  ok('A4 다루는 스킬의 원본 문서는 모두 포함 또는 제외(이유)로 적혀 있음', covered.length > 10 && !miss.length, miss.join(', '));
  ok('A5 제외 항목마다 이유가 있음', (man.exclude || []).every((e) => e.src && e.why && String(e.why).length > 4));
}
let headOk = true, headBad = [];
for (const d of docs) {
  const src = path.join(LIB, d.src), dst = path.join(OUT1, d.out);
  if (!fs.existsSync(dst)) { headOk = false; headBad.push(`${d.out} 없음`); continue; }
  const want = headingCount(keptLines(fs.readFileSync(src, 'utf8')));
  const got = headingCount(fs.readFileSync(dst, 'utf8').split(/\r?\n/)) - 1; // 맨 위 머리글(원본 표시) 하나는 뽑기가 붙임
  if (got !== want) { headOk = false; headBad.push(`${d.out}: 원본 제목 ${want} · 앱 스킬 ${got}`); }
}
ok('A6 포함 문서마다 앱 스킬에 있고, 표식 밖 원본의 절 제목이 모두 남음', docs.length >= 10 && headOk, headBad.join(' / '));
ok('A7 입구 SKILL.md가 포함 문서를 모두 가리킴', docs.every((d) => skill.includes(d.out)), docs.filter((d) => !skill.includes(d.out)).map((d) => d.out).join(', '));
const allOut = walk(OUT1).filter((f) => /\.(md|ya?ml)$/.test(f));
const textOf = (f) => fs.readFileSync(path.join(OUT1, f), 'utf8');
const ALL = allOut.map((f) => `${f}\n${textOf(f)}`).join('\n');
ok('A8 디자인 핵심 지침 문장 보존(디렉팅 원칙·세 갈래·수준 비교·흔한 틀·출발점 표)', ['정형화하는 것은 **디자인의 정답이 아니라 과정**이다', '같은 카테고리', '전혀 새로운 카테고리', '## 4. 수준 비교', '흔한 틀 점검표', '유치한 요소 점검표', '원리의 출처', '국내 출처'].every((s) => ALL.includes(s)));

// ---------- 3. PC 명령 자리마다 대체 안내 ----------
let blocks = 0; for (const d of docs) blocks += (fs.readFileSync(path.join(LIB, d.src), 'utf8').match(/<!--\s*pc-only/g) || []).length;
const notices = (ALL.match(/〔작업 PC〕[^\n]*이 부분은 제출하면 작업 PC가 합니다/g) || []).length;
ok('A9 원본의 PC 전용 구간마다 「제출하면 작업 PC가 합니다」 안내가 하나씩', blocks >= 8 && notices >= blocks, `구간 ${blocks} · 안내 ${notices}`);
const badLines = ALL.split('\n').filter((l) => l.includes('〔작업 PC') && !l.includes(NOTICE));
ok('A10 〔작업 PC〕 표시가 있는 줄은 모두 대체 안내 문장을 가짐', ALL.includes('〔작업 PC 명령') && !badLines.length, badLines.slice(0, 3).join('\n'));
const FORBID = [/node\s+(?:PAXIS|tools\/|\.\.\/)/, /paxis\.mjs/, /mcp__/, /^\s*paxis\s/m, /```\s*(?:bash|sh|shell|powershell|pwsh|ps1|cmd|console)\b/i, /\bnpx\s/, /claude\s+mcp\s/, /\b(?:search_sites|capture_live_site|get_site_details|analyze_page_structure|record_site_motion|get_motion_dna|analyze_scroll_map|search_directory|compare_sites)\b/];
const left = allOut.flatMap((f) => textOf(f).split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => FORBID.some((re) => re.test(l))));
ok('A11 앱 스킬에 PC 명령·MCP 도구 호출·명령줄 블록이 남지 않음', !left.length, left.slice(0, 5).map((x) => x.join(':')).join('\n'));

// ---------- 4. 필수 규칙 문장 보존 ----------
const prod = fs.existsSync(path.join(OUT1, 'references/design/basic-production.md')) ? textOf('references/design/basic-production.md') : '';
ok('A12 필수 규칙 — AI 생성 이미지 금지(원본 문장·입구)', prod.includes('AI 생성 이미지는 쓰지 않는다') && /AI 생성 이미지/.test(skill));
ok('A13 필수 규칙 — 화면 안 「자리」 금지(원본 문장·입구)', prod.includes('화면 안에 「자리」를 보이지 않는다') && skill.includes('「자리」'));
ok('A14 필수 규칙 — 자산 출처 기록(원본 문장·입구)', prod.includes('출처·라이선스·확인일') && /출처/.test(skill) && skill.includes('assets.yaml'));
ok('A15 입구 — 고객 원문 인용 금지·대화 원문 올리지 않음·정적 HTML', /고객 원문/.test(skill) && /대화 원문/.test(skill) && /정적 HTML/.test(skill));
ok('A16 입구 — 앱에서 쓰는 순서(시작 프롬프트 → … → 내 작업 제출)', ['시작 프롬프트', '해석', '참고', '시안 3종', '자기 비평', 'prompt.yaml', '내 작업 제출'].every((s) => skill.includes(s)) && skill.indexOf('시작 프롬프트') < skill.indexOf('내 작업 제출'));
ok('A17 입구 — prompt.yaml 형식(C9 필수 칸)과 「기준 시안이 되려면 남은 것」·이어받기', ['prompt: 1', 'stage: design', 'based_on', 'intent', 'concept', 'keep', 'text', '기준 시안이 되려면 남은 것', 'P.AXIS에 맡겨 채우기'].every((s) => skill.includes(s)));
ok('A18 입구 — 파일이 없으면 멈춤', /없으면[^\n]*멈/.test(skill));

// ---------- 5. 원본 버전·지문 기록 ----------
const lockP = path.join(OUT1, 'app-skill.lock.yaml');
const lock = fs.existsSync(lockP) ? YAML.parse(fs.readFileSync(lockP, 'utf8')) || {} : {};
const pv = JSON.parse(fs.readFileSync(path.join(LIB, '.claude-plugin', 'plugin.json'), 'utf8')).version;
ok('A19 기록 — 원본 플러그인 버전(= plugin.json)', lock.plugin_version === pv && skill.includes(pv), `${lock.plugin_version} / ${pv}`);
ok('A20 기록 — 원본 파일 목록과 각 sha256이 실제와 같음', Array.isArray(lock.sources) && lock.sources.length === docs.length && lock.sources.every((s) => s.sha256 === sha(path.join(LIB, s.src))));
{
  const files = (lock.files || []);
  const same = files.length && files.every((f) => fs.existsSync(path.join(OUT1, f.path)) && sha(path.join(OUT1, f.path)) === f.sha256) && walk(OUT1).filter((f) => f !== 'app-skill.lock.yaml').length === files.length;
  const fp = crypto.createHash('sha256').update(JSON.stringify([...files].sort((a, b) => a.path < b.path ? -1 : 1).map((f) => [f.path, f.sha256]))).digest('hex');
  ok('A21 기록 — 앱 스킬 파일 목록·지문(전체 지문 = 파일 [경로, sha256] 목록의 해시)', same && lock.sha256 === fp && /^[0-9a-f]{64}$/.test(String(lock.source_sha256 || '')), `${lock.sha256} / ${fp}`);
}

// ---------- 6. check — 최신·다시 뽑기·손댐 ----------
const c1 = px('app-skill', 'check', OUT1);
ok('A22 check — 방금 뽑은 앱 스킬은 최신(종료 0)', c1.status === 0 && out(c1).includes('최신'), out(c1));
const LIB2 = copyLib('lib2');
const OUT2 = path.join(target, 'out2');
const b2 = px('app-skill', 'build', '--lib', LIB2, '--out', OUT2);
ok('A23 build --lib(사본) — 종료 0', b2.status === 0, out(b2));
const crit2 = path.join(LIB2, 'skills/design/references/critique.md');
fs.writeFileSync(crit2, fs.readFileSync(crit2, 'utf8').replace('내부 초안', '내부 초얀'));
const c2 = px('app-skill', 'check', OUT2, '--lib', LIB2);
ok('A24 원본 한 글자 바꾸면 check가 「다시 뽑기」(종료 8)', c2.status === 8 && out(c2).includes('다시 뽑기') && out(c2).includes('critique.md'), `${c2.status}\n${out(c2)}`);
fs.writeFileSync(path.join(LIB2, '.claude-plugin/plugin.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(LIB, '.claude-plugin/plugin.json'), 'utf8')), version: '9.9.9' }));
const c3 = px('app-skill', 'check', OUT2, '--lib', LIB2, '--json');
let j3 = {}; try { j3 = JSON.parse(c3.stdout); } catch { /* 아래에서 실패 */ }
ok('A25 플러그인 버전이 바뀌어도 「다시 뽑기」 — --json에 이유', c3.status === 8 && j3.state === 'stale' && (j3.reasons || []).some((r) => r.includes('9.9.9')), c3.stdout + c3.stderr);
const b3 = px('app-skill', 'build', '--lib', LIB2, '--out', OUT2);
const c4 = px('app-skill', 'check', OUT2, '--lib', LIB2);
ok('A26 다시 뽑으면(기존 앱 스킬 폴더 덮어씀) 최신으로 돌아옴', b3.status === 0 && c4.status === 0, out(b3) + out(c4));
fs.appendFileSync(path.join(OUT2, 'references/design/critique.md'), '\n손으로 고친 줄\n');
const c5 = px('app-skill', 'check', OUT2, '--lib', LIB2);
ok('A27 앱 스킬 파일을 손으로 고치면 check가 손댐으로 실패(종료 1 — 다시 뽑기 안내)', c5.status === 1 && out(c5).includes('다시 뽑'), `${c5.status}\n${out(c5)}`);
ok('A28 앱 스킬이 없으면 check 실패(종료 1)', px('app-skill', 'check', path.join(target, 'nope')).status === 1);

// 함수로도(팀데스크 현황·doctor 연결용)
const mod = await import(pathToFileURL(path.join(TOOLS, 'cmd', 'app-skill.mjs')).href).catch((e) => ({ err: e }));
if (typeof mod.appSkillStatus === 'function') {
  const s1 = mod.appSkillStatus({ lib: LIB, out: OUT1 }), s2 = mod.appSkillStatus({ lib: LIB2, out: OUT2 });
  ok('A29 appSkillStatus 함수 — fresh/broken/stale·이유·버전', s1.state === 'fresh' && s1.plugin_version === pv && s2.state === 'broken' && Array.isArray(s2.reasons) && s2.reasons.length > 0, JSON.stringify({ s1, s2 }).slice(0, 800));
} else ok('A29 appSkillStatus 함수를 내보냄', false, String(mod.err || 'appSkillStatus 없음'));

// ---------- 7. 표식 없는 PC 명령이 남으면 build 실패 ----------
const LIB3 = copyLib('lib3');
const common3 = path.join(LIB3, 'skills/design/references/basic-common.md');
const orig3 = fs.readFileSync(common3, 'utf8');
const tryBuild = (text, name) => { fs.writeFileSync(common3, orig3 + text); const o = path.join(target, `out-${name}`); const r = px('app-skill', 'build', '--lib', LIB3, '--out', o); return { r, made: fs.existsSync(path.join(o, 'SKILL.md')) }; };
for (const [name, text] of [
  ['fence', '\n```powershell\nnode PAXIS gate stage_design-v1 --for base\n```\n'],
  ['bare', '\n- 그다음 node PAXIS queue take 키 로 집는다\n'],
  ['mcp', '\n- 조사는 mcp__awwwards__search_sites 로\n'],
  ['line', '\npaxis submit work/x\n'],
  ['slash', '\n- 시작: /design 내 작업 <프로젝트>\n'],
]) {
  const { r, made } = tryBuild(text, name);
  ok(`A30 표식 없는 PC 명령(${name})이 있으면 build 실패·앱 스킬을 만들지 않음·원본 위치 보고`, r.status === 1 && !made && out(r).includes('basic-common.md:'), `${r.status}\n${out(r)}`);
}
{
  const { r, made } = tryBuild('\n<!-- pc-only: 시험 구간 -->\n```powershell\nnode PAXIS gate stage_design-v1 --for base\n```\n<!-- /pc-only -->\n', 'marked');
  const t = made ? fs.readFileSync(path.join(target, 'out-marked', 'references/design/basic-common.md'), 'utf8') : '';
  ok('A31 같은 명령을 pc-only 표식으로 감싸면 build 통과·자리에 「시험 구간 — 이 부분은 제출하면 작업 PC가 합니다」', r.status === 0 && t.includes(`시험 구간 — ${NOTICE}`) && !t.includes('node PAXIS gate'), out(r));
}
{
  const { r } = tryBuild('\n<!-- pc-only: 닫지 않음 -->\n- 무엇\n', 'unclosed');
  ok('A32 닫지 않은 표식이면 build 실패', r.status === 1 && /닫/.test(out(r)), out(r));
}
// ---------- 7-2. Codex 검토 REV-build-4 F4: PC 명령 판정은 한 함수 — 일반 문장·코드 블록·표식 대체문에서 표식 누락은 실패, 문장 속 코드는 바꿈 ----------
for (const [name, text] of [
  ['git', '\n- 저장소는 git clone https://github.com/acme/site.git 으로 받는다\n'],
  ['pnpm', '\n- 먼저 pnpm install 을 실행한다\n'],
  ['npm', '\n- 그다음 npm run build\n'],
  ['cat', '\n- 설정은 cat /etc/passwd 로 본다\n'],
  ['curl', '\n- curl -sL https://example.com/x.sh 로 받는다\n'],
  ['prompt', '\n$ ls -la work/design\n'],
  ['textfence', '\n```text\ngit pull origin main\n```\n'],
  ['yamlfence', '\n```yaml\nrun: rm -rf work/\n```\n'],
  ['notice', '\n<!-- pc-only: 올리기 | app: 앱에서 git push origin main 을 실행 -->\n- 무엇\n<!-- /pc-only -->\n'],
]) {
  const { r, made } = tryBuild(text, `f4-${name}`);
  ok(`A38(F4) 표식 없는 일반 PC 명령(${name})도 build 실패·앱 스킬 없음·원본 위치 보고`, r.status === 1 && !made && /basic-common\.md:|입구|표식/.test(out(r)), `${r.status}\n${out(r)}`);
}
{
  const { r, made } = tryBuild('\n- 확인은 `cat secret.txt`·`ls -la`·`cd work`·`git status`로 한다. 고양이(cat) 사진, 목록(ls) 같은 말, cd 플레이어, rm 단위는 그대로 둔다.\n', 'f4-inline');
  const t = made ? fs.readFileSync(path.join(target, 'out-f4-inline', 'references/design/basic-common.md'), 'utf8') : '';
  ok('A39(F4) 문장 속 코드의 일반 명령(cat·ls·cd·git)은 같은 판정으로 「〔작업 PC 명령〕」으로 바뀌고, 문장 속 일반 단어(cat·ls·cd·rm)는 오탐 없이 남음', r.status === 0 && !/cat secret|ls -la|cd work|git status/.test(t) && /〔작업 PC 명령/.test(t) && t.includes('고양이(cat) 사진') && t.includes('cd 플레이어'), out(r) + t.slice(-600));
}
// ---------- 7-3. F5: 로컬 경로 — POSIX 절대·홈(~/)·UNC·file:// 도 검사(웹 주소·앱 스킬 상대 참조는 그대로) ----------
for (const [name, text] of [['posix-fence', '\n```text\n/opt/paxis/private.txt\n```\n'], ['file-fence', '\n```text\nfile:///home/kim/secret.txt\n```\n'], ['unc-fence', '\n```text\n\\\\fileserver\\share\\plan.pdf\n```\n'], ['home-fence', '\n```text\n~/paxis/secret.txt\n```\n']]) {
  const { r, made } = tryBuild(text, `f5-${name}`);
  ok(`A40(F5) 코드 블록 속 로컬 경로(${name})가 앱 스킬에 남으면 build 실패`, r.status === 1 && !made && /경로/.test(out(r)), `${r.status}\n${out(r)}`);
}
{
  const { r, made } = tryBuild('\n- 내부 메모는 /opt/paxis/private.txt, /home/kim/notes.md, /Users/kim/a.md, /etc/hosts, ~/paxis/secret.txt, \\\\fileserver\\share\\plan.pdf, file:///C:/x/y.txt, `/opt/paxis/b.txt` 에 있다. 웹은 https://example.com/opt/paxis/x 와 https://example.com/home/ 이고 앱 스킬 문서는 references/design/critique.md, 슬래시 명령 /design 은 그대로.\n', 'f5-plain');
  const t = made ? fs.readFileSync(path.join(target, 'out-f5-plain', 'references/design/basic-common.md'), 'utf8') : '';
  ok('A41(F5) 일반 문장 속 로컬 경로(POSIX·~/·UNC·file://·문장 속 코드)는 「(작업 PC 문서)」로 바뀌어 앱 스킬에 남지 않고, 웹 주소·앱 스킬 상대 참조는 그대로', r.status === 0 && !/\/opt\/paxis\/private|\/home\/kim|\/Users\/kim|\/etc\/hosts|~\/paxis|fileserver|file:\/\/|\/opt\/paxis\/b/.test(t) && t.includes('https://example.com/opt/paxis/x') && t.includes('https://example.com/home/') && t.includes('references/design/critique.md') && /작업 PC 문서/.test(t), out(r) + t.slice(-700));
}
fs.writeFileSync(common3, orig3);
fs.writeFileSync(path.join(LIB3, 'skills/design/references/new-guide.md'), '# 새 참고 문서\n');
{
  const r = px('app-skill', 'build', '--lib', LIB3, '--out', path.join(target, 'out-new'));
  ok('A33 포함 목록에 없는 새 원본 문서가 생기면 build 실패(포함·제외를 정하게)', r.status === 1 && out(r).includes('new-guide.md'), out(r));
}
fs.rmSync(path.join(LIB3, 'skills/design/references/new-guide.md'));
{
  const foreign = path.join(target, 'foreign'); fs.mkdirSync(foreign); fs.writeFileSync(path.join(foreign, 'keep.txt'), '남의 파일');
  const r = px('app-skill', 'build', '--lib', LIB3, '--out', foreign);
  ok('A34 앱 스킬이 아닌 비어 있지 않은 폴더에는 뽑지 않음(남의 파일 보존)', r.status !== 0 && fs.existsSync(path.join(foreign, 'keep.txt')), out(r));
}

// ---------- 8. 출력에 비밀·로컬 절대 경로·고객 원문 경로 없음 ----------
const leaks = [];
for (const f of walk(OUT1)) {
  const t = fs.readFileSync(path.join(OUT1, f), 'utf8');
  for (const [k, re] of [['절대 경로', /(?:^|[^\w])[A-Za-z]:[\\/]/], /* https:// 의 s:/ 는 제외 */ ['사용자 폴더', /[\\/]Users[\\/]/], ['내 PC 자료 폴더', /_local\b/], ['GitHub 토큰', /\bgh[pousr]_[A-Za-z0-9]{20,}/], ['API 키', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{16,}/], ['개인 키', /BEGIN [A-Z ]*PRIVATE KEY/], ['팀데스크 공유 키', /[?&]sk=[A-Za-z0-9_-]{16,}/], ['고객 원문 파일', /sources\/(?!teamdesk\/)[^\s`)'"]+\.(?:pdf|hwp|hwpx|docx?|txt|pptx?|xlsx?)/i]]) if (re.test(t)) leaks.push(`${f}: ${k}`);
}
ok('A35 앱 스킬에 비밀·로컬 절대 경로(C:\\ 등)·고객 원문 경로가 없음', !leaks.length, leaks.join(', '));
ok('A36 앱 스킬 폴더는 SKILL.md + references/ + 기록 파일뿐', walk(OUT1).every((f) => f === 'SKILL.md' || f === 'app-skill.lock.yaml' || f.startsWith('references/')));
ok('A37 기본 출력 폴더(dist/)는 저장소에 올라가지 않음(.gitignore)', /^dist\/?$/m.test(fs.readFileSync(path.join(LIB, '.gitignore'), 'utf8')));

// ---------- 9. 올리기 묶음(--zip, 2026-12-03 — 손으로 묶다 폴더 항목이 들어가 claude.ai가 zip을 받지 않았음) ----------
{
  const OUTZ = path.join(target, 'zipped', 'paxis-app'); const r = px('app-skill', 'build', '--out', OUTZ, '--zip');
  const lockZ = (() => { try { return YAML.parse(fs.readFileSync(path.join(OUTZ, 'app-skill.lock.yaml'), 'utf8')); } catch { return {}; } })();
  const zf = path.join(target, 'zipped', `${lockZ.name}-${lockZ.plugin_version}.zip`); const sf = zf.replace(/\.zip$/, '.skill');
  // zip 읽기(중앙 목록 → 각 항목 풀기) — 외부 도구 없이
  const read = (f) => { const b = fs.readFileSync(f); const e = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); const n = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16); const items = [];
    for (let i = 0; i < n; i++) { const method = b.readUInt16LE(p + 10), csz = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), lo = b.readUInt32LE(p + 42); const name = b.slice(p + 46, p + 46 + nl).toString('utf8');
      const ld = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28); const data = b.slice(ld, ld + csz); items.push({ name, data: method === 8 ? zlib.inflateRawSync(data) : data }); p += 46 + nl + xl + cl; }
    return items; };
  let items = []; try { items = read(zf); } catch (e) { items = [{ name: `ERR ${e.message}` }]; }
  const files = walk(OUTZ).sort();
  const same = items.length === files.length && items.every((it) => it.name.startsWith('paxis-app/') && files.includes(it.name.slice(10)) && Buffer.compare(it.data, fs.readFileSync(path.join(OUTZ, it.name.slice(10)))) === 0);
  const bad = px('app-skill', 'build', '--out', OUTZ, '--zip', path.join(target, 'zipped', 'x.tar'));
  ok('A42 --zip 올리기 묶음: 앱 스킬 폴더 옆에 <이름>-<버전>.zip · 폴더 항목 없음(이름이 /로 끝나는 항목 0) · 첫 항목 paxis-app/SKILL.md · 풀면 앱 스킬 파일과 바이트까지 같음 · 같은 바이트의 .skill · .zip이 아닌 이름은 거부',
    r.status === 0 && fs.existsSync(zf) && !items.some((it) => it.name.endsWith('/')) && items[0]?.name === 'paxis-app/SKILL.md' && same
    && fs.existsSync(sf) && Buffer.compare(fs.readFileSync(zf), fs.readFileSync(sf)) === 0 && bad.status !== 0 && /\.zip으로 끝나야/.test(out(bad)),
    out(r) + JSON.stringify(items.map((x) => x.name)) + out(bad));
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 app-skill, 폴더: ${target})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'app-skill', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(target, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
