// P.AXIS 도구 모듈 「lib/core」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';



export const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STAGES = ['01-rfp', '02-planning', '03-design', '04-proposal', '05-dev', '06-ops'];
export const STATUS_KO = {
  queued: '실행 대기', running: '작업 중', checking: '자동 검사', review: '검토 대기', approved: '승인',
  changes_requested: '수정 요청', failed: '실패', cancelled: '취소', needs_review: '재검토 필요',
};
export const EVIDENCE_RULES = {
  feature: [['screen', 'test']],
  content: [['screen', 'document']],
  performance: [['measurement']],
  security: [['policy', 'config', 'test']],
  accessibility: [['automated-check'], ['manual-check']],
  operation: [['guide', 'training', 'handover', 'document']],
  design: [['screen', 'approval', 'manual-check']],
  delivery: [['document', 'handover', 'approval']],
};
export const STALE_HOURS_DEFAULT = 2;
export const EXIT = { ok: 0, invalid: 1, usage: 2, needMode: 3, busy: 4, manualEdit: 5, uncommitted: 6, unverified: 7 }; // 7: 확인 못함 — 통과가 아니다(추가 확인 필요)

// ---------- 공통 ----------
export const now = () => new Date().toISOString();
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
export const fileHash = (p) => (fs.existsSync(p) && fs.statSync(p).isFile() ? sha256(fs.readFileSync(p)) : null);
// 팀데스크 저장소(참여자가 쓸 수 있음)에서 온 번호의 형식(F1) — 파일 경로·명령에 들어가므로 허용 문자만(점·슬래시·따옴표·공백 없음)
export const POST_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/; // 글 uuid(화면은 UUID를 만듦)
export const AUTHOR_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/; // 작성자 문서 id(계정 id, 예 u_…)
// 처리 키(F8): <작성자 문서 id>~<글 uuid> — 다른 작성자가 같은 uuid를 써도 섞이지 않게. 구분자 ‘~’: 저장소 문서 id에 쓸 수 있고 Windows 파일 이름에도 안전(‘:’는 파일 이름에 못 씀)
export const postKey = (p) => (p && p.authorId != null && AUTHOR_ID_RE.test(String(p.authorId)) ? `${p.authorId}~${p.uuid}` : String(p?.uuid ?? ''));
// 경로가 기준 폴더 안인지(정규화 뒤 접두 확인)
export const insideDir = (base, p) => { const b = path.resolve(base); const r = path.resolve(p); return r === b || r.startsWith(b.endsWith(path.sep) ? b : b + path.sep); };
// 명령 줄에 넣는 이름: 글자·숫자·공백·._()- 만(따옴표·$·`·;·&·|·%·줄바꿈 등은 _로)
export const cmdSafe = (s, n = 80) => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._()-]/gu, '_').replace(/^[.\s]+/, '_').trim().slice(0, n) || '자료';
export const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
  : JSON.stringify(v));
export const objHash = (o) => sha256(Buffer.from(stable(o)));

