// P.AXIS 도구 모듈 「cmd/app-skill」 — 「각자 만들고 함께 다듬기」 구축 4a 「P.AXIS 앱」 추출(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 4-1절·12절 4단계, 계약 C12).
//  · paxis app-skill build [--out <폴더>] [--lib <라이브러리>] [--zip [<파일.zip>]]: 원본 스킬(app-skill/manifest.yaml의 포함 목록)에서 claude.ai 조직 스킬 「P.AXIS 앱」
//    (SKILL.md + references/ + app-skill.lock.yaml)을 뽑는다. 원본은 읽기만 — PC 전용 구간 표식(<!-- pc-only: 라벨 [| app: …] --> … <!-- /pc-only -->)은
//    「〔작업 PC〕 라벨 — 이 부분은 제출하면 작업 PC가 합니다」 한 줄로, 표식 밖 문장 속 명령 코드는 「〔작업 PC 명령 — …〕」로 바꾼다.
//    표식 밖에 명령줄 블록·코드 밖 명령·MCP 도구 호출·내 PC 절대 경로가 남거나, 포함 목록에 없는 새 원본 문서가 있거나, 비밀처럼 보이는 값이 있으면
//    앱 스킬을 만들지 않는다(누락 방지). 기본 출력 <라이브러리>/dist/app-skill(.gitignore — 저장소에 올리지 않음). 게시(조직 스킬 올리기)는 담당자가 한다.
//  · paxis app-skill check [<앱 스킬 폴더>] [--lib] [--json]: 원본이 바뀌었는데 앱 스킬이 그대로면 「다시 뽑기」(종료 8), 앱 스킬 파일을 손댔거나 없으면 종료 1, 최신이면 0.
//    상태 판정(appSkillStatus)·원본 지문 재료는 lib/shared.mjs 「make-together 5」 절로 옮김 — 팀데스크 현황(desk work의 start_kit)·doctor·시작 프롬프트가 같은 함수를 씀(모듈 순환 금지).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { EXIT, LIB, SECRET_RULES, fail, info } from '../lib/core.mjs';
import { APP_SKILL_LOCK, APP_SKILL_RULES, CONFIDENTIAL_NAMES, appSkillDefaultOut, appSkillStatus, appSourceState as sourceState, asFh as fh, asListHash as listHash, asWalk as walk } from '../lib/shared.mjs';
export { APP_SKILL_LOCK, APP_SKILL_RULES, appSkillDefaultOut, appSkillStatus };
export const APP_SKILL_STALE = 8;             // check 종료 코드: 원본이 바뀜 → 다시 뽑기
const LIB_DEFAULT = LIB;


