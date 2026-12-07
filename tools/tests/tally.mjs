// P.AXIS 자가 시험 집계 도우미(Codex 검토 REV-build-4 F8, 2026-12-01).
//  · browserGate: 브라우저(크롬·엣지 또는 node 내장 WebSocket)가 있어야 도는 시험 묶음의 처리 — 있으면 실행, 없으면 「건너뜀 n」(통과로 세지 않음),
//    브라우저가 있어야 하는 실행(PAXIS_REQUIRE_BROWSER=1 — node tools/test.mjs --all이 영역마다 넣음)이면 미실행을 「실패 n」으로.
//  · tally: 실행기(tools/test.mjs)가 영역 결과(@@RESULT { pass, fail, skip })를 합칠 때 — 끝맺음 없이 끝난 영역(종료 코드만)은 실패 1.
export const requireBrowser = () => process.env.PAXIS_REQUIRE_BROWSER === '1';
export function browserGate({ have, n, label, require = requireBrowser() }) {
  if (have) return { run: true };
  if (require) return { run: false, fail: n, skip: 0, line: `✖ ${label} — 브라우저가 있어야 하는 실행(PAXIS_REQUIRE_BROWSER=1·--all)인데 크롬·엣지(또는 node 내장 WebSocket)가 없어 실행하지 못했습니다(${n}개 미실행 = 실패)` };
  return { run: false, fail: 0, skip: n, line: `⏭ ${label} — 크롬·엣지(또는 node 내장 WebSocket)가 없어 건너뜀(${n}) — 통과로 세지 않음` };
}
export function tally(results) {
  const rs = [].concat(results || []);
  return {
    pass: rs.reduce((n, r) => n + (Number(r.pass) || 0), 0),
    fail: rs.reduce((n, r) => n + (Number(r.fail) || 0) + (r.code && !r.fail ? 1 : 0), 0),
    skip: rs.reduce((n, r) => n + (Number(r.skip) || 0), 0),
  };
}
