// 평가 세트 캡처: node shots.mjs <시안 폴더> — SCR-01·SCR-03을 PC 1440·휴대폰 390 전체 페이지로(글꼴 로딩 뒤) <폴더>/shots/에
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const B0 = await import(pathToFileURL(path.join(LIB, 'tools', 'browser.mjs')).href);
const dir = path.resolve(process.argv[2] || '.'); const out = path.join(dir, 'shots'); fs.mkdirSync(out, { recursive: true });
const B = await B0.openBrowser(); const pg = await B.newPage(); const made = [];
for (const s of ['SCR-01', 'SCR-03']) {
  const f = path.join(dir, `${s}.html`); if (!fs.existsSync(f)) { console.log(`△ ${s}.html 없음 — 건너뜀`); continue; }
  for (const W of [1440, 390]) {
    await pg.load(pathToFileURL(f).href, { width: W, height: 900, mobile: W < 600 }); await pg.evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
    const shot = await pg.screenshot({ full: true, width: W }); const to = path.join(out, `${s}-${W}.png`); fs.writeFileSync(to, shot.png); made.push(path.basename(to));
  }
}
await B.close(); console.log(`✔ 캡처 ${made.length}장 → ${out}`);