const MARK_OPEN = /^(\s*)<!--\s*pc-only(?:\s*:\s*(.*?))?\s*-->\s*$/;
const MARK_CLOSE = /^\s*<!--\s*\/pc-only\s*-->\s*$/;
const FENCE = /^\s*(```|~~~)\s*([\w-]*)/;
const SHELL_LANG = /^(?:bash|sh|shell|zsh|powershell|pwsh|ps1|cmd|bat|console)$/i;
const AWW = 'search_sites|search_directory|get_collections|search_elements|get_site_details|get_site_elements|compare_sites|capture_live_site|capture_component|analyze_page_structure|analyze_hover_census|record_site_motion|get_motion_dna|analyze_scroll_map|search_motion|get_index_status|create_design_brief|shortlist_references|audit_url|build_project|verify_build';
const PAXIS_SUBS = 'queue|version|design|preview|gate|revise|submit|push|run|instruction|decision|principle|verify|qa|tokens|motion|dev|browser-check|krds|exemplar|approval|work|mode|extract|desk|release|brain|pr-check|join|invite|revoke|repo|team|doc|pt|report|styleguide|capture|cr|expression|inbox|process|brief|validate|new|deploy|app-skill';
// PC 명령 판정 — 한 함수(Codex 검토 REV-build-4 F4): 문장 속 코드(`…` — 맞으면 「〔작업 PC 명령〕」으로 바꿈)·일반 문장·코드 블록·표식 대체문(맞으면 뽑기 실패)이 모두 이 규칙을 쓴다.
//  일반 셸 명령(cat·ls·cd·rm·curl …)은 문장 속 일반 단어와 구별하려고 뒤에 경로·옵션·주소 모양이 올 때만(문장 속 코드는 명령 이름으로 시작하면) 명령으로 본다
const GIT_SUBS = 'clone|pull|push|commit|add|checkout|status|log|diff|fetch|merge|rebase|reset|stash|init|remote|branch|switch|restore|tag|show|config|rev-parse|ls-files|worktree|cherry-pick|revert|blame|submodule|lfs|apply|am|bisect|clean|gc|mv|rm|grep';
const SHELL_CMDS = 'cat|ls|cd|rm|cp|mv|mkdir|rmdir|chmod|chown|curl|wget|sudo|ssh|scp|rsync|tar|unzip|grep|sed|awk|del|xcopy|robocopy|export|source|touch|kill';
const PKG_SUBS = 'ci|i|install|add|run|exec|dlx|init|create|build|dev|test|start|publish|update|upgrade|remove|uninstall|link';
const CMD_B = '(?:^|[\\s;&|(`「])'; // 명령 앞 경계
const PC_CMD = [
  ['PAXIS 도구 명령', /\bnode\s+(?:PAXIS|tools\/|\.\.\/|\S*paxis\.mjs)/i],
  ['PAXIS 도구 명령', /paxis\.mjs/i],
  ['PAXIS 도구 명령(줄 머리)', /^\s*(?:[-*>]\s*)?paxis\s+[a-z]/],
  ['MCP 도구 호출', /mcp__\w+/],
  ['Awwwards MCP 도구', new RegExp(`\\b(?:${AWW})\\b`)],
  ['node 실행', new RegExp(`${CMD_B}node\\s+(?:-[a-z]|\\S+\\.(?:m?js|cjs|ts)\\b)`)],
  ['설치·실행 명령', new RegExp(`${CMD_B}(?:npx|bunx)\\s+\\S`)],
  ['설치·실행 명령', new RegExp(`${CMD_B}(?:npm|pnpm|yarn|bun)\\s+(?:${PKG_SUBS})\\b`)],
  ['설치·실행 명령', new RegExp(`${CMD_B}(?:python3?|py|pip3?)\\s+(?:-[a-zA-Z]|\\S+\\.py\\b|install\\b)`)],
  ['설치 명령', /\bclaude\s+(?:mcp|plugin)\s/],
  ['git 명령', new RegExp(`${CMD_B}git\\s+(?:-C\\s+\\S+\\s+)?(?:${GIT_SUBS})\\b`)],
  ['gh 명령', new RegExp(`${CMD_B}gh\\s+(?:pr|repo|api|issue|auth|release|run|workflow)\\b`)],
  ['셸 명령', new RegExp(`${CMD_B}(?:sudo\\s+)?(?:${SHELL_CMDS})\\s+(?:-{1,2}[A-Za-z]|[~./\\\\$"']|[A-Za-z0-9_-]+[./\\\\]|https?:)`)],
  ['PowerShell 명령', /\b(?:Get|Set|New|Remove|Start|Stop|Invoke|Copy|Move|Rename|Test)-(?:ChildItem|Content|Item|Process|Location|WebRequest|RestMethod|Service|Path|ItemProperty|Command)\b/],
  ['셸 프롬프트', /^\s*(?:\$|PS [A-Za-z]:\\[^>]*>|[A-Za-z]:\\[^>]*>)\s+\S/],
  ['슬래시 명령', /(?:^|[\s(「])\/(?:design|plan|dev|teamdesk|planning|rfp-analysis|handover|deploy|pt|report|proposal|proposal-deck|change-request|doctor|team)\s+(?:내 작업|<|--|\S+\s+--)/],
];
// 문장 속 코드 전체가 도구 이름·옵션·명령 머리인 모양(코드 안에서만 뜻이 분명함)
const PC_CMD_INLINE = new RegExp([
  '^(?:node|npx|npm|pnpm|yarn|git|gh|claude|python3?|pip3?)\\s',
  `^(?:sudo\\s+)?(?:${SHELL_CMDS})(?:\\s+\\S|$)`,
  '^(?:paxis|PAXIS)(?:\\s|$)',
  '^(?:\\.\\./)*tools/',
  `^(?:${PAXIS_SUBS})\\s+[a-z<…\\[-]`,
  '^/[a-z][\\w-]*\\s+\\S',
  '^(?:Agent|Skill|Bash|PowerShell)$',
  '^mcp__',
  '^--[a-z]',
].join('|'));
export function pcCommandKind(text, { inline = false } = {}) {
  const s = String(text || '');
  for (const [k, re] of PC_CMD) if (re.test(s)) return k;
  if (inline && PC_CMD_INLINE.test(s.trim())) return '작업 PC 명령';
  return null;
}
// 내 PC 경로 판정 — 한 함수(F5): Windows 드라이브·UNC·file:// 주소·홈(~/)·POSIX 절대 경로. 웹 주소 안의 경로(https://…/opt/…)와 앱 스킬 상대 참조(references/…)는 아님
const PATH_END = '[^\\s`\'"()\\]」<>,]*';
const LOCAL_PATHS = [
  ['file:// 경로', `\\bfile:\\/\\/${PATH_END}`, 'i'],
  ['UNC 경로', `(?<![\\w\\\\])\\\\\\\\[A-Za-z0-9_.$-]+\\\\${PATH_END}`, ''],
  ['내 PC 절대 경로', `(?<![\\w])[A-Za-z]:[\\\\/]${PATH_END}`, ''],
  ['홈 경로', `(?<![\\w./~-])~[\\\\/]${PATH_END}`, ''],
  ['POSIX 절대 경로', `(?<![\\w.:/~-])\\/(?:opt|home|Users|etc|var|usr|tmp|root|mnt|srv|private|Volumes|proc|dev|bin|sbin|lib|media|run|snap|Library|Applications|System)\\/${PATH_END}`, ''],
];
export function localPathKind(text, { start = false } = {}) {
  const s = String(text || '');
  for (const [k, src, fl] of LOCAL_PATHS) if (new RegExp(`${start ? '^' : ''}(?:${src})`, fl).test(start ? s.trim() : s)) return k;
  return null;
}
const replaceLocalPaths = (s) => LOCAL_PATHS.reduce((t, [, src, fl]) => t.replace(new RegExp(src, `g${fl}`), (p) => absToName(p)), s);
const LEAKS = [
  ...LOCAL_PATHS.map(([k, src, fl]) => [k, new RegExp(src, fl)]),
  ['내 PC 사용자 폴더', /[\\/]Users[\\/][A-Za-z0-9_.-]+[\\/]/],
  ['내 PC 자료 폴더(_local)', /(?:^|[\\/\s`])_local\b/],
  ['팀데스크 공유 키', /[?&]sk=[A-Za-z0-9_-]{16,}/],
  ['고객 원문 파일 경로', /sources\/(?!teamdesk\/)[^\s`)'"]+\.(?:pdf|hwp|hwpx|docx?|txt|pptx?|xlsx?)/i],
];

// 공개 검사(release check)와 같은 규칙 — 「토큰·컴포넌트」 같은 문서 말은 잡지 않음
const PASSWORD_VALUE = /(?:password|passwd|비밀번호|api[_-]?key)\s*[:=]\s*['"]?(?=[^\s'"<]*\d)[^\s'"<,;]{8,}/i;
const baseName = (p) => String(p).replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;
const absToName = (p) => `「${baseName(p)}」(작업 PC 문서)`;


// 원본 문서 한 개 → 앱 스킬 문서(줄 번호를 지켜 위반을 원본 위치로 보고)
function transformDoc(text, ctx) {
  const { src, skill, notice, outSet } = ctx;
  const lines = text.split(/\r?\n/);
  let start = 0;
  if (lines[0] === '---') { const end = lines.indexOf('---', 1); if (end > 0) start = end + 1; }
  const out = [], viol = [], errs = [];
  let blk = null, fence = null, notices = 0, spans = 0;
  const v = (i, kind, l) => viol.push(`${src}:${i + 1} — ${kind}: ${l.trim().slice(0, 90)}`);
  const alias = (s) => s.replace(/(?<![\w./-])(skills\/(design|plan|dev)\/SKILL\.md|skills\/(design|plan|dev)\/references\/|agents\/design-lead\.md|references\/)/g, (all, _x, s1, s2) => {
    if (s1) return `references/${s1}/guide.md`;
    if (s2) return `references/${s2}/`;
    if (all === 'agents/design-lead.md') return 'references/agents/design-lead.md';
    return `references/${skill}/`;
  });
  const missingTag = (s) => s.replace(/(references\/(?:design|plan|dev|agents)\/[\w./-]+\.(?:md|ya?ml|json|html))(`?)/g, (all, p, bt) => (outSet.has(p) ? all : `${p}${bt} (앱 스킬에 없음)`));
  for (let i = start; i < lines.length; i++) {
    const l = lines[i];
    const mo = l.match(MARK_OPEN);
    if (mo) {
      if (blk) { errs.push(`${src}:${i + 1} — pc-only 표식 안에 또 표식이 열렸습니다(${blk.line}줄에서 연 표식을 먼저 닫으세요)`); continue; }
      const [label, app] = String(mo[2] || '').split(/\s*\|\s*app\s*:\s*/);
      blk = { line: i + 1, indent: mo[1] || '', label: (label || '').trim() || 'PC에서만 하는 단계', app: (app || '').trim() };
      { const mt = `${blk.label} ${blk.app}`; const mk = pcCommandKind(mt) || localPathKind(mt); if (mk) errs.push(`${src}:${i + 1} — 표식 대체문(라벨·app:)에 ${mk}: ${l.trim().slice(0, 90)}`); }
      continue;
    }
    if (MARK_CLOSE.test(l)) {
      if (!blk) { errs.push(`${src}:${i + 1} — 열지 않은 pc-only 표식을 닫았습니다`); continue; }
      out.push(`${blk.indent}> 〔작업 PC〕 ${blk.label} — ${notice}.${blk.app ? ` 앱에서는: ${blk.app}` : ''}`); notices++; blk = null; continue;
    }
    if (blk) continue; // PC 전용 구간 — 버림
    const f = l.match(FENCE);
    if (f) {
      if (!fence) { fence = f[1]; if (SHELL_LANG.test(f[2] || '')) v(i, '명령줄 블록', l); out.push(l); continue; }
      if (f[1] === fence && !(f[2] || '')) { fence = null; out.push(l); continue; }
    }
    if (fence) { const k = pcCommandKind(l) || localPathKind(l); if (k) v(i, `${k}(코드 블록 안)`, l); out.push(l); continue; }
    let firstOnLine = true;
    let t = l.replace(/`([^`\n]+)`/g, (all, code) => {
      const c = code.trim();
      if (localPathKind(c, { start: true })) return absToName(c);
      if (pcCommandKind(c, { inline: true })) { spans++; const r = firstOnLine ? `〔작업 PC 명령 — ${notice}〕` : '〔작업 PC 명령〕'; firstOnLine = false; return r; }
      return all;
    });
    const kc = pcCommandKind(t); // 명령 판정은 경로를 바꾸기 전에(경로를 문서 이름으로 바꾸면 명령 모양이 사라짐)
    t = replaceLocalPaths(t);
    t = missingTag(alias(t));
    { const k = kc || pcCommandKind(t) || localPathKind(t); if (k) v(i, k, l); }
    out.push(t);
  }
  if (blk) errs.push(`${src}:${blk.line} — pc-only 표식을 닫지 않았습니다(<!-- /pc-only -->)`);
  return { text: out.join('\n').replace(/^\n+/, ''), viol, errs, notices, spans };
}

function scanLeaks(rel, text) {
  const hits = [];
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    for (const [k, re] of LEAKS) if (re.test(l)) hits.push(`${rel}:${i + 1} — ${k}`);
    for (const [k, re] of SECRET_RULES) if (new RegExp(re.source).test(l)) hits.push(`${rel}:${i + 1} — ${k}`);
    if (PASSWORD_VALUE.test(l)) hits.push(`${rel}:${i + 1} — 비밀번호·키 값`);
    for (const n of CONFIDENTIAL_NAMES) if (n && l.toLowerCase().includes(n.toLowerCase())) hits.push(`${rel}:${i + 1} — 대외비 이름`);
  });
  return hits;
}

export function appSkillBuild({ lib = LIB_DEFAULT, out } = {}) {
  lib = path.resolve(lib); out = path.resolve(out || appSkillDefaultOut(lib));
  const s = sourceState(lib); if (!s.st) return { ok: false, errs: s.errs };
  const errs = [...s.errs], m = s.m, st = s.st;
  const listed = new Set([...s.docs.map((d) => d.src), ...(m.exclude || []).map((e) => e && e.src)]);
  for (const f of st.covered) if (!listed.has(f)) errs.push(`포함 목록에 없는 원본 문서: ${f} — app-skill/manifest.yaml의 docs(넣음)나 exclude(빼는 이유)에 적으세요`);
  for (const e of m.exclude || []) { if (!e || !e.src || !e.why) errs.push(`제외 항목에는 src·why가 있어야 합니다: ${JSON.stringify(e)}`); else if (!fs.existsSync(path.join(lib, e.src))) errs.push(`제외 목록의 원본이 없습니다: ${e.src}`); }
  if (!st.plugin_version) errs.push('플러그인 버전을 읽지 못했습니다(.claude-plugin/plugin.json)');
  if (!st.entry.sha256) errs.push(`입구 틀이 없습니다: ${st.entry.path}`);
  if (errs.length) return { ok: false, errs };
  const notice = String(m.notice || '이 부분은 제출하면 작업 PC가 합니다');
  const outSet = new Set(s.docs.map((d) => d.out));
  const files = new Map(); const viol = []; let notices = 0, spans = 0;
  for (const d of s.docs) {
    const skill = d.src.startsWith('skills/') ? d.src.split('/')[1] : 'design'; // 에이전트(디자인파트장)의 `references/…`는 디자인 스킬 기준
    const r = transformDoc(fs.readFileSync(path.join(lib, d.src), 'utf8'), { src: d.src, skill, notice, outSet });
    errs.push(...r.errs); viol.push(...r.viol); notices += r.notices; spans += r.spans;
    const head = `# ${d.title}\n\n> P.AXIS 앱 — 원본 \`${d.src}\`(플러그인 ${st.plugin_version})에서 자동으로 뽑음. 〔작업 PC〕 표시 = ${notice}.\n\n`;
    files.set(d.out, head + r.text.replace(/\s+$/, '') + '\n');
  }
  if (viol.length) errs.push(`표식 없는 PC 명령 ${viol.length}건 — 원본의 그 구간을 <!-- pc-only: 라벨 --> … <!-- /pc-only -->로 감싸거나 문장 속 코드(\`…\`)로 바꾸세요:`, ...viol.map((x) => `  ${x}`));
  const table = ['| 순서 | 문서 | 내용 | 언제 읽나 |', '|---|---|---|---|', ...s.docs.map((d, i) => `| ${i + 1} | \`${d.out}\` | ${d.title} | ${d.when || '절차가 가리킬 때'} |`)].join('\n');
  const entry = fs.readFileSync(s.entryP, 'utf8').replace(/\r\n/g, '\n')
    .replaceAll('{{plugin_version}}', st.plugin_version).replaceAll('{{source_sha12}}', st.source_sha256.slice(0, 12)).replaceAll('{{notice}}', notice).replaceAll('{{docs_table}}', table);
  const fm = entry.match(/^---\n([\s\S]*?)\n---\n/); let fmY = null; try { fmY = fm ? YAML.parse(fm[1]) : null; } catch { /* 아래 */ }
  if (!fmY || fmY.name !== m.name || typeof fmY.description !== 'string' || !fmY.description.trim() || fmY.description.length > 1024) errs.push(`입구 틀 frontmatter에 name(${m.name})·description(1024자 이내)이 있어야 합니다`);
  if (/\{\{\w+\}\}/.test(entry)) errs.push(`입구 틀에 채우지 못한 자리가 있습니다: ${entry.match(/\{\{\w+\}\}/)[0]}`);
  entry.split('\n').forEach((l, i) => { const k = pcCommandKind(l) || localPathKind(l); if (k) errs.push(`입구 틀 ${st.entry.path}:${i + 1} — ${k}: ${l.trim().slice(0, 90)}`); });
  files.set('SKILL.md', entry);
  for (const [rel, t] of files) errs.push(...scanLeaks(rel, t));
  if (errs.length) return { ok: false, errs };

  // 새 폴더에 다 쓰고 바꿔 넣음(끊기면 이전 앱 스킬이 그대로)
  if (fs.existsSync(out)) {
    const st0 = fs.statSync(out); if (!st0.isDirectory()) return { ok: false, errs: [`폴더가 아닙니다: ${out}`] };
    if (fs.readdirSync(out).length && !fs.existsSync(path.join(out, APP_SKILL_LOCK))) return { ok: false, errs: [`앱 스킬이 아닌 파일이 있는 폴더라 뽑지 않습니다(남의 파일 보호): ${out} — 빈 폴더나 이전 앱 스킬 폴더를 주세요`] };
  }
  const tmp = `${out}.tmp-${crypto.randomBytes(3).toString('hex')}`;
  fs.mkdirSync(tmp, { recursive: true });
  for (const [rel, t] of files) { const p = path.join(tmp, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); }
  const fileList = [...files.keys()].sort().map((rel) => ({ path: rel, sha256: fh(path.join(tmp, rel)) }));
  const lock = {
    app_skill_lock: 1, name: m.name, title: m.title || 'P.AXIS 앱', rules: APP_SKILL_RULES, plugin_version: st.plugin_version, built_at: new Date().toISOString(),
    manifest: st.manifest, entry: st.entry, source_sha256: st.source_sha256, sources: st.sources, covered: st.covered,
    pc_only_blocks: notices, pc_inline_commands: spans,
    files: fileList, sha256: listHash(fileList.map((f) => [f.path, f.sha256])),
  };
  fs.writeFileSync(path.join(tmp, APP_SKILL_LOCK), `# P.AXIS 앱 기록 — 원본 버전·원본 파일 지문·앱 스킬 지문(paxis app-skill check가 읽음, 손으로 고치지 않음)\n${YAML.stringify(lock, { lineWidth: 0 })}`);
  if (fs.existsSync(out)) fs.rmSync(out, { recursive: true, force: true });
  fs.renameSync(tmp, out);
  return { ok: true, out, lock, files: fileList };
}


// 조직 스킬 올리기용 zip(2026-12-03 — 0.41.0을 손으로 묶다 빈 폴더 항목(paxis-app/references/)이 들어가 claude.ai가 zip을 받지 않음, .skill 확장자로 올림).
//  뽑은 앱 스킬 폴더의 파일만 `<스킬 이름>/<상대 경로>` 항목으로 담는다 — 폴더 항목 없음 · SKILL.md 먼저 · 나머지 이름순 · deflate · UTF-8 이름 표시.
//  같은 바이트의 .skill도 곁에 둔다(올리기 창이 zip을 거부할 때 쓰는 확장자). 임시 파일에 다 쓰고 바꿔 넣음(끊기면 이전 묶음 그대로).
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { if (typeof zlib.crc32 === 'function') return zlib.crc32(b) >>> 0; let c = 0xFFFFFFFF; for (const x of b) c = CRC_TABLE[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export function appSkillZip(dir, file, root) {
  dir = path.resolve(dir); file = path.resolve(file);
  if (!/\.zip$/i.test(file)) return { ok: false, errs: [`zip 파일 이름은 .zip으로 끝나야 합니다: ${file}`] };
  if (!fs.existsSync(path.join(dir, 'SKILL.md'))) return { ok: false, errs: [`앱 스킬 폴더에 SKILL.md가 없습니다: ${dir}`] };
  const rels = walk(dir).map((x) => x.replace(/\\/g, '/')).sort((x, y) => (x === 'SKILL.md' ? -1 : y === 'SKILL.md' ? 1 : x.localeCompare(y)));
  const d = new Date(); const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const locals = []; const centrals = []; let off = 0;
  for (const rel of rels) {
    const raw = fs.readFileSync(path.join(dir, rel)); const comp = zlib.deflateRawSync(raw, { level: 9 }); const name = Buffer.from(`${root}/${rel}`, 'utf8'); const crc = crc32(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8); lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, name, comp); centrals.push(ch, name); off += lh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(rels.length, 8); end.writeUInt16LE(rels.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  const buf = Buffer.concat([...locals, cd, end]); const skill = file.replace(/\.zip$/i, '.skill');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const f of [file, skill]) { const tmp = `${f}.tmp-${crypto.randomBytes(3).toString('hex')}`; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, f); }
  return { ok: true, zip: file, skill, entries: rels.map((r) => `${root}/${r}`), bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
}

export function appSkillCmd(sub, arg, a) {
  const lib = a.lib && a.lib !== true ? path.resolve(String(a.lib)) : LIB_DEFAULT;
  if (sub === 'build') {
    const out = a.out && a.out !== true ? path.resolve(String(a.out)) : appSkillDefaultOut(lib);
    const r = appSkillBuild({ lib, out });
    if (!r.ok) { for (const e of r.errs.slice(0, 80)) info(`✖ ${e}`); if (r.errs.length > 80) info(`  … 외 ${r.errs.length - 80}건`); info('✖ 앱 스킬을 만들지 않았습니다.'); return EXIT.invalid; }
    info(`✔ P.AXIS 앱 — 플러그인 ${r.lock.plugin_version} · 원본 ${r.lock.sources.length}개 → ${r.files.length}개 파일 · PC 전용 구간 ${r.lock.pc_only_blocks} · 문장 속 PC 명령 ${r.lock.pc_inline_commands}`);
    info(`  앱 스킬 지문 ${r.lock.sha256.slice(0, 12)} · 원본 지문 ${r.lock.source_sha256.slice(0, 12)} → ${r.out}`);
    if (a.zip) {
      const zf = a.zip === true ? path.join(path.dirname(r.out), `${r.lock.name}-${r.lock.plugin_version}.zip`) : path.resolve(String(a.zip));
      const z = appSkillZip(r.out, zf, r.lock.name);
      if (!z.ok) { for (const e of z.errs) info(`✖ ${e}`); return EXIT.invalid; }
      info(`✔ 올리기 묶음 — 파일 ${z.entries.length}개(폴더 항목 없음) · ${Math.round(z.bytes / 1024)}KB → ${z.zip}`);
      info(`  같은 내용 ${z.skill} — 올리기 창이 zip을 받지 않으면 이 파일을 올립니다.`);
    }
    info(`  게시(claude.ai 설정 → 기능 → 스킬 → 스킬 올리기)는 담당자가 확인한 뒤 직접 합니다${a.zip ? '' : ' — --zip을 붙이면 올릴 zip·.skill을 함께 만듭니다'}.`);
    return EXIT.ok;
  }
  if (sub === 'check') {
    const out = arg ? path.resolve(String(arg)) : appSkillDefaultOut(lib);
    const s = appSkillStatus({ lib, out });
    const code = s.state === 'fresh' ? EXIT.ok : s.state === 'stale' ? APP_SKILL_STALE : EXIT.invalid;
    if (a.json) { console.log(JSON.stringify(s, null, 2)); return code; }
    if (s.state === 'fresh') info(`✔ 앱 스킬 최신 — 플러그인 ${s.plugin_version} · 앱 스킬 지문 ${String(s.sha256).slice(0, 12)} (${s.out})`);
    else if (s.state === 'stale') { info(`⚠ 다시 뽑기 — 원본이 바뀌었는데 앱 스킬이 그대로입니다(앱 스킬 플러그인 ${s.plugin_version} · 지금 ${s.current_version}):`); for (const r of s.reasons) info(`  · ${r}`); info('  → app-skill build --zip으로 다시 뽑아 묶고, 담당자가 조직 스킬을 다시 올립니다.'); }
    else if (s.state === 'missing') { info(`✖ ${s.reasons[0]} — app-skill build로 뽑으세요.`); }
    else { info('✖ 앱 스킬 파일이 기록과 다릅니다(손으로 고침·빠짐) — 앱 스킬은 손으로 고치지 않습니다. app-skill build로 다시 뽑으세요:'); for (const r of s.reasons) info(`  · ${r}`); }
    return code;
  }
  fail('사용법: app-skill build [--out 폴더] [--lib 라이브러리] [--zip [파일.zip]] | app-skill check [앱 스킬 폴더] [--lib 라이브러리] [--json]', EXIT.usage);
}