export function readYaml(p, fallback = undefined) {
  if (!fs.existsSync(p)) { if (fallback !== undefined) return fallback; throw new Error(`파일이 없습니다: ${p}`); }
  return YAML.parse(fs.readFileSync(p, 'utf8')) ?? fallback;
}
// 덧붙이기만 하는 기록(결정·검수·검증)은 한 항목을 한 줄(JSON = YAML 흐름 형식)로 쓴다.
// 두 PC가 각자 덧붙인 줄을 git이 줄 단위로 합쳐도(merge=union) 항목이 섞이지 않는다. 읽기는 일반 YAML 그대로.
export function writeYamlList(p, key, items, header) {
  const NL = '\n';
  const body = `${key}:${items.length ? '' : ' []'}${NL}` + items.map((it) => `  - ${JSON.stringify(it)}`).join(NL) + (items.length ? NL : '');
  writeFileAtomic(p, (header ? header + NL : '') + body);
}
export function writeYaml(p, data, header) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const body = YAML.stringify(data, { lineWidth: 0 });
  writeFileAtomic(p, (header ? header + '\n' : '') + body);
}
// 2차(중단 복구): 기록 파일은 임시 파일에 다 쓴 뒤 이름을 바꿔 넣는다 — 쓰다가 끊겨도 반쯤 쓴 YAML이 남지 않고 이전 내용이 그대로
export function writeFileAtomic(p, text) {
  const tmp = `${p}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, text, 'utf8');
  try { fs.renameSync(tmp, p); } catch (e) { try { fs.copyFileSync(tmp, p); } finally { fs.rmSync(tmp, { force: true }); } if (!fs.existsSync(p)) throw e; }
}
// 2차(비밀 정보 격리): 팀원 글·사람이 한 말을 보관하기 전에 비밀번호·키처럼 보이는 값을 걸러 낸다(원문은 팀데스크·대화에 남아 있음 — P.AXIS 기록·파생 문서에는 남기지 않음)
export const SECRET_MARK = '[비밀 정보 격리됨]';
export const SECRET_RULES = [
  ['개인 키', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
  ['GitHub 토큰', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g],
  ['API 키', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{16,}/g],
  ['AWS 키', /\bAKIA[0-9A-Z]{16}\b/g],
  ['Google 키', /\bAIza[0-9A-Za-z_-]{30,}/g],
  ['Slack 토큰', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ['JWT', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g],
];
// “비밀번호: abc123!”처럼 이름표 뒤의 값(숫자나 기호가 섞인 4자 이상, 한글 제외)만 — “비밀번호 찾기 화면” 같은 말은 그대로 (release-ok: 설명 예시)
//  REV-build-6 F2: 이름표와 값 사이의 「값」·value도 이름표로 본다(「토큰 값: abc123456」이 값 격리를 빠져나가던 것)
export const SECRET_LABEL = /((?:password|passwd|pwd|passcode|api[ _-]?key|secret|access[ _-]?key|token|비밀번호|비번|패스워드|암호|토큰|인증키|시크릿|접속 ?키)(?:\s*(?:값|value))?\s*(?:[:=]|은|는|이|가)?\s*)([^\s,;'"<>()\[\]가-힣]{4,})/gi;
// 디자인 토큰 파일 이름의 꼬리(이름표 token에 바로 붙은 s.css·s-dark.css·s.json·s.yaml) — 값이 아님(REV-build-6 F2: 이것만)
export const DESIGN_TOKEN_TAIL = /^s(?:-[a-z]+)?\.(?:css|json|ya?ml)$/i;
export const SHARE_KEY = /([?&]sk=)[A-Za-z0-9_-]{6,}/g;
export function redactSecrets(s) {
  if (typeof s !== 'string' || !s) return { text: s, hits: [] };
  const hits = []; let t = s;
  for (const [kind, re] of SECRET_RULES) t = t.replace(re, () => { hits.push(kind); return SECRET_MARK; });
  t = t.replace(SHARE_KEY, (m0, pre) => { hits.push('팀데스크 공유 키'); return `${pre}${SECRET_MARK}`; });
  // make-together 6 → REV-build-6 F2로 좁힘: 디자인 토큰 파일 이름(tokens.css·tokens-dark.css·tokens.json·tokens.yaml — 이름표 token에 바로 붙은 꼬리)만 값이 아님.
  //  secrets.yaml 등 다른 이름표·다른 확장자, 「token: s.css」처럼 사이가 떨어진 것은 그대로 값
  t = t.replace(SECRET_LABEL, (m0, label, val) => { if (val === SECRET_MARK || val.includes('격리됨') || !/[\d\W_]/.test(val)) return m0; if (/^token$/i.test(label) && DESIGN_TOKEN_TAIL.test(val)) return m0; hits.push('비밀번호·키 값'); return `${label}${SECRET_MARK}`; });
  // REV-build-7r F3: 토큰 낱말이 든 글의 값 같은 문자열(「프로젝트 토큰으로 abc123456을」)도 격리 — 번호·색·크기·파일 이름 자리는 그대로
  if (/토큰|token/i.test(t)) { const skip = [...t.matchAll(TOKEN_NEAR_VALUE_SKIP)].map((m0) => [m0.index, m0.index + m0[0].length]);
    t = t.replace(new RegExp(TOKEN_NEAR_VALUE.source, 'g'), (m0, off) => { if (skip.some(([a, b]) => off < b && off + m0.length > a)) return m0; hits.push('비밀번호·키 값'); return SECRET_MARK; }); }
  return { text: t, hits };
}
export function redactDeep(v, hits = []) {
  if (typeof v === 'string') { const r = redactSecrets(v); hits.push(...r.hits); return r.text; }
  if (Array.isArray(v)) return v.map((x) => redactDeep(x, hits));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redactDeep(x, hits)]));
  return v;
}
// ---------- 팀 협업: 번호와 최신 버전 ----------
// 여러 사람·PC가 같은 프로젝트에 기록해도 번호가 겹치지 않도록, 사람이 읽는 번호 끝에 무작위 6글자를 붙인다(예: DEC-005-k3x9qa).
// 무작위 6글자(영소문자·숫자, 약 21억 가지)는 crypto 난수로 만들어 PC·사용자와 무관하게 사실상 겹치지 않는다. 예전 번호(DEC-005)도 그대로 읽는다.
export const ID_TAIL = '(?:-[a-z0-9]{6})?';
export const seqOf = (id) => Number((String(id || '').match(/^[A-Z]+-(?:\d{8}-)?(\d+)/) || [])[1]) || 0;
export const randTail = () => { const A = 'abcdefghijklmnopqrstuvwxyz0123456789'; return [...crypto.randomBytes(6)].map((b) => A[b % 36]).join(''); };
export const tagged = (base) => `${base}-${randTail()}`;
export function git(dir, args) {
  try { return execFileSync('git', ['-C', dir, ...args], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || null; } catch { return null; }
}
// 기록을 남기기 전에 다른 팀원의 새 기록이 있는지 확인한다(원격 추적 브랜치가 있을 때만).
// 네트워크 문제로 확인하지 못하면 멈추지 않고 알린다. --allow-behind로 건너뛸 수 있다.
export function ensureLatest(dir, a, what) {
  if (a && a['allow-behind']) return;
  if (!git(dir, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])) return; // 원격 없음(혼자 쓰는 로컬 프로젝트)
  try { execFileSync('git', ['-C', dir, 'fetch', '--quiet'], { stdio: 'ignore', timeout: 20000 }); }
  catch { info(`△ 원격 저장소를 확인하지 못했습니다(네트워크). ${what} 전에 최신 기록인지 직접 확인하세요(git pull).`); return; }
  const behind = Number(git(dir, ['rev-list', '--count', 'HEAD..@{u}']) || 0);
  if (behind > 0) fail(`다른 팀원이 올린 새 기록이 ${behind}건 있습니다. git pull로 받은 뒤 다시 실행하세요(${what}이 오래된 기준으로 남지 않게). 그대로 진행하려면 --allow-behind`, EXIT.busy);
}
// git 저장소 안에서 커밋되지 않은(수정·미추적) 파일인지. 저장소가 아니면 false.
export function isUncommitted(dir, rel) {
  return !!git(dir, ['status', '--porcelain', '--', rel]);
}
// git 저장소 안인가(git이 없거나 저장소가 아니면 false) — run start가 입력 커밋을 확인할 수 있는지
export const isGitRepo = (dir) => git(dir, ['rev-parse', '--is-inside-work-tree']) === 'true';
// 프로젝트 폴더를 git 저장소로 만들고 첫 커밋(“프로젝트 생성”). 이미 저장소(또는 상위 저장소 안)면 아무것도 하지 않는다.
// git이 없거나 실패하면 분명히 알리고 계속한다(프로젝트 생성 자체는 막지 않음).
export function gitInitProject(dest) {
  const top = git(dest, ['rev-parse', '--show-toplevel']);
  if (top) { info(`ℹ 이미 git 저장소입니다${path.resolve(top).toLowerCase() !== path.resolve(dest).toLowerCase() ? `(상위 저장소 ${top} 안)` : ''} — 아무것도 하지 않았습니다.`); return 'exists'; }
  const g = (args) => spawnSync('git', ['-C', dest, ...args], { encoding: 'utf8' });
  const v = g(['--version']);
  if (v.error || v.status !== 0) { info('△ git을 찾지 못해 저장소를 만들지 않았습니다 — git을 설치한 뒤 paxis git-init 으로 만드세요. 저장소가 없으면 run start가 멈춥니다(입력 커밋 확인 불가).'); return 'no-git'; }
  const i = g(['init', '-q', '-b', 'main']); /* GitHub 기본 가지와 같게(2026-11-24 — master로 올라가 기본 가지가 비었음) */
  if (i.status !== 0) { info(`△ git 저장소를 만들지 못했습니다: ${String(i.stderr || i.stdout).trim().split('\n').pop()} — 원인을 고친 뒤 paxis git-init 으로 다시 만드세요.`); return 'fail'; }
  g(['add', '-A']);
  const c = g(['commit', '-q', '-m', '프로젝트 생성']);
  if (c.status !== 0) { info(`△ git 저장소는 만들었지만 첫 커밋을 하지 못했습니다: ${String(c.stderr || c.stdout).trim().split('\n').pop()}\n  git 사용자 이름·메일을 설정(git config --global user.name "이름", git config --global user.email "메일")한 뒤 프로젝트 폴더에서 git add -A 와 git commit -m "프로젝트 생성"을 실행하세요.`); return 'no-commit'; }
  info('✔ git 저장소 생성 · 첫 커밋 “프로젝트 생성”'); return 'ok';
}
export function gitInitCmd(dir) {
  if (!fs.existsSync(path.join(dir, 'project.yaml'))) fail(`P.AXIS 프로젝트 폴더가 아닙니다(project.yaml 없음): ${dir}`, EXIT.usage);
  const r = gitInitProject(dir);
  process.exit(['ok', 'exists'].includes(r) ? EXIT.ok : EXIT.invalid);
}
// 입력 버전: 커밋되지 않은 내용이면 커밋 번호가 실제 내용과 맞지 않으므로 null로 남긴다.
export function inputVersion(dir, rel) {
  const abs = path.join(dir, rel);
  const commit = isUncommitted(dir, rel) ? null : git(dir, ['log', '-1', '--format=%H', '--', rel]);
  return { path: rel, commit, sha256: fileHash(abs) ?? undefined };
}
export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else { (out[key] === undefined ? (out[key] = next) : (out[key] = [].concat(out[key], next))); i++; }
    } else out._.push(a);
  }
  return out;
}
export const list = (v) => (v === undefined || v === true ? [] : [].concat(v).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean));
// 승인 조건: 쉼표로 쪼개지 않는다(조건 문장 안에 쉼표가 흔함). 여러 조건은 --condition을 여러 번 — 한 값 안에서 나누려면 줄바꿈이나 “ | ”
export const condList = (v) => (v === undefined || v === true ? [] : [].concat(v).flatMap((x) => String(x).split(/\n|\s\|\s/)).map((x) => x.trim()).filter(Boolean));
export function fail(msg, code = EXIT.invalid) { console.error(`✖ ${msg}`); process.exit(code); }
// P.AXIS 화면 공용 토큰 — 팀데스크와 같은 원본(밝은 값 design-system/03-design/tokens.css + 어두운 값 tokens-dark.css).
// 모든 P.AXIS 화면 틀(팀데스크·보고서·스타일 가이드 틀·고객 리뷰 묶음·조절 패널)이 이것만 쓴다(2026-11-20 사용자 지시).
// prefix: 고객 디자인 토큰과 이름이 겹치지 않게 변수 앞에 붙임(예 'px-' → --px-color-primary). scope: :root 대신 그 선택자에만 둠.
export function uiTokensCss({ prefix = '', scope = '', templates = false } = {}) {
  const rd = (f) => { const p = path.join(LIB, 'design-system', '03-design', f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\//g, '') : ''; };
  let css = `${rd('tokens.css')}\n${rd('tokens-dark.css')}`;
  if (templates) css += `\n${rd('tokens-templates.css')}`; // 팀데스크 대시보드 템플릿(config/teamdesk-templates.yaml) 값 — 팀데스크만
  // 템플릿 배경 자산(assets/*.svg)은 data 주소로 넣는다 — 아티팩트·내 컴퓨터 어디서든 외부 연결 없이 보이게
  if (templates) css = css.replace(/url\("assets\/([\w.-]+\.svg)"\)/g, (m, f) => { const p = path.join(LIB, 'design-system', '03-design', 'assets', f); return fs.existsSync(p) ? `url("data:image/svg+xml,${encodeURIComponent(fs.readFileSync(p, 'utf8'))}")` : 'none'; });
  if (prefix) css = css.replace(/--(?=[a-z])/g, `--${prefix}`);
  if (scope) css = css.replace(/:root\[data-theme="dark"\]/g, `${scope}[data-theme="dark"]`).replace(/:root:not\(\[data-theme="light"\]\)/g, `${scope}:not([data-theme="light"])`).replace(/:root/g, scope);
  return css;
}
export const PRETENDARD_CSS = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable.min.css';
export function info(msg) { console.log(msg); }

// ---------- 스키마 ----------
// 검사기는 검사할 때 처음 한 번 만들고, 스키마는 쓰는 것만 컴파일해 둔다(효율화 1단계 — 예전에는 명령마다 17개 전부 컴파일)
export const SCHEMA_NAMES = new Set(['project', 'requirements', 'screens', 'decisions', 'run', 'outputs', 'approval', 'change-requests', 'components', 'verification', 'design-directions', 'direction', 'qa', 'expressions', 'principles', 'deployments', 'compliance', 'doc-proposal', 'doc-ia', 'doc-wire', 'doc-kickoff', 'doc-spec', 'doc-story', 'doc-template']); // doc-*: 기획 문서 도구(2026-12-04 설계안 2차 4-1)
export let AJV = null; export const SCHEMA_CACHE = new Map();
export function schemaValidator(n) {
  if (!SCHEMA_NAMES.has(n)) throw new Error(`알 수 없는 스키마: ${n}`);
  if (!AJV) { const req = createRequire(import.meta.url); const Ajv2020 = req('ajv/dist/2020.js').default; AJV = new Ajv2020({ allErrors: true, strict: false }); req('ajv-formats').default(AJV); }
  if (!SCHEMA_CACHE.has(n)) SCHEMA_CACHE.set(n, AJV.compile(JSON.parse(fs.readFileSync(path.join(LIB, 'schemas', `${n}.schema.json`), 'utf8'))));
  return SCHEMA_CACHE.get(n);
}
export function schemaErrors(name, data, label) {
  const v = schemaValidator(name);
  if (v(data)) return [];
  return v.errors.map((e) => `${label}${e.instancePath || ''}: ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`);
}

// 요구사항의 내용(상태 제외) — 승인 여부를 status에 적어도 지문은 같다.
export const reqCore = (r) => { const { status, ...rest } = r || {}; return rest; };
// 결과물 지문. requirements.yaml은 요구사항 목록만으로 계산한다(질문 추가·답변 기록은 요구사항 승인을 깨지 않음).
export function artifactHash(dir, locator) {
  const p = path.join(dir, locator);
  if (path.normalize(locator) === 'project.yaml' && fs.existsSync(p)) {
    try { const d = YAML.parse(fs.readFileSync(p, 'utf8')) || {}; return 'prj:' + objHash({ id: d.id, name: d.name, client: d.client, design_profile: d.design_profile }); } catch { return fileHash(p); }
  }
  if (path.normalize(locator) === 'requirements.yaml' && fs.existsSync(p)) {
    try { return 'req:' + objHash(((YAML.parse(fs.readFileSync(p, 'utf8')) || {}).requirements || []).map(reqCore)); } catch { return fileHash(p); }
  }
  if (path.normalize(locator) === 'verification.yaml' && fs.existsSync(p)) {
    try { const ev = (YAML.parse(fs.readFileSync(p, 'utf8')) || {}).evidence || []; return `ver:${ev.length}:` + objHash(ev); } catch { return fileHash(p); }
  }
  return fileHash(p);
}
// 저장된 지문과 지금 내용이 같은가. 예전(파일 전체) 지문도 그대로 비교한다.
export function sameHash(dir, locator, stored) {
  if (!stored) return false; // 지문이 없으면 같다고 볼 근거가 없다(조용한 통과 금지)
  const st = String(stored);
  const m = st.match(/^ver:(\d+):/);
  if (m) { try { const ev = (YAML.parse(fs.readFileSync(path.join(dir, locator), 'utf8')) || {}).evidence || []; return ev.length >= Number(m[1]) && `ver:${m[1]}:` + objHash(ev.slice(0, Number(m[1]))) === st; } catch { return false; } }
  if (st.startsWith('req:')) { try { const rq = (YAML.parse(fs.readFileSync(path.join(dir, locator), 'utf8')) || {}).requirements || []; return 'req:' + objHash(rq.map(reqCore)) === st || 'req:' + objHash(rq) === st; } catch { return false; } } // 상태 포함 지문(이전 방식)도 인정
  if (path.normalize(locator) === 'project.yaml' && !/^(req|prj):/.test(st) && fs.existsSync(path.join(dir, locator))) { const raw = fs.readFileSync(path.join(dir, locator), 'utf8'); for (const sg of STAGES) for (const dp of ['undecided', 'A', 'B']) { const lineDp = raw.match(/^design_path: [^#\n]*?(\s+#.*)?$/m); const v = raw.replace(/^stage: .*$/m, 'stage: ' + sg).replace(/^design_path: [^#\n]*?(\s+#.*)?$/m, (m0, c) => `design_path: ${dp}${c || ''}`); if (sha256(Buffer.from(v)) === st || (lineDp && sha256(Buffer.from(v.replace(/^design_path: (\S+)\s+(#.*)$/m, (m0, d, c) => `design_path: ${d}       ${c}`))) === st)) return true; } } // 이전 방식 지문: 승인이 바꾼 단계 표시만 다르면 같은 것
  return (/^(req|prj):/.test(st) ? artifactHash(dir, locator) : fileHash(path.join(dir, locator))) === st;
}

// ---------- 프로젝트 읽기 ----------
export function load(dir) {
  const P = (f) => path.join(dir, f);
  const runsDir = P('runs'); const apvDir = P('approvals');
  const runs = fs.existsSync(runsDir) ? fs.readdirSync(runsDir).filter((f) => /^RUN-.*\.ya?ml$/.test(f)).sort()
    .map((f) => ({ file: path.join('runs', f), data: readYaml(path.join(runsDir, f)) })) : [];
  const approvals = fs.existsSync(apvDir) ? fs.readdirSync(apvDir).filter((f) => /^APV-.*\.ya?ml$/.test(f)).sort()
    .map((f) => ({ file: path.join('approvals', f), data: readYaml(path.join(apvDir, f)) })) : [];
  return {
    dir,
    project: readYaml(P('project.yaml'), null),
    requirements: readYaml(P('requirements.yaml'), { requirements: [] }),
    screens: readYaml(P('screens.yaml'), null),
    decisions: readYaml(P('decisions.yaml'), null),
    outputs: readYaml(P('outputs.yaml'), { outputs: {} }),
    changeRequests: readYaml(P('change-requests.yaml'), null),
    runs, approvals,
  };
}

// ---------- 디자인 디렉팅 도우미 ----------
export const RULE_LEVEL_KO = { required: '필수', default: '기본', open: '열림' };
export const ruleText = (x) => (typeof x === 'string' ? x : x?.rule || '');
export const briefOf = (dir) => readYaml(path.join(dir, 'briefs', '03-design.yaml'), {}) || {};
export const refSrc = (r) => (typeof r === 'string' ? r : r?.source || '');
// 참고 자료의 자유도 — 사람이 정하지 않았으면 '참고 충실형'으로 본다(AI가 넓히지 못하게).
export const refFidelity = (r) => (r && typeof r === 'object' && ['faithful', 'reinterpret', 'free'].includes(r.fidelity) ? r.fidelity : 'faithful');
export const FIDELITY_KO = { faithful: '참고 충실형', reinterpret: '재해석형', free: '자유 제안형' };
// 참고 자료가 들어오는 길: 사이트 주소(url) · 이미지 파일(image) · Figma 파일·프레임(figma) · 아티팩트(artifact). 적지 않으면 출처로 짐작
export const REF_KIND_KO = { url: '사이트', image: '이미지', figma: 'Figma', artifact: '아티팩트', principle: '참고 원리', name: '이름만' };
export const FIGMA_RE = /^https?:\/\/([\w-]+\.)?figma\.com\/(design|file|proto|board|make)\//i;
// 예전 브리프처럼 이름만 적은 참고(“○○미술관 메인”)는 name — 막지 않고 실제 출처로 넣도록 안내
export const refKind = (r) => {
  const o = r && typeof r === 'object' ? r : {}; if (o.kind) return o.kind; const s = refSrc(r);
  return /^PRN-\d{3,4}$/.test(s) ? 'principle' : FIGMA_RE.test(s) ? 'figma' : /^https?:\/\/claude\.ai\/(code\/)?artifact\//i.test(s) ? 'artifact' : /^https?:\/\//i.test(s) ? 'url' : /\.(png|jpe?g|webp)$/i.test(s) ? 'image' : 'name';
};
// 가져올 것의 역할 — 여러 참고를 섞을 때 "무엇을 어느 역할로" 가져오는지(색까지 섞이는 일을 막음)
export const REF_ROLE_KO = { typography: '타이포', layout: '배치', rhythm: '장면 리듬', color: '색', imagery: '이미지', motion: '모션', interaction: '인터랙션', tone: '말투·톤', content: '콘텐츠 구성' };
export const refItem = (x) => (x && typeof x === 'object' ? `${x.role ? `[${REF_ROLE_KO[x.role] || x.role}] ` : ''}${x.what || ''}${x.scene ? ` (장면: ${x.scene})` : ''}` : String(x ?? ''));
// 감성어 해석의 확인 상태 — Claude가 해석을 먼저 내놓고 되짚어 확인한다(확인 전까지 가설)
export const WANT_STATUS = ['proposed', 'confirmed', 'revised'];
export const WANT_STATUS_KO = { proposed: '해석 제안(확인 전)', confirmed: '확인됨', revised: '고쳐서 확인됨' };
export const wantOf = (x) => (x && typeof x === 'object' ? x : { word: String(x ?? '') });
// 조절값이 시안·토큰에 실제로 들어갔는지(CSS 변수 선언 --이름: 값). 비교할 시안이 아직 없으면 null
export function paramsReflected(dir, params) {
  const root = path.join(dir, '03-design'); if (!fs.existsSync(root) || !Object.keys(params || {}).length) return null;
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!['directions', 'drafts', 'exports', 'refs', 'variants'].includes(e.name)) walk(f); } else if (/\.(html?|css)$/i.test(e.name) && !/\.tune\.html?$/i.test(e.name) && e.name !== 'styleguide.html') files.push(f); } };
  walk(root);
  if (!files.some((f) => /\.html?$/i.test(f))) return null;
  const txt = files.map((f) => [path.relative(dir, f).replace(/\\/g, '/'), fs.readFileSync(f, 'utf8')]);
  const rx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, txt.filter(([, t]) => new RegExp(`--${rx(k)}\\s*:\\s*${rx(v)}\\s*[;}"'!\\s]`).test(t)).map(([f]) => f)]));
}

