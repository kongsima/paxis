// P.AXIS 도구 모듈 「cmd/browser-checks」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { EXIT, VERSION_ID_RE, VERSION_KINDS, bundlesDir, currentConfirmed, fail, fileHash, info, insideDir, latestHandoff, list, listVersions, normName, now, projectMode, readBundle, readConfirmations, readHandoff, readVersion, readYaml, uiTokensCss, versionIntact, versionManifestPath, versionsDir, writeYaml } from '../lib/core.mjs';
import { outlineTextRisks, OUTLINE_RULE } from '../lib/outline-guard.mjs';
import { queueReady } from '../lib/shared.mjs'; // 디자인 두 번 확정(계약 C13) — desk pending의 작업 글·집을 수 있는 대기열 판정
import { devChanged, devFileSha, devPrevVersion, devRel, devSharedPrint } from '../lib/shared.mjs'; // 바뀐 것만 골라 검사(2026-12-08)
import { DISTINCT_ORIGINS, screenHtmlFor, gateLintFile, handoffChecksOk, isScreenHtml, autoVersions, desk, loadRun, queueAll, queueBundleReady, queueChainResolve, readInbox, runCheck, syncRequestLatest, syncRequestsWaiting, versionBoard, versionCollect, versionConfirm, versionCut } from '../lib/shared.mjs';
export { SYNC_REQ_KIND, projectConfirmAccounts } from '../lib/shared.mjs';
export { DISTINCT_ORIGINS, syncRequestLatest };

