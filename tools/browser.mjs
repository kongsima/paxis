// P.AXIS 브라우저 연결 — 헤드리스 크롬(또는 엣지)을 DevTools 프로토콜로 직접 다룬다(추가 설치 없음: node 내장 WebSocket).
// 왜 직접 연결하나: 헤드리스 크롬은 --window-size로는 창 폭 최소값 때문에 390px 같은 모바일 폭이 재현되지 않는다.
// Emulation.setDeviceMetricsOverride로 화면 폭을 정확히 맞춘다(paxis capture · paxis browser-check).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { findChrome } from './ptdeck.mjs';

// desktop: 3단계 shots·리뷰 묶음과 같은 이름(pc는 옛 이름 — 같은 크기)
export const SIZES = { desktop: { width: 1440, height: 900, mobile: false }, mobile: { width: 390, height: 844, mobile: true }, pc: { width: 1440, height: 900, mobile: false } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 크롬 임시 프로필(Temp\paxis-cdp-*) 정리 — 2026-11-27: 닫기를 안 부르고 끝난 스크립트·윈도 파일 잠금·시작 실패로 하루 90개 넘게 쌓였다(1.5GB).
//  ① 이 프로세스가 연 프로필은 끝날 때(정상·오류·Ctrl+C) 크롬 트리를 끄고 지운다 ② 열 때 1시간 넘은 예전 프로필을 지운다 ③ 닫을 때 하위 프로세스까지 끄고 더 오래 지우기를 시도한다
const OPEN = new Map(); // 프로필 경로 → 크롬 프로세스
const killTree = (proc) => { if (!proc || proc.exitCode !== null) return; try { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else proc.kill('SIGKILL'); } catch { /* 이미 끝남 */ } };
const rmProfile = (prof) => { try { fs.rmSync(prof, { recursive: true, force: true }); return true; } catch { return false; } };
let hooked = false;
function hookExit() {
  if (hooked) return; hooked = true;
  // 끝나는 순간에는 await를 못 쓴다 — 크롬을 끈 뒤 파일 잠금이 풀릴 때까지 동기로 잠깐씩 기다리며 다시 지운다(최대 약 4초)
  const waitSync = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* 무시 */ } };
  const sweep = () => { for (const [prof, proc] of OPEN) { killTree(proc); for (let i = 0; i < 20 && !rmProfile(prof); i++) waitSync(200); } OPEN.clear(); };
  process.on('exit', sweep);
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { sweep(); process.exit(130); });
}
function sweepStale(maxAgeMs = 60 * 60 * 1000) {
  try { const tmp = os.tmpdir(); const now = Date.now();
    for (const d of fs.readdirSync(tmp)) { if (!d.startsWith('paxis-cdp-')) continue; const p = path.join(tmp, d); if (OPEN.has(p)) continue;
      try { if (now - fs.statSync(p).mtimeMs > maxAgeMs) rmProfile(p); } catch { /* 다른 프로세스가 쓰는 중 */ } } } catch { /* 무시 */ }
}

