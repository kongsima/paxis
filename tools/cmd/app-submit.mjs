// P.AXIS 도구 모듈 「cmd/app-submit」 — make-together 4b(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 4-1절, 계약 C10 보완 「4b — 앱 통로」).
//  Claude 앱 통로 제출의 격리 변환: 원본 manifest에 든 파일만 담은 임시 폴더를 격리 브라우저(tools/browser.mjs isolatedPage — 네트워크 차단·스크립트 끔·
//  인증 정보 없는 임시 프로필·manifest 이름만 돌려줌)로 열어 1440·390 캡처와 design lint(lint-1, 화면 지문 targets)를 만든다.
//  운영자 동기화(lib/shared.mjs submitAppOne)가 이 파일을 따로 띄운 node 프로세스로 실행한다(node app-submit.mjs --convert <작업.json>) —
//  브라우저가 멈추거나 죽어도 동기화는 이유를 받아 「보류」로 두고 계속한다. 묶음 만들기·지문·버전 잇기는 동기화 쪽(같은 함수로 ①과 같은 검사·관문).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import crypto from 'node:crypto';

export const APP_SHOT_SIZES = [[1440, 900, false], [390, 844, true]];
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// HTML 글에서 절대 file:// 주소·드라이브 경로·UNC 경로 참조 찾기 — 크롬이 http 페이지에서 열지 않아 요청 가로채기에 보이지 않으므로 글에서 따로 기록
export function fileRefsOf(html) {
  const out = new Set(); const t = String(html || '');
  for (const m of t.matchAll(/(?:src|href|data|poster|srcset|action|xlink:href)\s*=\s*["']?\s*((?:file:|[a-zA-Z]:[\\/]|\\\\)[^"'\s>)]*)/gi)) out.add(m[1].slice(0, 200));
  for (const m of t.matchAll(/url\(\s*["']?\s*((?:file:|[a-zA-Z]:[\\/]|\\\\)[^"')\s]*)/gi)) out.add(m[1].slice(0, 200));
  return [...out];
}

// job: { src: 원본만 담은 임시 폴더, names: [원본 이름], out: 결과 폴더 }
export async function appConvert(job) {
  const B0 = await import('../browser.mjs'); const BC = await import('./browser-checks.mjs');
  const src = path.resolve(job.src); const out = path.resolve(job.out); const names = [].concat(job.names || []).map(String);
  // 읽을 수 있는 파일 = manifest 이름 그대로 임시 폴더에 있는 보통 파일만(링크·폴더·밖으로 나가는 경로는 거부)
  const files = new Map();
  for (const n of names) {
    if (!n || n.includes('/') || n.includes('\\') || n === '.' || n === '..') return { ok: false, why: `원본 이름이 맞지 않습니다: ${n}` };
    const p = path.join(src, n); let st; try { st = fs.lstatSync(p); } catch { return { ok: false, why: `원본 파일이 없습니다: ${n}` }; }
    if (st.isSymbolicLink() || !st.isFile() || path.dirname(path.resolve(p)) !== src) return { ok: false, why: `원본이 보통 파일이 아닙니다: ${n}` };
    if (st.size > 20 * 1024 * 1024) return { ok: false, why: `원본이 한 파일 20MB를 넘습니다: ${n}` }; // 동기화가 먼저 확인(Codex REV-build-4 F2) — 따로 띄운 변환도 한 번 더
    files.set(n, fs.readFileSync(p));
  }
  const screens = names.filter((n) => /\.html?$/i.test(n)).sort();
  if (!screens.length) return { ok: false, why: '화면 HTML이 없습니다.' };
  fs.mkdirSync(path.join(out, 'design', 'shots'), { recursive: true });
  const blocked = []; const probes = {}; const blank = []; const shots = []; const lintRows = [];
  for (const s of screens) for (const ref of fileRefsOf(files.get(s).toString('utf8'))) blocked.push({ url: ref, kind: 'file', screen: s });
  let B; try { B = await B0.openBrowser({ isolate: true }); } catch (e) { return { ok: false, unverified: true, why: `격리 브라우저를 열지 못했습니다: ${e.message}` }; }
  try {
    for (const s of screens) {
      const scr = s.replace(/\.html?$/i, ''); const bl = [];
      const pg = await B0.isolatedPage(B, files, bl);
      for (const [W, H, mobile] of APP_SHOT_SIZES) {
        await pg.load(pg.urlOf(s), { width: W, height: H, mobile }); await sleep(400);
        const sh = await pg.screenshot({ full: true, width: W }); const rel = `design/shots/${scr}-${W}.png`;
        fs.writeFileSync(path.join(out, rel), sh.png); const sz = B0.pngSize(sh.png) || { width: W, height: H };
        const br = B0.blankRatio(sh.png); if (br != null && br >= B0.BLANK_LIMIT && !blank.includes(scr)) blank.push(scr);
        shots.push({ screen: scr, shot: `${scr}-${W}`, viewport: { w: W, h: H, dpr: 1 }, full: true, size: { w: sz.width, h: sz.height }, file: rel });
        if (W === 1440) probes[scr] = await pg.evaluate(`(() => ({ text: (document.body && document.body.innerText || '').slice(0, 400), scripts: document.scripts.length, frames: [...document.querySelectorAll('iframe')].map((f) => { try { return (f.contentDocument && f.contentDocument.body && f.contentDocument.body.innerText || '').slice(0, 200); } catch (e) { return null; } }) }))()`);
      }
      for (const W of BC.LINT_WIDTHS) { await pg.load(pg.urlOf(s), { width: W, height: 900, mobile: W < 600 }); await sleep(200);
        const rs = await pg.evaluate(BC.lintPageJs({ W, mode: 'pre', fonts: ['Pretendard'], components: [], tokenColors: [], stress: true })); for (const r of rs) lintRows.push({ ...r, file: s, viewport: W }); }
      for (const b of bl) blocked.push({ ...b, screen: s });
      await pg.close();
    }
  } catch (e) { return { ok: false, unverified: true, why: `격리 캡처 중 오류: ${String(e && e.message || e).slice(0, 200)}` }; }
  finally { await B.close(); }
  // lint 요약 — design lint와 같은 규칙(규칙·파일별 가장 나쁜 결과, 화면 지문 targets)
  const rank = { fail: 3, unverified: 2, pass: 1, na: 0 }; const sum = {};
  for (const r of lintRows) { const k = `${r.file}|${r.rule}`; if (!sum[k] || rank[r.result] > rank[sum[k].result]) sum[k] = r; }
  const rows = Object.values(sum);
  const lint = { mode: 'pre', spec: 'lint-1', isolated: true, targets: screens.map((s) => ({ file: s, sha256: sha256(files.get(s)) })), widths: BCwidths(BC), fonts: ['Pretendard'], bundle: null, at: new Date().toISOString(),
    results: rows.map((r) => ({ rule: r.rule, file: r.file, viewport: r.viewport, result: r.result, detail: r.detail })), unresolved: rows.filter((r) => r.result === 'fail').map((r) => ({ rule: r.rule, file: r.file, detail: r.detail })) };
  fs.writeFileSync(path.join(out, 'design', 'lint.json'), JSON.stringify(lint, null, 2) + '\n', 'utf8');
  const uniq = []; for (const b of blocked) if (!uniq.some((x) => x.url === b.url && x.screen === b.screen)) uniq.push(b);
  const iso = { isolated: 1, origin: B0.ISOLATED_ORIGIN, csp: B0.ISOLATED_CSP, scripts: 'disabled', network: 'blocked', screens: screens.map((s) => s.replace(/\.html?$/i, '')), blank, blocked: uniq.slice(0, 100), probes };
  fs.writeFileSync(path.join(out, 'design', 'isolation.json'), JSON.stringify(iso, null, 2) + '\n', 'utf8');
  return { ok: true, shots, lint: { fail: lint.unresolved.length }, blank, blocked: uniq, probes };
}
const BCwidths = (BC) => BC.LINT_WIDTHS;

// 따로 띄운 프로세스로 실행: node app-submit.mjs --convert <작업.json> → 마지막 줄에 결과 JSON
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url && process.argv[2] === '--convert') {
  let r; try { r = await appConvert(JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))); } catch (e) { r = { ok: false, unverified: true, why: String(e && e.message || e).slice(0, 300) }; }
  if (r && r.shots) { const yamlP = path.join(path.resolve(JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).out), 'design', 'shots.json'); fs.writeFileSync(yamlP, JSON.stringify(r.shots), 'utf8'); }
  console.log('@@' + JSON.stringify(r));
  process.exit(0);
}
export const APP_CONVERT_JS = fileURLToPath(import.meta.url);
