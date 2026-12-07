// 전체 시험(--all --final) 기록과 확인 — 2026-12-01 담당자 지시 「전체 시험은 맨 마지막 한 번만 … 규칙을 메모리가 아니라 체계로」.
//  · tools/test.mjs: --all은 --final이 있을 때만 돎, --final은 커밋 안 된 변경·다른 시험 실행이 있으면 시작하지 않음, 끝나면 이 기록에 남김
//  · paxis release ready|check|export: 지금 HEAD의 통과 기록이 있는지 확인(main 합치기·게시 직전)
//  기록 위치 = git 공용 폴더(git rev-parse --git-common-dir)의 paxis-final-tests.json — 커밋되지 않고, 같은 저장소의 모든 작업 폴더(worktree)가 같이 봄
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const git = (dir, ...a) => { const r = spawnSync('git', a, { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, timeout: 30e3 }); return { ok: r.status === 0, out: String(r.stdout || '').trim() }; };
export const headOf = (dir) => git(dir, 'rev-parse', 'HEAD').out || null;
export const dirtyOf = (dir) => { const r = git(dir, 'status', '--porcelain'); return r.ok ? r.out.split('\n').filter(Boolean) : null; };
export function finalRecordPath(dir) {
  const r = git(dir, 'rev-parse', '--git-common-dir'); if (!r.ok || !r.out) return null;
  return path.join(path.resolve(dir, r.out), 'paxis-final-tests.json');
}
export function readFinal(dir) { const f = finalRecordPath(dir); if (!f) return []; try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(j) ? j : []; } catch { return []; } }
export function writeFinal(dir, rec) {
  const f = finalRecordPath(dir); if (!f) return null;
  const all = [rec, ...readFinal(dir).filter((x) => x && !(x.head === rec.head && x.at === rec.at))].slice(0, 50);
  fs.writeFileSync(f, JSON.stringify(all, null, 2)); return f;
}
// 바뀐 파일 → 돌릴 영역(실행기의 영향 지도·함수 단위 영향과 같은 계산 — node tools/test.mjs --why --files). 전체면 null
export function areasFor(lib, files) {
  if (!files.length) return [];
  const r = spawnSync(process.execPath, [path.join(lib, 'tools', 'test.mjs'), '--why', '--files', files.join(',')], { cwd: lib, encoding: 'utf8', timeout: 120e3 });
  const head = String(r.stdout || '').split('\n')[0] || ''; const m = head.match(/— (.*) \((\d+)\/(\d+)개 영역\)/); if (!m) return null;
  if (m[2] === m[3]) return null; return m[1] === '없음' ? [] : m[1].split(', ').map((x) => x.trim()).filter(Boolean);
}
// 지금 HEAD가 main 합치기·게시해도 되는가 — { ok, rec, why }
//  ① 지금 커밋의 전체 시험(--all --final) 통과 기록, 또는
//  ② 조상 커밋의 전체 시험 기록 + 그 뒤 바뀐 파일의 영역과 그때 실패한 영역이 지금 커밋에서 다시 통과(실패하면 그 시험만 고치고 고친 영역만 다시 — 담당자 지시)
//  어느 경우든 커밋하지 않은 변경이 없어야 함
export function finalStatus(dir, { lib = dir } = {}) {
  const head = headOf(dir); if (!head) return { ok: false, rec: null, why: 'git 저장소가 아니어서 전체 시험 기록을 확인하지 못했습니다' };
  const dirty = dirtyOf(dir) || []; const all = readFinal(dir);
  const finals = all.filter((x) => x && x.kind !== 'areas'); const here = finals.filter((x) => x.head === head); const pass = here.find((x) => x.ok);
  if (dirty.length) return { ok: false, rec: pass || null, head, why: `커밋하지 않은 변경 ${dirty.length}개가 있습니다 — 커밋한 뒤 확인합니다(기록은 커밋에 묶임)` };
  if (pass) return { ok: true, rec: pass, head, why: `지금 커밋(${head.slice(0, 7)})의 전체 시험 통과 기록 — ${pass.at} · 통과 ${pass.pass} · 실패 0` };
  const base = finals.find((x) => x.head && x.head !== head && git(dir, 'merge-base', '--is-ancestor', x.head, head).ok);
  if (!base) return { ok: false, rec: here[0] || null, head, why: here.length ? `지금 커밋(${head.slice(0, 7)})의 전체 시험이 실패로 남아 있습니다(${here[0].at} — 실패 ${here[0].fail}) — 그 시험만 --only로 고치고 고친 영역만 다시 돌립니다` : `지금 커밋(${head.slice(0, 7)})과 그 앞 커밋에 전체 시험 기록이 없습니다 — 더 고칠 것과 남은 결정이 없을 때 node tools/test.mjs --all --final을 한 번 돌립니다` };
  const changed = git(dir, 'diff', '--name-only', base.head, head).out.split('\n').filter(Boolean);
  const touched = areasFor(path.resolve(lib), changed);
  if (touched === null) return { ok: false, rec: base, head, why: `전체 시험(${base.head.slice(0, 7)}) 뒤 바뀐 파일 ${changed.length}개가 전체 영역에 닿습니다 — 전체 시험을 다시 돌려야 합니다` };
  const need = [...new Set([...touched, ...[].concat(base.failed || [])])].sort();
  const passedHere = new Set(all.filter((x) => x && x.kind === 'areas' && x.head === head && !x.dirty).flatMap((x) => [].concat(x.areas || []).filter((a) => a && !a.fail && !a.code).map((a) => a.area)));
  const left = need.filter((a) => !passedHere.has(a));
  if (left.length) return { ok: false, rec: base, head, why: `전체 시험(${base.head.slice(0, 7)}) 뒤 바뀐 곳·그때 실패한 곳의 영역 중 지금 커밋에서 다시 통과하지 않은 것: ${left.join(', ')} — node tools/test.mjs ${left.join(' ')}` };
  return { ok: true, rec: base, head, why: `전체 시험(${base.head.slice(0, 7)}, ${base.at}) + 그 뒤 바뀐 곳·실패한 곳의 영역 ${need.length ? need.join(', ') : '없음'}이 지금 커밋에서 다시 통과` };
}
// 살아 있는 다른 시험 실행(실행 폴더의 .owner 주인 프로세스가 살아 있음) — tools/test.mjs가 만든 paxis-test-run-*
export function liveRuns(exceptPid = process.pid) {
  const out = [];
  for (const d of fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith('paxis-test-run-'))) {
    const p = path.join(os.tmpdir(), d); let pid = 0; let meta = {};
    try { const t = fs.readFileSync(path.join(p, '.owner'), 'utf8'); pid = Number(t.split('\n')[0]); try { meta = JSON.parse(t.split('\n').slice(1).join('\n') || '{}'); } catch { meta = {}; } } catch { continue; }
    if (!pid || pid === exceptPid) continue;
    try { process.kill(pid, 0); } catch (e) { if (e.code !== 'EPERM') continue; }
    out.push({ pid, dir: p, ...meta });
  }
  return out;
}