// 격리 모드(make-together 4b — Claude 앱 제출 캡처, 설계 4-1절·3-F4): 네트워크 차단(닿지 않는 프록시·이름 풀이 막기·백그라운드 통신 끔),
//  프레임을 한 프로세스에(사이트 격리 끔 — 페이지의 요청 가로채기가 iframe 요청까지 봄). 임시 프로필은 늘 새로 만듦(인증 정보 없음)
const ISOLATE_FLAGS = ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--disable-default-apps', '--disable-client-side-phishing-detection', '--no-pings', '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process,AutofillServerCommunication,OptimizationHints,MediaRouter', '--password-store=basic', '--use-mock-keychain'];
export async function openBrowser({ isolate = false } = {}) {
  const bin = findChrome();
  if (!bin) throw Object.assign(new Error('크롬(또는 엣지)을 찾지 못했습니다 — CHROME_PATH 환경 변수에 실행 파일 경로를 적으세요.'), { code: 'NO_CHROME' });
  if (typeof WebSocket === 'undefined') throw Object.assign(new Error('이 node에는 내장 WebSocket이 없습니다 — node 22 이상에서 실행하세요.'), { code: 'NO_WS' });
  hookExit(); sweepStale();
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-cdp-'));
  const proc = spawn(bin, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', ...(isolate ? ISOLATE_FLAGS : []), '--remote-debugging-port=0', `--user-data-dir=${prof}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  OPEN.set(prof, proc);
  const fail = (e) => { killTree(proc); rmProfile(prof); OPEN.delete(prof); throw e; }; // 시작 실패 때도 프로필을 남기지 않는다
  const wsUrl = await new Promise((res, rej) => {
    let buf = ''; const t = setTimeout(() => rej(new Error('크롬 DevTools 연결을 기다리다 시간이 지났습니다(20초).')), 20000);
    proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1]); } });
    proc.on('error', (e) => { clearTimeout(t); rej(e); });
    proc.on('exit', (c) => { clearTimeout(t); rej(new Error(`크롬이 바로 끝났습니다(종료 코드 ${c}).`)); });
  }).catch(fail);
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('크롬 DevTools에 연결하지 못했습니다.')); }).catch(fail);
  let seq = 0; const pending = new Map(); const listeners = new Set();
  ws.onmessage = (ev) => {
    const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); }
    else for (const l of listeners) l(m);
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
  async function newPage() {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    const on = (fn) => { const l = (m) => { if (m.sessionId === sessionId && m.method) fn(m.method, m.params || {}); }; listeners.add(l); return () => listeners.delete(l); };
    const waitEvent = (name, ms) => new Promise((res) => { let off = null; const t = setTimeout(() => { off?.(); res(false); }, ms); off = on((method) => { if (method === name) { clearTimeout(t); off(); res(true); } }); });
    await s('Page.enable'); await s('Runtime.enable'); await s('Log.enable');
    // 화면 폭 맞추기 + 주소 열기 → 실제로 맞춰진 폭(innerWidth)을 돌려준다
    async function load(url, { width, height, mobile }) {
      await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile, screenWidth: width, screenHeight: height });
      await s('Emulation.setTouchEmulationEnabled', { enabled: !!mobile }).catch(() => {});
      const loaded = waitEvent('Page.loadEventFired', 30000);
      const nav = await s('Page.navigate', { url });
      if (nav.errorText) throw new Error(`열지 못했습니다: ${url} (${nav.errorText})`);
      const ok = await loaded; await sleep(700); // 글꼴·처음 애니메이션 여유
      return { loaded: ok, innerWidth: await evaluate('innerWidth'), screenWidth: await evaluate('screen.width') };
    }
    async function evaluate(expr) {
      const r = await s('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(`페이지 검사 스크립트 오류: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
      return r.result.value;
    }
    // 구획(#id)으로 스크롤 → 그 요소의 문서 좌표(없으면 null)
    async function scrollToSection(id) {
      return evaluate(`(() => { const el = document.getElementById(${JSON.stringify(String(id))}); if (!el) return null; el.scrollIntoView({ block: 'start' }); const r = el.getBoundingClientRect(); return { top: Math.max(0, Math.round(r.top + scrollY)), height: Math.round(r.height) }; })()`);
    }
    // width: 요청한 화면 폭. 모바일에서 내용이 넘치면 휴대폰처럼 페이지가 줄어 보이므로(레이아웃 폭이 커짐) 그 모습 그대로 요청 폭에 맞춰 담는다
    // section: { top, height } — 구획만(전체) 또는 구획부터 한 화면(첫 화면). 첫 화면은 지금 스크롤 위치에서 찍는다(0에서 찍으면 스크롤된 페이지는 흰 화면)
    async function screenshot({ full = true, width = null, section = null } = {}) {
      const m = await s('Page.getLayoutMetrics'); const lv = m.cssLayoutViewport || m.layoutViewport; const vw = lv.clientWidth; const vh = lv.clientHeight;
      const ch = Math.min(Math.ceil((m.cssContentSize || m.contentSize).height), 16000);
      const scale = width && vw > width ? width / vw : 1;
      const vv = m.cssVisualViewport || m.visualViewport || {}; const sy = Math.round(vv.pageY || lv.pageY || 0);
      const y = section ? (full ? section.top : Math.max(0, Math.min(section.top, ch - vh))) : full ? 0 : sy; // 첫 화면은 페이지 끝을 넘지 않게
      const h = section ? (full ? Math.max(1, Math.min(section.height || vh, ch - y)) : vh) : full ? Math.max(vh, ch) : vh;
      const clip = { x: 0, y, width: vw, height: h, scale };
      const { data } = await s('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
      return { png: Buffer.from(data, 'base64'), layoutWidth: vw, scaled: scale < 1 };
    }
    return { s, on, load, evaluate, screenshot, scrollToSection, close: () => send('Target.closeTarget', { targetId }).catch(() => {}) };
  }
  async function close() {
    try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch { /* 이미 닫힘 */ }
    try { ws.close(); } catch { /* 무시 */ }
    if (proc.exitCode === null) await Promise.race([new Promise((r) => proc.on('exit', r)), sleep(3000)]);
    killTree(proc); // 윈도: 충돌 보고 등 하위 프로세스가 프로필 파일을 잡고 있으면 지워지지 않으므로 트리째 끈다
    for (let i = 0; i < 10; i++) { if (rmProfile(prof)) break; await sleep(500); }
    OPEN.delete(prof); // 그래도 남았으면 다음 openBrowser의 1시간 정리가 지운다
  }
  return { newPage, close };
}

