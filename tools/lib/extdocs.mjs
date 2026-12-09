// 밖에서 만든 기획 문서 가져오기(2026-12-09 담당자 승인 — reviews/REV-extdocs-20261209, 동의 7개·업로드 전 공개 확인은 뺌)
//  외부 협력사·PPT·Figma에서 이미 만든 제안서·IA·와이어프레임·화면설계서·스토리보드·착수보고서를 이 프로젝트의 문서로 쓴다.
//  - 등록: 팀데스크 글 doc-ext → 담당자 PC가 원본(PDF·이미지)을 받아 지문을 대조하고 work/docs/<문서>-v<n>/에 원본 그대로 보관(source_type: external).
//    여섯 문서의 번호·목록(listPlanDocs·nextDocNo)을 「여기서 만들기」와 함께 쓴다. doc-made(JSON 스키마 전용)에는 태우지 않는다(Codex F5).
//    Figma는 링크(파일·페이지·프레임)만 기록하고, 읽을 때 그림·PDF 사본을 고정한다(F7). PPTX·XLSX는 저장 공간이 받지 않아 PDF로 올리고 원본은 링크로(F6).
//  - 읽기: 동기화 실행자(Claude)가 원본을 읽어 반영 후보 JSON을 쓰면 doc ext read가 검사·화면 번호 대응표(유지·추가·삭제 후보)를 만들어 read.json에 둔다(F4).
//    읽지 못하면(--fail) 등록만 두고 반영은 보류 — 읽지 못한 내용을 가정으로 채워 끝내지 않는다.
//  - 반영·채택은 팀데스크가 한다(카드에 바로 저장하지 않음 — 사람이 고름, F2). 채택은 반영한 카드로 새 stage_plan 버전(made-version, run.ext_doc로 지문 고정 — F3).
// 이 파일은 shared.mjs를 가져오지 않는다(plandocs.mjs와 같은 규칙).
import fs from 'node:fs';
import path from 'node:path';
import { now, sha256, fileHash } from './core.mjs';
import { DOC_KINDS, DOC_ID_RE, DOC_NO_MAX, listPlanDocs, nextDocNo, planBase, planContent, planDocsForDesk, latestDraft } from './plandocs.mjs';

// 형식: 저장 공간(아티팩트 자산)이 원본 그대로 받는 것만 — 2026-12-09 describe_capabilities 확인: 이미지·PDF·글, 한 파일 32MiB(화면은 30MB로 막음)
export const EXT_MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
export const EXT_MAX_BYTES = 30 * 1024 * 1024;
// 문서마다 쓰는 기획 카드(팀데스크 DOC_USES와 같음 — 시험이 대조)
export const EXT_CARDS = { proposal: ['pl-brief', 'pl-goal', 'pl-flow'], ia: ['pl-screens', 'pl-menu', 'pl-tree', 'pl-iacheck'], wire: ['pl-screens', 'pl-func'], spec: ['pl-screens', 'pl-func', 'pl-flow'], story: ['pl-flow', 'pl-screens'], kickoff: ['pl-brief', 'pl-goal', 'pl-content', 'pl-handoff'] };
// 카드별 글 칸(반영 후보가 바꿀 수 있는 칸 — 고르기(opts)·칩은 사람이 고르므로 넣지 않음)
export const EXT_FIELDS = { 'pl-brief': ['scope', 'reqs', 'schedule', 'eval', 'tech', 'open'], 'pl-goal': ['goal', 'success', 'measure'], 'pl-content': ['owner', 'migrate'], 'pl-handoff': ['asks', 'assume', 'design', 'dev'],
  'pl-menu': ['note'], 'pl-tree': ['a', 'b'], 'pl-iacheck': ['note'], 'pl-func': ['funcs', 'states', 'moves'] };
