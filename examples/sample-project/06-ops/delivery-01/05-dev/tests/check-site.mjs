// 05-dev/site 간단한 자동 검사 (개발 리드 결정 INS-011). 사용: node 05-dev/tests/check-site.mjs
import fs from 'node:fs'; import crypto from 'node:crypto';
const html = fs.readFileSync('05-dev/site/index.html', 'utf8');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
check('html lang="ko"', /<html lang="ko">/.test(html));
check('viewport meta', /<meta name="viewport" content="width=device-width, initial-scale=1">/.test(html));
const cards = html.split('<li class="product-card">').slice(1);
check('제품 카드 6개 (REQ-002)', cards.length === 6, `${cards.length}개`);
cards.forEach((c, i) => {
  check(`카드 ${i + 1}: 사진 영역 + 대체 텍스트`, /class="product-card__photo" role="img" aria-label="[^"]+"/.test(c));
  check(`카드 ${i + 1}: 제품 이름(h3)`, /<h3 class="product-card__name">/.test(c));
  check(`카드 ${i + 1}: 가격 칸`, /class="product-card__price"/.test(c));
  check(`카드 ${i + 1}: 알레르기 정보 목록`, /알레르기 정보<\/h4>\s*<ul class="allergy-tags">/.test(c));
});
const mq = [...html.matchAll(/@media \(([a-z-]+):/g)].map((m) => m[1]);
check('미디어 쿼리가 모두 min-width (모바일 우선, REQ-006)', mq.length > 0 && mq.every((m) => m === 'min-width'), mq.join(','));
const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
check('style 안 색 값 직접 사용 없음(토큰 변수만)', !/#[0-9a-fA-F]{3,8}\b|rgb\(/.test(style));
check('tokens.css가 03-design/tokens.css와 같음', sha('05-dev/site/tokens.css') === sha('03-design/tokens.css'));
const placeholders = (html.match(/원고 대기/g) || []).length;
check('실제 제품 원고 반영(자리 표시 없음)', placeholders === 0, `자리 표시 ${placeholders}곳 — Q-004 원고·Q-002 사진 대기`);
const lines = results.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
const fails = results.filter((r) => !r.ok).length;
lines.push('', `합계: ${results.length}개 중 통과 ${results.length - fails} · 실패 ${fails}`);
console.log(lines.join('\n'));
fs.writeFileSync('05-dev/evidence/auto-check.txt', `# 자동 검사 결과 — node 05-dev/tests/check-site.mjs (${new Date().toISOString()})\n` + lines.join('\n') + '\n');