// ---------- design lint (lint-1) — 제출 전 결함 자동 검사(최종안 7-3·9절 F3·F5, 계약 C3·C8) ----------
// 통과는 "결함 없음"이지 "좋은 디자인"이 아니다. 결과: pass | fail | unverified | na. 기준 전(pre) 모드는 렌더링 결함, 기준 후(post)는 토큰·컴포넌트까지
export const LINT_SPEC = 'lint-1';
export const LINT_WIDTHS = [390, 768, 1024, 1440];
export const lintPageJs = (opts) => `(() => {
  const O = ${JSON.stringify(opts)}; const W = O.W; const de = document.documentElement; const R = [];
  const sel = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; else if (el.classList.length) s += '.' + [...el.classList].slice(0, 2).join('.'); return s; };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const put = (rule, result, detail) => R.push({ rule, result, detail: detail || '' });
  // 1 가로 넘침
  const sw = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0); put('overflow', sw - W > 1 ? 'fail' : 'pass', sw - W > 1 ? '가로로 ' + (sw - W) + 'px 넘침' : '');
  // 2 글자 잘림 — 의도된 말줄임(ellipsis + title) · data-lint-allow="clip"은 제외
  const textEls = [...document.querySelectorAll('body *')].filter((el) => vis(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const clipped = []; let intended = 0;
  for (const el of textEls) { const cs = getComputedStyle(el); const hid = /hidden|clip/.test(cs.overflowX + ' ' + cs.overflowY); if (!hid) continue;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) { if ((cs.textOverflow === 'ellipsis' && el.getAttribute('title')) || el.closest('[data-lint-allow~="clip"]')) intended++; else clipped.push(sel(el)); } }
  put('clip', clipped.length ? 'fail' : 'pass', clipped.length ? '잘린 글자: ' + clipped.slice(0, 5).join(', ') : intended ? '의도된 말줄임 ' + intended + '곳' : '');
  // 3 글꼴 — 글자 폭으로 실제 그려진 글꼴 판정(설치 안 된 글꼴은 기본 글꼴과 폭이 같음)
  const cv = document.createElement('canvas').getContext('2d'); const probe = '가나다라abcdXYZ0123한글글꼴';
  const wOf = (f) => { cv.font = '32px ' + f; return cv.measureText(probe).width; };
  const GEN = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif'];
  const has = (fam) => { const f = fam.replace(/^["']|["']$/g, '').trim(); if (!f) return false; if (GEN.includes(f.toLowerCase())) return true; return ['monospace', 'serif', 'sans-serif'].some((g) => Math.abs(wOf('"' + f + '", ' + g) - wOf(g)) > 0.5); };
  const want = (O.fonts || [])[0]; const fams = new Map();
  for (const el of textEls.slice(0, 300)) { const ff = getComputedStyle(el).fontFamily; if (!fams.has(ff)) fams.set(ff, sel(el)); }
  let fontRes = 'pass'; const fontNotes = [];
  for (const [ff, where] of fams) { const list = ff.split(',').map((x) => x.trim()).filter(Boolean); const firstOk = list.find(has);
    if (!firstOk) { fontRes = 'fail'; fontNotes.push(where + ': 적은 글꼴(' + ff + ')이 하나도 없어 기본 글꼴로 그려짐'); continue; }
    const first = list[0].replace(/^["']|["']$/g, ''); if (want && first === want && firstOk.replace(/^["']|["']$/g, '') !== want) fontNotes.push(where + ': ' + want + ' 없음 → ' + firstOk + '로 대체'); }
  put('font', fontRes, fontNotes.slice(0, 5).join(' / '));
  // 4 대비 — 단색 배경만 판정, 배경 이미지·그라데이션 위 글자는 확인 못함
  const rgb = (c) => { const m = String(c).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const lowC = []; let unC = 0;
  for (const el of textEls.slice(0, 400)) { const cs = getComputedStyle(el); const fg = rgb(cs.color); if (!fg || fg.a === 0) continue; let bg = null; let img = false;
    for (let p = el; p; p = p.parentElement) { const ps = getComputedStyle(p); if (ps.backgroundImage && ps.backgroundImage !== 'none') { img = true; break; } const b = rgb(ps.backgroundColor); if (b && b.a > 0.05) { bg = b; break; } }
    if (img) { unC++; continue; } if (!bg) bg = { r: 255, g: 255, b: 255, a: 1 };
    const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight, 10) >= 700; const large = size >= 24 || (bold && size >= 18.66);
    if (ratio < (large ? 3 : 4.5)) lowC.push(sel(el) + ' ' + ratio.toFixed(2) + ':1'); }
  put('contrast', lowC.length ? 'fail' : unC ? 'unverified' : 'pass', lowC.length ? '대비 부족: ' + lowC.slice(0, 5).join(', ') : unC ? '이미지·그라데이션 위 글자 ' + unC + '곳(사람이 확인)' : '');
  // 5 어려운 장면(가장 긴 제목·빈 상태) — 대표 장면에 있어야 확인 가능
  if (O.stress) { const need = ['long-title', 'empty']; const miss = need.filter((k) => !document.querySelector('[data-stress~="' + k + '"]')); put('stress', miss.length ? 'unverified' : 'pass', miss.length ? '시험 장면 없음: ' + miss.join(', ') : ''); }
  // 6 대체 텍스트·이름 없는 조작 요소
  const noAlt = [...document.images].filter((i) => !i.hasAttribute('alt')).map(sel);
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || [...el.querySelectorAll('img[alt]')].map((i) => i.alt).join(' ') || (el.tagName === 'INPUT' ? el.value : '') || '').trim();
  const ctrls = [...document.querySelectorAll('button, a[href], [role=button], input[type=button], input[type=submit]')].filter((el) => !el.closest('[aria-hidden=true]'));
  const unnamed = ctrls.filter((el) => !label(el)).map(sel);
  put('a11y', noAlt.length || unnamed.length ? 'fail' : 'pass', [noAlt.length ? '대체 텍스트 없음 ' + noAlt.slice(0, 3).join(', ') : '', unnamed.length ? '이름 없는 버튼·링크 ' + unnamed.slice(0, 3).join(', ') : ''].filter(Boolean).join(' / '));
  // 6-2 자리 표시(품질 보완 Q2 — 평가 세트 1단계에서 「이미지 자리」·「-.--%」·(가안) 반복이 1점의 원인) — 범례(data-part=legend) 밖 화면 글에 보이면 실패
  { const clone = document.body.cloneNode(true); for (const el of clone.querySelectorAll('[data-part~="legend"], script, style, noscript')) el.remove(); const t = clone.textContent || ''; const hits = [];
    const re = /(이미지|사진|상품명|제목|로고|배너|그래픽|정보|문구|아이콘|영상|날짜)\\s?자리|임시\\s?(사진|그래픽|이미지)|-\\.--|YYYY|placeholder/gi; let mm; while ((mm = re.exec(t)) && hits.length < 4) hits.push(mm[0]);
    const ga = (t.match(/\\(가안\\)/g) || []).length; if (ga >= 3) hits.push('(가안) ' + ga + '번');
    put('placeholder', hits.length ? 'fail' : 'pass', hits.length ? '화면 안 자리 표시: ' + hits.join(', ') + ' — 예시 콘텐츠로 채우고 범례(data-part=legend)에 밝히기' : ''); }
  // 7 컴포넌트 우회(기준 후 모드) — 조작 요소는 기준 묶음의 data-component 안에 있어야
  if (O.mode === 'post') { const ids = new Set(O.components || []); const bad = [];
    for (const el of document.querySelectorAll('button, [role=button], input[type=button], input[type=submit], select, a[data-component]')) { const c = el.closest('[data-component]'); if (!c) bad.push(sel(el) + ' — data-component 없음'); else if (!ids.has(c.getAttribute('data-component'))) bad.push(sel(el) + ' — 묶음에 없는 ' + c.getAttribute('data-component')); }
    put('component', bad.length ? 'fail' : 'pass', bad.slice(0, 5).join(' / ')); }
  // 8 토큰(기준 후 모드) — 스타일에 적은 색 값이 기준 묶음 tokens.css 값 안에 있어야
  if (O.mode === 'post') { const allowed = new Set((O.tokenColors || []).map((x) => x.toLowerCase())); const used = new Set(); const pick = (t) => { for (const m of String(t).matchAll(/#[0-9a-fA-F]{3,8}\\b/g)) used.add(m[0].toLowerCase()); };
    for (const st of document.querySelectorAll('style')) pick(st.textContent.replace(/:root\\s*\\{[^}]*\\}/g, '')); for (const el of document.querySelectorAll('[style]')) pick(el.getAttribute('style'));
    const off = [...used].filter((c) => !allowed.has(c)); put('tokens', off.length ? 'fail' : 'pass', off.length ? '토큰에 없는 색: ' + off.slice(0, 6).join(', ') : ''); }
  return R;
})()`;
// make-together 7(리허설 R1): 버전 파일은 versions/<버전>/files/에 평평한 이름(work__design__…__SCR-01.html)으로 저장돼 그대로 열면 상대 경로 CSS·사진·글꼴을 못 읽는다.
//  검사 전에 manifest의 원래 경로(path)대로 임시 폴더에 되살려 연다 — 그 버전에 든 파일만(작업 폴더의 파일로 채우지 않음). 다 쓰면 지움
//  REV-build-7r F1: manifest의 path·stored를 복사 전에 검증 — 원본은 그 버전 files 폴더 안의 일반 파일만, 되살릴 곳은 임시 폴더 안만. 하나라도 벗어나면 건너뛰지 않고 거부(throw)
//   fileOf는 검증해 되살린 파일만 돌려줌(그 밖의 경로는 null — 검사기가 버전 밖 파일을 열지 않게)
export function versionTree(dir, m) {
  const src = path.resolve(versionsDir(dir), String(m.id), 'files');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `paxis-vtree-${String(m.id).replace(/[^A-Za-z0-9_-]/g, '_')}-`));
  const done = () => { try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* 잠긴 파일 */ } };
  const ok = new Set();
  try {
    for (const f of m.files || []) {
      const rel = String(f && f.path != null ? f.path : ''); const st = String(f && f.stored != null ? f.stored : '');
      const dst = path.resolve(root, rel); const from = path.resolve(src, st);
      if (!rel || path.isAbsolute(rel) || dst === path.resolve(root) || !insideDir(root, dst) || !st || path.isAbsolute(st) || from === src || !insideDir(src, from)) throw new Error(`버전 ${m.id}의 파일 항목이 버전 밖을 가리킵니다(path: ${rel || '(없음)'} · stored: ${st || '(없음)'}) — 이 버전은 검사하지 않습니다.`);
      let ls = null; try { ls = fs.lstatSync(from); } catch { ls = null; }
      if (!ls || !ls.isFile()) throw new Error(`버전 ${m.id}의 저장 파일이 없거나 일반 파일이 아닙니다: ${st}`);
      fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(from, dst); ok.add(dst);
    }
  } catch (e) { done(); throw e; }
  return { root, fileOf: (rel) => { const p = path.resolve(root, String(rel ?? '')); return ok.has(p) ? p : null; }, done };
}
// 화면이 쓰는 로컬 자산(스타일시트·스크립트·사진·영상·글꼴 — CSS 안의 url()까지)이 그 자리에 있나. 페이지 이동 링크(<a href>)는 자산이 아님. 외부 주소·data:는 보지 않음(자산 출처 검사가 봄)
export function missingLocalAssets(htmlFile) {
  const miss = new Set(); const seenCss = new Set();
  const local = (u) => { const v = String(u || '').trim().replace(/&amp;/g, '&'); if (!v || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(v)) return null; const p = v.split(/[?#]/)[0]; if (!p) return null; try { return decodeURIComponent(p); } catch { return p; } };
  const check = (base, u, from) => { const p = local(u); if (!p) return null; const abs = p.startsWith('/') ? null : path.resolve(path.dirname(base), p); if (!abs || !fs.existsSync(abs)) { miss.add(from ? `${p}(${from})` : p); return null; } return abs; };
  // REV-build-7r F6: CSS 주석 제거 · @import는 따옴표 유무·url() 모두 읽고 가져온 로컬 CSS 안까지(재귀 — seenCss로 한 번씩)
  const cssUrls = (css, base, from) => { const c = String(css).replace(/\/\*[\s\S]*?\*\//g, ''); const imp = new Set();
    for (const mm of c.matchAll(/@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)|"([^"]*)"|'([^']*)')/gi)) { const u = mm[1] ?? mm[2] ?? mm[3] ?? mm[4] ?? mm[5]; imp.add(u); cssFile(check(base, u, from)); }
    for (const mm of c.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)) { const u = mm[1] ?? mm[2] ?? mm[3]; if (!imp.has(u)) check(base, u, from); } };
  const cssFile = (abs) => { if (!abs || seenCss.has(abs) || !/\.css$/i.test(abs)) return; seenCss.add(abs); let t = ''; try { t = fs.readFileSync(abs, 'utf8'); } catch { return; } cssUrls(t, abs, path.basename(abs)); };
  let h = ''; try { h = fs.readFileSync(htmlFile, 'utf8'); } catch { return []; }
  h = h.replace(/<!--[\s\S]*?-->/g, ''); // REV-build-7r F6: 주석 속 태그는 브라우저가 읽지 않음
  // srcset 후보(HTML 구문대로): 공백 없는 덩어리가 URL(끝 쉼표는 구분자) → 폭·밀도 설명 → 쉼표. data: URL 본문의 쉼표로 자르지 않음(local()이 data:·blob:은 건너뜀)
  const srcsetUrls = (ss) => { const out = []; let t = String(ss); for (;;) { t = t.replace(/^[\s,]+/, ''); if (!t) break; const u = /^\S+/.exec(t)[0]; t = t.slice(u.length); out.push(u.replace(/,+$/, '')); if (u.endsWith(',')) continue; const nx = t.indexOf(','); if (nx < 0) break; t = t.slice(nx + 1); } return out; };
  const attr =(tag, name) => { const mm = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(tag); return mm ? (mm[1] ?? mm[2] ?? mm[3]) : null; };
  for (const mm of h.matchAll(/<link\b[^>]*>/gi)) { const rel = String(attr(mm[0], 'rel') || '').toLowerCase(); if (/stylesheet|icon|preload|modulepreload|manifest/.test(rel)) { const abs = check(htmlFile, attr(mm[0], 'href')); if (/stylesheet/.test(rel)) cssFile(abs); } }
  for (const mm of h.matchAll(/<(?:img|script|source|video|audio|track|embed|input|iframe)\b[^>]*>/gi)) { for (const k of ['src', 'poster', 'data-src']) { const v = attr(mm[0], k); if (v) check(htmlFile, v); } const ss = attr(mm[0], 'srcset'); if (ss) for (const u of srcsetUrls(ss)) check(htmlFile, u); }
  for (const mm of h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) cssUrls(mm[1], htmlFile, null);
  for (const mm of h.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) cssUrls(mm[1] ?? mm[2], htmlFile, null);
  return [...miss];
}
export const DISTINCT_IDS = ['A', 'B', 'C'];
export const DISTINCT_SHOTS = [['1440-01-hero', 'PC 첫 화면 (1440)'], ['1440-02-next', 'PC 다음 구간'], ['390-01-hero', '휴대폰 첫 화면 (390)'], ['390-02-next', '휴대폰 다음 구간']];
export function distinctPhotos(draftDir) {
  const html = fs.readFileSync(path.join(draftDir, 'index.html'), 'utf8'); const out = new Map();
  const re = /(?:src|href|poster)\s*=\s*["']([^"']+?\.(?:jpe?g|png|webp|avif))["']|url\(\s*["']?([^"')]+?\.(?:jpe?g|png|webp|avif))["']?\s*\)/gi;
  for (const m of html.matchAll(re)) {
    const ref = (m[1] || m[2] || '').trim(); if (!ref || /^(data:|https?:|\/\/)/i.test(ref)) continue;
    const abs = path.resolve(draftDir, decodeURIComponent(ref.split(/[?#]/)[0])); if (abs.includes(`${path.sep}shots${path.sep}`)) continue;
    const h = fileHash(abs); if (h) out.set(abs, h);
  }
  return [...out].map(([abs, sha]) => ({ file: path.relative(draftDir, abs).replace(/\\/g, '/'), sha256: sha }));
}
export async function designDistinct(dir, target, a) {
  const root = target && target !== true ? path.resolve(dir, String(target)) : null;
  if (!root || !fs.existsSync(root)) fail('사용법: design distinct <폴더> [--origins flow,reference,scene] [--no-shoot] — 폴더에 distinct.md(출발점 표)와 A·B·C/index.html', EXIT.usage);
  if (!fs.existsSync(path.join(root, 'distinct.md'))) fail('출발점 표(distinct.md)가 없습니다 — 3종을 만들기 전에 출발점 표와 흑백 스케치를 먼저 두고 사람이 확인합니다.');
  const origins = (a.origins && a.origins !== true ? String(a.origins).split(',') : ['flow', 'reference', 'scene']).map((x) => x.trim());
  if (origins.length !== 3 || origins.some((o) => !DISTINCT_ORIGINS[o]) || new Set(origins).size !== 3) fail(`--origins는 ${Object.keys(DISTINCT_ORIGINS).join('·')} 세 가지를 A·B·C 순서로 한 번씩 씁니다.`, EXIT.usage);
  const miss = [];
  for (const id of DISTINCT_IDS) {
    const f = path.join(root, id, 'index.html'); if (!fs.existsSync(f)) { miss.push(`${id}/index.html`); continue; }
    const h = fs.readFileSync(f, 'utf8'); for (const s of ['1', '2']) if (!new RegExp(`data-section=["']${s}["']`).test(h)) miss.push(`${id}: data-section="${s}"`);
  }
  if (miss.length) fail(`시안 3종이 모자랍니다: ${miss.join(', ')}`);
  if (!a['no-shoot']) {
    const B0 = await import('../browser.mjs'); const { pathToFileURL } = await import('node:url');
    let B; try { B = await B0.openBrowser(); } catch (e) { console.error(`✖ 확인 못함 — 캡처하지 못했습니다: ${e.message}`); return EXIT.unverified; }
    try {
      const pg = await B.newPage();
      for (const id of DISTINCT_IDS) {
        const out = path.join(root, id, 'shots'); fs.mkdirSync(out, { recursive: true }); const url = pathToFileURL(path.join(root, id, 'index.html')).href;
        for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
          await pg.load(url, { width: w, height: h, mobile }); await pg.evaluate('document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 800)))');
          fs.writeFileSync(path.join(out, `${w}-01-hero.png`), (await pg.screenshot({ full: false, width: w })).png);
          const y = await pg.evaluate(`(() => { const s = document.querySelector('[data-section="2"]'); const hd = document.querySelector('[data-part="header"]'); if (!s) return -1; const top = s.getBoundingClientRect().top + scrollY; const fixed = hd && ['fixed', 'sticky'].includes(getComputedStyle(hd).position) ? hd.offsetHeight : 0; return Math.max(0, Math.round(top - fixed)); })()`);
          await pg.evaluate(`new Promise((r) => { scrollTo(0, ${Math.max(0, y)}); setTimeout(r, 500); })`);
          fs.writeFileSync(path.join(out, `${w}-02-next.png`), (await pg.screenshot({ full: false, width: w })).png);
        }
      }
    } finally { await B.close(); }
  }
  const noShot = []; for (const id of DISTINCT_IDS) for (const [s] of DISTINCT_SHOTS) if (!fs.existsSync(path.join(root, id, 'shots', `${s}.png`))) noShot.push(`${id}/shots/${s}.png`);
  if (noShot.length) fail(`캡처가 없습니다: ${noShot.join(', ')} — --no-shoot 없이 다시 실행하세요.`);
  const drafts = DISTINCT_IDS.map((id, i) => ({ id, origin: origins[i], origin_label: DISTINCT_ORIGINS[origins[i]], photos: distinctPhotos(path.join(root, id)), shots: Object.fromEntries(DISTINCT_SHOTS.map(([s]) => [s, `${id}/shots/${s}.png`])), note: fs.existsSync(path.join(root, id, 'note.md')) ? fs.readFileSync(path.join(root, id, 'note.md'), 'utf8').trim().slice(0, 1200) : null }));
  const byHash = new Map(); for (const d of drafts) for (const p of d.photos) { const xs = byHash.get(p.sha256) || []; if (!xs.some((x) => x.id === d.id)) xs.push({ id: d.id, file: p.file }); byHash.set(p.sha256, xs); }
  const overlaps = [...byHash.values()].filter((xs) => xs.length > 1);
  fs.writeFileSync(path.join(root, 'distinct.json'), JSON.stringify({ made_at: now(), origins, drafts, overlaps, note: '비교 자료 — 배치 판정과 고르기는 사람이 한다(자동 합격·불합격 없음)' }, null, 2), 'utf8');
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const warn = overlaps.length ? `<p class="dc-warn" role="status">겹친 사진 ${overlaps.length}장 — ${overlaps.map((xs) => xs.map((x) => `${x.id} ${e(x.file)}`).join(' = ')).join(' · ')}. 경고만 합니다(같은 사진을 다른 역할로 쓸 수도 있음).</p>` : `<p class="dc-ok" role="status">겹친 사진 없음 — 세 시안 사진 ${drafts.reduce((n, d) => n + d.photos.length, 0)}장의 파일 지문이 모두 다릅니다.</p>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>시안 3종 나란히</title><style>${uiTokensCss()}
*{box-sizing:border-box}body{margin:0;background:var(--color-background);color:var(--color-text-primary);font-family:var(--font-family-base);font-size:15px;line-height:1.6}
.dc{max-width:1680px;margin:0 auto;padding:24px 16px 64px}.dc h1{font-size:28px;line-height:1.3;margin:0 0 6px}.dc-lead{color:var(--color-text-secondary);margin:0 0 16px}
.dc-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;position:sticky;top:0;z-index:2;background:var(--color-background);padding:8px 0}
.dc-bar button{font:inherit;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--color-border-strong);background:var(--color-surface);color:var(--color-text-primary);cursor:pointer}
.dc-bar button[aria-pressed="true"]{background:var(--color-primary-subtle);border-color:var(--color-primary);color:var(--color-primary)}
.dc-ok,.dc-warn{margin:0;padding:6px 12px;border-radius:999px;font-size:13px}.dc-ok{background:var(--color-success-subtle);color:var(--color-success)}.dc-warn{background:var(--color-warning-subtle);color:var(--color-warning);border-radius:8px}
.dc-grid{display:grid;grid-template-columns:1fr;gap:16px}@media (min-width:900px){.dc-grid{grid-template-columns:repeat(3,1fr)}}
.dc-card{background:var(--color-surface);border:1px solid var(--color-border);border-radius:12px;padding:16px}.dc-card h2{margin:0 0 8px;font-size:18px}
.dc-card pre{white-space:pre-wrap;font:inherit;font-size:13px;color:var(--color-text-secondary);margin:8px 0 0}
.dc-row{font-weight:600;margin:24px 0 8px}.dc-shot{margin:0;background:var(--color-surface);border:1px solid var(--color-border);border-radius:8px;overflow:hidden}
.dc-shot img{display:block;width:100%;height:auto}.dc-mo .dc-shot{max-width:300px;width:100%;justify-self:center}
body.is-blob .dc-shot img{filter:grayscale(1) blur(9px) contrast(1.15)}
</style></head><body><main class="dc">
<h1>시안 3종 나란히 보기</h1>
<p class="dc-lead">같은 크기(PC 1440×900, 휴대폰 390×844)로 찍었습니다. 「흑백 덩어리」는 색·글자를 가리고 배치만 보입니다. 배치가 구별되는지, 고를 안이 있는지는 사람이 봅니다.</p>
<div class="dc-bar" role="group" aria-label="보기 방식"><button type="button" data-view="real" aria-pressed="true">실제 화면</button><button type="button" data-view="blob" aria-pressed="false">흑백 덩어리</button>${warn}</div>
<div class="dc-grid">${drafts.map((d) => `<section class="dc-card" aria-labelledby="dc-${d.id}"><h2 id="dc-${d.id}">${d.id}. ${e(d.origin_label)}</h2><p class="dc-lead">사진 ${d.photos.length}장${d.photos.length ? ` — ${d.photos.map((p) => e(path.basename(p.file))).join(' · ')}` : ''}</p>${d.note ? `<pre>${e(d.note)}</pre>` : ''}</section>`).join('')}</div>
${DISTINCT_SHOTS.map(([s, l]) => `<p class="dc-row">${l}</p><div class="dc-grid${s.startsWith('390') ? ' dc-mo' : ''}">${drafts.map((d) => `<figure class="dc-shot"><img src="${d.shots[s]}" alt="시안 ${d.id} ${l}" loading="lazy"></figure>`).join('')}</div>`).join('\n')}
</main><script>document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { const on = b.dataset.view === 'blob'; document.body.classList.toggle('is-blob', on); document.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String((x.dataset.view === 'blob') === on))); }));</script></body></html>`;
  fs.writeFileSync(path.join(root, 'compare.html'), html, 'utf8');
  info(`✔ 시안 3종 비교 자료 → ${path.relative(dir, path.join(root, 'compare.html')).replace(/\\/g, '/')} · distinct.json`);
  for (const d of drafts) info(`  - ${d.id} ${d.origin_label}: 사진 ${d.photos.length}장`);
  if (overlaps.length) console.error(`⚠ 겹친 사진 ${overlaps.length}장(경고) — ${overlaps.map((xs) => xs.map((x) => `${x.id} ${x.file}`).join(' = ')).join(' · ')}`);
  info('  다음: 각 시안의 PC·휴대폰 첫 화면 캡처를 팀데스크 자산으로 올리고 시안 3종 카드(card: distinct)로 queue wait — 고르는 것은 디자인 리드');
  return EXIT.ok;
}
export async function designLint(dir, target, a) {
  const B0 = await import('../browser.mjs'); const { pathToFileURL } = await import('node:url');
  let files = []; let m = null; let tree = null;
  // REV-build-5 F2: 시안 폴더·비교 자료 HTML은 검사 대상 아님(관문 htmlMapOf와 같은 판정) · make-together 7(R1): 버전은 원래 경로로 되살린 임시 폴더에서 연다(CSS·사진·글꼴이 읽히게)
  if (target && VERSION_ID_RE.test(String(target))) { m = readVersion(dir, String(target)); if (!m) fail(`버전이 없습니다: ${target}`); const fl = (m.files || []).filter((f) => isScreenHtml(f.path) && !/prototype/i.test(f.path)); if (fl.length) { try { tree = versionTree(dir, m); } catch (e) { fail(e.message); } } files = fl.map((f) => ({ name: f.path, file: tree.fileOf(f.path) })).filter((x) => x.file); }
  else { const list = String(a.files && a.files !== true ? a.files : target || '').split(',').map((x) => x.trim()).filter(Boolean); files = list.map((f) => ({ name: f, file: path.resolve(dir, f) })); }
  if (tree) process.once('exit', tree.done); // 중간에 멈춰도(fail) 임시 폴더를 남기지 않음
  if (!files.length) fail('검사할 HTML이 없습니다(버전 또는 --files).', EXIT.usage);
  const bundle = a.bundle && a.bundle !== true ? readBundle(dir, String(a.bundle)) : m && m.bundle_ref ? readBundle(dir, m.bundle_ref.id) : null;
  const mode = a.mode === 'post' || a.mode === 'pre' ? a.mode : bundle ? 'post' : 'pre';
  let components = String(a.components && a.components !== true ? a.components : '').split(',').map((x) => x.trim()).filter(Boolean); let tokenColors = [];
  if (bundle) { const bd = path.join(bundlesDir(dir), bundle.id); components = ((readYaml(path.join(bd, 'components.yaml'), {}) || {}).components || []).map((c) => String(c.id)); try { tokenColors = [...fs.readFileSync(path.join(bd, 'tokens.css'), 'utf8').matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((x) => x[0]); } catch { tokenColors = []; } }
  if (mode === 'post' && !bundle && !components.length) fail('기준 후 모드는 기준 묶음(--bundle 또는 버전의 bundle_ref)이 필요합니다 — 기준이 없으면 통과로 처리하지 않습니다.');
  const fonts = String(a.fonts && a.fonts !== true ? a.fonts : 'Pretendard').split(',').map((x) => x.trim()).filter(Boolean);
  const widths = a.widths && a.widths !== true ? String(a.widths).split(',').map(Number).filter((x) => x > 200) : LINT_WIDTHS;
  const stress = a.stress === false || a['no-stress'] ? false : true;
  let Bw; try { Bw = await B0.openBrowser(); } catch (e) { console.error(`✖ 확인 못함 — 브라우저를 열지 못했습니다: ${e.message}`); return EXIT.unverified; }
  const results = [];
  try { const pg = await Bw.newPage();
    for (const f of files) for (const W of widths) { await pg.load(pathToFileURL(f.file).href, { width: W, height: 900, mobile: W < 600 });
      const rs = await pg.evaluate(lintPageJs({ W, mode, fonts, components, tokenColors, stress })); for (const r of rs) results.push({ ...r, file: f.name, viewport: W }); }
  } finally { await Bw.close(); }
  // make-together 7(R1): 빠진 자산 — 화면이 쓰는 로컬 CSS·사진·글꼴·스크립트가 그 자리(버전이면 그 버전 안)에 없으면 실패(CSS 없는 화면을 검사하고 통과시키지 않게)
  for (const f of files) { const miss = missingLocalAssets(f.file); results.push({ rule: 'missing', result: miss.length ? 'fail' : 'pass', detail: miss.length ? `${m ? '버전에' : '폴더에'} 없는 파일 ${miss.length}개: ${miss.slice(0, 6).join(', ')} — 함께 넣어 다시 검사` : '', file: f.name, viewport: widths[0] }); }
  // K-06(12-04): 속이 빈 아웃라인 글자(획 + 채움 투명, 획 먼저 그리기 없음)는 겹친 윤곽선이 보임 — 정적 검사로 실패
  for (const f of files) { let risks = []; try { risks = outlineTextRisks(fs.readFileSync(f.file, 'utf8')); } catch { risks = []; } results.push({ rule: 'outline-text', result: risks.length ? 'fail' : 'pass', detail: risks.length ? `${OUTLINE_RULE} — ${risks.slice(0, 6).join(', ')}: 채움을 바탕색으로, paint-order: stroke fill` : '', file: f.name, viewport: widths[0] }); }
  // 규칙·파일별로 가장 나쁜 결과로 요약(fail > unverified > pass)
  const rank = { fail: 3, unverified: 2, pass: 1, na: 0 }; const sum = {};
  for (const r of results) { const k = `${r.file}|${r.rule}`; if (!sum[k] || rank[r.result] > rank[sum[k].result]) sum[k] = r; }
  const rows = Object.values(sum);
  // make-together 3: 검사한 화면 HTML의 지문(targets) — 관문이 이 검사가 그 버전 화면의 것인지 본다(되살린 옛 검사 결과로 통과하지 않게)
  const targets = files.map((f) => ({ file: path.basename(f.name), sha256: fileHash(f.file) }));
  if (tree) tree.done();
  const out = { mode, spec: LINT_SPEC, ...(m && a.check ? { version: m.id, sha256: m.sha256 } : {}), targets, widths, fonts, bundle: bundle ? { id: bundle.id, sha256: bundle.sha256 } : null, at: now(), results: rows.map((r) => ({ rule: r.rule, file: r.file, viewport: r.viewport, result: r.result, detail: r.detail })), unresolved: rows.filter((r) => r.result === 'fail').map((r) => ({ rule: r.rule, file: r.file, detail: r.detail })) };
  // --check(버전일 때): 같은 버전을 다시 검사만 — 버전 밖 checks/<버전>.lint.json에 둠(버전을 바꾸지 않음, 관문이 읽음)
  if (a.check) { if (!m) fail('--check는 버전을 검사할 때만 씁니다(design lint <버전> --check).', EXIT.usage); const o = gateLintFile(dir, m.id); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, JSON.stringify(out, null, 2) + '\n', 'utf8'); info(`✔ 버전 밖 다시 검사 → checks/${m.id}.lint.json(관문이 이 결과를 봅니다 — node PAXIS gate ${m.id} --for base)`); }
  if (a.out && a.out !== true) { const o = path.resolve(dir, String(a.out)); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, JSON.stringify(out, null, 2) + '\n', 'utf8'); }
  if (a.json) console.log(JSON.stringify(out, null, 2));
  else { const c = (k) => rows.filter((r) => r.result === k).length; info(`design lint(${LINT_SPEC}, ${mode === 'post' ? '기준 후' : '기준 전'}) — 통과 ${c('pass')} · 실패 ${c('fail')} · 확인 못함 ${c('unverified')}  (결함 없음 ≠ 좋은 디자인)`); for (const r of rows.filter((x) => x.result !== 'pass')) info(`  ${r.result === 'fail' ? '✖' : '?'} ${r.rule}  ${r.file} @${r.viewport}  ${r.detail}`); }
  return rows.some((r) => r.result === 'fail') ? 1 : 0;
}
// ---------- dev fidelity — 개발본을 확정 시안과 같은 환경에서 부품 단위로 대조(최종안 7-4·9절 F6, 계약 C5·C6) ----------
// 같은 브라우저·같은 폭·애니메이션 정지·글꼴 로딩 완료. 부품은 data-part 고유 ID로 짝짓고(누락·중복은 별도 오류), 위치·크기 차이는 허용 오차로 판정.
// 픽셀 차이 비율은 사람 판정을 돕는 신호로만(결과를 정하지 않음)
export const FID_SPEC = 'fidelity-1';
export const fidFreezeJs = `(() => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'; document.head.appendChild(st); return document.fonts ? document.fonts.ready.then(() => true) : true; })()`;
export const fidPartsJs = `(() => { const out = {}; for (const el of document.querySelectorAll('[data-part]')) { const k = el.getAttribute('data-part'); const r = el.getBoundingClientRect(); (out[k] = out[k] || []).push({ x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }); } return { parts: out, height: document.documentElement.scrollHeight }; })()`;
export async function fidelityPair(pg, designFile, devFile, W, tol) {
  const { pathToFileURL } = await import('node:url'); const B0 = await import('../browser.mjs');
  const snap = async (f) => { await pg.load(pathToFileURL(f).href, { width: W, height: 900, mobile: W < 600 }); await pg.evaluate(fidFreezeJs); const p = await pg.evaluate(fidPartsJs); const shot = await pg.screenshot({ full: true, width: W }); return { ...p, png: shot.png }; };
  const A = await snap(designFile); const Bv = await snap(devFile);
  const issues = []; const keys = new Set([...Object.keys(A.parts), ...Object.keys(Bv.parts)]);
  if (!Object.keys(A.parts).length) issues.push({ kind: 'no-parts', detail: '확정 시안에 data-part가 없어 부품 대조를 할 수 없습니다' });
  for (const k of keys) { const a = A.parts[k] || []; const b = Bv.parts[k] || [];
    if (a.length > 1) issues.push({ kind: 'duplicate-design', part: k, detail: `시안에 같은 부품 ID가 ${a.length}개` });
    if (b.length > 1) issues.push({ kind: 'duplicate', part: k, detail: `개발본에 같은 부품 ID가 ${b.length}개` });
    if (a.length && !b.length) { issues.push({ kind: 'missing', part: k, detail: '개발본에 없음' }); continue; }
    if (!a.length && b.length) { issues.push({ kind: 'extra', part: k, detail: '시안에 없는 부품' }); continue; }
    const p = a[0], q = b[0]; const dx = Math.abs(p.x - q.x), dy = Math.abs(p.y - q.y), dw = Math.abs(p.w - q.w), dh = Math.abs(p.h - q.h);
    const lim = (v) => Math.max(tol.px, Math.round(v * tol.ratio));
    if (dx > lim(p.w) || dy > Math.max(tol.px, Math.round(A.height * 0.01)) || dw > lim(p.w) || dh > lim(p.h)) issues.push({ kind: 'moved', part: k, detail: `위치·크기 차이 x${q.x - p.x} y${q.y - p.y} w${q.w - p.w} h${q.h - p.h}` }); }
  // 픽셀 신호(같은 크기일 때만)
  let pixel = null; const pa = B0.pngPixels(A.png), pb = B0.pngPixels(Bv.png);
  if (pa && pb && pa.width === pb.width && pa.height === pb.height && pa.channels === pb.channels) { let d = 0; const n = pa.width * pa.height; const step = Math.max(1, Math.floor(n / 300000)); let t = 0; for (let i = 0; i < n; i += step) { const o = i * pa.channels; t++; if (Math.abs(pa.data[o] - pb.data[o]) + Math.abs(pa.data[o + 1] - pb.data[o + 1]) + Math.abs(pa.data[o + 2] - pb.data[o + 2]) > 30) d++; } pixel = +(d / t).toFixed(4); }
  else pixel = `크기 다름(시안 ${pa?.width}×${pa?.height}, 개발 ${pb?.width}×${pb?.height})`;
  return { width: W, issues, pixel_diff: pixel };
}
export async function devFidelity(dir, a) {
  const B0 = await import('../browser.mjs');
  const tol = { px: Number(a['tol-px'] || 8), ratio: Number(a['tol-ratio'] || 0.04) };
  const widths = a.widths && a.widths !== true ? String(a.widths).split(',').map(Number).filter((x) => x > 200) : [1440, 390];
  let pairs = []; let manifest = null; let signWarn = null; let carry = null; let since = null; let mv = null;
  if (a.since && (a.design || a.dev)) fail('--since는 --version과 함께 씁니다(파일 두 개 대조에는 앞 버전이 없음).', EXIT.usage);
  if (a.design && a.dev) pairs = [{ screen: path.basename(String(a.design)).replace(/\.html?$/i, ''), design: path.resolve(dir, String(a.design)), dev: path.resolve(dir, String(a.dev)) }];
  else {
    const v = String(a.version || ''); const m = readVersion(dir, v); mv = m; if (!m || m.kind !== 'stage_dev') fail(`개발 버전이 없습니다: ${v || '(--version)'}`, EXIT.usage);
    manifest = a.manifest && a.manifest !== true ? readHandoff(dir, String(a.manifest)) : latestHandoff(dir); if (!manifest) fail('디자인 인계 manifest가 없습니다 — 디자인을 먼저 확정하세요.');
    { const hc = handoffChecksOk(dir, manifest); if (!hc.ok) fail(hc.note); if (hc.warn) { info(`△ 디자인 인계 ${manifest.id} 서명 — ${hc.warn}`); signWarn = hc.warn; } } // REV-build-7b F4: 서명 검증 생략 경고를 출력·결과로 // make-together 3: 확정 관문 기록이 그대로·통과인 인계만 대조 기준
    const dm = readVersion(dir, manifest.design_version); if (!dm) fail(`인계의 디자인 버전이 없습니다: ${manifest.design_version}`);
    // make-together 7(R1): 시안·개발 버전을 각자 원래 경로로 되살린 임시 폴더에서 연다(상대 경로 CSS·사진·글꼴이 읽히게 — 평평한 저장 이름이면 둘 다 CSS 없이 같아 보여 통과하던 것)
    let tD = null; let tV = null; try { tD = versionTree(dir, dm); tV = versionTree(dir, m); } catch (e) { if (tD) tD.done(); fail(e.message); } process.once('exit', () => { tD.done(); tV.done(); });
    const fileIn = (mm, tr, rel) => { const f = (mm.files || []).find((x) => x.path === rel); return f ? tr.fileOf(f.path) : null; };
    // REV-build-7r F7: 개발 화면도 screenHtmlFor(시안 폴더·비교 자료 HTML 제외, 얕은 경로 먼저 — 관문·인계와 같은 판정)로 고름
    for (const sc of manifest.screens || []) { const des = sc.source ? fileIn(dm, tD, sc.source.path) : null; const devF = screenHtmlFor(m.files, sc.screen);
      pairs.push({ screen: sc.screen, design: des, dev: devF ? tV.fileOf(devF.path) : null, rel: devF ? devRel(m, devF.path) : null, sha: devF ? devFileSha(m, devRel(m, devF.path)) : null }); }
    // 바뀐 것만 골라 검사(--since [앞 개발 버전]): 같은 인계·같은 폭·같은 허용 오차로 대조한 앞 버전 기록(dev/fidelity.json)이 있고 공통 파일(CSS·JS·자산)이 그대로면,
    //  HTML 지문이 같은 화면은 앞 결과를 이어 쓴다(carried_from). 하나라도 맞지 않으면 모든 화면을 대조하고 이유를 알린다
    if (a.since) {
      const pv = a.since === true ? devPrevVersion(dir, m) : readVersion(dir, String(a.since));
      if (!pv || pv.kind !== 'stage_dev' || pv.id === m.id) fail(`앞 개발 버전을 찾지 못했습니다: ${a.since === true ? '(이 버전의 앞 버전 없음)' : a.since}`, EXIT.usage);
      const ch = devChanged(m, pv); const pf = (pv.files || []).find((f) => /(^|\/)dev\/fidelity\.json$/.test(devRel(pv, f.path)));
      let P = null; try { P = pf ? JSON.parse(fs.readFileSync(path.join(versionsDir(dir), pv.id, 'files', pf.stored), 'utf8')) : null; } catch { P = null; }
      const why = !P ? `${pv.id}에 화면 대조 기록(dev/fidelity.json)이 없습니다` : P.spec !== FID_SPEC ? `${pv.id}의 대조 방식(${P.spec})이 지금(${FID_SPEC})과 다릅니다`
        : !P.manifest || P.manifest.id !== manifest.id || P.manifest.sha256 !== manifest.sha256 ? `${pv.id}은(는) 다른 디자인 인계(${(P.manifest && P.manifest.id) || '없음'}) 기준으로 대조했습니다`
        : String(P.widths) !== String(widths) || !P.tolerance || P.tolerance.px !== tol.px || P.tolerance.ratio !== tol.ratio ? `${pv.id}의 대조 폭·허용 오차가 이번과 다릅니다`
        : !P.shared_sha256 || [].concat(P.screens || []).some((s) => s && !s.carried_from && s.result !== 'fail' && !s.dev_sha256) ? `${pv.id}의 대조 기록이 예전 형식이라(대조한 파일 지문 없음) 이어 쓸 수 없습니다`
        : P.shared_sha256 !== devSharedPrint(pv) ? `${pv.id}의 대조 기록이 그 버전의 공통 파일로 만든 것이 아닙니다(대조 뒤 파일이 바뀜)`
        : ch.shared_n ? `공통 파일 ${ch.shared_n}개(${ch.shared.slice(0, 3).join(', ')}${ch.shared_n > 3 ? ' …' : ''})가 바뀌어 모든 화면에 영향이 있습니다` : null;
      if (why) info(`△ 모든 화면을 대조합니다 — ${why}`);
      else { const same = new Set(ch.same); const prevBy = new Map([].concat(P.screens || []).filter((s) => s && s.screen).map((s) => [s.screen, s]));
        // REV-dev-changed F1·F2: 앞 기록이 실제로 대조한 파일(dev_file·dev_sha256)이 지금 고른 파일과 경로·지문 모두 같을 때만
        carry = { from: pv.id, take: (p) => { const r = prevBy.get(p.screen); if (p.rel && p.sha && same.has(p.rel) && r && r.dev_file === p.rel && r.dev_sha256 === p.sha) return r;
          if (p.rel && same.has(p.rel)) info(`△ ${p.screen} — 파일은 ${pv.id}과 같지만 앞 대조 기록이 이 파일로 대조한 것이 아니어서(${!r ? '기록 없음' : r.dev_file !== p.rel ? `기록은 ${r.dev_file || '경로 없음'}` : '대조 뒤 파일이 바뀜'}) 다시 대조합니다`); return null; } };
        info(`바뀐 것만 대조 — 앞 버전 ${pv.id}과 비교: 바뀐 화면 ${ch.changed.length} · 새 화면 ${ch.added.length} · 그대로 ${ch.same.length}`); }
      since = { version: pv.id, changed: ch.changed, added: ch.added, removed: ch.removed, shared_n: ch.shared_n, all: !!why, ...(why ? { why } : {}) };
    }
  }
  const screens = []; const todo = [];
  for (const p of pairs) { const prev = carry && p.design && p.dev ? carry.take(p) : null; if (prev) screens.push({ ...prev, carried_from: prev.carried_from || carry.from }); else todo.push(p); }
  let Bw = null; if (todo.length) { try { Bw = await B0.openBrowser(); } catch (e) { console.error(`✖ 확인 못함 — 브라우저를 열지 못했습니다: ${e.message}`); return EXIT.unverified; } }
  if (Bw) try { const pg = await Bw.newPage();
    for (const p of todo) { if (!p.design || !p.dev) { screens.push({ screen: p.screen, ...(p.rel ? { dev_file: p.rel, dev_sha256: p.sha } : {}), result: 'fail', issues: [{ kind: 'missing-screen', detail: !p.dev ? '개발본에 이 화면 파일이 없음' : '확정 시안 원본이 없음' }] }); continue; }
      const per = []; for (const W of widths) per.push(await fidelityPair(pg, p.design, p.dev, W, tol));
      const issues = per.flatMap((x) => x.issues.map((i) => ({ ...i, width: x.width })));
      screens.push({ screen: p.screen, ...(p.rel ? { dev_file: p.rel, dev_sha256: p.sha } : {}), result: issues.some((i) => i.kind !== 'duplicate-design') ? 'fail' : issues.length ? 'unverified' : 'pass', issues, pixel_diff: per.map((x) => ({ width: x.width, value: x.pixel_diff })) }); }
  } finally { await Bw.close(); }
  { const pos = new Map(pairs.map((p, i) => [p.screen, i])); screens.sort((x, y) => (pos.get(x.screen) ?? 0) - (pos.get(y.screen) ?? 0)); }
  if (since) since.carried = screens.filter((s) => s.carried_from).map((s) => s.screen);
  const out = { spec: FID_SPEC, manifest: manifest ? { id: manifest.id, sha256: manifest.sha256 } : null, widths, tolerance: tol, ...(mv ? { shared_sha256: devSharedPrint(mv) } : {}), ...(since ? { since } : {}), result: screens.some((s) => s.result === 'fail') ? 'fail' : screens.some((s) => s.result === 'unverified') ? 'unverified' : 'pass', screens, ...(signWarn ? { sign_warn: signWarn } : {}), at: now(), note: '픽셀 차이는 사람 판정을 돕는 신호(결과를 정하지 않음)' };
  if (a.out && a.out !== true) { const o = path.resolve(dir, String(a.out)); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, JSON.stringify(out, null, 2) + '\n', 'utf8'); }
  if (a.json) console.log(JSON.stringify(out, null, 2));
  else { info(`dev fidelity(${FID_SPEC}) — ${out.result}  화면 ${screens.length}개`); for (const s of screens) { info(`  ${s.result === 'pass' ? '✔' : s.result === 'fail' ? '✖' : '?'} ${s.screen}${s.carried_from ? ` (그대로 — ${s.carried_from} 결과)` : ''}  ${s.issues.length ? s.issues.slice(0, 4).map((i) => `${i.kind}${i.part ? ` ${i.part}` : ''}${i.width ? `@${i.width}` : ''}`).join(', ') : ''}`); } }
  return out.result === 'fail' ? 1 : 0;
}
// dev changed — 앞 개발 버전과 비교해 다시 볼 화면·파일을 고른다(바뀐 것만 골라 검사, 2026-12-08). 읽기만 함
//  tokens check·design lint에 넘길 파일 목록(--files)과 dev fidelity --since 명령을 함께 보여 준다
export function devChangedCmd(dir, a) {
  const m = readVersion(dir, String(a.version || '')); if (!m || m.kind !== 'stage_dev') fail(`개발 버전이 없습니다: ${a.version || '(--version)'}`, EXIT.usage);
  const pv = a.since && a.since !== true ? readVersion(dir, String(a.since)) : devPrevVersion(dir, m);
  if (!pv || pv.kind !== 'stage_dev' || pv.id === m.id) { info(`${m.id}은(는) 앞 개발 버전이 없어 모든 화면을 검사합니다.`); if (a.json) console.log(JSON.stringify({ version: m.id, since: null, all: true }, null, 2)); return 0; }
  const ch = devChanged(m, pv);
  if (a.json) { console.log(JSON.stringify({ version: m.id, ...ch, all: ch.shared_n > 0 }, null, 2)); return 0; }
  info(`${m.id} ← 앞 버전 ${pv.id}`);
  info(`  바뀐 화면 ${ch.changed.length}: ${ch.changed.join(', ') || '-'}`); info(`  새 화면 ${ch.added.length}: ${ch.added.join(', ') || '-'}`); info(`  빠진 화면 ${ch.removed.length}: ${ch.removed.join(', ') || '-'}`); info(`  그대로 ${ch.same.length}`);
  if (ch.shared_n) info(`  △ 공통 파일 ${ch.shared_n}개가 바뀌어 모든 화면을 다시 봅니다: ${ch.shared.slice(0, 6).join(', ')}${ch.shared_n > 6 ? ' …' : ''}`);
  const css = ch.shared.filter((p) => /\.css$/i.test(p) && (m.files || []).some((f) => devRel(m, f.path) === p));
  info(ch.recheck.length ? `다시 볼 화면(design lint --files): ${ch.recheck.join(',')}\n토큰 검사(tokens check --files): ${[...ch.recheck, ...css].join(',')}\n  (파일 경로는 묶음 뿌리 기준 — 작업 폴더에서 그대로 씀)` : '다시 볼 화면이 없습니다 — 화면 파일과 공통 파일이 앞 버전과 같습니다. 지난 검사 결과를 그대로 씁니다.');
  info(`화면 대조: node PAXIS dev fidelity --version ${m.id} --since ${pv.id} --out dev/fidelity.json`);
  return 0;
}
// 판 모델(plan-vN) → 단계 버전(stage_plan) 전환(디자인 체계 3판 6절 F5): 확정된 계획 판의 파일을 그대로 기획 단계 버전으로 만들고,
//  예전 확정 근거(확정 기록 번호·확정한 사람·시각)를 이어 붙인다. 원본 판·확정 기록은 그대로 둔다(지우지 않음)
export function versionAdopt(dir, id, a) {
  const m = readVersion(dir, String(id || '')); if (!m || m.kind !== 'plan') fail(`전환할 계획 판이 없습니다: ${id || '(plan-vN)'}`, EXIT.usage);
  const c = [...readConfirmations(dir)].reverse().find((x) => x.version === m.id); if (!c || c.status !== 'confirmed' || c.sha256 !== m.sha256) fail(`${m.id}는 지금 확정된 판이 아닙니다 — 확정된 계획 판만 이어 옵니다.`);
  const have = listVersions(dir).find((v) => v.kind === 'stage_plan' && v.adopted_from && v.adopted_from.version === m.id && v.adopted_from.sha256 === m.sha256); if (have) { info(`ℹ 이미 이어 온 판입니다(${m.id} → ${have.id})`); console.log(have.id); return have.id; }
  const wdir = path.join(dir, 'work', 'stage', `adopted-${m.id}`); fs.mkdirSync(wdir, { recursive: true });
  const files = (m.files || []).map((f) => { const to = path.join(wdir, path.basename(f.path)); fs.copyFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), to); return path.relative(dir, to).replace(/\\/g, '/'); });
  const vid = versionCut(dir, { kind: 'stage_plan', files: files.join(','), note: `판 모델 ${m.id}에서 이어 옴`, by: c.by, line: '이어 옴', 'no-sync': a['no-sync'] });
  // 매니페스트에 이어 온 근거(버전 지문에는 들지 않는 칸)
  const mf = versionManifestPath(dir, vid); const vm = readYaml(mf, {}); vm.adopted_from = { version: m.id, sha256: m.sha256, confirmation: c.id, by: c.by, at: c.at };
  writeYaml(mf, vm, `# 판 ${vid}(${VERSION_KINDS.stage_plan}) — paxis version adopt가 판 모델에서 이어 온 스냅샷. 손으로 고치지 않는다.`);
  const nm = readVersion(dir, vid);
  const rec = { id: `CF-${now().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex')}`, version: vid, kind: 'stage_plan', sha256: nm.sha256, status: 'confirmed', by: c.by, source: 'adopted', adopted_from: { confirmation: c.id, version: m.id }, at: now() };
  writeYaml(path.join(dir, 'confirmations', `${rec.id}.yaml`), rec, '# 확정 기록 한 건 — 판 모델 확정을 단계 버전으로 이어 옴(paxis version adopt). 지우지 않는다');
  info(`✔ ${m.id} → ${vid} 기획으로 이어 왔습니다(확정 근거 ${c.id} · ${c.by})`); console.log(vid); return vid;
}
// desk pending — 5분 감시가 "지금 동기화·대기열 처리가 필요한가"를 가볍게 판단(디자인 체계 3판 D10·6절 F7). 내려받은 posts·results만 읽고 아무것도 쓰지 않는다.
//  필요: 처리 결과가 없는 작업 글(만들기·답·기준 시안·확인·확정 요청·새 프로젝트·작업 요청·게시 승인·수용) 또는 결과가 바뀌어야 할 답, 또는 집을 수 있는 대기열
export function deskPending(a) {
  const pulled = a.pulled && a.pulled !== true ? path.resolve(String(a.pulled)) : null; if (!pulled) fail('사용법: desk pending --pulled <내려받은 폴더> [--config sync.yaml] [--json] [--strict] [--expect posts=N,desk=M]', EXIT.usage);
  // --strict(감시용, 2026-11-30 Codex F7): 내려받기가 덜 됐으면 판단하지 않는다 — 깨진 JSON, --expect의 문서 수와 다른 폴더(없는 폴더는 0개)면 실패(종료 3)
  const bad = [];
  const readDocs = (col) => { const f = path.join(pulled, col); return fs.existsSync(f) ? fs.readdirSync(f).filter((x) => x.endsWith('.json')).map((x) => { try { return { id: x.replace(/\.json$/, '').replace(/@/g, '~'), data: JSON.parse(fs.readFileSync(path.join(f, x), 'utf8')) }; } catch { bad.push(`${col}/${x}`); return null; } }).filter(Boolean) : []; };
  if (a.strict) {
    const want = Object.fromEntries(String(a.expect && a.expect !== true ? a.expect : '').split(',').map((x) => x.split('=')).filter(([k, v]) => /^[a-z]+$/.test(k || '') && /^\d+$/.test(v || '')).map(([k, v]) => [k, Number(v)]));
    for (const [col, n] of Object.entries(want)) { const f = path.join(pulled, col); const have = fs.existsSync(f) ? fs.readdirSync(f).filter((x) => x.endsWith('.json')).length : 0; if (have !== n) bad.push(`${col}: 받은 문서 ${have}개 ≠ 알린 수 ${n}개`); }
    ['posts', 'results', 'desk'].forEach((c) => readDocs(c));
    if (bad.length) { console.log(JSON.stringify({ ok: false, incomplete: bad })); info(`✖ 내려받기가 온전하지 않아 판단하지 않습니다: ${bad.join(' · ')}`); process.exitCode = 3; return { ok: false, incomplete: bad }; }
  }
  const results = Object.fromEntries(readDocs('results').map((d) => [d.id, d.data]));
  const ACT = ['make-request', 'doc-made', 'design-answer', 'design-base', 'scenes-skip', 'gate-accept', 'dev-check', 'confirm-request', 'new-project', 'work-request', 'publish-ok', 'accept', 'made-version', 'approval-request', 'project-archive', 'project-archive-ok', 'project-restore', 'revise-stop', 'job-cancel', 'submit', 'proposal-confirm', 'proposal-subs', 'client-ok', 'client-more', 'client-fix', 'batch-next', 'batch-pause', 'batch-resume', 'round-start']; // proposal-confirm부터 끝까지 9개 = 디자인 두 번 확정(lib/shared TWO_CONFIRM_KINDS와 같음 — 팀데스크 WORK_KINDS와도 같아야 함, 시험)
  const posts = readDocs('posts').flatMap((d) => Object.values(d.data?.items || {}).filter((x) => x && typeof x === 'object' && x.uuid).map((x) => ({ ...x, key: `${d.id}~${x.uuid}` })));
  const fresh = posts.filter((x) => ACT.includes(x.kind) && !results[x.key] && !results[x.uuid]);
  // 내 PC 제출(make-together 1A)의 「올라오길 기다리는 중」은 묶음이 저장소에 오면 바로 이어야 하므로 하루 동안은 처리할 일로 봄(그 뒤는 1시간 안전망)
  const subWait = posts.filter((x) => x.kind === 'submit' && (results[x.key] || {}).waiting && Date.now() - Date.parse(x.createdAt || 0) < 24 * 3600e3);
  fresh.push(...subWait);
  const opinions = posts.filter((x) => ['opinion', 'question'].includes(x.kind) && !results[x.key] && !results[x.uuid]);
  let takeable = 0; let running = 0;
  if (a.config && a.config !== true) { const cfgPath = path.resolve(String(a.config)); const cfg = readYaml(cfgPath, {}) || {}; const base = path.dirname(cfgPath);
    for (const d of (cfg.share || []).map((x) => path.resolve(base, String(x)))) { const qs = queueAll(d); running += qs.filter((q) => q.status === 'running').length; if (!qs.some((q) => q.status === 'running')) takeable += qs.filter((q) => q.status === 'queued' && queueChainResolve(d, { ...q }).ok && queueReady(d, q).ok).length; } }
  // 「즉시 처리 요청」(2026-11-27, 옛 이름 지금 반영하기): 요청한 사람마다 처리 표시(desk/_meta.sync.handled)보다 새 요청이 있으면 요청됨(2026-11-30 Codex F6) — 의견·작업 글 집계에는 넣지 않음
  const metaF = a.meta && a.meta !== true ? path.resolve(String(a.meta)) : path.join(pulled, 'desk', '_meta.json');
  let meta = {}; try { meta = fs.existsSync(metaF) ? JSON.parse(fs.readFileSync(metaF, 'utf8')) || {} : {}; } catch { meta = {}; }
  const waitingReqs = syncRequestsWaiting(posts, meta?.sync); const req = waitingReqs[waitingReqs.length - 1] || null;
  // 새 프로젝트 만들기(2026-12-08 담당자 「요청하기가 아니라 만들기」): 승인 없이 바로 만드는 일이라 10분 모으기를 기다리지 않고 즉시 처리로 본다
  // 팀데스크에서 바로 만든 결과(doc-made 기획 문서 내용·made-version 각자 만든 버전, 2026-12-08 「로딩창이 나왔었는데 만들어지지가 않았어」): 만들기는 끝났고 기록·그리기만 남아 바로 처리한다
  // 새 자료(material — 2026-12-09 담당자 「회의록을 첨부했는데 동기화전이라고만 떠 있어」): 자료 글은 처리 결과를 남기지 않고 현황의 자료 목록으로 「동기화됨」이 되므로
  //  작업 글·의견 어디에도 세지 않아 60분 안전망까지 기다렸다. 마지막 동기화가 끝난 뒤(_meta.sync.finished_at) 올라온 자료 글이면 바로 동기화 — 끝나면 그 시각이 넘어가 반복되지 않음
  const IMMEDIATE = { 'new-project': '새 프로젝트', 'doc-made': '만든 문서', 'made-version': '만든 버전', material: '새 자료' };
  const lastSyncAt = String((meta && meta.sync && meta.sync.finished_at) || '');
  const matNew = posts.filter((x) => x.kind === 'material' && typeof x.createdAt === 'string' && (!lastSyncAt || x.createdAt > lastSyncAt));
  const instant = [...fresh.filter((x) => IMMEDIATE[x.kind]), ...matNew].sort((x, y) => String(x.createdAt || '').localeCompare(String(y.createdAt || '')));
  const newProj = instant.pop() || null;
  const syncRequested = !!req || !!newProj; const reqBy = req || newProj;
  // 팀원이 팀데스크 안에서 내 Claude로 만드는 중(글 문서의 busy, 15분 안) — 이때 팀데스크를 다시 게시하면 그 화면이 새로 열려 만들기가 끊긴다(2026-12-08)
  const making = readDocs('posts').map((d) => ({ id: d.id, b: d.data && d.data.busy })).filter((x) => x.b && x.b.at && Date.now() - Date.parse(x.b.at) < 15 * 60 * 1000).map((x) => ({ who: x.id, what: String(x.b.what || ''), at: x.b.at }));
  const out = { making, need_sync: fresh.length > 0 || opinions.length > 0, need_queue: takeable > 0, sync_requested: syncRequested, ...(syncRequested ? { requested_by: String(reqBy.authorLabel || '팀데스크 참여자').slice(0, 40) + (req ? '' : ` · ${IMMEDIATE[newProj.kind]}`), requested_at: reqBy.createdAt, request_count: waitingReqs.length + (newProj ? 1 + instant.length : 0) } : {}), fresh: fresh.length, opinions: opinions.length, takeable, running, kinds: [...new Set(fresh.map((x) => x.kind))] };
  if (a.json) console.log(JSON.stringify(out)); else info(`처리할 작업 글 ${out.fresh}개 · 새 의견 ${out.opinions}개 · 집을 수 있는 대기열 ${out.takeable}개(만드는 중 ${out.running})${syncRequested ? ` · 반영 요청 있음(${out.requested_by})` : ''}${out.need_sync || out.need_queue || syncRequested ? '' : ' — 처리할 것 없음'}`);
  return out;
}
// desk syncstate running — 요청 확인 예약이 「반영 중」을 팀데스크에 알림: 내려받은 desk/_meta에 sync.state=running만 합친 쓰기 한 건(_writes-syncstate.json). 올리기는 예약이 ArtifactData로
export function deskSyncState(sub, a) {
  if (sub !== 'running') fail('사용법: desk syncstate running --pulled <내려받은 폴더> --work <작업 폴더> [--by 요청한 사람]', EXIT.usage);
  const pulled = a.pulled && a.pulled !== true ? path.resolve(String(a.pulled)) : null; const work = a.work && a.work !== true ? path.resolve(String(a.work)) : null;
  if (!pulled || !work) fail('사용법: desk syncstate running --pulled <내려받은 폴더> --work <작업 폴더> [--by 요청한 사람]', EXIT.usage);
  const mf = path.join(pulled, 'desk', '_meta.json');
  if (!fs.existsSync(mf)) { console.log(JSON.stringify({ ok: false, reason: 'no-meta' })); info('△ 팀데스크에 desk/_meta가 아직 없어 「반영 중」을 알리지 않습니다(첫 동기화가 만듦).'); return; }
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(mf, 'utf8')) || {}; } catch { fail(`desk/_meta를 읽지 못했습니다: ${mf}`); }
  const by = a.by && a.by !== true ? String(a.by).slice(0, 40) : null;
  const next = { ...meta, sync: { ...(meta.sync || {}), state: 'running', started_at: now(), trigger: by ? 'button' : 'schedule', ...(by ? { request_by: by } : {}) } };
  const v = (autoVersions(pulled, a).desk || {})._meta;
  if (!(Number.isInteger(v) && v > 0)) fail(`desk/_meta의 version을 모릅니다(${path.join(pulled, '_versions.json')}) — version 없이 덮어쓰지 않습니다.`);
  const dir = path.join(work, 'syncstate', 'desk'); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, '_meta.json'); fs.writeFileSync(f, JSON.stringify(next), 'utf8');
  const out = path.join(work, '_writes-syncstate.json');
  fs.writeFileSync(out, JSON.stringify({ generated_at: now(), writes: [{ op: 'set', collection: 'desk', doc_id: '_meta', file_path: f, exists: true, if_version: v }] }, null, 2), 'utf8');
  console.log(JSON.stringify({ ok: true, writes: out })); info(`✔ 「반영 중」 알림 쓰기 1건 → ${out}`);
}
// desk runlock take|drop — 예약 실행(5분 감시·10분 동기화) 전체를 한 번에 하나로(9절 F9: 내려받기~올리기 직렬화). 40분 넘은 잠금은 끊긴 것으로 보고 넘겨받음
//  2026-11-30 Codex 검토 F2·F3: 잡기는 원자적(파일 만들기 wx — 둘이 동시에 잡지 못함), 잡을 때 받은 토큰이 맞아야 풀기·갱신(남의 잠금을 지우지 않음),
//  오래 걸리는 작업은 touch로 갱신해 넘겨받히지 않음, 끊긴 잠금 넘겨받기도 이름 바꾸기(한 쪽만 성공)로 한 번만. --name sync(기본)·queue — 동기화와 대기열 작업은 잠금을 따로(F4)
export function runlockFile(cfgPath, name) { const nm = String(name || 'sync').replace(/[^a-z0-9-]/gi, '').slice(0, 20) || 'sync'; return path.join(path.dirname(cfgPath), 'sync', nm === 'sync' ? '.run.lock' : `.run-${nm}.lock`); }
export function deskRunlock(sub, a) {
  const cfgPath = path.resolve(String(a.config && a.config !== true ? a.config : 'C:/P.AXIS/teamdesk/sync.yaml')); const f = runlockFile(cfgPath, a.name && a.name !== true ? a.name : 'sync');
  const staleMin = Number(a.minutes || 40) || 40; const who = a.who && a.who !== true ? String(a.who).slice(0, 40) : 'scheduled'; const tok = a.token && a.token !== true ? String(a.token) : '';
  const read = () => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const ageMin = () => { try { return (Date.now() - fs.statSync(f).mtimeMs) / 60000; } catch { return null; } };
  if (sub === 'take') {
    const token = crypto.randomBytes(8).toString('hex'); const pid = Number.isInteger(Number(a.pid)) && Number(a.pid) > 0 ? Number(a.pid) : process.pid;
    const body = JSON.stringify({ by: who, at: now(), pid, token });
    const tryTake = () => { try { fs.writeFileSync(f, body, { flag: 'wx' }); return true; } catch (e) { if (e.code !== 'EEXIST') throw e; return false; } };
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (!tryTake()) {
      const age = ageMin(); const cur = read() || {};
      if (age != null && age < staleMin) { console.log(JSON.stringify({ ok: false, by: cur.by || null, age_min: Math.round(age) })); info(`다른 실행(${cur.by || '알 수 없음'})이 ${Math.round(age)}분째 진행 중 — 이번에는 건너뜁니다.`); process.exitCode = 4; return; }
      // 끊긴 잠금: 이름을 바꿔 치움(동시에 둘이 넘겨받으려 해도 이름 바꾸기는 한 쪽만 성공)
      const aside = `${f}.stale-${token}`; try { fs.renameSync(f, aside); fs.rmSync(aside, { force: true }); } catch { /* 다른 쪽이 먼저 치움 */ }
      if (!tryTake()) { console.log(JSON.stringify({ ok: false, by: (read() || {}).by || null, age_min: 0 })); info('다른 실행이 방금 잠금을 잡았습니다 — 이번에는 건너뜁니다.'); process.exitCode = 4; return; }
      info(`△ ${Math.round(age || 0)}분 된 잠금(${cur.by || '알 수 없음'})을 끊긴 것으로 보고 넘겨받았습니다.`);
    }
    console.log(JSON.stringify({ ok: true, by: who, token })); return;
  }
  if (sub === 'touch') { const cur = read(); if (!cur || !tok || cur.token !== tok) { console.log(JSON.stringify({ ok: false, reason: cur ? 'not-owner' : 'no-lock' })); process.exitCode = 4; return; } const t = new Date(); fs.utimesSync(f, t, t); console.log(JSON.stringify({ ok: true })); return; }
  if (sub === 'drop') {
    const cur = read(); if (!cur) { console.log(JSON.stringify({ ok: true, note: 'no-lock' })); return; }
    if (cur.token && cur.token !== tok && !a.force) { console.log(JSON.stringify({ ok: false, reason: 'not-owner', by: cur.by || null })); info(`이 잠금은 다른 실행(${cur.by || '알 수 없음'})의 것이라 풀지 않습니다(잡을 때 받은 --token이 필요, 강제로 풀려면 --force).`); process.exitCode = 4; return; }
    fs.rmSync(f, { force: true }); console.log(JSON.stringify({ ok: true })); return;
  }
  if (sub === 'status') { const cur = read(); const age = ageMin(); console.log(JSON.stringify(cur ? { held: true, by: cur.by || null, pid: cur.pid || null, at: cur.at || null, age_min: age == null ? null : Math.round(age * 10) / 10, stale: age != null && age >= staleMin } : { held: false })); return; }
  fail('사용법: desk runlock take|touch|drop|status [--config sync.yaml] [--name sync|queue] [--who 이름] [--token 토큰] [--minutes 40] [--force]', EXIT.usage);
}
export function versionCmd(dir, sub, arg, a) {
  if (sub === 'cut') return versionCut(dir, a);
  if (sub === 'adopt') return versionAdopt(dir, arg, a);
  if (sub === 'board') return versionBoard(dir, arg, a);
  if (sub === 'collect') return versionCollect(dir, arg, a);
  if (sub === 'shots') return versionShots(dir, arg, a);
  if (sub === 'board-pack') return versionBoardPack(dir, arg, a);
  if (sub === 'confirm') { const r = versionConfirm(dir, arg, a); if (!r.ok) fail(r.note); if (r.dup) info(`ℹ ${r.note}`); return; }
  if (sub === 'list') {
    const vs = listVersions(dir); if (!vs.length) return info('버전이 없습니다.');
    for (const m of vs) { const c = currentConfirmed(dir, m.kind); const iv = versionIntact(dir, m); info(`${m.id}  ${VERSION_KINDS[m.kind]}  ${new Date(m.created_at).toLocaleString('sv-SE').slice(0, 16)}  파일 ${m.files.length}${m.board ? '  보드 있음' : ''}${c?.version === m.id ? `  ✔ 확정(${c.by})` : ''}${iv.ok ? '' : '  ✖ 파일이 바뀜'}`); }
    return;
  }
  fail('사용법: version cut --kind plan|brief|design --files a,b [--note …] [--applied 반영.json] | version board <버전> --url <보드> | version collect <버전> --elements <폴더> [--comments c.json] [--regions r.json] | version shots <버전> [--sizes mobile,desktop] [--first-screen] | version board-pack <버전> [--asset-map 지도.json] [--title 제목] | version confirm <버전> --by 이름 [--cancel] | version list', EXIT.usage);
}
// 버전 캡처 + 부품 위치 지도(version shots) — 버전의 HTML 시안을 휴대폰·데스크톱으로 찍고, 같은 화면에서 부품 위치(0~1 비율)를 잰다.
//  부품: data-part="이름"을 단 요소가 있으면 그것만, 없으면 header·h1~h3·section·form·nav·footer·main 아래 목록 항목(li, 앞 20개)
export const PARTS_JS = `(() => {
  const H = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight), W = document.documentElement.clientWidth;
  const marked = [...document.querySelectorAll('[data-part]')];
  const els = marked.length ? marked : [...document.querySelectorAll('header, h1, h2, h3, section, form, nav, footer, main li')].slice(0, 40);
  const name = (e) => (e.getAttribute('data-part') || e.getAttribute('aria-label') || (e.querySelector('h1,h2,h3,b,strong,legend,label') || e).innerText || e.tagName).replace(/\\s+/g, ' ').trim().slice(0, 20) || e.tagName.toLowerCase();
  return { H, W, parts: els.map((e) => { const r = e.getBoundingClientRect(); return { name: name(e), x0: +(r.left / W).toFixed(3), x1: +(r.right / W).toFixed(3), y0: +((r.top + scrollY) / H).toFixed(3), y1: +((r.bottom + scrollY) / H).toFixed(3), top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY) }; }).filter((p) => p.y1 > p.y0 && p.x1 > p.x0) };
})()`;
export async function versionShots(dir, id, a) {
  const m = readVersion(dir, id); if (!m) fail(`버전이 없습니다: ${id}`);
  const htmls = (m.files || []).filter((f) => /\.html?$/i.test(f.path)); if (!htmls.length) fail(`버전 ${id}에 HTML 시안이 없습니다(캡처할 것 없음).`);
  const B0 = await import('../browser.mjs');
  const sizes = (a.sizes && a.sizes !== true ? String(a.sizes).split(',') : ['mobile', 'desktop']).map((x) => x.trim()).filter((x) => B0.SIZES[x]);
  const wait = Math.min(10000, Math.max(0, Number(a.wait ?? 2500)));
  const outDir = path.join(versionsDir(dir), id, 'shots'); fs.mkdirSync(outDir, { recursive: true });
  let B; try { B = await B0.openBrowser(); } catch (e) { console.error(`✖ 확인 못함 — 캡처하지 못했습니다: ${e.message}`); return EXIT.unverified; }
  const shots = [];
  try {
    const pg = await B.newPage();
    for (const f of htmls) {
      // 원래 위치의 파일이 판과 같으면 그 자리에서 연다(옆 파일·tokens.css 상대 경로가 살아 있음), 다르면 판에 저장한 사본
      const orig = path.resolve(dir, f.path); const src = fileHash(orig) === f.sha256 ? orig : path.join(versionsDir(dir), id, 'files', f.stored);
      const url = 'file:///' + src.replace(/\\/g, '/');
      for (const s of sizes) {
        await pg.load(url, B0.SIZES[s]); await pg.evaluate(`new Promise((r) => setTimeout(r, ${wait}))`); await pg.evaluate('scrollTo(0, 0)');
        const map = await pg.evaluate(PARTS_JS);
        const shot = await pg.screenshot({ full: !a['first-screen'], width: B0.SIZES[s].width });
        const base = `${path.basename(f.path).replace(/\.html?$/i, '')}-${s}`; const file = path.join(outDir, `${base}.png`); fs.writeFileSync(file, shot.png);
        const px = B0.pngSize(shot.png);
        // 부품 위치는 실제로 찍힌 이미지 높이 기준(전체·첫 화면·화면보다 짧은 페이지 모두) — 문서 높이(scrollHeight)와 이미지 높이가 다를 수 있음(2026-11-24 한 바퀴 시험)
        const scale = px?.width && map.W ? px.width / map.W : 1; const imgH = px?.height ? px.height / scale : (!a['first-screen'] ? map.H : Math.min(map.H, B0.SIZES[s].height));
        const parts = map.parts.map(({ top, bottom, ...p }) => ({ ...p, y0: +(top / imgH).toFixed(3), y1: +(bottom / imgH).toFixed(3) })).filter((p) => p.y0 < 1).map((p) => ({ ...p, y1: Math.min(1, p.y1) }));
        shots.push({ source: f.path, size: s, file: path.relative(dir, file).replace(/\\/g, '/'), width: px?.width || null, height: px?.height || null, parts });
      }
    }
  } finally { await B.close(); }
  writeYaml(path.join(versionsDir(dir), id, 'shots.yaml'), { version: id, made_at: now(), shots }, `# ${id} 캡처와 부품 위치 지도 — paxis version shots. 보드에 올릴 때(version board-pack) 보드 요소와 이어진다.`);
  info(`✔ ${id} 캡처 ${shots.length}장(부품 위치 포함) → versions/${id}/shots/`);
  for (const x of shots) info(`  - ${x.file} · 부품 ${x.parts.length}개`);
  return EXIT.ok;
}
// 검토 보드 요소 만들기(version board-pack) — 1단계: 올릴 캡처 목록(_upload.json) / 2단계(--asset-map): 보드 요소 파일·일괄 쓰기 목록·보드 요소 ↔ 부품 지도
export function versionBoardPack(dir, id, a) {
  const m = readVersion(dir, id); if (!m) fail(`버전이 없습니다: ${id}`);
  const S = readYaml(path.join(versionsDir(dir), id, 'shots.yaml'), null); if (!S?.shots?.length) fail(`캡처가 없습니다 — 먼저 version shots ${id}`);
  const out = path.resolve(a.out && a.out !== true ? String(a.out) : path.join(versionsDir(dir), id, 'board'));
  fs.mkdirSync(out, { recursive: true });
  const abs = (f) => path.resolve(dir, f).replace(/\\/g, '/');
  if (!a['asset-map'] || a['asset-map'] === true) {
    fs.writeFileSync(path.join(out, '_upload.json'), JSON.stringify(S.shots.map((x) => abs(x.file)), null, 2));
    info(`✔ 올릴 캡처 ${S.shots.length}장 → ${path.join(out, '_upload.json')}`);
    info('  다음: 보드를 만들고(Whiteboard) 캡처를 보드 자산으로 올린 뒤, { "<캡처 경로>": "/_blob/…" } 지도를 --asset-map으로 다시 실행');
    return;
  }
  let amap; try { amap = JSON.parse(fs.readFileSync(path.resolve(String(a['asset-map'])), 'utf8')); } catch (e) { fail(`자산 지도를 읽지 못했습니다: ${e.message}`); }
  const urlOf = (f) => amap[abs(f)] || amap[f] || amap[path.resolve(dir, f)] || null;
  const miss = S.shots.filter((x) => !urlOf(x.file) || !/^\/?_blob\/[0-9a-f]{32}$/.test(urlOf(x.file))); if (miss.length) fail(`자산 주소가 없거나 형식이 다릅니다: ${miss.map((x) => x.file).join(', ')}`);
  const els = {}; const regions = {}; let n = 0; const id_ = () => `e${++n}`;
  const title = a.title && a.title !== true ? String(a.title) : `${m.id} 검토 보드`;
  els[id_()] = { type: 'text', x: 0, y: -150, text: title, size: 'title' };
  els[id_()] = { type: 'text', x: 0, y: -80, text: '화면 위 그 자리에 의견을 남겨 주세요', size: 'large' };
  // 시안 파일마다 한 줄: 휴대폰(가로 260) 다음 데스크톱(가로 560)
  let y = 0; const bySrc = new Map(); for (const x of S.shots) { if (!bySrc.has(x.source)) bySrc.set(x.source, []); bySrc.get(x.source).push(x); }
  for (const [src, xs] of bySrc) {
    let x0 = 0; let rowH = 0;
    for (const sh of xs) {
      const w = sh.size === 'mobile' ? 260 : 560; const h = sh.width && sh.height ? Math.round(w * sh.height / sh.width) : (sh.size === 'mobile' ? 563 : 350);
      const k = id_(); els[k] = { type: 'image', x: x0, y, w, h, src: urlOf(sh.file).startsWith('/') ? urlOf(sh.file) : '/' + urlOf(sh.file) };
      els[id_()] = { type: 'text', x: x0, y: y + h + 12, text: `${path.basename(src)} · ${sh.size === 'mobile' ? '휴대폰' : '데스크톱'}`, size: 'body' };
      regions[k] = { screen: `${path.basename(src).replace(/\.html?$/i, '')}(${sh.size === 'mobile' ? '휴대폰' : '데스크톱'})`, shot: sh.file, parts: sh.parts };
      x0 += w + 40; rowH = Math.max(rowH, h);
    }
    y += rowH + 80;
  }
  const noteX = Math.max(...Object.values(els).filter((e) => e.type === 'image').map((e) => e.x + e.w)) + 40;
  els[id_()] = { type: 'shape', kind: 'rounded', x: noteX, y: 0, w: 280, h: 240, color: 'yellow', size: 'body', textAlign: 'left', text: '**의견 남기는 법**\n- 화면 위 그 자리에 댓글(핀)\n- 앞에 [고칠 것] 또는 [살릴 것]\n- 포스트잇·펜으로 그려도 됨\n- 다음 판에 반영 여부를 표시해 돌려드림' };
  // 반영 보고가 있으면 “앞 판 의견을 어떻게 했는지”를 보드에 함께 — 팀원이 새 보드를 열면 자기 의견의 결과를 바로 본다(살림·이번에 안 함도)
  if (m.applied?.length) {
    const textOf = new Map();
    if (m.previous) for (const x of readYaml(path.join(versionsDir(dir), m.previous, 'feedback.yaml'), {})?.items || []) textOf.set(x.id, x.text);
    for (const x of readInbox(dir)) textOf.set(x.key, x.text);
    const ST = { applied: '반영함', kept: '살림', declined: '이번에 안 함' };
    const cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' '); return t.length > n ? `${t.slice(0, n)}…` : t; };
    const lines = m.applied.map((r) => `- [${ST[r.status] || r.status}] “${cut(textOf.get(r.feedback) || r.feedback, 28)}” → ${cut(r.note || '', 60)}`);
    els[id_()] = { type: 'shape', kind: 'rounded', x: noteX, y: 280, w: 420, h: 60 + lines.length * 64, color: 'green', size: 'body', textAlign: 'left', text: `**${m.previous || '앞 판'} 의견 반영 보고**\n${lines.join('\n')}` };
  }
  for (const [k, v] of Object.entries(els)) fs.writeFileSync(path.join(out, `${k}.json`), JSON.stringify(v));
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ v: 1, title, order: Object.keys(els) }));
  const writes = [{ op: 'set', collection: 'board', doc_id: 'meta', file_path: path.join(out, 'meta.json') }, ...Object.keys(els).map((k) => ({ op: 'set', collection: 'elements', doc_id: k, file_path: path.join(out, `${k}.json`) }))];
  fs.writeFileSync(path.join(out, '_writes.json'), JSON.stringify(writes, null, 2));
  fs.writeFileSync(path.join(versionsDir(dir), id, 'board-regions.json'), JSON.stringify(regions, null, 2));
  info(`✔ 보드 요소 ${Object.keys(els).length}개 → ${path.join(out, '_writes.json')} (ArtifactData batch로 새 보드에 씀)`);
  info(`  부품 지도: versions/${id}/board-regions.json — version collect가 자동으로 씀`);
}
export function modeCmd(dir, m) {
  const pf = path.join(dir, 'project.yaml'); if (!fs.existsSync(pf)) fail('project.yaml이 없습니다.');
  if (!m) { info(`${projectMode(readYaml(pf, {}))}`); return; }
  if (!['basic', 'precise'].includes(m)) fail('사용법: mode basic|precise', EXIT.usage);
  const doc = YAML.parseDocument(fs.readFileSync(pf, 'utf8')); doc.set('mode', m); fs.writeFileSync(pf, doc.toString(), 'utf8');
  info(`✔ 진행 모드: ${m === 'basic' ? '기본(확정 세 곳 + 버전 반복)' : '정밀(단계 승인·요구사항 번호·검수 전부)'}`);
}

