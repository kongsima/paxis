// P.AXIS 읽는 보고서(완료 보고서 등) 그리기 — templates/doc/doc.html에 절을 채운다.
// 발표(ptdeck)와 같은 플립 레드 토큰·글꼴·회사 표기, 정보 밀도는 보고서용(목차·표·본문 폭 제한). 사실은 호출 쪽이 기록에서만 넘긴다.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { esc, findChrome, headless } from './ptdeck.mjs';
import { renderDoc } from './lib/docrender.mjs';
export { renderDoc };
import { assertOutlineSafe } from './lib/outline-guard.mjs';

export function writeDoc(lib, outDir, doc) {
  const tplDir = path.join(lib, 'templates', 'doc');
  const tpl = fs.readFileSync(path.join(tplDir, 'doc.html'), 'utf8');
  const tokens = fs.readFileSync(path.join(lib, 'templates', 'pt', 'pt-tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<\//g, '');
  const r = renderDoc(doc);
  const html = tpl.replace('/*__PT_TOKENS__*/', () => tokens).replace('<!--__TITLE__-->', () => esc(doc.title.replace(/\n/g, ' ')))
    .replace('<!--__COVER__-->', () => r.cover).replace('<!--__TOC__-->', () => r.toc).replace('<!--__BODY__-->', () => r.body).replace('<!--__FOOT__-->', () => r.foot);
  assertOutlineSafe(html, '문서'); // K-06
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(lib, 'templates', 'pt', 'assets', 'pretendard.woff2'), path.join(outDir, 'assets', 'pretendard.woff2'));
  for (const im of doc.images || []) { fs.mkdirSync(path.dirname(path.join(outDir, im.to)), { recursive: true }); fs.copyFileSync(im.from, path.join(outDir, im.to)); }
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  return { file: path.join(outDir, 'index.html'), sections: r.count };
}
// 정적 PDF(A4 세로) — 모션은 인쇄에서 끝난 모습으로
export function exportDocPdf(outDir) {
  const bin = findChrome(); if (!bin) throw new Error('크롬(또는 엣지)을 찾지 못했습니다 — CHROME_PATH 환경 변수에 실행 파일 경로를 적으세요.');
  const f = path.join(outDir, `${path.basename(outDir)}.pdf`); try { fs.rmSync(f, { force: true }); } catch { /* 없음 */ }
  headless(bin, [`--print-to-pdf=${f}`, '--no-pdf-header-footer', pathToFileURL(path.join(outDir, 'index.html')).href]);
  if (!fs.existsSync(f) || fs.statSync(f).size < 1000) throw new Error('PDF를 만들지 못했습니다(크롬 헤드리스 인쇄 실패).');
  return f;
}