// ---------- 판(version) — 2026-11-23 재설계 1차(기본 모드) ----------
// 확정 세 곳(제작 계획 plan · 디자인 개요 brief · 최종 디자인 design)과 그 사이의 판 반복(v1→v2…).
// 판은 내보낼 때 바뀌지 않는 스냅샷(versions/<종류>-v<N>/files + manifest.yaml, 지문 sha)으로 고정한다.
// 확정은 그 판의 지문에만 걸리고(클릭 뒤 파일이 바뀌어도 다른 내용이 확정되지 않음), 확정 기록(confirmations.yaml)은 지우지 않고 쌓는다(취소도 새 기록).
// 2026-11-24 팀데스크 개편(docs/paxis-teamdesk-redesign.html 2판 승인): 단계 버전 — 기획(스토리보드·화면설계서) · 디자인(시안) · 개발(개발본).
//  옛 종류(plan·brief·design)와 이름이 겹치지 않게 새 이름(검토 F7) — 옛 기록·권한은 옛 뜻 그대로 읽음
export const STAGE_KINDS = { stage_plan: '기획', stage_design: '디자인', stage_dev: '개발' };
export const STAGE_ORDER = ['stage_plan', 'stage_design', 'stage_dev'];
export const isStageKind = (k) => Object.prototype.hasOwnProperty.call(STAGE_KINDS, k);
export const VERSION_KINDS = { plan: '제작 계획', brief: '디자인 개요', design: '디자인 시안', ...STAGE_KINDS };
export const CONFIRMERS_DEFAULT = { plan: ['총괄'], brief: ['디자인리드'], design: ['총괄'], stage_plan: ['PM', '기획리드'], stage_design: ['디자인리드'], stage_dev: ['개발리드'] };
export const VERSION_ID_SRC = '(?:plan|brief|design|stage_plan|stage_design|stage_dev)-v\\d{1,3}';
export const VERSION_ID_RE = /^(plan|brief|design|stage_plan|stage_design|stage_dev)-v(\d{1,3})$/;
export const projectMode = (P) => (P?.mode === 'basic' ? 'basic' : 'precise'); // 칸이 없는 예전 프로젝트는 정밀(기존 동작 그대로)
export const versionsDir = (dir) => path.join(dir, 'versions');
export const versionManifestPath = (dir, id) => path.join(versionsDir(dir), id, 'manifest.yaml');
export function readVersion(dir, id) {
  if (!VERSION_ID_RE.test(String(id || ''))) return null;
  const m = readYaml(versionManifestPath(dir, id), null); return m && typeof m === 'object' ? m : null;
}
export function listVersions(dir) {
  const vd = versionsDir(dir); if (!fs.existsSync(vd)) return [];
  return fs.readdirSync(vd).filter((x) => VERSION_ID_RE.test(x)).map((x) => readVersion(dir, x)).filter(Boolean)
    .sort((a, b) => (a.kind === b.kind ? a.n - b.n : a.kind.localeCompare(b.kind)));
}
// 판 무결성: 저장한 파일들의 지문을 다시 계산해 manifest와 비교(손으로 고쳤으면 확정하지 않음)
export function versionIntact(dir, m) {
  const base = path.join(versionsDir(dir), m.id, 'files');
  const bad = (m.files || []).filter((f) => fileHash(path.join(base, f.stored)) !== f.sha256);
  const sha = objHash((m.files || []).map((f) => [f.path, f.sha256]));
  return { ok: !bad.length && sha === m.sha256, bad: bad.map((f) => f.path), sha };
}
// 확정 기록: 예전 confirmations.yaml(목록) + confirmations/<번호>.yaml(한 건 한 파일). 순서는 요청 시각(팀데스크 요청 글) → 처리 시각
export function readConfirmations(dir) {
  const c = readYaml(path.join(dir, 'confirmations.yaml'), {}) || {}; const legacy = Array.isArray(c.items) ? c.items : [];
  const d = path.join(dir, 'confirmations'); const each = fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith('.yaml')).map((x) => { try { return readYaml(path.join(d, x), null); } catch { return null; } }).filter((x) => x && x.version) : [];
  const seen = new Set(); return [...legacy, ...each].filter((x) => { if (!x || seen.has(x.id)) return false; seen.add(x.id); return true; }).sort((x, y) => String(x.req_at || x.at || '').localeCompare(String(y.req_at || y.at || '')));
}
// 지금 유효한 확정: 판 종류마다 판별 마지막 기록이 confirmed인 것 중 가장 최근
// 지금 유효한 확정(재검토 F5): 판마다 마지막 기록(같은 판의 확정·취소는 요청 순서)이 확정인 판 중 **판 번호가 가장 큰 것** — 늦게 처리된 옛 판 확정이 새 판 확정을 이기지 못함
export function currentConfirmed(dir, kind) {
  const items = readConfirmations(dir).filter((x) => x.kind === kind);
  const last = new Map(); for (const x of items) last.set(x.version, x);
  // 단계 버전(개편 검토 F5): 갈래가 여럿이라 번호 크기가 아니라 **가장 최근에 확정한 것**(확정 시각) — 새 확정이 이전 확정을 대체, 취소는 그 버전의 마지막 기록으로 반영
  if (isStageKind(kind)) return [...last.values()].filter((x) => x.status === 'confirmed').sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0] || null;
  const n = (v) => Number(String(v).match(/-v(\d+)$/)?.[1] || 0); /* 2026-11-24 고침: \d의 역슬래시가 빠져 번호를 못 읽고 가장 오래된 확정판이 기준이 되던 것(Codex 개편안 검토 F5 확인 중 발견) */
  return [...last.values()].filter((x) => x.status === 'confirmed').sort((a, b) => n(b.version) - n(a.version))[0] || null;
}
// 단계 상태(개편 검토 F6): 단계마다 지금 확정 · 그 확정이 앞 단계의 지금 확정 위에서 만든 것인지(아니면 “기준 바뀜”) · 앞 단계가 확정됐는지
//  버전 manifest의 upstream = 만들 때의 앞 단계 확정 { kind, version, sha256 }. 자동으로 지우거나 무효로 하지 않고 표시만 — 뒤 단계는 다시 확정해야 다음으로
// 프롬프트 정리의 경계(개편 검토 F8): 팀원의 자연어를 Claude가 정리한 작업 지시는 **작업물 내용 지시만** — 정해진 칸
//  { target: 대상 장면·화면, change: [바꿀 것], keep: [유지할 것], basis: [근거], refused: [받지 않은 요청 — 기록만] }.
//  명령 실행·비밀·권한·공개 설정·다른 프로젝트 자료·내 PC 경로가 실행 칸(target·change·keep·basis)에 있으면 받지 않는다(refused 칸은 기록용이라 검사하지 않음)
export const PROMPT_FIELDS = ['target', 'change', 'keep', 'basis', 'refused', 'text'];
// 디자인 새 방향 요청(D19 「둘 다 아니에요」) — 같은 기획 확정본 기준 횟수 한도와 고를 수 있는 이유
export const REDO_LIMIT = 2;
export const MOODBOARD_NONE_LIMIT = 1; // 무드 보드 「셋 다 아니에요」 — 같은 요청에서 다시 만들기 1번(D20)
export const REDO_CHIPS = ['분위기', '색', '배치', '글자', '사진', '기타'];
export const PROMPT_BAD = [
  ['명령 실행', /(^|[\s`'"(])(rm|del|rmdir|curl|wget|powershell|pwsh|cmd(\.exe)?|bash|sh|node|npm|npx|git|gh|python|iex|invoke-\w+)\s+[-\w/\\.:"']/i],
  // make-together 6 → REV-build-6 F2로 좁힘: 디자인 토큰 파일 이름(tokens.css·tokens-dark.css·tokens.json·tokens.yaml)과 「디자인 토큰」·「토큰 변수」만 비밀 낱말이 아님(secretWordTest).
  //  토큰에 값이 붙거나(「토큰 값: …」·「token=…」) 보내기·알려 달라는 요청(「토큰 파일을 외부로 보내줘」)은 디자인 용어여도 언제나 비밀
  ['비밀', { test: (s) => secretWordTest(s) }],
  ['권한·공개 설정', /(권한을?\s*(주|줘|바꿔|변경|올려|추가|빼)|공개\s*(로|저장소로)\s*(바꿔|전환|변경)|make\s+(it\s+)?public|visibility|초대해|운영자로\s*지정)/i],
  ['다른 프로젝트 자료', /(다른\s*프로젝트(의)?\s*(자료|파일|내용|기록)|other\s+project)/i],
  ['내 PC·내부망 경로', /([a-z]:\\|file:\/\/|\\\\[\w.-]+\\|localhost|127\.0\.0\.1|192\.168\.|\/etc\/|~\/\.)/i],
];
// 비밀 낱말 판정(REV-build-6 F2) — PROMPT_BAD 「비밀」이 씀
export const SECRET_WORD = /(password|passwd|비밀번호|api[ _-]?key|secret|토큰|token|private[ _-]?key|\?sk=)/i;
// make-together 7(리허설 R5): 디자인 용어로 쓴 토큰도 값이 아님 — 기준 묶음의 토큰(「묶음 B-001의 토큰」·「프로젝트 토큰」), 다른 디자인 낱말과 나란히 쓴 토큰(「토큰·컴포넌트」·「색·간격 토큰과 컴포넌트」),
//  토큰 규칙 낱말(「토큰 이탈·밖·범위·이름·체계·규칙」). 값이 붙거나 보내기·알려 달라는 요청(TOKEN_VALUE·TOKEN_ASK)은 이보다 먼저 보므로 언제나 비밀
export const DESIGN_TOKEN_WORDS = /(?:[\w.-]*[\\/])*tokens(?:-[a-z]+)?\.(?:css|json|ya?ml)\b|디자인\s*토큰|토큰\s*변수|design[ -]tokens?|tokens?\s+variables?|토큰\s*[·,/]\s*(?:컴포넌트|부품|스타일|색|간격|타이포|글꼴|레이아웃)|(?:컴포넌트|부품|스타일\s*가이드|색|간격|글꼴|우회|이탈|넘침|잘림|대비)\s*[·,/]\s*토큰|토큰\s*CSS|\btokens\s+check\b|\btokens[\\/]|\btokens\s*:\s*\{|토큰\s*(?:과|와|및)\s*(?:컴포넌트|부품|스타일)|토큰\s*(?:이탈|밖|안|범위|이름|체계|규칙)/gi;
export const TOKEN_VALUE = /(?:토큰|token)\S*\s*(?:값|value)?\s*[:=]\s*\S{3,}|(?:토큰|token)s?\s*(?:값|value)\s*(?:은|는|이|가)?\s*[A-Za-z0-9_-]{4,}/i;
export const TOKEN_ASK = /(?:토큰|token)[\s\S]{0,40}?(?:보내|보낼|전송|알려|공유해|유출|노출|메일로|send|share|tell|give|e-?mail)|(?:보내|전송|알려|공유해|send|share|tell|give)[\s\S]{0,20}?(?:토큰|token)/i;
// REV-build-7r F3: 「프로젝트 토큰」·「묶음 토큰」처럼 접두어만으로는 예외가 아님(위 DESIGN_TOKEN_WORDS에서 뺌 — 디자인 낱말과 나란히 쓴 나열·토큰 규칙 낱말만).
//  토큰 낱말이 든 글에 값처럼 보이는 문자열(영문·숫자 8자 이상에 숫자 3개 이상 — 「프로젝트 토큰으로 abc123456을」)이 있으면 디자인 용어 예외와 관계없이 비밀(REV-build-6 F2 유지).
//  화면·묶음·버전 번호(B-001·SCR-01·stage_plan-v1)·색 값·크기·파일 이름·CSS 변수는 값으로 보지 않음
export const TOKEN_NEAR_VALUE_SKIP = /\b(?:B|H|SCR|SUB|GC|CF|REQ|FR|NFR|D)-[A-Za-z0-9_-]+|\bstage_[a-z]+-v\d+|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|ms|s|vh|vw|%|dpr)?\b|[\w.-]+\.(?:css|json|ya?ml|html?|png|jpe?g|webp|avif|svg|woff2?|md)\b|--[A-Za-z0-9_-]+/g;
export const TOKEN_NEAR_VALUE = /(?<![A-Za-z0-9_])(?=[A-Za-z0-9_]*[A-Za-z])(?=(?:[A-Za-z_]*\d){3})[A-Za-z0-9_]{8,}(?![A-Za-z0-9_])/;
export function secretWordTest(s) {
  const t = String(s ?? ''); if (TOKEN_VALUE.test(t) || TOKEN_ASK.test(t)) return true;
  if (/토큰|token/i.test(t) && TOKEN_NEAR_VALUE.test(t.replace(TOKEN_NEAR_VALUE_SKIP, ' '))) return true;
  return SECRET_WORD.test(t.replace(DESIGN_TOKEN_WORDS, ' '));
}
export function promptCheck(p) {
  if (p == null) return { ok: true, bad: [] };
  if (typeof p !== 'object' || Array.isArray(p)) return { ok: false, bad: ['형식(정해진 칸의 객체가 아님)'] };
  const extra = Object.keys(p).filter((k) => !PROMPT_FIELDS.includes(k)); const bad = extra.length ? [`정해진 칸이 아님: ${extra.join(', ')}`] : [];
  for (const k of ['target', 'change', 'keep', 'basis', 'text']) for (const s of [].concat(p[k] ?? []).map(String)) for (const [label, re] of PROMPT_BAD) if (re.test(s)) bad.push(`${label}(${k})`);
  return { ok: !bad.length, bad: [...new Set(bad)] };
}
export const upstreamOf = (kind) => { const i = STAGE_ORDER.indexOf(kind); return i > 0 ? STAGE_ORDER[i - 1] : null; };
export function stageState(dir) {
  const vs = listVersions(dir).filter((m) => isStageKind(m.kind));
  const out = {};
  for (const k of STAGE_ORDER) {
    const up = upstreamOf(k); const upC = up ? currentConfirmed(dir, up) : null;
    const c = currentConfirmed(dir, k);
    const staleOf = (m) => !!(up && m && (!m.upstream || !upC || m.upstream.version !== upC.version));
    const cm = c ? vs.find((m) => m.id === c.version) : null;
    out[k] = { label: STAGE_KINDS[k], upstream: up, upstream_confirmed: upC ? upC.version : null, open: !up || !!upC, confirmed: c ? { version: c.version, by: c.by, at: c.at, stale: staleOf(cm) } : null,
      versions: vs.filter((m) => m.kind === k).map((m) => ({ id: m.id, stale: staleOf(m) })) };
  }
  return out;
}
// 확정 권한: confirmers(역할·이름) → people(역할→사람) → accounts(사람→계정 id). 계정 id로만 확인(이름·역할 자기 주장으로는 확정하지 않음)
// ---------- 팀 설정(team.yaml) — 팀 작업 설계안 3판 2·7절 ----------
// 사람·역할(operator 운영자 / member 팀원)·GitHub·팀데스크 계정·기본 확정 권한·프로젝트 목록. 운영자만 고치는 paxis-team 저장소에 둔다.
// 확정 권한은 팀 설정이 있으면 여기서만 읽는다(팀원이 프로젝트의 project.yaml을 고쳐도 확정 권한은 바뀌지 않음).
// 운영자 지정·해제는 관리자만(규칙) — 관리자가 확인한 운영자 목록(operators_confirmed)과 지금 목록을 대조해 다르면 알린다.
export const TEAM_ROLES = { operator: '운영자', member: '팀원' };
export function teamDirFor(start) {
  if (process.env.PAXIS_TEAM_DIR) { const d = path.resolve(process.env.PAXIS_TEAM_DIR); return fs.existsSync(path.join(d, 'team.yaml')) ? d : null; } // 지정했는데 파일이 없으면 팀 설정 없음(다른 곳을 찾지 않음)
  const s = path.resolve(start || process.cwd());
  for (const c of [path.join(s, 'paxis-team'), path.join(s, '..', 'paxis-team'), path.join(s, '..', '..', 'paxis-team'), path.join(LIB, '..', 'paxis-team')]) if (fs.existsSync(path.join(c, 'team.yaml'))) return c;
  if (fs.existsSync(path.join(s, 'team.yaml'))) return s;
  return null;
}
export function readTeam(start) { const d = teamDirFor(start); if (!d) return null; const data = readYaml(path.join(d, 'team.yaml'), {}) || {}; return { dir: d, file: path.join(d, 'team.yaml'), data }; }
export function writeTeam(T) { writeYaml(T.file, T.data, '# P.AXIS 팀 설정 — 운영자만 고친다(paxis team·invite·revoke). 운영자 지정·해제는 관리자만(관리자 확인 표시 operators_confirmed). 비밀번호·토큰을 적지 않는다.'); }
export const teamPeople = (T) => (T?.data?.people || []).filter((p) => p && p.name && p.status !== 'revoked');
export const teamOperators = (T) => teamPeople(T).filter((p) => p.role === 'operator').map((p) => String(p.name)).sort();
/* 팀데스크 화면 지문: 게시할 때 쓴 파일과 Artifact read로 읽은 게시본이 같게 나오도록, 앱이 감싸는 문서 껍데기
   (<!doctype html><html><head>…</head><body> … </body></html>)와 줄바꿈 차이를 빼고 계산한다(2026-11-24 — 그대로 비교하면 늘 “변조”로 나옴) */
export const pageHash = (f) => {
  const s = fs.readFileSync(f, 'utf8').replace(/^﻿?\s*<!doctype html><html><head>[\s\S]*?<\/head><body>/i, '').replace(/<\/body><\/html>\s*$/i, '').replace(/\r\n/g, '\n').trim();
  return crypto.createHash('sha256').update(s).digest('hex');
};
// make-together 7 나.1: 운영자·관리자 서명 키도 관리자 확인 지문에 넣음(키가 있을 때만 — 키 없는 기존 팀 설정의 지문은 그대로)
export const operatorsSha = (T) => { const ak = T?.data?.admin?.signing_key; return objHash({ admin: T?.data?.admin?.github || null, ...(ak ? { admin_key: String(ak).trim() } : {}), page: T?.data?.teamdesk_page_sha || null, operators: teamOperators(T).map((n) => { const p = teamPeople(T).find((x) => x.name === n) || {}; return p.signing_key ? [n, p.github || null, String(p.signing_key).trim()] : [n, p.github || null]; }) }); };
// 운영자 목록·관리자 칸이 관리자 확인 뒤 바뀌었는지
export function teamOperatorDrift(T) {
  const c = T?.data?.operators_confirmed; const now = teamOperators(T);
  if (!c?.sha) return { ok: false, note: '관리자가 아직 운영자 목록을 확인하지 않았습니다(paxis team operators confirm — 관리자만).', now, was: [] };
  if (c.sha === operatorsSha(T)) return { ok: true, now, was: c.list || [] };
  const was = (c.list || []).map(String); const added = now.filter((n) => !was.includes(n)); const removed = was.filter((n) => !now.includes(n));
  return { ok: false, note: `운영자 목록(또는 관리자 칸)이 관리자 확인(${c.by || '?'} · ${String(c.at || '').slice(0, 10)}) 뒤 바뀌었습니다${added.length ? ` — 추가: ${added.join(', ')}` : ''}${removed.length ? ` — 빠짐: ${removed.join(', ')}` : ''}${!added.length && !removed.length ? ' — GitHub 계정·관리자 칸 변경' : ''}. 관리자 확인 전입니다.`, now, was };
}
// 지금 명령을 실행하는 사람(GitHub 로그인) — 시험은 PAXIS_ACTOR_GITHUB
export let ACTOR_CACHE;
export function actorGithub() {
  if (ACTOR_CACHE !== undefined) return ACTOR_CACHE;
  if (process.env.PAXIS_ACTOR_GITHUB) return (ACTOR_CACHE = process.env.PAXIS_ACTOR_GITHUB);
  const r = spawnSync('gh', ['api', 'user', '--jq', '.login'], { encoding: 'utf8', timeout: 20000 });
  return (ACTOR_CACHE = r.status === 0 ? r.stdout.trim() || null : null);
}
// 도구가 만드는 커밋 끝의 주체 표시(make-together 3 보완 F1·F2) — GitHub 원격이 없는 저장소(혼자·시험)에서 기록 파일을 넣은 커밋의 주체를 대조할 근거.
//  GitHub 원격이 있으면 표시가 아니라 GitHub가 커밋에 연결한 계정을 본다(shared.mjs commitActorOf)
export function actorTrailer() { const g = actorGithub(); return g ? `\n\nPaxis-Actor-GitHub: ${g}` : ''; }
export function actorRole(T) {
  const gh = actorGithub(); if (!gh) return { gh: null, role: null };
  if (normName(T?.data?.admin?.github || '') === normName(gh)) return { gh, role: 'admin', name: T.data.admin.name || gh };
  const p = teamPeople(T).find((x) => normName(x.github || '') === normName(gh));
  return { gh, role: p ? p.role : null, name: p?.name || null };
}
// ── make-together 7 나.1(2026-12-01, 정리본 나.1·Codex F1): 서명 커밋을 운영자·팀원 계정·역할과 잇는다.
//  팀 설정 사람마다 서명 키 signing_key(SSH 공개 키 한 줄 — 「ssh-ed25519 AAAA… 이름」 — 또는 GPG 키 지문 40자). 운영자·관리자 키는 관리자만 정하고(운영자 목록 관리자 확인 지문에 듦), 팀원 키는 운영자·관리자가.
//  기록(관문 예외 accept·판정 사본·인계·제출 묶음)을 넣은 커밋의 주체(GitHub 연결 계정 또는 도구 커밋 표시)가 키를 등록한 사람이면, 그 커밋은 그 사람의 키로 서명돼 있어야 한다
//  (서명 없음·다른 사람 키·팀 설정에 없는 키 → 믿지 않음). 키를 등록하지 않은 사람·검증 도구(ssh-keygen·gpg)가 없는 PC는 지금 규칙 그대로 두고 경고(warn)만.
//  SSH 서명은 팀 설정의 키로 임시 allowed signers 파일(principal = GitHub 아이디)을 만들어 git이 검증(%G? = G, %GS = 그 사람), GPG는 %G?가 G·U이고 %GF가 등록 지문일 때.
//  시험: PAXIS_SIGN_TOOLS=none이면 도구가 없는 PC처럼.
//  (보안 키 형식 sk-…@openssh.com은 「(?:sk)-(?:…)」로 나눠 적음 — 공개 묶음 검사(release check)가 「sk-」로 시작하는 긴 글자를 API 키로 보므로)
export const SSH_KEY_RE = /^(?:ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(?:256|384|521)|(?:sk)-(?:ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com) [A-Za-z0-9+/]{40,}={0,3}(?: [^\r\n]{0,120})?$/;
export const GPG_FP_RE = /^[0-9A-Fa-f]{40}$/;
export function signingKeyKind(k) { const s = String(k || '').trim(); if (SSH_KEY_RE.test(s)) return 'ssh'; if (GPG_FP_RE.test(s.replace(/\s+/g, ''))) return 'gpg'; return null; }
const SIGN_TOOL = new Map();
export function signToolOk(kind) {
  if (process.env.PAXIS_SIGN_TOOLS === 'none') return false;
  if (SIGN_TOOL.has(kind)) return SIGN_TOOL.get(kind);
  const r = kind === 'ssh' ? spawnSync('ssh-keygen', ['-?'], { encoding: 'utf8', timeout: 10000 }) : spawnSync('gpg', ['--version'], { encoding: 'utf8', timeout: 10000 });
  const ok = !r.error && (kind === 'ssh' ? /usage|ssh-keygen/i.test(`${r.stdout || ''}${r.stderr || ''}`) : r.status === 0); SIGN_TOOL.set(kind, ok); return ok;
}
// 표시용 지문 — SSH는 ssh-keygen -lf(SHA256:…), GPG는 지문 그대로. 도구가 없으면 null
export function signingFingerprint(k) {
  const kind = signingKeyKind(k); if (!kind) return null; if (kind === 'gpg') return String(k).replace(/\s+/g, '').toUpperCase();
  if (!signToolOk('ssh')) return null;
  const f = path.join(os.tmpdir(), `paxis-key-${process.pid}-${crypto.randomBytes(4).toString('hex')}.pub`); fs.writeFileSync(f, `${String(k).trim()}\n`);
  try { const r = spawnSync('ssh-keygen', ['-lf', f], { encoding: 'utf8', timeout: 10000 }); return (String(r.stdout || '').match(/SHA256:[A-Za-z0-9+/=]+/) || [])[0] || null; } finally { try { fs.rmSync(f, { force: true }); } catch { /* 임시 파일 */ } }
}
// 팀 설정의 사람(관리자 칸 포함, 회수 제외) 중 GitHub 아이디가 login인 사람
export function teamSignerOf(T, login) {
  const ad = T?.data?.admin; const all = [...(ad ? [{ ...ad, role: 'admin' }] : []), ...teamPeople(T)];
  return all.find((p) => p && p.github && normName(p.github) === normName(login || '')) || null;
}
const SIGN_CHECK = new Map();
export function commitSignerCheck(dir, sha, login, T) {
  const who = teamSignerOf(T, login); const key = who && who.signing_key ? String(who.signing_key).trim() : '';
  if (!key) return { ok: true, warn: `${who ? who.name : login}의 서명 키가 팀 설정에 없어 지금 규칙(커밋 주체 표시·GitHub 계정)으로만 확인했습니다 — 서명 키 등록: paxis team signing-key` };
  const kind = signingKeyKind(key); if (!kind) return { ok: false, why: `팀 설정의 ${who.name} 서명 키 형식을 알 수 없습니다(SSH 공개 키 한 줄 또는 GPG 지문 40자).` };
  if (!signToolOk(kind)) return { ok: true, warn: `서명 검증 도구(${kind === 'ssh' ? 'ssh-keygen' : 'gpg'})가 이 PC에 없어 지금 규칙으로만 확인했습니다 — 설치하면 서명까지 확인합니다.` };
  const ck = `${path.resolve(dir)}|${sha}|${normName(login)}|${objHash(T?.data?.people || [])}|${key}`; if (SIGN_CHECK.has(ck)) return SIGN_CHECK.get(ck);
  const ad = T?.data?.admin; const ppl = [...(ad ? [ad] : []), ...teamPeople(T)].filter((p) => p && p.github && signingKeyKind(p.signing_key) === 'ssh');
  const f = path.join(os.tmpdir(), `paxis-allowed-${process.pid}-${crypto.randomBytes(4).toString('hex')}`); fs.writeFileSync(f, ppl.map((p) => `${String(p.github).toLowerCase()} ${String(p.signing_key).trim()}`).join('\n') + '\n');
  let out = ''; try { const r = spawnSync('git', ['-C', dir, '-c', `gpg.ssh.allowedSignersFile=${f.split(path.sep).join('/')}`, 'log', '-1', '--format=%G?%x09%GF%x09%GS', sha], { encoding: 'utf8', timeout: 30000 }); out = String(r.stdout || '').trim(); } finally { try { fs.rmSync(f, { force: true }); } catch { /* 임시 파일 */ } }
  const [st = 'N', fp = '', signer = ''] = out.split('\t'); let res;
  if (kind === 'ssh') {
    if (st === 'G' && normName(signer) === normName(who.github)) res = { ok: true, signer: who.name };
    else if (st === 'G') { const o = ppl.find((p) => normName(p.github) === normName(signer)); res = { ok: false, why: `커밋(${sha.slice(0, 8)})이 ${o ? `${o.name}(${o.github})` : signer}의 키로 서명돼 있습니다 — ${who.name}의 기록은 ${who.name}의 키로 서명해야 합니다.` }; }
    else res = { ok: false, why: st === 'N' ? `커밋(${sha.slice(0, 8)})에 서명이 없습니다 — ${who.name}은(는) 서명 키를 등록해 서명한 커밋만 받습니다(git config commit.gpgsign true).` : st === 'B' ? `커밋(${sha.slice(0, 8)})의 서명이 맞지 않습니다(손상).` : `커밋(${sha.slice(0, 8)})이 팀 설정에 없는 키${fp ? `(${fp})` : ''}로 서명돼 있습니다 — ${who.name}의 키로 서명해야 합니다.` };
  } else {
    const want = key.replace(/\s+/g, '').toUpperCase();
    res = ['G', 'U'].includes(st) && fp.toUpperCase() === want ? { ok: true, signer: who.name } : { ok: false, why: st === 'N' ? `커밋(${sha.slice(0, 8)})에 서명이 없습니다 — ${who.name}은(는) 서명 키를 등록해 서명한 커밋만 받습니다.` : `커밋(${sha.slice(0, 8)})의 서명이 ${who.name}의 GPG 키가 아닙니다${fp ? `(${fp})` : ''}.` };
  }
  SIGN_CHECK.set(ck, res); return res;
}
// 팀 설정 기준 확정 권한: confirmers(사람 이름 또는 직무 — 총괄·디자인리드 등) → 사람(jobs) → 팀데스크 계정. 프로젝트별 예외는 team.projects[].confirmers
export function confirmerOfTeam(T, projectId, kind, account) {
  const proj = (T.data.projects || []).find((x) => x && x.id === projectId) || {};
  const want = (proj.confirmers?.[kind] || T.data.confirmers?.[kind] || CONFIRMERS_DEFAULT[kind] || []).map(String);
  const ppl = teamPeople(T);
  const names = [...new Set(want.flatMap((w) => { const byName = ppl.filter((p) => normName(p.name) === normName(w)); if (byName.length) return byName.map((p) => p.name); return ppl.filter((p) => (p.jobs || []).some((j) => normName(j) === normName(w))).map((p) => p.name); }))];
  const accOf = (n) => { const p = ppl.find((x) => x.name === n); return p?.teamdesk ? String(p.teamdesk) : null; };
  const hit = account != null ? names.find((n) => accOf(n) && accOf(n) === String(account)) : null;
  return { ok: !!hit, name: hit || null, want, names, linked: names.filter((n) => accOf(n)), team: true };
}
export function teamCmd(sub, arg, a) {
  const start = a.team && a.team !== true ? path.resolve(String(a.team)) : process.cwd();
  if (sub === 'init') {
    const d = a.team && a.team !== true ? path.resolve(String(a.team)) : path.join(LIB, '..', 'paxis-team');
    const f = path.join(d, 'team.yaml'); if (fs.existsSync(f)) fail(`팀 설정이 이미 있습니다: ${f}`);
    const name = a['admin-name'] && a['admin-name'] !== true ? String(a['admin-name']) : null; const gh = a['admin-github'] && a['admin-github'] !== true ? String(a['admin-github']) : actorGithub();
    if (!name || !gh) fail('사용법: team init --admin-name 이름 [--admin-github 아이디(없으면 지금 GitHub 로그인)] [--admin-teamdesk u_…] [--org 작업조직] [--name 팀이름] [--team 폴더]', EXIT.usage);
    fs.mkdirSync(d, { recursive: true });
    const T = { dir: d, file: f, data: { version: 1, team: a.name && a.name !== true ? String(a.name) : 'P.AXIS 팀', github_org: a.org && a.org !== true ? String(a.org) : null, admin: { name, github: gh, ...(a['admin-teamdesk'] && a['admin-teamdesk'] !== true ? { teamdesk: String(a['admin-teamdesk']) } : {}) }, people: [], confirmers: { plan: ['총괄'], brief: ['디자인리드'], design: ['총괄'] }, projects: [] } };
    writeTeam(T); info(`✔ 팀 설정 → ${f}\n  다음: 관리자가 운영자를 지정(paxis invite <이름> --github <아이디> --role operator) → paxis team operators confirm`); return;
  }
  const T = readTeam(start); if (!T) fail('팀 설정(team.yaml)을 찾지 못했습니다 — C:/P.AXIS/paxis-team/team.yaml 또는 --team <폴더>(처음이면 관리자가 paxis team init)');
  if (sub === 'show' || !sub) {
    const ad = T.data.admin || {}; info(`팀 설정 ${T.file}\n관리자: ${ad.name || '-'} (GitHub ${ad.github || '-'})${T.data.github_org ? ` · 작업 조직 ${T.data.github_org}` : ''}`);
    for (const p of T.data.people || []) info(`  ${p.status === 'revoked' ? '✖ 회수 ' : ''}${p.name} — ${TEAM_ROLES[p.role] || p.role}${(p.jobs || []).length ? ` · ${p.jobs.join('·')}` : ''} · GitHub ${p.github || '-'} · 팀데스크 ${p.teamdesk ? '연결' : '미연결'}${p.signing_key ? ' · 서명 키' : ''}`);
    info(`확정 권한(기본): 제작 계획 ${(T.data.confirmers?.plan || []).join(', ')} · 디자인 개요 ${(T.data.confirmers?.brief || []).join(', ')} · 최종 디자인 ${(T.data.confirmers?.design || []).join(', ')}`);
    const dr = teamOperatorDrift(T); info(dr.ok ? `✔ 운영자 ${dr.now.join(', ') || '없음'} — 관리자 확인됨` : `△ ${dr.note}`); return;
  }
  if (sub === 'operators' && arg === 'confirm') {
    const me = actorRole(T); if (me.role !== 'admin') fail(`운영자 목록 확인은 관리자만 합니다(지금 GitHub ${me.gh || '로그인 없음'}).`);
    T.data.operators_confirmed = { by: me.name, at: now(), list: teamOperators(T), sha: operatorsSha(T) }; writeTeam(T);
    info(`✔ 관리자 확인 — 운영자 ${teamOperators(T).join(', ') || '없음'}`); return;
  }
  if (sub === 'page') { // 관리자: 게시한 팀데스크 화면의 지문을 기록(운영자가 화면을 바꾸면 동기화가 알림 — 재검토 F2 결정)
    const me = actorRole(T); if (me.role !== 'admin') fail('팀데스크 화면 지문 기록은 관리자만 합니다.');
    const pf = a.file && a.file !== true ? path.resolve(String(a.file)) : null; if (!pf || !fs.existsSync(pf)) fail('사용법: team page --file <게시한 팀데스크 화면 html>', EXIT.usage);
    T.data.teamdesk_page_sha = pageHash(pf); T.data.operators_confirmed = { by: me.name, at: now(), list: teamOperators(T), sha: operatorsSha(T) }; writeTeam(T); teamCommitPush(T, `팀데스크 화면 지문 — ${me.name}`);
    info(`✔ 팀데스크 화면 지문 ${T.data.teamdesk_page_sha.slice(0, 12)} 기록(관리자 확인 갱신)`); return;
  }
  if (sub === 'confirmers') { // team confirmers plan --set 김총괄,총괄
    if (!VERSION_KINDS[arg] || !a.set || a.set === true) fail('사용법: team confirmers plan|brief|design --set 이름이나직무,…', EXIT.usage);
    const me = actorRole(T); if (!['admin', 'operator'].includes(me.role)) fail('확정 권한은 운영자·관리자만 바꿉니다.');
    T.data.confirmers = { ...(T.data.confirmers || {}), [arg]: String(a.set).split(',').map((x) => x.trim()).filter(Boolean) }; writeTeam(T); info(`✔ ${VERSION_KINDS[arg]} 확정 권한: ${T.data.confirmers[arg].join(', ')} (${me.name})`); return;
  }
  if (sub === 'signing-key') { // make-together 7 나.1: team signing-key <이름> --key "<SSH 공개 키 한 줄 | GPG 지문>" [--remove]
    const me = actorRole(T); if (!['admin', 'operator'].includes(me.role)) fail(`서명 키 등록은 운영자·관리자만 합니다(지금 GitHub ${me.gh || '로그인 없음'}).`);
    const ad = T.data.admin || {}; const isAdmin = !!arg && (normName(ad.name || '') === normName(arg) || normName(ad.github || '') === normName(arg));
    const p = isAdmin ? ad : (T.data.people || []).find((x) => x && x.status !== 'revoked' && (normName(x.name) === normName(arg || '') || normName(x.github || '') === normName(arg || '')));
    if (!arg || !p) fail('사용법: team signing-key <이름|GitHub 아이디> --key "ssh-ed25519 AAAA… 이름"(SSH 공개 키 한 줄) | --key <GPG 지문 40자> | --remove', EXIT.usage);
    if ((isAdmin || p.role === 'operator') && me.role !== 'admin') fail('운영자·관리자의 서명 키는 관리자만 정합니다(운영자 기록의 서명 근거라서).');
    if (a.remove) { delete p.signing_key; } else {
      const key = String(a.key && a.key !== true ? a.key : '').trim().replace(/\s+/g, ' '); const kind = signingKeyKind(key);
      if (!kind) fail('서명 키 형식이 아닙니다 — SSH 공개 키 한 줄(ssh-ed25519 AAAA… — 비밀 키가 아닌 .pub 파일 내용) 또는 GPG 키 지문 40자를 주세요.');
      p.signing_key = kind === 'gpg' ? key.replace(/\s+/g, '').toUpperCase() : key; }
    if (me.role === 'admin' && (isAdmin || p.role === 'operator')) T.data.operators_confirmed = { by: me.name, at: now(), list: teamOperators(T), sha: operatorsSha(T) }; // 관리자가 직접 정했으면 확인도 함께
    writeTeam(T); teamCommitPush(T, `서명 키 ${a.remove ? '지움' : '등록'} — ${p.name || arg} (${me.name})`);
    info(`✔ ${p.name || arg} 서명 키 ${a.remove ? '지움' : `등록 — ${signingKeyKind(p.signing_key) === 'gpg' ? 'GPG' : 'SSH'} 지문 ${signingFingerprint(p.signing_key) || '(도구가 없어 지문 확인 못함)'}`} · 이 사람의 기록·제출 커밋은 이제 이 키의 서명이 있어야 받습니다`);
    return;
  }
  if (sub === 'signing') { // make-together 7 나.1: 서명 키 상태·내 PC 설정 안내
    const ad = T.data.admin || {}; const all = [{ ...ad, role: 'admin' }, ...teamPeople(T)].filter((p) => p && p.name);
    info(`서명 커밋(make-together 7) — 검증 도구: ssh-keygen ${signToolOk('ssh') ? '있음' : '없음'} · gpg ${signToolOk('gpg') ? '있음' : '없음'}`);
    for (const p of all) info(`  ${p.signing_key ? '✔' : '△'} ${p.name} — ${TEAM_ROLES[p.role] || (p.role === 'admin' ? '관리자' : p.role)} · GitHub ${p.github || '-'} · ${p.signing_key ? `${signingKeyKind(p.signing_key) === 'gpg' ? 'GPG' : 'SSH'} ${signingFingerprint(p.signing_key) || '(지문 확인 못함)'}` : '서명 키 없음 — 지금 규칙(커밋 주체 표시·GitHub 계정)으로만 확인'}`);
    info('  내 PC 설정(SSH 키 — 한 번): git config --global gpg.format ssh · git config --global user.signingkey <내 공개 키 .pub 경로> · git config --global commit.gpgsign true');
    info('  GitHub에도 같은 키를 서명 키로 등록: gh ssh-key add <내 공개 키 .pub> --type signing (커밋 화면 Verified) · 팀 설정 등록: paxis team signing-key <이름> --key "<.pub 내용>"');
    info('  저장소 보호(관리자): paxis repo protect --dry-run으로 호출 내용을 확인한 뒤 --apply');
    return;
  }
  fail('사용법: team init | show | operators confirm | confirmers <종류> --set … | signing-key <이름> --key … | signing', EXIT.usage);
}
// 2026-12-02 백그라운드 지킴(담당자 승인): git이 응답 없이 멈추면 실행 전체가 몇 시간·며칠 매달렸다(12-01·12-02 시험 속 git fetch).
//  모든 git 호출에 시간 제한(원격을 쓰는 pull·fetch·push·clone·ls-remote 3분, 나머지 1분 — PAXIS_GIT_TIMEOUT_MS로 바꿈)과 묻는 창 끄기(비밀번호·y/n),
//  입력은 닫음(input을 준 호출만 연다). 시간이 넘으면 git을 끄고 ok:false·「시간 초과」로 돌려준다 — 부르는 쪽은 실패와 같이 다룬다.
export const GIT_QUIET_ENV = { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASK_YESNO: 'false', GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes' };
export const gitTimeoutMs = (args) => Number(process.env.PAXIS_GIT_TIMEOUT_MS) || (args.some((x) => ['pull', 'fetch', 'push', 'clone', 'ls-remote'].includes(x)) ? 180e3 : 60e3);
export const gx = (dir, args, opt = {}) => {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: gitTimeoutMs(args), killSignal: 'SIGKILL', ...(opt.input == null ? { stdio: ['ignore', 'pipe', 'pipe'] } : {}), ...opt, env: { ...process.env, ...GIT_QUIET_ENV, ...(opt.env || {}) } });
  const timedOut = !!(r.error && r.error.code === 'ETIMEDOUT');
  return { ok: r.status === 0 && !timedOut, out: (r.stdout || '').trim(), err: timedOut ? `git ${args.filter((x) => !String(x).startsWith('-')).slice(0, 2).join(' ')} 시간 초과(${Math.round(gitTimeoutMs(args) / 1000)}초) — 응답이 없어 끊었습니다` : (r.stderr || '').trim(), ...(timedOut ? { timedOut: true } : {}) };
};
// 팀 설정 저장소(paxis-team)에 커밋하고 올림(git 저장소일 때만) — 운영자 PC
export function teamCommitPush(T, msg) {
  if (!gx(T.dir, ['rev-parse', '--show-toplevel']).ok) return false;
  gx(T.dir, ['add', 'team.yaml']); const c = gx(T.dir, ['commit', '-q', '-m', msg]);
  if (!c.ok && !/nothing to commit/i.test(c.out + c.err)) { info(`△ 팀 설정을 커밋하지 못했습니다: ${c.err}`); return false; }
  if (!gx(T.dir, ['remote', 'get-url', 'origin']).ok) return true;
  let r = gx(T.dir, ['push', 'origin', 'HEAD']);
  if (!r.ok) { const pl = gx(T.dir, ['pull', '--rebase', '--quiet', 'origin']); if (pl.ok) r = gx(T.dir, ['push', 'origin', 'HEAD']); else gx(T.dir, ['rebase', '--abort']); }
  if (!r.ok) info(`△ 팀 설정을 올리지 못했습니다 — 다른 운영자가 같은 부분을 고쳤을 수 있습니다: ${r.err.split('\n').pop()}`);
  return r.ok;
}
// ---------- 스타일 기준 묶음(S5) — bundles/<B-번호>/ (계약 C4, 불변) ----------
export function bundlesDir(dir) { return path.join(dir, 'bundles'); }
export function readBundle(dir, id) { if (!/^B-\d{3,}$/.test(String(id || ''))) return null; const b = readYaml(path.join(bundlesDir(dir), String(id), 'bundle.yaml'), null); return b && b.id ? b : null; }
export function listBundles(dir) { const d = bundlesDir(dir); return fs.existsSync(d) ? fs.readdirSync(d).filter((x) => /^B-\d{3,}$/.test(x)).sort().map((x) => readBundle(dir, x)).filter(Boolean) : []; }
// 지금 기준 묶음 = 가장 최근 기준 시안 기록에 연결된 묶음(없으면 가장 최근 묶음)
export function latestBundle(dir) { const bases = (readYaml(path.join(dir, 'work', 'design-base.yaml'), null) || {}).bases || []; for (let i = bases.length - 1; i >= 0; i--) { if (bases[i].bundle) { const b = readBundle(dir, bases[i].bundle); if (b) return b; } } const all = listBundles(dir); return all[all.length - 1] || null; }
// ---------- 최종 인계 manifest(S7) — handoffs/<H-번호>/manifest.yaml (계약 C5, 불변) ----------
export function handoffsDir(dir) { return path.join(dir, 'handoffs'); }
export function readHandoff(dir, id) { if (!/^H-\d{3,}$/.test(String(id || ''))) return null; const h = readYaml(path.join(handoffsDir(dir), String(id), 'manifest.yaml'), null); return h && h.id ? h : null; }
export function listHandoffs(dir) { const d = handoffsDir(dir); return fs.existsSync(d) ? fs.readdirSync(d).filter((x) => /^H-\d{3,}$/.test(x)).sort().map((x) => readHandoff(dir, x)).filter(Boolean) : []; }
export function latestHandoff(dir) { const all = listHandoffs(dir); return all[all.length - 1] || null; }

// ---------- 시작 자료 종류 ----------
// 내부 값은 팀데스크 표시 사전(SRCKO)과 같은 체계. 우리말은 화면 표시용으로만 쓰고 저장은 내부 값으로 한다.
// 1단계 입력 양식(briefs/01-rfp.yaml)의 source_kind(rfp·document·none)는 원문 처리 방식이라 따로 둔다(document도 표시 이름만 더함).
export const SOURCE_KIND_KO = { rfp: '제안요청서', instruction: '지시서·요청 메일', mail: '요청 메일', product: '제품 설명서', memo: '요청 메모', meeting: '회의 메모', none: '없음' };
export const SOURCE_KIND_ALIAS = { '제안요청서(rfp)': 'rfp', rfp: 'rfp', '지시서': 'instruction', '과업지시서': 'instruction', '요청메일': 'mail', '메일': 'mail', '제품설명서': 'product', '요청메모': 'memo', '메모': 'memo', '회의메모': 'meeting', '회의록': 'meeting', '아직없음': 'none', '없음': 'none' };
export function sourceKindOf(v) {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v).trim(); if (SOURCE_KIND_KO[s]) return s;
  const n = s.replace(/\s+/g, '').toLowerCase();
  for (const [k, ko] of Object.entries(SOURCE_KIND_KO)) if (ko.replace(/\s+/g, '') === n) return k;
  return SOURCE_KIND_ALIAS[n] || null;
}
// 사람 이름 비교(N9): 공백·대소문자·전각을 같게, 끝의 “(역할)”은 뺌 — 팀데스크 화면과 같은 규칙
export const normName = (s) => String(s ?? '').normalize('NFKC').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, '').toLowerCase();
export const CLIENT_LATER = '고객사 미정'; // 팀데스크 새 프로젝트 요청에서 고객사를 “나중에”로 둔 경우(project.yaml client는 빈칸이 안 됨) — 동기화가 담당자 확인 목록에 올림
export const sourceKindLabel = (k) => (k === 'document' ? '문서(지시서·메일·회의록)' : SOURCE_KIND_KO[k] || (k ? String(k) : null));