// ---------- 모션 검사 (skills/dev/references/motion.md 4절, checks.yaml M-01·M-02·M-03·M-06) ----------
export function mediaBin(name) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const cands = [process.env.PAXIS_FFMPEG_DIR && path.join(process.env.PAXIS_FFMPEG_DIR, exe), name, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', exe)].filter(Boolean);
  for (const c of cands) { try { execFileSync(c, ['-version'], { stdio: 'ignore' }); return c; } catch { /* 다음 후보 */ } }
  fail(`${name}를 찾지 못했습니다. ffmpeg를 설치하거나(winget install Gyan.FFmpeg) PAXIS_FFMPEG_DIR에 폴더를 지정하세요.`, EXIT.usage);
}
export function motionCheck(dir, a) {
  const file = a._[2] && path.resolve(dir, a._[2]);
  if (!file || !fs.existsSync(file)) fail('사용법: motion check <영상 파일> [--spec 출력 사양.yaml] [--ref 기준 영상] [--out 결과 폴더]', EXIT.usage);
  // 출력 사양은 프로젝트마다 정한다(길이·fps·해상도·형식·용량). 없으면 그 항목은 '확인 못함'.
  let spec = null;
  if (a.spec && a.spec !== true) { const sp = path.resolve(dir, String(a.spec)); if (!fs.existsSync(sp)) fail(`출력 사양 파일이 없습니다: ${a.spec}`); spec = (YAML.parse(fs.readFileSync(sp, 'utf8')) || {}).output || YAML.parse(fs.readFileSync(sp, 'utf8')) || {}; }
  if (a['max-mb'] && a['max-mb'] !== true) spec = { ...(spec || {}), max_mb: Number(a['max-mb']) };
  const ffmpeg = mediaBin('ffmpeg'); const ffprobe = mediaBin('ffprobe');
  const out = path.resolve(dir, a.out ? String(a.out) : path.join(path.dirname(file), 'check'));
  fs.mkdirSync(out, { recursive: true });
  const run = (bin, args) => execFileSync(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).toString();
  const runErr = (args) => { const r = spawnSync(ffmpeg, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return `${r.stdout || ''}
${r.stderr || ''}`; };   // ssim·signalstats는 결과를 stderr에 씀
  const probe = (f) => {
    const j = JSON.parse(run(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_frames:format=duration,size', '-of', 'json', f]));
    const st = j.streams?.[0] || {}; const [n, d] = String(st.r_frame_rate || '0/1').split('/').map(Number);
    return { codec: st.codec_name, width: st.width, height: st.height, fps: d ? Math.round((n / d) * 100) / 100 : 0, duration: Math.round(Number(j.format?.duration || 0) * 1000) / 1000, bytes: Number(j.format?.size || fs.statSync(f).size) };
  };
  const frameAt = (f, t, png, w = 480) => run(ffmpeg, ['-v', 'error', '-y', '-ss', String(Math.max(0, t)), '-i', f, '-frames:v', '1', '-vf', `scale=${w}:-2`, png]);
  const ssim = (p1, p2) => { const s = runErr(['-hide_banner', '-i', p1, '-i', p2, '-lavfi', 'ssim', '-f', 'null', '-']); const m = s.match(/All:([\d.]+)/); return m ? Number(m[1]) : null; };
  const m = probe(file);
  const fpsN = m.fps || 30; // 프레임 위치 계산용 — 판정에는 쓰지 않는다(fps를 못 읽으면 확인 못함)
  // 이음매: 끝 프레임→첫 프레임 차이를 보통 이웃 프레임 차이와 비교
  const tmp = path.join(out, '_frames'); fs.mkdirSync(tmp, { recursive: true });
  const P = (n) => path.join(tmp, n);
  frameAt(file, 0, P('first.png'), 640); frameAt(file, 1 / fpsN, P('second.png'), 640); run(ffmpeg, ['-v', 'error', '-y', '-sseof', '-0.5', '-i', file, '-update', '1', '-vf', 'scale=640:-2', P('last.png')]);   // 마지막으로 디코딩된 프레임
  frameAt(file, m.duration / 2, P('mid.png'), 640); frameAt(file, m.duration / 2 + 1 / fpsN, P('mid2.png'), 640);
  const seam = ssim(P('last.png'), P('first.png')); const adj1 = ssim(P('first.png'), P('second.png')); const adj2 = ssim(P('mid.png'), P('mid2.png'));
  const adjacent = adj1 == null || adj2 == null ? null : Math.min(adj1, adj2);
  // 깜빡임: 프레임별 평균 밝기(0~255)가 1프레임에 20 이상 바뀌는 횟수의 초당 최대
  const lum = []; const statTxt = runErr(['-hide_banner', '-i', file, '-vf', 'scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-']);
  for (const mm of statTxt.matchAll(/YAVG=([\d.]+)/g)) lum.push(Number(mm[1]));
  const jumps = lum.map((v, i) => (i && Math.abs(v - lum[i - 1]) >= 20 ? 1 : 0));
  let flashPerSec = 0; for (let i = 0; i < jumps.length; i++) { const w = jumps.slice(i, i + Math.round(fpsN)).reduce((x, y) => x + y, 0); flashPerSec = Math.max(flashPerSec, w); }
  const expectedFrames = m.fps && m.duration ? Math.floor(m.fps * m.duration) : 0;
  const lumOk = expectedFrames > 0 && lum.length >= expectedFrames * 0.9; // 밝기를 대부분의 프레임에서 읽었을 때만 판정
  // 짝 파일: 같은 이름의 mp4·webm, 포스터 이미지
  const base = file.replace(/\.[^.]+$/, '');
  const sibling = (exts) => exts.map((e) => base + e).find((p) => fs.existsSync(p) && p !== file && fs.statSync(p).size > 0) || null; // 0바이트 파일은 없는 것으로
  const pair = /\.webm$/i.test(file) ? sibling(['.mp4']) : sibling(['.webm']);
  const poster = sibling(['.webp', '.jpg', '.png', '-poster.webp', '-poster.jpg']);
  // 장면표: 0·1/3·2/3 (기준 영상이 있으면 아래 줄)
  const row = (f, dur, tag) => { const fr = [0, dur / 3, (dur * 2) / 3].map((t, i) => { const p = P(`${tag}-${i}.png`); frameAt(f, t, p); return p; }); return fr; };
  const mine = row(file, m.duration, 'mine');
  let ref = null; let refMeta = null;
  if (a.ref) { const rf = path.resolve(dir, String(a.ref)); if (!fs.existsSync(rf)) fail(`기준 영상이 없습니다: ${a.ref}`); refMeta = probe(rf); ref = row(rf, refMeta.duration, 'ref'); }
  const sheet = path.join(out, 'sheet.png');
  const ins = [...mine, ...(ref || [])].flatMap((p) => ['-i', p]);
  const norm = [...mine, ...(ref || [])].map((_, i) => `[${i}:v]scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2[v${i}]`).join(';');
  const fc = ref ? `${norm};[v0][v1][v2]hstack=3[top];[v3][v4][v5]hstack=3[bot];[top][bot]vstack=2` : `${norm};[v0][v1][v2]hstack=3`;
  run(ffmpeg, ['-v', 'error', '-y', ...ins, '-filter_complex', fc, sheet]);
  fs.rmSync(tmp, { recursive: true, force: true });
  const mb = Math.round((m.bytes / 1048576) * 100) / 100;
  // 판정: true 통과 / false 실패 / null 확인 못함(분석 실패·사양 없음 — 통과로 세지 않음)
  const tri = (cond, unknown) => (unknown ? null : !!cond);
  const sp = spec || {};
  const durR = Array.isArray(sp.duration) ? sp.duration.map(Number) : null;
  const specParts = [];
  if (durR) specParts.push(m.duration >= durR[0] && m.duration <= durR[1]);
  if (sp.fps) specParts.push(m.fps >= Number(sp.fps));
  if (sp.width) specParts.push(m.width >= Number(sp.width));
  if (sp.height) specParts.push(m.height >= Number(sp.height));
  if (Array.isArray(sp.formats) && sp.formats.length > 1) specParts.push(!!pair);
  const m01Unknown = !spec || !specParts.length || !m.fps || !m.duration;
  const loop = sp.loop !== false;
  const res = {
    file: path.relative(dir, file).replace(/\\/g, '/'), checked_at: now(), meta: m, pair: pair && path.relative(dir, pair).replace(/\\/g, '/'), poster: poster && path.relative(dir, poster).replace(/\\/g, '/'),
    checks: {
      'M-01': { pass: !poster ? false : tri(specParts.every(Boolean), m01Unknown), detail: `${m.duration || '?'}초 · ${m.fps || '?'}fps · ${m.width}×${m.height} · ${m.codec} · 짝 ${pair ? '있음' : '없음'} · 포스터(대체 이미지·공통 필수) ${poster ? '있음' : '없음'}${!spec ? ' · 출력 사양 없음(--spec)' : durR || sp.fps || sp.width ? ` · 사양 ${durR ? durR.join('~') + '초 ' : ''}${sp.fps ? sp.fps + 'fps ' : ''}${sp.width ? sp.width + '×' + sp.height : ''}` : ''}` },
      'M-02': loop ? { pass: tri(seam >= adjacent - 0.02, seam == null || adjacent == null), detail: `반복 이음매(공통 필수) SSIM ${seam ?? '측정 실패'} / 이웃 프레임 SSIM ${adjacent ?? '측정 실패'}(차이 0.02 이내면 통과)` } : { pass: true, detail: '반복 영상이 아님(사양 loop: false) — 해당 없음' },
      'M-03': { pass: tri(mb <= Number(sp.max_mb), !sp.max_mb), detail: `${mb}MB${sp.max_mb ? `(사양 ${sp.max_mb}MB 이하)` : ' · 용량 예산 없음(사양 max_mb)'}` },
      'M-06': { pass: tri(flashPerSec < 3, !lumOk), detail: lumOk ? `밝기 급변(평균 밝기 20 이상) 초당 최대 ${flashPerSec}회(3회 미만이면 통과, 공통 필수)` : `밝기 분석 실패 — 읽은 프레임 ${lum.length}/${expectedFrames || '?'}(확인 못함: 0회로 보지 않음)` },
    },
    sheet: path.relative(dir, sheet).replace(/\\/g, '/'), ref: a.ref ? { file: String(a.ref), meta: refMeta, row: '장면표 아래 줄' } : null,
  };
  res.spec = spec;
  fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(res, null, 2));
  for (const [id, c] of Object.entries(res.checks)) info(`${c.pass === null ? '△' : c.pass ? '✔' : '✖'} ${id} ${c.pass === null ? '확인 못함 — ' : ''}${c.detail}`);
  info(`장면표: ${res.sheet}${ref ? ' (위: 결과물, 아래: 기준)' : ''} · 결과: ${path.relative(dir, path.join(out, 'check.json')).replace(/\\/g, '/')}`);
  const vals = Object.values(res.checks).map((c) => c.pass);
  return vals.includes(false) ? EXIT.invalid : vals.includes(null) ? EXIT.unverified : EXIT.ok;
}

// ---------- 화면 캡처 · 브라우저 점검 (헤드리스 크롬 + DevTools 프로토콜, tools/browser.mjs) ----------
export function pageUrl(dir, src) {
  if (/^(https?|file):\/\//i.test(src)) return { url: src, label: src };
  for (const c of [path.resolve(dir, src), path.resolve(process.cwd(), src)]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return { url: pathToFileURL(c).href, label: path.relative(dir, c).replace(/\\/g, '/') || c };
  fail(`파일이 없습니다: ${src} (HTML 파일 경로 또는 http(s) 주소)`, EXIT.usage);
}
// 운영 안내서·검수용 화면 캡처: captures/<화면id>-<desktop|mobile>.png (모바일 390px · 데스크톱 1440px, 기본은 전체 페이지) — 3단계 shots·리뷰 묶음과 같은 이름. 옛 이름 -pc.png는 읽을 때 인정
export async function captureCmd(dir, a) {
  const src = a._[1]; const screen = a.screen && a.screen !== true ? String(a.screen) : null;
  if (!src || !screen) fail('사용법: capture <html 파일 | URL> --screen <화면id> [--sizes desktop,mobile] [--first-screen] [--out captures] [--names width|size]\n  디자인 캡처: --out <작업 폴더>/design/shots → <화면>-1440.png·-390.png와 design/shots.yaml(화면 HTML 지문) · 그 밖은 <화면>-desktop|mobile.png\n  주소 끝에 #요소id를 붙이면 그 구획으로 스크롤해 찍습니다. 빈 화면(거의 한 색)은 저장하지 않고 7로 끝납니다.\n  크기를 적지 않으면 briefs/06-ops.yaml의 capture_sizes, 그것도 없으면 desktop,mobile(옛 이름 pc도 인정)', EXIT.usage);
  if (!/^[A-Za-z0-9][\w-]{0,60}$/.test(screen)) fail('화면id는 영문·숫자·하이픈만(예: SCR-001)', EXIT.usage);
  const { url, label } = pageUrl(dir, src);
  const B0 = await import('../browser.mjs');
  let sizes = list(a.sizes);
  if (!sizes.length) sizes = [].concat((readYaml(path.join(dir, 'briefs', '06-ops.yaml'), {}) || {}).capture_sizes || []).map(String).filter(Boolean);
  if (!sizes.length) sizes = ['desktop', 'mobile'];
  sizes = [...new Set(sizes.map(captureSize))]; // pc는 desktop의 옛 이름(둘 다 인정, 저장은 desktop)
  const bad = sizes.filter((s) => !B0.SIZES[s]); if (bad.length) fail(`크기는 desktop(=pc), mobile 중에서: ${bad.join(', ')}`, EXIT.usage);
  const scr = (readYaml(path.join(dir, 'screens.yaml'), null) || {}).screens;
  if (Array.isArray(scr) && scr.length && !scr.some((x) => x.id === screen)) info(`△ screens.yaml에 없는 화면 번호입니다: ${screen} — 그대로 저장합니다.`);
  const outDir = path.resolve(dir, a.out && a.out !== true ? String(a.out) : 'captures'); fs.mkdirSync(outDir, { recursive: true });
  // make-together 7(리허설 R8): 디자인 캡처 규칙(design/shots/<화면>-<폭>.png + design/shots.yaml)과 하나로 — design/shots에 찍으면(또는 --names width) 폭 이름으로 저장하고
  //  shots.yaml의 그 화면·폭 줄을 새로 씀(화면 HTML 지문 html_sha256 — paxis submit이 「화면을 고치고 캡처는 그대로」를 잡음). 그 밖(captures/ 운영 안내서)은 <화면>-desktop|mobile 그대로
  const designShots = path.basename(outDir) === 'shots' && path.basename(path.dirname(outDir)) === 'design';
  const byWidth = a.names === 'width' || (a.names !== 'size' && designShots);
  // 구획 주소(#id): 페이지는 주소 그대로 열고(구획 없이 — 같은 문서 안 이동은 로드 신호가 없다), 그 요소로 스크롤한 뒤 찍는다
  const hash = (url.match(/#(.+)$/) || [])[1]; const base = hash ? url.replace(/#.*$/, '') : url; const sec = hash ? decodeURIComponent(hash) : null;
  let B; try { B = await B0.openBrowser(); } catch (e) { console.error(`✖ 확인 못함 — 캡처하지 못했습니다: ${e.message}`); return EXIT.unverified; }
  const res = []; let err = null;
  try {
    const pg = await B.newPage();
    for (const s of sizes) {
      const sz = B0.SIZES[s]; const r = await pg.load(base, sz);
      let section = null;
      if (sec) { section = await pg.scrollToSection(sec); if (!section) throw new Error(`구획 #${sec}을(를) 페이지에서 찾지 못했습니다 — 주소의 # 뒤 이름이 요소 id와 같은지 확인하세요.`); await new Promise((ok) => setTimeout(ok, 300)); }
      const shot = await pg.screenshot({ full: !a['first-screen'], width: sz.width, section });
      const f = path.join(outDir, `${screen}-${byWidth ? sz.width : s}.png`); const blank = B0.blankRatio(shot.png); const isBlank = blank !== null && blank >= B0.BLANK_LIMIT;
      if (!isBlank) fs.writeFileSync(f, shot.png); // 빈 화면은 저장하지 않는다(통과처럼 남지 않게)
      const d = B0.pngSize(shot.png) || { width: 0, height: 0 }; res.push({ size: s, w: sz.width, h: sz.height, name: path.basename(f), file: path.relative(dir, f).replace(/\\/g, '/'), width: d.width, height: d.height, viewport: r.screenWidth, layout: shot.layoutWidth, scaled: shot.scaled, blank: isBlank, ok: !isBlank && d.width === sz.width && r.screenWidth === sz.width, loaded: r.loaded });
    }
  } catch (e) { err = e; } finally { await B.close(); }
  if (err) { console.error(`✖ 캡처 중 멈췄습니다: ${err.message}`); return EXIT.invalid; }
  if (designShots && byWidth) {
    const yf = path.join(path.dirname(outDir), 'shots.yaml'); let cur = []; try { cur = [].concat(readYaml(yf, []) || []).filter(Boolean); } catch { cur = []; }
    let hsha = null; if (/^file:/i.test(base)) { try { hsha = fileHash(fileURLToPath(base)); } catch { hsha = null; } }
    const fresh = res.filter((r) => !r.blank).map((r) => ({ screen, shot: `${screen}-${r.w}`, viewport: { w: r.w, h: r.h, dpr: 1 }, full: !a['first-screen'], size: { w: r.width, h: r.height }, file: `design/shots/${r.name}`, ...(hsha ? { html_sha256: hsha } : {}), at: now() }));
    const keepRows = cur.filter((x) => !fresh.some((y) => y.shot === x.shot || (String(x.screen) === screen && Number(x?.viewport?.w) === y.viewport.w)));
    writeYaml(yf, [...keepRows, ...fresh], '# 두 폭 캡처 정보(design/shots.yaml) — paxis capture가 화면·폭마다 씀. html_sha256 = 찍을 때 화면 HTML 지문(화면을 고치면 다시 찍기)');
    info(`✔ 캡처 정보 ${path.relative(dir, yf).replace(/\\/g, '/')} — ${fresh.map((x) => x.shot).join(', ')}${hsha ? ` · 화면 지문 ${hsha.slice(0, 12)}` : ''}`);
  }
  info(`화면 캡처: ${label} → ${screen}${sec ? ` (구획 #${sec}부터)` : ''}`);
  for (const r of res) {
    if (r.blank) { console.error(`✖ ${r.size} ${r.width}×${r.height}px — 빈 화면(거의 한 색) — 다시 찍기 필요. 저장하지 않았습니다(${r.file}). 구획 주소·첫 화면 옵션·로그인 여부·화면이 다 그려졌는지 확인하세요.`); continue; }
    info(`${r.ok ? '✔' : '△'} ${r.size} ${r.width}×${r.height}px → ${r.file}${r.ok ? '' : ` — 요청한 폭(${B0.SIZES[r.size].width}px)과 다릅니다(화면 폭 ${r.viewport}px). 이 캡처는 그 폭의 화면이 아닙니다`}${r.scaled ? ` · △ 가로 넘침: 페이지 폭 ${r.layout}px가 화면에 줄어 보이는 모습 그대로 담음(browser-check로 확인)` : ''}${r.loaded ? '' : ' · 로드 완료 신호를 받지 못함(30초) — 화면이 덜 그려졌을 수 있음'}`);
  }
  return res.every((r) => r.ok) ? EXIT.ok : EXIT.unverified;
}
// 캡처 크기 이름: desktop(3단계 shots·리뷰 묶음과 같은 이름) · mobile. 옛 이름 pc는 desktop으로 읽는다
export function captureSize(s) { const x = String(s).trim().toLowerCase(); return x === 'pc' ? 'desktop' : x; }
// 화면 캡처 파일 찾기 — <화면id>-desktop.png를 먼저, 옛 이름 <화면id>-pc.png도 인정
export function captureFile(folder, screen, size) {
  const names = captureSize(size) === 'desktop' ? [`${screen}-desktop.png`, `${screen}-pc.png`] : [`${screen}-${captureSize(size)}.png`];
  return names.map((n) => path.join(folder, n)).find((f) => fs.existsSync(f)) || null;
}
// 5단계 브라우저 점검: 콘솔 오류 · 모바일(390)·PC(1440) 가로 넘침 · 대체 텍스트 누락 · 이름 없는 버튼·링크 · 탭 이동 요소 수
export async function browserCheck(dir, a) {
  const src = a._[1];
  if (!src) fail('사용법: browser-check <html 파일 | URL> [--run RUN] [--out 결과.json] [--by 이름]\n  --run을 주면 그 실행에 검사 결과(browser-check)를 기록합니다(run check와 같은 형식).', EXIT.usage);
  const { url, label } = pageUrl(dir, src);
  if (a.run && a.run !== true) loadRun(dir, String(a.run)); // 실행이 없으면 먼저 멈춤
  const B0 = await import('../browser.mjs');
  let B; try { B = await B0.openBrowser(); } catch (e) { console.error(`✖ 확인 못함 — 브라우저 점검을 하지 못했습니다: ${e.message}`); return EXIT.unverified; }
  const errors = new Map(); const per = {}; let err = null;
  const addErr = (msg) => { const m = String(msg || '').split('\n')[0].slice(0, 200); if (m) errors.set(m, (errors.get(m) || 0) + 1); };
  try {
    const pg = await B.newPage();
    pg.on((method, p) => {
      if (method === 'Runtime.exceptionThrown') addErr(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text);
      else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') addErr((p.args || []).map((x) => x.value ?? x.description ?? '').join(' '));
      else if (method === 'Log.entryAdded' && p.entry?.level === 'error') addErr(`${p.entry.text}${p.entry.url ? ` (${p.entry.url.slice(-60)})` : ''}`);
    });
    for (const s of ['mobile', 'pc']) { const r = await pg.load(url, B0.SIZES[s]); per[s] = { ...(await pg.evaluate(B0.auditJs(B0.SIZES[s].width))), loaded: r.loaded }; }
  } catch (e) { err = e; } finally { await B.close(); }
  if (err) { console.error(`✖ 점검 중 멈췄습니다: ${err.message}`); return EXIT.invalid; }
  const M = per.mobile; const Pc = per.pc;
  const widthOk = M.screenWidth === 390 && Pc.screenWidth === 1440 && Pc.innerWidth === 1440; // 모바일 innerWidth는 넘치면 커지므로(축소 표시) 화면 폭으로 확인
  const items = [
    { key: 'console', ok: errors.size === 0, text: errors.size ? `콘솔 오류 ${errors.size}종 — ${[...errors.keys()].slice(0, 3).join(' / ')}` : '콘솔 오류 없음' },
    { key: 'overflow', ok: !M.overflow && !Pc.overflow, text: !M.overflow && !Pc.overflow ? `가로 넘침 없음 — 모바일 ${M.width}px · PC ${Pc.width}px` : [M.overflow ? `모바일 ${M.width}px 가로 넘침 ${M.overflow}px(문서 폭 ${M.scrollWidth}px) — ${M.wide.join(', ')}` : '', Pc.overflow ? `PC ${Pc.width}px 가로 넘침 ${Pc.overflow}px — ${Pc.wide.join(', ')}` : ''].filter(Boolean).join(' · ') },
    { key: 'alt', ok: !Pc.noAlt.length, text: Pc.noAlt.length ? `대체 텍스트(alt) 없는 이미지 ${Pc.noAlt.length}개 — ${Pc.noAlt.slice(0, 5).join(', ')}` : '대체 텍스트 없는 이미지 없음(장식 이미지는 alt="")' },
    { key: 'name', ok: !Pc.unnamed.length && !M.unnamed.length, text: Pc.unnamed.length || M.unnamed.length ? `이름 없는 버튼·링크 ${Math.max(Pc.unnamed.length, M.unnamed.length)}개 — ${[...new Set([...Pc.unnamed, ...M.unnamed])].slice(0, 5).join(', ')}` : `이름 없는 버튼·링크 없음(버튼·링크 ${Pc.controls}개)` },
  ];
  const fails = items.filter((x) => !x.ok);
  info(`브라우저 점검: ${label}`);
  for (const x of items) info(`${x.ok ? '✔' : '✖'} ${x.text}`);
  info(`ℹ 탭으로 이동 가능한 요소 — 모바일 ${M.tabbable}개 · PC ${Pc.tabbable}개${Pc.controls && !Pc.tabbable ? ' △ 버튼·링크가 있는데 탭으로 갈 수 있는 요소가 없습니다' : ''}`);
  if (!widthOk) info(`△ 화면 폭을 맞추지 못했습니다(모바일 화면 ${M.screenWidth}px · PC ${Pc.innerWidth}px) — 결과를 그 폭의 점검으로 보지 마세요.`);
  if (!M.loaded || !Pc.loaded) info('△ 로드 완료 신호를 받지 못한 화면이 있습니다(30초) — 늦게 뜨는 오류는 빠졌을 수 있습니다.');
  const result = fails.length ? 'fail' : widthOk ? 'pass' : 'conditional';
  const detail = `콘솔 오류 ${errors.size} · 가로 넘침 모바일 ${M.overflow}px/PC ${Pc.overflow}px · 대체 텍스트 누락 ${Pc.noAlt.length} · 이름 없는 버튼·링크 ${Math.max(Pc.unnamed.length, M.unnamed.length)} · 탭 이동 ${Pc.tabbable}(PC)/${M.tabbable}(모바일) — ${label}${widthOk ? '' : ' · 화면 폭 맞추기 실패'}`;
  const out = { target: label, checked_at: now(), result, detail, console_errors: [...errors].map(([message, count]) => ({ message, count })), mobile: M, pc: Pc };
  if (a.out && a.out !== true) { const f = path.resolve(dir, String(a.out)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(out, null, 2), 'utf8'); info(`✔ 결과 → ${path.relative(dir, f).replace(/\\/g, '/')}`); }
  if (a.run && a.run !== true) runCheck(dir, String(a.run), { name: 'browser-check', result, detail });
  else info(`  실행에 기록: node paxis.mjs run check <RUN> --name browser-check --result ${result} --detail "${detail}"   (또는 browser-check … --run <RUN>)`);
  for (const x of fails) info(`  검수 기록: node paxis.mjs qa add ${label} --result fail --area basic --by <이름> --evidence-kind tool --note "${x.text.replace(/"/g, "'")}"`);
  return fails.length ? EXIT.invalid : widthOk ? EXIT.ok : EXIT.unverified;
}