// 화면 번호 대응표에서 「삭제 후보」까지 내는 문서(화면 전체를 다루는 문서) — 와이어·스토리보드는 일부 화면만 다루므로 유지·추가만
export const EXT_FULL_SET = ['ia', 'spec'];
const SCR_ID = /^[A-Za-z0-9_-]{1,40}$/;
const EXT_ID = /^[^\s<>"'`]{1,40}$/;
const VAL_MAX = 3000;
const s = (v, n = VAL_MAX) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, n);
const docsRoot = (dir) => path.join(dir, 'work', 'docs');
const docDir = (dir, id) => path.join(docsRoot(dir), String(id).replace(/^doc_/, ''));
const writeMf = (dir, mf) => fs.writeFileSync(path.join(docDir(dir, mf.id), 'manifest.json'), `${JSON.stringify(mf, null, 2)}\n`, 'utf8');
export const isExt = (mf) => !!(mf && mf.source_type === 'external');

// Figma 주소 → 파일 키·노드(프레임) 번호. 페이지·프레임 이름은 사람이 적은 것을 그대로 둠
export function figmaRef(url) {
  const m = String(url || '').match(/^https:\/\/(?:www\.)?figma\.com\/(?:design|file|proto|board)\/([A-Za-z0-9]{10,64})(?:\/[^?#]*)?(?:\?([^#]*))?/);
  if (!m) return null; const q = new URLSearchParams(m[2] || ''); const node = String(q.get('node-id') || '').replace(/-/g, ':');
  return { file_key: m[1], node_id: /^[0-9]+:[0-9]+$/.test(node) ? node : null };
}
const httpsOk = (u) => /^https:\/\/[^\s"'<>]{4,500}$/.test(String(u || ''));

// 글 doc-ext의 원본 정보 검사(동기화가 받기 전에 봄) — 문제면 이유 글, 맞으면 ''
export function extPostProblem(x) {
  if (!Object.prototype.hasOwnProperty.call(DOC_KINDS, String(x.doc || ''))) return '문서 종류를 알아볼 수 없습니다.';
  const src = x.source && typeof x.source === 'object' ? x.source : null; if (!src) return '원본 정보가 없습니다 — 다시 가져와 주세요.';
  if (src.type === 'file') {
    const ext = String(src.name || '').split('.').pop().toLowerCase();
    if (!EXT_MIME[ext]) return `${s(src.name, 80)}: 받는 형식이 아닙니다(PDF·PNG·JPG·WEBP) — PPTX·XLSX는 PDF로 내보내 올려 주세요.`;
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(String(src.asset || ''))) return '원본 파일 정보(자산)가 맞지 않습니다 — 다시 가져와 주세요.';
    if (!/^[0-9a-f]{64}$/.test(String(src.sha256 || ''))) return '원본 지문이 없습니다 — 다시 가져와 주세요.';
    if (!(Number(src.size) > 0) || Number(src.size) > EXT_MAX_BYTES) return '원본 크기가 맞지 않습니다(30MB까지).';
    return '';
  }
  if (src.type === 'figma') { const f = figmaRef(src.url); if (!f) return 'Figma 주소가 아닙니다(https://www.figma.com/design/…).'; if (!f.node_id && !s(src.page, 80)) return 'Figma는 페이지 이름이나 프레임(주소의 node-id)이 있어야 합니다.'; return ''; }
  return '원본 종류를 알아볼 수 없습니다(file·figma).';
}

// 등록: work/docs/<문서>-v<n>/{manifest.json, original.<확장자>} — 번호는 글이 정한 번호(겹치면 다음 번호), 같은 글은 한 번(origin)
//  opts = { kind, no, title, author_ext, note, source, original_url, origin, by, file(받은 원본 경로 — 파일일 때) }
export function registerExtDoc(dir, opts) {
  const kind = opts.kind; if (!DOC_KINDS[kind]) throw new Error(`문서 종류(${kind})를 알아볼 수 없습니다.`);
  const same = listPlanDocs(dir).find((d) => d.origin && d.origin === opts.origin); if (same) return { ...same, existed: true };
  const src = opts.source || {}; const isFile = src.type === 'file';
  if (isFile) { if (!opts.file || !fs.existsSync(opts.file)) throw new Error('받은 원본 파일이 없습니다.'); if (fileHash(opts.file) !== src.sha256) throw new Error('받은 원본이 올릴 때의 지문과 다릅니다.'); }
  const min = nextDocNo(dir, kind); const want = Number.isInteger(opts.no) && opts.no >= min && opts.no <= DOC_NO_MAX && !fs.existsSync(path.join(docsRoot(dir), `${kind}-v${opts.no}`)) ? opts.no : min;
  const id = `doc_${kind}-v${want}`; const out = docDir(dir, id); const tmp = `${out}.tmp-${process.pid}`;
  fs.mkdirSync(docsRoot(dir), { recursive: true }); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  try {
    const files = []; let ext = null;
    if (isFile) { ext = String(src.name).split('.').pop().toLowerCase().replace('jpeg', 'jpg'); fs.copyFileSync(opts.file, path.join(tmp, `original.${ext}`)); files.push({ path: `original.${ext}`, sha256: src.sha256, bytes: fs.statSync(opts.file).size }); }
    const fg = src.type === 'figma' ? figmaRef(src.url) : null;
    const pb = planBase(dir);
    const source = { type: src.type, ...(isFile ? { name: s(src.name, 160), mime: EXT_MIME[String(src.name).split('.').pop().toLowerCase()], size: Number(src.size), sha256: src.sha256, asset: String(src.asset), file: `original.${ext}` } : {}),
      ...(fg ? { url: s(src.url, 500), file_key: fg.file_key, node_id: fg.node_id, page: s(src.page, 80) || null, frame: s(src.frame, 80) || null } : {}) };
    const mf = { id, kind, n: want, label: DOC_KINDS[kind].label, title: s(opts.title, 120) || `${DOC_KINDS[kind].label}(외부 작성)`, source_type: 'external',
      template: { id: 'external', name: '외부 작성', version: null }, basis: { screens_from: 'none', plan: pb ? { version: pb.id } : null, screens: 0 }, sections: [], // plan: 등록할 때의 기준 기획(대응표는 읽을 때의 기준으로 다시 맞춤 — read.plan)
      source, original_url: httpsOk(opts.original_url) ? s(opts.original_url, 500) : null, author_ext: s(opts.author_ext, 80) || null, note: s(opts.note, 1000) || null,
      queue: null, origin: opts.origin || null, by: opts.by || null, at: now(), files, asset: null,
      sha256: isFile ? src.sha256 : null, // 원본 지문(Figma는 읽을 때 고정한 사본의 지문)
      read: { status: 'waiting', at: null }, adopted: [] };
    fs.writeFileSync(path.join(tmp, 'manifest.json'), `${JSON.stringify(mf, null, 2)}\n`, 'utf8');
    if (fs.existsSync(out)) throw new Error(`${id}이(가) 방금 다른 실행으로 만들어졌습니다 — 다시 동기화해 주세요.`);
    fs.renameSync(tmp, out);
    return { ...mf, renumbered: Number.isInteger(opts.no) && opts.no !== want };
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true }); }
}

// 다시 읽기(읽기 실패 뒤 — Figma 권한을 고친 경우 등): 실패 상태만 기다림으로 되돌림
export function retryExtRead(dir, id) {
  const mf = listPlanDocs(dir).find((d) => d.id === id); if (!isExt(mf)) throw new Error(`밖에서 가져온 문서가 아닙니다: ${id}`);
  if (mf.read?.status !== 'failed') return { ...mf, unchanged: true };
  mf.read = { status: 'waiting', at: null, retry_at: now(), prev: mf.read.reason || null }; writeMf(dir, mf); return mf;
}

// 기준 화면 목록(대응표의 SCR 쪽): 지금 확정 → 가장 최근 기획 버전 → (기획 버전이 없으면) 문서들이 함께 쓰는 화면 목록 초안(screens-draft). 다 없으면 빈 목록(전부 「추가」)
export function baseScreens(dir) {
  const m = planBase(dir); const c = m ? planContent(dir, m) : null;
  if (!m) { const d = latestDraft(dir); if (d) return { plan: null, draft: d.file, screens: (d.screens || []).filter((x) => x && SCR_ID.test(String(x.id || ''))).map((x) => ({ id: String(x.id), name: s(x.name, 60), parent: x.parent ? String(x.parent) : '' })) }; }
  return { plan: m ? m.id : null, screens: (Array.isArray(c?.screens) ? c.screens : []).filter((x) => x && SCR_ID.test(String(x.id || ''))).map((x) => ({ id: String(x.id), name: s(x.name, 60), parent: x.parent ? String(x.parent) : '' })) };
}
const normName = (t) => String(t || '').normalize('NFKC').replace(/[\s·・()[\]{}「」『』.,:/\\-]+/g, '').toLowerCase();
const pageOf = (v) => (Number.isInteger(v) && v > 0 && v < 10000 ? v : null);

// 화면 번호 대응표(순수 함수 — 시험·팀데스크 설명과 같은 규칙): 외부 번호 ↔ SCR
//  ① 외부 번호가 기존 SCR 번호와 같으면 유지 ② 이름(띄어쓰기·기호 무시)이 같으면 유지 ③ 나머지는 새 SCR 번호로 추가(기존 가장 큰 번호 다음)
//  ④ 화면 전체를 다루는 문서(IA·화면설계서)면 짝이 없는 기존 화면은 삭제 후보. 원본 번호는 ext_id로 보존
export function screenMap(ext, base, { full = false } = {}) {
  const issues = []; const rows = []; const used = new Set(); const seen = new Set();
  const byId = new Map(base.map((b) => [b.id.toLowerCase(), b])); const byNm = new Map(); for (const b of base) { const k = normName(b.name); if (k && !byNm.has(k)) byNm.set(k, b); }
  let maxN = Math.max(0, ...base.map((b) => Number((b.id.match(/^SCR-(\d{1,3})$/i) || [])[1] || 0)));
  for (const e of ext) {
    if (seen.has(e.ext_id)) { issues.push(`외부 번호 ${e.ext_id}가 두 번 나옵니다 — 처음 것만 씁니다.`); continue; } seen.add(e.ext_id);
    let b = byId.get(e.ext_id.toLowerCase()); if (b && used.has(b.id)) b = null;
    if (!b) { const c = byNm.get(normName(e.name)); if (c && !used.has(c.id)) b = c; }
    if (b) { used.add(b.id); rows.push({ action: 'keep', ext_id: e.ext_id, ext_name: e.name, scr: b.id, scr_name: b.name }); continue; }
    maxN += 1; if (maxN > 999) { issues.push(`${e.ext_id}: 화면 번호가 999를 넘어 넣지 않았습니다.`); continue; }
    const id = `SCR-${String(maxN).padStart(2, '0')}`; rows.push({ action: 'add', ext_id: e.ext_id, ext_name: e.name, scr: id, scr_name: e.name });
  }
  const drops = full ? base.filter((b) => !used.has(b.id)).map((b) => ({ scr: b.id, name: b.name })) : [];
  return { rows, drops, issues };
}

// 반영 후보 검사·정리(동기화 실행자가 쓴 JSON → read.json). 받는 모양:
//  { read_scope, pages, fields:[{card, field, value, page, assumed}], screens:[{ext_id, name, parent(외부 번호), why, info, action, next(외부 번호들), must, page, assumed}],
//    scenes:[{title, user, entry, steps:[{screen(외부 번호), action, to(외부 번호)}], success, alt, page, assumed}], funcs:[{screen(외부 번호), text, page, assumed}], states:[…같은 모양] }
//  쪽(page)이 없는 값은 가정으로 본다(원문 근거 위치가 없음).
export function buildExtRead(kind, raw, base) {
  const cards = EXT_CARDS[kind]; if (!cards) throw new Error(`문서 종류(${kind})를 알아볼 수 없습니다.`);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('반영 후보는 JSON 객체여야 합니다.');
  const errs = []; const issues = [];
  const fields = []; for (const [i, f] of (Array.isArray(raw.fields) ? raw.fields : []).entries()) {
    if (!f || typeof f !== 'object') { errs.push(`fields[${i}] 형식이 맞지 않습니다.`); continue; }
    if (!cards.includes(f.card)) { errs.push(`fields[${i}]: ${String(f.card).slice(0, 30)}은(는) 이 문서(${DOC_KINDS[kind].label})가 쓰는 카드가 아닙니다(${cards.join('·')}).`); continue; }
    if (!(EXT_FIELDS[f.card] || []).includes(f.field)) { errs.push(`fields[${i}]: ${f.card}에 ${String(f.field).slice(0, 30)} 칸이 없습니다(${(EXT_FIELDS[f.card] || []).join('·') || '글 칸 없음'}).`); continue; }
    const value = s(f.value); if (!value) continue; const page = pageOf(f.page);
    fields.push({ card: f.card, field: f.field, value, page, assumed: !!f.assumed || page == null });
  }
  if (fields.length > 80) { fields.length = 80; issues.push('글 칸 후보가 많아 80개까지만 둡니다.'); }
  const ext = []; const extRaw = cards.includes('pl-screens') ? (Array.isArray(raw.screens) ? raw.screens : []) : [];
  for (const [i, x] of extRaw.entries()) { if (!x || typeof x !== 'object') { errs.push(`screens[${i}] 형식이 맞지 않습니다.`); continue; }
    const eid = s(x.ext_id, 40); if (!EXT_ID.test(eid)) { errs.push(`screens[${i}]: 외부 번호(ext_id)가 없거나 맞지 않습니다 — 원문 번호가 없으면 「E-1」처럼 순서를 적습니다.`); continue; }
    if (!s(x.name)) { errs.push(`screens[${i}](${eid}): 화면 이름(name)이 없습니다.`); continue; }
    ext.push({ ext_id: eid, name: s(x.name, 60), parent: s(x.parent, 40), why: s(x.why, 200), info: s(x.info, 300), action: s(x.action, 200), next: [].concat(x.next ?? []).flatMap((y) => String(y).split(/\s*,\s*/)).map((y) => s(y, 40)).filter(Boolean).slice(0, 10), must: s(x.must, 300), page: pageOf(x.page), assumed: !!x.assumed || pageOf(x.page) == null }); }
  if (ext.length > 60) { ext.length = 60; issues.push('화면 후보가 많아 60개까지만 둡니다.'); }
  const map = screenMap(ext, base.screens, { full: EXT_FULL_SET.includes(kind) }); issues.push(...map.issues);
  // 외부 번호 → SCR(대응표) — 대응표에 없는 외부 번호를 가리키면 문제로 남기고 그 연결은 비움(원문에 있는데 맞출 화면이 없음)
  const toScr = new Map(map.rows.map((r) => [r.ext_id, r.scr])); const baseIds = new Set(base.screens.map((b) => b.id));
  const ref = (v, where) => { const t = s(v, 40); if (!t) return ''; if (toScr.has(t)) return toScr.get(t); if (!ext.length && baseIds.has(t)) return t; issues.push(`${where}: 외부 번호 ${t}에 맞는 화면이 없습니다 — 연결을 비워 둡니다(확인 필요).`); return ''; };
  const screens = map.rows.map((r) => { const e = ext.find((x) => x.ext_id === r.ext_id);
    const parent = e.parent ? ref(e.parent, `${r.ext_id} 상위 화면`) : ''; if (parent && parent === r.scr) { issues.push(`${r.ext_id}: 상위 화면이 자기 자신이라 비워 둡니다.`); }
    return { action: r.action, ext_id: r.ext_id, ext_name: r.ext_name, scr: r.scr, scr_name: r.scr_name, page: e.page, assumed: e.assumed,
      row: { id: r.scr, name: e.name, parent: parent === r.scr ? '' : parent, why: e.why, info: e.info, action: e.action, worry: '', owner: '', next: e.next.map((n) => ref(n, `${r.ext_id} 다음 화면`)).filter(Boolean).join(', '), must: e.must, ext_id: r.ext_id } }; });
  const scenes = []; if (cards.includes('pl-flow')) for (const [i, x] of (Array.isArray(raw.scenes) ? raw.scenes : []).entries()) {
    if (!x || typeof x !== 'object' || !s(x.title)) { errs.push(`scenes[${i}]: 장면 이름(title)이 없습니다.`); continue; }
    const steps = (Array.isArray(x.steps) ? x.steps : []).filter((y) => y && typeof y === 'object').slice(0, 20).map((y) => { const sc = ref(y.screen, `장면 「${s(x.title, 30)}」`); const to = ref(y.to, `장면 「${s(x.title, 30)}」`); return `${sc ? `${sc} ` : ''}${s(y.action, 120)}${to ? ` → ${to}` : ''}`.trim(); }).filter(Boolean);
    const page = pageOf(x.page);
    scenes.push({ page, assumed: !!x.assumed || page == null, row: { title: s(x.title, 60), user: s(x.user, 40), entry: s(x.entry, 200), path: steps.join(' → ').slice(0, 400), success: s(x.success, 200), alt: s(x.alt, 400) } }); }
  if (scenes.length > 20) { scenes.length = 20; issues.push('장면 후보가 많아 20개까지만 둡니다.'); }
  // 기능·화면 안 상태(화면별) → pl-func 글 칸 하나씩(「SCR-02: …」 한 줄에 하나 — 카드와 같은 모양)
  if (cards.includes('pl-func')) for (const [k, field] of [['funcs', 'funcs'], ['states', 'states']]) {
    const xs = (Array.isArray(raw[k]) ? raw[k] : []).filter((y) => y && typeof y === 'object' && s(y.text)).slice(0, 80); if (!xs.length) continue;
    const lines = xs.map((y) => { const sc = ref(y.screen, k === 'funcs' ? '기능' : '화면 안 상태'); return sc ? `${sc}: ${s(y.text, 300)}` : null; }).filter(Boolean); if (!lines.length) continue;
    const pages = xs.map((y) => pageOf(y.page)).filter(Boolean);
    if (!fields.some((f) => f.card === 'pl-func' && f.field === field)) fields.push({ card: 'pl-func', field, value: lines.join('\n').slice(0, VAL_MAX), page: pages.length ? Math.min(...pages) : null, assumed: xs.some((y) => !!y.assumed || pageOf(y.page) == null) });
  }
  if (errs.length) { const e = new Error(`반영 후보 형식이 맞지 않습니다(${errs.length}건) — ${errs.slice(0, 4).join(' / ')}`); e.errors = errs; throw e; }
  if (!fields.length && !screens.length && !scenes.length) throw new Error('반영할 후보가 하나도 없습니다 — 원본을 읽지 못했으면 --fail로 이유를 남깁니다(빈 후보로 끝내지 않음).');
  return { read_scope: s(raw.read_scope, 200) || null, pages: pageOf(raw.pages), base_plan: base.plan, base_draft: base.draft || null, fields, screens, drops: map.drops, scenes, issues: [...new Set(issues)].slice(0, 40) };
}

// 읽기 결과 기록: doc ext read <문서> --file 후보.json [--snapshot 사본.png|pdf] | --fail "이유"
export function setExtRead(dir, id, { file = null, fail = null, snapshot = null, by = null } = {}) {
  if (!DOC_ID_RE.test(String(id))) throw new Error(`문서 번호 형식이 아닙니다: ${id}`);
  const mf = listPlanDocs(dir).find((d) => d.id === id); if (!isExt(mf)) throw new Error(`밖에서 가져온 문서가 아닙니다: ${id}`);
  if ((mf.adopted || []).length) throw new Error(`${id}은(는) 이미 채택돼 기획 버전이 됐습니다 — 다시 읽지 않습니다(바뀐 원본은 새로 가져옵니다).`);
  const out = docDir(dir, id);
  if (fail) { mf.read = { status: 'failed', reason: s(fail, 300), at: now(), by }; writeMf(dir, mf); return mf; }
  if (!file || !fs.existsSync(file)) throw new Error(`반영 후보 파일이 없습니다: ${file}`);
  // Figma: 읽은 화면의 사본(그림·PDF)과 지문을 고정해야 함 — 사본 없이는 읽음으로 두지 않음
  if (mf.source?.type === 'figma') {
    if (!snapshot || !fs.existsSync(snapshot)) throw new Error('Figma 문서는 읽은 화면의 사본(--snapshot 그림·PDF)이 있어야 읽음으로 남깁니다 — 사본을 받지 못했으면 --fail로 이유를 남깁니다.');
    const ext = String(snapshot).split('.').pop().toLowerCase().replace('jpeg', 'jpg'); if (!EXT_MIME[ext]) throw new Error('사본은 PDF·PNG·JPG·WEBP여야 합니다.');
    if (fs.statSync(snapshot).size > EXT_MAX_BYTES) throw new Error('사본이 30MB를 넘습니다.');
    for (const f of fs.readdirSync(out).filter((x) => /^snapshot\./.test(x))) fs.rmSync(path.join(out, f));
    fs.copyFileSync(snapshot, path.join(out, `snapshot.${ext}`)); const h = fileHash(path.join(out, `snapshot.${ext}`));
    mf.files = [...(mf.files || []).filter((x) => !/^snapshot\./.test(x.path)), { path: `snapshot.${ext}`, sha256: h, bytes: fs.statSync(snapshot).size }];
    mf.snapshot = { file: `snapshot.${ext}`, mime: EXT_MIME[ext], sha256: h, at: now(), asset: null }; mf.sha256 = h;
  }
  let raw; try { raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch (e) { throw new Error(`반영 후보를 JSON으로 읽지 못했습니다: ${e.message}`); }
  const rd = { at: now(), by, source_sha256: mf.sha256, ...buildExtRead(mf.kind, raw, baseScreens(dir)) };
  const txt = `${JSON.stringify(rd, null, 2)}\n`; fs.writeFileSync(path.join(out, 'read.json'), txt, 'utf8');
  mf.files = [...(mf.files || []).filter((x) => x.path !== 'read.json'), { path: 'read.json', sha256: sha256(Buffer.from(txt)) }];
  mf.read = { status: 'done', at: rd.at, by, sha256: sha256(Buffer.from(txt)), fields: rd.fields.length, screens: rd.screens.length, scenes: rd.scenes.length, issues: rd.issues.length };
  writeMf(dir, mf); return { ...mf, readData: rd };
}
export function readExtRead(dir, mf) {
  if (!isExt(mf) || mf.read?.status !== 'done') return null; const f = path.join(docDir(dir, mf.id), 'read.json'); if (!fs.existsSync(f)) return null;
  if (fileHash(f) !== mf.read.sha256) return null; // 손으로 고친 후보는 쓰지 않음
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}
// Figma 사본을 팀데스크에 올린 자산 번호
export function setExtSnapshotAsset(dir, id, asset) {
  if (!/^[0-9a-f]{32}$/.test(String(asset))) throw new Error('자산 번호는 32자리 16진수입니다(올린 결과의 id).');
  const mf = listPlanDocs(dir).find((d) => d.id === id); if (!isExt(mf) || !mf.snapshot) throw new Error(`사본이 있는 Figma 문서가 아닙니다: ${id}`);
  if (fileHash(path.join(docDir(dir, id), mf.snapshot.file)) !== mf.snapshot.sha256) throw new Error(`${id}의 사본이 고정한 뒤 바뀌었습니다.`);
  mf.snapshot.asset = String(asset); writeMf(dir, mf); return mf;
}
// 채택 대조(made-version의 run.ext_doc): 외부 문서가 있고 읽음이며, 글이 고정한 원본 지문·후보 지문이 지금 기록과 같아야 함 — 문제면 이유 글
export function extAdoptProblem(dir, pin) {
  if (!pin || typeof pin !== 'object') return '채택한 외부 문서 정보가 없습니다.';
  const mf = listPlanDocs(dir).find((d) => d.id === String(pin.id || '')); if (!isExt(mf)) return `채택한 외부 문서(${String(pin.id || '').slice(0, 40)})를 찾지 못했습니다.`;
  if (mf.read?.status !== 'done') return `${mf.label} ${mf.n}차를 아직 읽지 못했습니다 — 읽은 뒤에 채택합니다.`;
  if (!mf.sha256 || pin.sha256 !== mf.sha256) return `${mf.label} ${mf.n}차의 원본 지문이 채택할 때와 다릅니다 — 화면을 새로 고친 뒤 다시 채택해 주세요.`;
  if (pin.read !== mf.read.sha256) return `${mf.label} ${mf.n}차의 반영 후보가 채택할 때와 다릅니다 — 다시 비교한 뒤 채택해 주세요.`;
  return '';
}
export function markExtAdopted(dir, id, { version, by = null }) {
  const mf = listPlanDocs(dir).find((d) => d.id === id); if (!isExt(mf)) return null;
  if (!(mf.adopted || []).some((x) => x.version === version)) { mf.adopted = [...(mf.adopted || []), { version, by, at: now() }]; writeMf(dir, mf); } return mf;
}
// 동기화 실행자(Claude)가 읽을 목록 — 기다리는 외부 문서마다 원본 경로·쓰는 카드·후보 모양·끝낼 명령
export function extReadTask(dir, mf, { paxis = 'node PAXIS', out }) {
  const d = docDir(dir, mf.id); const base = baseScreens(dir);
  return { project_dir: dir, id: mf.id, kind: mf.kind, label: `${mf.label} ${mf.n}차`, source: mf.source.type,
    file: mf.source.type === 'file' ? path.join(d, mf.source.file) : null, figma: mf.source.type === 'figma' ? { url: mf.source.url, file_key: mf.source.file_key, node_id: mf.source.node_id, page: mf.source.page, frame: mf.source.frame } : null,
    cards: EXT_CARDS[mf.kind], fields: Object.fromEntries(EXT_CARDS[mf.kind].filter((c) => EXT_FIELDS[c]).map((c) => [c, EXT_FIELDS[c]])),
    screens: EXT_CARDS[mf.kind].includes('pl-screens'), scenes: EXT_CARDS[mf.kind].includes('pl-flow'), funcs: EXT_CARDS[mf.kind].includes('pl-func'),
    base_screens: base.screens.map((x) => `${x.id} ${x.name}`), out,
    then: `${paxis} doc ext read ${mf.id} --file "${out.replace(/\\/g, '/')}"${mf.source.type === 'figma' ? ' --snapshot "<받은 사본 경로>"' : ''}`, then_fail: `${paxis} doc ext read ${mf.id} --fail "<읽지 못한 이유>"` };
}
// 팀데스크 현황에 싣는 칸(planDocsForDesk가 외부 문서일 때 덧붙임)
export function extForDesk(dir, mf) {
  const rd = readExtRead(dir, mf);
  return { source_type: 'external', source: mf.source, original_url: mf.original_url || null, author_ext: mf.author_ext || null, note: mf.note || null, sha256: mf.sha256 || null,
    read: mf.read || { status: 'waiting' }, snapshot: mf.snapshot ? { mime: mf.snapshot.mime, sha256: mf.snapshot.sha256, asset: mf.snapshot.asset || null } : null, adopted: mf.adopted || [],
    ...(rd ? { cands: { read_scope: rd.read_scope, pages: rd.pages, base_plan: rd.base_plan, base_draft: rd.base_draft || null, fields: rd.fields, screens: rd.screens, drops: rd.drops, scenes: rd.scenes, issues: rd.issues } } : {}) };
}
// 팀데스크 현황 work.docs — 만든 문서 칸(planDocsForDesk)에 외부 문서 칸을 덧붙임
export const docsForDesk = (dir) => { const mfs = new Map(listPlanDocs(dir).map((m) => [m.id, m])); return planDocsForDesk(dir).map((d) => (isExt(mfs.get(d.id)) ? { ...d, ...extForDesk(dir, mfs.get(d.id)) } : d)); };