// PNG 크기(IHDR) — 캡처가 정말 그 폭인지 확인
export const pngSize = (buf) => (buf.length > 24 && buf.toString('ascii', 1, 4) === 'PNG' ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : null);

// PNG 픽셀 읽기(8비트 회색·RGB·RGBA, 인터레이스 없음 — 크롬 캡처 형식). 못 읽으면 null
export function pngPixels(buf) {
  const sz = pngSize(buf); if (!sz) return null;
  let p = 8; const idat = []; let depth = 0; let ctype = 0; let inter = 0;
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString('ascii', p + 4, p + 8); const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { depth = data[8]; ctype = data[9]; inter = data[12]; } else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ctype]; if (depth !== 8 || !ch || inter) return null;
  let raw; try { raw = zlib.inflateSync(Buffer.concat(idat)); } catch { return null; }
  const { width: W, height: H } = sz; const stride = W * ch; const out = Buffer.alloc(stride * H);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)]; const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)); const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[row + x - ch] : 0; const b = y ? out[row - stride + x] : 0; const c = x >= ch && y ? out[row - stride + x - ch] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c; const pa = Math.abs(pp - a); const pb = Math.abs(pp - b); const pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[row + x] = v & 255;
    }
  }
  return { width: W, height: H, channels: ch, data: out };
}
// 빈 화면 판정: 거의 한 색(가장 많은 색이 99.9% 이상)이면 빈 화면. 색 차이 6 이하는 같은 색으로 본다
export function blankRatio(buf) {
  const px = pngPixels(buf); if (!px) return null;
  const { width: W, height: H, channels: ch, data } = px; const n = W * H; const step = Math.max(1, Math.floor(n / 200000));
  const key = (i) => { const o = i * ch; return ch >= 3 ? [data[o], data[o + 1], data[o + 2]] : [data[o], data[o], data[o]]; };
  const counts = new Map(); let total = 0;
  for (let i = 0; i < n; i += step) { const [r, g, b] = key(i); const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3); counts.set(k, (counts.get(k) || 0) + 1); total++; }
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0][0];
  const tr = ((top >> 10) & 31) * 8 + 4; const tg = ((top >> 5) & 31) * 8 + 4; const tb = (top & 31) * 8 + 4;
  let same = 0; for (let i = 0; i < n; i += step) { const [r, g, b] = key(i); if (Math.abs(r - tr) <= 6 && Math.abs(g - tg) <= 6 && Math.abs(b - tb) <= 6) same++; }
  return same / total;
}
export const BLANK_LIMIT = 0.999;

// ---------- 격리 페이지(make-together 4b — Claude 앱 제출, 설계 4-1절 「캡처·묶기」·3-F4) ----------
// 읽을 수 있는 것은 넘겨받은 파일(원본 manifest에 든 파일 — 호출하는 쪽이 임시 폴더에 그것만 복사해 읽어 둔 내용)뿐이다.
//  · 페이지는 가상 주소 ISOLATED_ORIGIN에서 열고, 모든 요청을 가로채(Fetch) 그 주소의 manifest 이름과 정확히 같은 것만 메모리에서 돌려준다 —
//    파일 시스템을 읽지 않으므로 경로 이탈(../)·심볼릭 링크·다른 로컬 파일은 이름이 맞지 않아 막힌다. 그 밖(http(s)·다른 주소)도 모두 막고 기록한다.
//  · 절대 file:// 주소는 http 페이지에서 크롬이 열지 않는다(로컬 자원 금지) — 막힘 기록은 HTML 글에서 따로 찾는다(호출하는 쪽).
//  · 스크립트 실행 끔(Emulation.setScriptExecutionDisabled) + 응답 머리 CSP(script-src·object-src·connect-src 'none') — 도구의 검사 식(Runtime.evaluate)은 그대로 돈다.
//  · object·embed는 CSP로 막음, iframe은 같은 규칙(manifest 이름만, 스크립트 없음)
export const ISOLATED_ORIGIN = 'http://paxis-isolated.invalid';
export const ISOLATED_CSP = "default-src 'none'; img-src * data:; style-src * 'unsafe-inline' data:; font-src * data:; media-src *; frame-src *; script-src 'none'; object-src 'none'; connect-src 'none'; worker-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'";
const ISO_TYPES = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', yaml: 'text/plain; charset=utf-8', yml: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8' };
// files: Map(이름 → Buffer). blocked: 막은 요청을 모을 배열 [{ url, kind: local|external|other }]
export async function isolatedPage(B, files, blocked = []) {
  const pg = await B.newPage();
  await pg.s('Emulation.setScriptExecutionDisabled', { value: true });
  await pg.s('Page.setDownloadBehavior', { behavior: 'deny' }).catch(() => {});
  await pg.s('Network.enable').catch(() => {}); await pg.s('Network.setCacheDisabled', { cacheDisabled: true }).catch(() => {});
  await pg.s('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  const served = [];
  pg.on((method, p) => {
    if (method !== 'Fetch.requestPaused') return;
    const url = String(p.request?.url || ''); let u = null; try { u = new URL(url); } catch { u = null; }
    let name = null; if (u && u.origin === ISOLATED_ORIGIN && !u.search) { try { name = decodeURIComponent(u.pathname.replace(/^\//, '')); } catch { name = null; } }
    const buf = name != null && files.has(name) && ['GET', 'HEAD'].includes(String(p.request?.method || 'GET')) ? files.get(name) : null;
    if (buf) {
      served.push(name); const ext = (name.split('.').pop() || '').toLowerCase();
      pg.s('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: ISO_TYPES[ext] || 'application/octet-stream' }, { name: 'Content-Security-Policy', value: ISOLATED_CSP }, { name: 'X-Content-Type-Options', value: 'nosniff' }, { name: 'Cache-Control', value: 'no-store' }], body: buf.toString('base64') }).catch(() => {});
      return;
    }
    if (!(u && u.origin === ISOLATED_ORIGIN && u.pathname === '/favicon.ico')) blocked.push({ url: url.slice(0, 300), kind: !u ? 'other' : u.origin === ISOLATED_ORIGIN ? 'local' : /^https?:$/.test(u.protocol) ? 'external' : 'other' });
    pg.s('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
  });
  const urlOf = (name) => `${ISOLATED_ORIGIN}/${String(name).split('/').map(encodeURIComponent).join('/')}`;
  return { ...pg, urlOf, served, blocked };
}

// 페이지 안에서 도는 점검 — 가로 넘침·대체 텍스트·이름 없는 버튼·링크·탭 이동 요소.
// 넘침은 요청한 화면 폭(W) 기준: 모바일 흉내에서는 넘친 페이지가 줄어 보이며 innerWidth가 커지므로 innerWidth로 재면 넘침이 가려진다.
export const auditJs = (W) => `(() => {
  const W = ${Number(W)}; const de = document.documentElement;
  const sel = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; else if (el.classList.length) s += '.' + [...el.classList].slice(0, 2).join('.'); return s; };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const sw = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const overflow = sw - W > 1 ? sw - W : 0;
  const wide = [];
  if (overflow) for (const el of document.querySelectorAll('body *')) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.right > W + 1 && getComputedStyle(el).position !== 'fixed' && !wide.some((w) => w.el.contains(el))) { wide.push({ el, s: sel(el) + ' (오른쪽 끝 ' + Math.round(r.right) + 'px)' }); if (wide.length >= 5) break; } }
  const noAlt = [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => sel(i) + (i.getAttribute('src') ? ' ' + String(i.getAttribute('src')).slice(-40) : ''));
  const label = (el) => (el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(/\\s+/).filter(Boolean).map((id) => document.getElementById(id)?.textContent || '').join(' ')
    || el.textContent || el.getAttribute('title') || [...el.querySelectorAll('img[alt]')].map((i) => i.alt).join(' ') || el.querySelector('svg title')?.textContent
    || (el.tagName === 'INPUT' ? el.value : '') || '').trim();
  const ctrls = [...document.querySelectorAll('button, a[href], [role=button], [role=link], input[type=button], input[type=submit], input[type=reset]')].filter((el) => !el.closest('[aria-hidden=true]'));
  const unnamed = ctrls.filter((el) => !label(el)).map(sel);
  const tabbable = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [tabindex], [contenteditable=""], [contenteditable=true]')]
    .filter((el) => !el.disabled && el.tabIndex >= 0 && el.type !== 'hidden' && !el.closest('[inert]') && vis(el));
  return { width: W, innerWidth, screenWidth: screen.width, scrollWidth: sw, overflow, wide: wide.map((w) => w.s), noAlt, unnamed, controls: ctrls.length, tabbable: tabbable.length };
})()`;
