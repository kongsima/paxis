#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「plan-docs」 — 기획 문서 도구(2026-12-04 설계안 2차 4장: 제안서·IA·와이어프레임·착수보고서).
// 실행: node tools/test.mjs plan-docs (단독: node tools/tests/plan-docs.test.mjs [--keep <폴더>])
// 시험359 만들기·검사 · 시험360 동기화 접수(번호·템플릿) · 시험361 대기열 종료 조건 · 시험365 내 Claude가 쓴 문서(doc-made). 가상 프로젝트만 씀(고객 자료 없음).
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawnSync as rawSpawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Y = createRequire(pathToFileURL(path.join(TOOLS, 'selftest.mjs')).href)('yaml');
function spawnSync(cmd, args, opts) {
  if (cmd === process.execPath && Array.isArray(args) && args[0] === path.join(TOOLS, 'paxis.mjs') && args[1] === 'new' && !args.includes('--no-git')) args = [...args, '--no-git'];
  return rawSpawn(cmd, args, { timeout: 120000, ...opts });
}
const keepIdx = process.argv.indexOf('--keep');
const tW = keepIdx > -1 ? path.resolve(process.argv[keepIdx + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-selftest-plan-docs-'));
fs.mkdirSync(tW, { recursive: true });
const env = { ...process.env, PAXIS_TEAM_DIR: path.join(tW, 'no-team'), PAXIS_TRANSCRIPTS: path.join(tW, 'no-tr') };
let pass = 0, failN = 0;
const Q = (cwd, ...a) => spawnSync(process.execPath, [path.join(TOOLS, 'paxis.mjs'), ...a], { cwd, encoding: 'utf8', env });
const o = (r) => `${r.stdout || ''}${r.stderr || ''}`;
const okT = (name, cond, detail = '') => { cond ? pass++ : failN++; console.log(`${cond ? '✔' : '✖'} ${name}${cond ? '' : `\n${String(detail).slice(-1500)}`}`); };
const mk = (id) => { const d = path.join(tW, 'projects', id); Q(tW, 'new', d, '--id', id, '--name', `시험 ${id}`, '--client', '가상'); return d; };
const planJson = (ids) => JSON.stringify({ scenes: [{ no: 1, title: '메인', screen: ids[0] }], screens: ids.map((id) => ({ id, name: `화면 ${id}`, purpose: '시험' })) });
const withPlan = (id) => { const d = mk(id); fs.mkdirSync(path.join(d, 'work'), { recursive: true }); fs.writeFileSync(path.join(d, 'work', 'plan.json'), planJson(['SCR-01', 'SCR-02', 'SCR-03'])); Q(d, 'version', 'cut', '--kind', 'stage_plan', '--files', 'work/plan.json'); Q(d, 'version', 'confirm', 'stage_plan-v1', '--by', 'PM'); return d; };
const put = (f, obj) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(obj)); return f; };
const iaC = (from, extra = {}) => ({ schema_version: 1, kind: 'ia', title: '정보 구조도', basis: { plan_version: from === 'plan' ? 'stage_plan-v1' : null, screens_from: from }, tree: [{ name: '메인', screen: 'SCR-01', children: [{ name: '소개', screen: 'SCR-02' }] }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개', parent: 'SCR-01' }], ...extra });
const wireC = (from, regions) => ({ schema_version: 1, kind: 'wire', title: '와이어프레임', basis: { plan_version: from === 'plan' ? 'stage_plan-v1' : null, screens_from: from }, screens: [{ id: 'SCR-01', name: '메인', regions }] });
const R3 = [{ no: 1, name: '머리', kind: 'header' }, { no: 2, name: '큰 그림', kind: 'hero' }, { no: 3, name: '바닥', kind: 'footer' }];

// 시험359 만들기·검사: 기획 버전 기준(세 파일·글꼴은 파일 안·스크립트 없음) · 목록에 없는 화면 번호·기준 기획 다름은 막고 폴더를 남기지 않음 · 추정 화면은 estimated로 허용
//  · 기획이 없으면 화면 목록 초안(screens-draft-v1)을 저장하고 다음 문서도 그 목록을 씀 · 영역 번호 겹침 거부 · 템플릿이 필요로 하는 칸이 비면 거부
{
  const d = withPlan('pd1');
  const ok = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c1.json'), iaC('plan')), '--by', '김기획');
  const dir1 = path.join(d, 'work', 'docs', 'ia-v1'); const html = fs.existsSync(path.join(dir1, 'ia.html')) ? fs.readFileSync(path.join(dir1, 'ia.html'), 'utf8') : '';
  const mf = fs.existsSync(path.join(dir1, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(dir1, 'manifest.json'), 'utf8')) : {};
  const bad = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c2.json'), iaC('plan', { basis: { plan_version: 'stage_plan-v9', screens_from: 'plan' }, tree: [{ name: '없는 화면', screen: 'SCR-77' }] })));
  const est = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c3.json'), iaC('plan', { tree: [{ name: '메인', screen: 'SCR-01', children: [{ name: '추정 메뉴', screen: 'SCR-09', estimated: true }] }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-09', name: '추정 메뉴', parent: 'SCR-01', estimated: true }] })));
  const dup = Q(d, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'c4.json'), wireC('plan', [{ no: 1, name: 'a', kind: 'header' }, { no: 1, name: 'b', kind: 'text' }])));
  const need = Q(d, 'doc', 'plan', 'make', '--kind', 'proposal', '--content', put(path.join(tW, 'c5.json'), { schema_version: 1, kind: 'proposal', title: '제안서', basis: { plan_version: 'stage_plan-v1', screens_from: 'plan' }, understanding: { text: '이해' }, goals: [{ title: '목표' }], direction: [], schedule: [{ phase: '기획' }] }));
  const n = (k) => fs.readdirSync(path.join(d, 'work', 'docs')).filter((x) => x.startsWith(`${k}-v`)).sort();
  // 기획 없는 프로젝트: 화면 목록 초안
  const e = mk('pd1b'); const sd = put(path.join(tW, 'draft.json'), { screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개' }] });
  const noPlan = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c6.json'), iaC('plan')));
  const dr = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c7.json'), iaC('draft')), '--screens-draft', sd);
  const dr2 = Q(e, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'c8.json'), wireC('draft', R3)));
  const em = fs.existsSync(path.join(e, 'work', 'docs', 'wire-v1', 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(e, 'work', 'docs', 'wire-v1', 'manifest.json'), 'utf8')) : {};
  okT('시험359 기획 문서 만들기: 기획 버전 기준 세 파일(글꼴 파일 안·스크립트 없음) · 없는 화면 번호·기준 기획 다름 거부(폴더 안 남김) · 추정 화면 허용 · 영역 번호 겹침·템플릿 필수 칸 빈 것 거부 · 기획이 없으면 화면 목록 초안을 저장해 다음 문서도 그 목록',
    ok.status === 0 && mf.id === 'doc_ia-v1' && mf.basis?.plan?.version === 'stage_plan-v1' && mf.template?.id === 'basic' && /data:font\/woff2;base64,/.test(html) && !/<script/i.test(html) && /SCR-02/.test(html) && /iatree/.test(html)
    && bad.status !== 0 && /SCR-77/.test(o(bad)) && /stage_plan-v9/.test(o(bad)) && est.status === 0 && n('ia').join(',') === 'ia-v1,ia-v2'
    && dup.status !== 0 && /영역 번호가 겹칩니다/.test(o(dup)) && need.status !== 0 && /direction/.test(o(need)) && !fs.existsSync(path.join(d, 'work', 'docs', 'proposal-v1'))
    && noPlan.status !== 0 && /화면 목록/.test(o(noPlan)) && dr.status === 0 && fs.existsSync(path.join(e, 'work', 'docs', 'screens-draft-v1.json')) && dr2.status === 0 && em.basis?.draft === 'work/docs/screens-draft-v1.json',
    [ok, bad, est, dup, need, noPlan, dr, dr2].map(o).join('\n---\n'));
}

// 시험360 동기화 접수: 문서 작업 요청 → 대기열(문서 번호·템플릿·버전·기준 기획 고정, 단계는 doc), 같은 종류 두 번째 요청은 다음 번호 · 없는 템플릿·바뀐 템플릿 버전은 보류 · 현황에 문서·템플릿 목록
let syncD = null;
{
  const d = withPlan('pd2'); syncD = d; const key = path.basename(d);
  fs.writeFileSync(path.join(tW, 'sync.yaml'), Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const items = {
    i1: { uuid: 'i1', kind: 'make-request', project: key, job: 'doc_ia', template: 'basic', template_version: '1.0.0', plan: 'stage_plan-v1', note: '메뉴는 3단계까지', createdAt: '2026-12-04T01:00:00Z' },
    i2: { uuid: 'i2', kind: 'make-request', project: key, job: 'doc_ia', template: 'basic', createdAt: '2026-12-04T01:01:00Z' },
    i3: { uuid: 'i3', kind: 'make-request', project: key, job: 'doc_wire', template: 'nope', createdAt: '2026-12-04T01:02:00Z' },
    i4: { uuid: 'i4', kind: 'make-request', project: key, job: 'doc_kickoff', template: 'basic', template_version: '0.9.0', createdAt: '2026-12-04T01:03:00Z' } };
  fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items }));
  const s = Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync.yaml'), '--pulled', pulled, '--work', path.join(tW, 'w1'));
  const rq = (k) => { const f = path.join(d, 'queue', `u_a~${k}.yaml`); return fs.existsSync(f) ? Y.parse(fs.readFileSync(f, 'utf8')) : {}; };
  const res = (k) => { try { return JSON.parse(fs.readFileSync(path.join(tW, 'w1', 'push', 'results', `u_a~${k}.json`), 'utf8')); } catch { return {}; } };
  const pj = (() => { try { return JSON.parse(fs.readFileSync(path.join(tW, 'w1', 'push', 'desk', `${key}.json`), 'utf8')); } catch { return {}; } })();
  const q1 = rq('i1'), q2 = rq('i2');
  okT('시험360 동기화 접수: 문서 요청 → 대기열(번호·템플릿·버전·기준 기획 고정, 단계 doc), 같은 종류 다음 요청은 다음 번호 · 없는 템플릿·바뀐 템플릿 버전은 보류 · 현황 work에 문서·템플릿 목록',
    s.status === 0 && q1.status === 'queued' && q1.stage === 'doc' && q1.doc?.kind === 'ia' && q1.doc?.no === 1 && q1.doc?.template === 'basic' && q1.doc?.template_version === '1.0.0' && q1.doc?.plan === 'stage_plan-v1' && /3단계/.test(q1.doc?.note || '') && /IA/.test(q1.label || '')
    && q2.doc?.no === 2 && rq('i3').status === 'held' && /nope/.test(res('i3').note || '') && rq('i4').status === 'held' && /1\.0\.0/.test(res('i4').note || '')
    && Array.isArray(pj.work?.doc_templates) && pj.work.doc_templates.some((t) => t.id === 'basic') && Array.isArray(pj.work?.docs),
    o(s) + JSON.stringify([q1, q2.doc, res('i3'), res('i4'), Object.keys(pj.work || {})]).slice(0, 1500));
}

// 시험361 대기열 종료: 문서 요청은 접수 때 매긴 번호로 --queue 만들기, 올린 자산 기록 전에는 끝내지 않음 · 다른 번호로 끝내기 거부 · 자산 기록 뒤 끝냄
{
  const d = syncD; const id = 'u_a~i1';
  const tk = Q(d, 'queue', 'take', id);
  const mk1 = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c9.json'), iaC('plan')), '--queue', id);
  const wrongKind = Q(d, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'c10.json'), wireC('plan', R3)), '--queue', id);
  const noAsset = Q(d, 'queue', 'done', id, '--version', 'doc_ia-v1');
  const wrongNo = Q(d, 'queue', 'done', id, '--version', 'doc_ia-v2');
  const as = Q(d, 'doc', 'plan', 'asset', 'doc_ia-v1', '--asset', '0123456789abcdef0123456789abcdef');
  const done = Q(d, 'queue', 'done', id, '--version', 'doc_ia-v1');
  const q = Y.parse(fs.readFileSync(path.join(d, 'queue', `${id}.yaml`), 'utf8'));
  okT('시험361 대기열 종료: 접수 번호로 만들기(--queue)·다른 종류 거부 · 자산 기록 전·다른 번호로는 끝내지 않음 · 자산 기록 뒤 done',
    tk.status === 0 && mk1.status === 0 && /doc_ia-v1/.test(o(mk1)) && wrongKind.status !== 0 && noAsset.status !== 0 && /올리지 않았습니다/.test(o(noAsset)) && wrongNo.status !== 0 && as.status === 0 && done.status === 0 && q.status === 'done' && q.version === 'doc_ia-v1',
    [tk, mk1, wrongKind, noAsset, wrongNo, as, done].map(o).join('\n---\n'));
}

// 시험362 Codex 검토 반영(2026-12-04): 대기열 요청은 접수 때 고정한 기준 기획만(--plan·초안 기준 거부, F1) · 다시 시도는 끝나지 않은 같은 종류 원래 요청의 번호를 이어받고 이미 만든 문서를 옮겨 끝냄(F2)
//  · 검사에 걸린 문서는 화면 목록 초안을 남기지 않음(F4) · IA 구조도↔화면 목록 불일치·없는 상위 화면, 와이어프레임 같은 화면 두 번 거부(F5)
{
  const d = syncD; const key = path.basename(d); const id2 = 'u_a~i2';
  const q2 = Y.parse(fs.readFileSync(path.join(d, 'queue', `${id2}.yaml`), 'utf8'));
  Q(d, 'queue', 'take', id2);
  const otherPlan = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c11.json'), iaC('plan')), '--queue', id2, '--plan', 'stage_plan-v9');
  const asDraft = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c12.json'), iaC('draft')), '--queue', id2, '--screens-draft', put(path.join(tW, 'd12.json'), { screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개' }] }));
  const made2 = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c13.json'), iaC('plan')), '--queue', id2);
  Q(d, 'queue', 'fail', id2, '--reason', '올리기 전에 멈춤');
  const pulled = path.join(tW, 'pulled'); const items = JSON.parse(fs.readFileSync(path.join(pulled, 'posts', 'u_a.json'), 'utf8')).items;
  items.i5 = { uuid: 'i5', kind: 'make-request', project: key, job: 'doc_ia', template: 'basic', retry_of: id2, createdAt: '2026-12-04T02:00:00Z' };
  items.i6 = { uuid: 'i6', kind: 'make-request', project: key, job: 'doc_ia', template: 'basic', retry_of: 'u_a~i3', createdAt: '2026-12-04T02:01:00Z' };
  fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items }));
  const s2 = Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync.yaml'), '--pulled', pulled, '--work', path.join(tW, 'w2'));
  const rq = (k) => { const f = path.join(d, 'queue', `u_a~${k}.yaml`); return fs.existsSync(f) ? Y.parse(fs.readFileSync(f, 'utf8')) : {}; };
  const q5 = rq('i5'), q6 = rq('i6');
  Q(d, 'queue', 'take', 'u_a~i5');
  const adopt = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c14.json'), iaC('plan')), '--queue', 'u_a~i5');
  Q(d, 'doc', 'plan', 'asset', 'doc_ia-v2', '--asset', 'abcdef0123456789abcdef0123456789');
  const done5 = Q(d, 'queue', 'done', 'u_a~i5', '--version', 'doc_ia-v2');
  const mf2 = JSON.parse(fs.readFileSync(path.join(d, 'work', 'docs', 'ia-v2', 'manifest.json'), 'utf8'));
  // F4·F5
  const e = mk('pd4');
  const badDraft = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c15.json'), iaC('draft', { screens: [{ id: 'SCR-01', name: '메인' }] })), '--screens-draft', put(path.join(tW, 'd15.json'), { screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개' }] }));
  const p = withPlan('pd5');
  const badParent = Q(p, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c16.json'), iaC('plan', { screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개', parent: 'SCR-03' }] })));
  const dupScr = Q(p, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'c17.json'), { ...wireC('plan', R3), screens: [{ id: 'SCR-01', name: '메인', regions: R3 }, { id: 'SCR-01', name: '메인 다시', regions: R3 }] }));
  okT('시험362 Codex 검토 반영: 접수 때 기준 기획 고정(--plan·초안 기준 거부) · 다시 시도는 원래 번호를 이어받아 만든 문서를 옮겨 끝냄(다른 종류는 새 번호) · 검사에 걸리면 초안 안 남김 · IA 불일치·없는 상위 화면·와이어 같은 화면 두 번 거부',
    q2.doc?.plan === 'stage_plan-v1' && otherPlan.status !== 0 && /stage_plan-v1 기준/.test(o(otherPlan)) && asDraft.status !== 0 && made2.status === 0
    && s2.status === 0 && q5.doc?.no === 2 && q5.doc?.retry_from === id2 && q5.doc?.plan === 'stage_plan-v1' && q6.doc?.no === 3 && !q6.doc?.retry_from
    && adopt.status === 0 && /이미 만들어져/.test(o(adopt)) && done5.status === 0 && mf2.queue === 'u_a~i5' && mf2.retry_from === id2
    && badDraft.status !== 0 && /구조도의 SCR-02/.test(o(badDraft)) && !fs.existsSync(path.join(e, 'work', 'docs', 'screens-draft-v1.json'))
    && badParent.status !== 0 && /parent\(SCR-03\)/.test(o(badParent)) && dupScr.status !== 0 && /같은 화면\(SCR-01\)/.test(o(dupScr)),
    [otherPlan, asDraft, made2, s2, adopt, done5, badDraft, badParent, dupScr].map(o).join('\n---\n') + JSON.stringify([q2.doc, q5.doc, q6.doc]));
}

// 시험363 Codex 반영 검토(2026-12-04 2차): 진행 중인 원 요청의 다시 시도는 보류(F1) · 같은 원 요청 두 번째 다시 시도는 새 번호 없이 보류(F2)
//  · 만들기 전에 실패한 다시 시도를 또 다시 시도해도 원 요청 연쇄로 문서를 이어받음(F3) · 예전 요청(기준 null)은 이어받아도 null(F4) · 문서 확정 실패 때 초안을 남기지 않음(F6)
{
  const d = withPlan('pd6'); const key = path.basename(d);
  fs.writeFileSync(path.join(tW, 'sync6.yaml'), Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled6'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const items = {}; let wn = 0; const t = (m) => `2026-12-04T03:${String(m).padStart(2, '0')}:00Z`;
  const sync = (add) => { Object.assign(items, add); fs.writeFileSync(path.join(pulled, 'posts', 'u_b.json'), JSON.stringify({ items })); return Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync6.yaml'), '--pulled', pulled, '--work', path.join(tW, `w6-${++wn}`)); };
  const rq = (k) => { const f = path.join(d, 'queue', `u_b~${k}.yaml`); return fs.existsSync(f) ? Y.parse(fs.readFileSync(f, 'utf8')) : {}; };
  const req = (uuid, m, extra = {}) => ({ [uuid]: { uuid, kind: 'make-request', project: key, job: 'doc_ia', template: 'basic', createdAt: t(m), ...extra } });
  sync(req('a1', 1)); Q(d, 'queue', 'take', 'u_b~a1');
  sync(req('a2', 2, { retry_of: 'u_b~a1' })); const q2 = rq('a2');
  Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c20.json'), iaC('plan')), '--queue', 'u_b~a1'); Q(d, 'queue', 'fail', 'u_b~a1', '--reason', '올리기 전 멈춤');
  sync({ ...req('a3', 3, { retry_of: 'u_b~a1' }), ...req('a4', 4, { retry_of: 'u_b~a1' }) }); const q3 = rq('a3'), q4 = rq('a4');
  Q(d, 'queue', 'take', 'u_b~a3'); Q(d, 'queue', 'fail', 'u_b~a3', '--reason', '만들기 전 멈춤');
  sync(req('a5', 5, { retry_of: 'u_b~a3' })); const q5 = rq('a5');
  Q(d, 'queue', 'take', 'u_b~a5');
  const adopt = Q(d, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c21.json'), iaC('plan')), '--queue', 'u_b~a5');
  const mf = JSON.parse(fs.readFileSync(path.join(d, 'work', 'docs', 'ia-v1', 'manifest.json'), 'utf8'));
  // F4: 예전 요청(기준 기획 null)
  fs.writeFileSync(path.join(d, 'queue', 'u_b~l1.yaml'), Y.stringify({ id: 'u_b~l1', job: 'doc_wire', stage: 'doc', status: 'failed', doc: { kind: 'wire', no: 1, template: 'basic', template_version: '1.0.0', note: '', plan: null }, at: t(6) }));
  sync({ l6: { uuid: 'l6', kind: 'make-request', project: key, job: 'doc_wire', template: 'basic', retry_of: 'u_b~l1', createdAt: t(7) } }); const q6 = rq('l6');
  // F6: 문서 폴더 확정 실패(같은 이름 폴더가 생김) → 초안 안 남김
  const e = mk('pd7'); fs.mkdirSync(path.join(e, 'work', 'docs', 'ia-v1'), { recursive: true });
  const race = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c22.json'), iaC('draft')), '--screens-draft', put(path.join(tW, 'd22.json'), { screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개' }] }));
  const leftovers = fs.readdirSync(path.join(e, 'work', 'docs'));
  okT('시험363 Codex 반영 검토 2차: 진행 중 원 요청의 다시 시도 보류 · 같은 원 요청 두 번째 다시 시도는 번호 없이 보류 · 만들기 전 실패한 다시 시도를 또 다시 시도해도 연쇄로 이어받음 · 예전 요청 기준 null 유지 · 확정 실패 때 초안 안 남김',
    q2.status === 'held' && /끝나지 않았습니다/.test(q2.reason || '') && q3.status === 'queued' && q3.doc?.no === 1 && q3.doc?.retry_from === 'u_b~a1'
    && q4.status === 'held' && /이미 다시 시도/.test(q4.reason || '') && q4.doc?.no == null
    && q5.doc?.no === 1 && q5.doc?.retry_from === 'u_b~a3' && adopt.status === 0 && /이미 만들어져/.test(o(adopt)) && mf.queue === 'u_b~a5' && mf.retry_from === 'u_b~a1'
    && q6.doc?.no === 1 && q6.doc?.retry_from === 'u_b~l1' && q6.doc?.plan === null
    && race.status !== 0 && !leftovers.some((x) => x.startsWith('screens-draft') || x.includes('.tmp-')),
    [adopt, race].map(o).join('\n---\n') + JSON.stringify([q2.status, q2.reason, q3.doc, q4.status, q4.reason, q4.doc, q5.doc, q6.doc, leftovers]));
}

// 시험364 과정 문서·발표 보고서(2026-12-04 「산출물·과정을 보고서로」): 만든 HTML을 사본·번호로 기록 · 같은 내용은 새 번호 없음 · 대상별 번호 따로 · 자산 기록 전후 · 기록 뒤 바뀐 HTML은 자산 기록 거부 · 현황(work.reports)에 실림
{
  const d = mk('rp1'); const h = path.join(tW, 'rp', 'process-internal.html'); fs.mkdirSync(path.dirname(h), { recursive: true }); fs.writeFileSync(h, '<html><head><title>과정 문서 — 시험</title></head><body>내부</body></html>');
  const c = path.join(tW, 'rp', 'process-client.html'); fs.writeFileSync(c, '<html><head><title>과정 문서 — 고객</title></head><body>고객</body></html>');
  const a1 = Q(d, 'doc', 'report', 'add', '--file', h, '--kind', 'process', '--queue', 'u_x~p1');
  const a2 = Q(d, 'doc', 'report', 'add', '--file', h, '--kind', 'process');
  const a3 = Q(d, 'doc', 'report', 'add', '--file', c, '--kind', 'process', '--audience', 'client');
  const bad = Q(d, 'doc', 'report', 'add', '--file', h, '--kind', 'memo');
  const asOk = Q(d, 'doc', 'report', 'asset', 'rpt_process-internal-v1', '--asset', '0123456789abcdef0123456789abcdef');
  fs.appendFileSync(path.join(d, 'work', 'reports', 'process-client-v1', 'report.html'), '손으로 고침');
  const asBad = Q(d, 'doc', 'report', 'asset', 'rpt_process-client-v1', '--asset', '0123456789abcdef0123456789abcdef');
  const ls = JSON.parse(Q(d, 'doc', 'report', 'list', '--json').stdout || '[]');
  const shared = fs.readFileSync(path.join(TOOLS, 'lib', 'shared.mjs'), 'utf8');
  okT('시험364 과정 문서·발표 보고서: 사본·번호 기록 · 같은 내용 새 번호 없음 · 대상별 번호 · 없는 종류 거부 · 자산 기록 · 바뀐 HTML 자산 기록 거부 · 현황에 work.reports',
    a1.status === 0 && /rpt_process-internal-v1/.test(o(a1)) && /이미 rpt_process-internal-v1/.test(o(a2)) && /rpt_process-client-v1/.test(o(a3)) && bad.status !== 0
    && asOk.status === 0 && asBad.status !== 0 && /바뀌었습니다/.test(o(asBad))
    && ls.length === 2 && ls.find((x) => x.id === 'rpt_process-internal-v1')?.asset === '0123456789abcdef0123456789abcdef' && ls.find((x) => x.id === 'rpt_process-internal-v1')?.queue === 'u_x~p1' && ls.find((x) => x.id === 'rpt_process-internal-v1')?.title === '과정 문서 — 시험'
    && /reports: reportsForDesk\(dir\)/.test(shared),
    [a1, a2, a3, bad, asOk, asBad].map(o).join('\n---\n') + JSON.stringify(ls));
}

// 시험365 내 Claude가 쓴 기획 문서(2026-12-07 docs/paxis-plan-docs-mine.md): 글 doc-made → 받기 전엔 기록 중·받을 목록(made_to_fetch)
//  · 받은 뒤 doc plan make와 같은 검사·번호·그리기(manifest origin = 글) → 올릴 목록(doc_uploads) · 자산 기록 뒤 「1차로 남겼습니다」, 같은 글로 두 번 만들지 않음
//  · 목록에 없는 화면 번호는 보류(문서 없음) · 지문이 다른 내용은 보류
{
  const d = withPlan('pd65'); const key = path.basename(d); const cfg = path.join(tW, 'sync6.yaml');
  fs.writeFileSync(cfg, Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled6'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const ko = { schema_version: 1, kind: 'kickoff', title: '착수보고서', basis: { plan_version: 'stage_plan-v1', screens_from: 'plan' }, overview: { text: '사업 개요', items: [{ name: '기간', value: '협의' }] }, goals: ['목표 하나'], scope: { in: ['메인 개편'], out: [] },
    team: [{ role: 'PM', duty: '일정' }], schedule: [{ phase: '기획', period: '협의', output: '기획 문서' }], deliverables: [{ name: '화면', stage: '개발', form: 'HTML' }], comms: [{ what: '주간 보고', how: '메일', when: '매주' }], risks: [{ risk: '자료 늦음', plan: '가정으로 진행' }] };
  const iaBad = iaC('plan', { tree: [{ name: '없는 화면', screen: 'SCR-77' }], screens: [{ id: 'SCR-77', name: '없는 화면' }] });
  const txt = (c) => JSON.stringify(c); const sha = (t0) => crypto.createHash('sha256').update(Buffer.from(t0)).digest('hex');
  const items = {
    d1: { uuid: 'd1', kind: 'doc-made', project: key, doc: 'kickoff', template: 'basic', template_version: '1.0.0', plan: 'stage_plan-v1', asset: 'assetKO0001', sha256: sha(txt(ko)), createdAt: '2026-12-07T01:00:00Z' },
    d2: { uuid: 'd2', kind: 'doc-made', project: key, doc: 'ia', template: 'basic', plan: 'stage_plan-v1', asset: 'assetIA0002', sha256: sha(txt(iaBad)), createdAt: '2026-12-07T01:01:00Z' },
    d3: { uuid: 'd3', kind: 'doc-made', project: key, doc: 'kickoff', template: 'basic', plan: 'stage_plan-v1', asset: 'assetKO0003', sha256: sha('다른 내용'), createdAt: '2026-12-07T01:02:00Z' } };
  fs.writeFileSync(path.join(pulled, 'posts', 'u_b.json'), JSON.stringify({ items }));
  const run = (w) => Q(tW, 'desk', 'sync', '--config', cfg, '--pulled', pulled, '--work', path.join(tW, w));
  const res = (w, k) => { try { return JSON.parse(fs.readFileSync(path.join(tW, w, 'push', 'results', `u_b~${k}.json`), 'utf8')); } catch { return {}; } };
  const wr = (w) => { try { return JSON.parse(fs.readFileSync(path.join(tW, w, '_writes.json'), 'utf8')); } catch { return {}; } };
  const s1 = run('w6a'); const w1 = wr('w6a');
  // 받기(동기화 실행자가 Artifact read로 받아 save_to에 두는 것과 같게) — 세 번째는 글의 지문과 다른 내용
  for (const m of w1.made_to_fetch || []) fs.mkdirSync(path.dirname(m.save_to), { recursive: true }), fs.writeFileSync(m.save_to, m.asset_id === 'assetIA0002' ? txt(iaBad) : txt(ko));
  const s2 = run('w6b'); const w2 = wr('w6b'); const mf = (() => { try { return JSON.parse(fs.readFileSync(path.join(d, 'work', 'docs', 'kickoff-v1', 'manifest.json'), 'utf8')); } catch { return {}; } })();
  const as = Q(d, 'doc', 'plan', 'asset', 'doc_kickoff-v1', '--asset', '0123456789abcdef0123456789abcdef');
  const s3 = run('w6c'); const w3 = wr('w6c');
  okT('시험365 내 Claude가 쓴 기획 문서(doc-made): 받기 전 기록 중·받을 목록 · 받은 뒤 같은 검사·번호·그리기(origin)·올릴 목록 · 자산 기록 뒤 남김(다시 만들지 않음) · 없는 화면 번호·다른 지문은 보류',
    s1.status === 0 && (w1.made_to_fetch || []).length === 3 && res('w6a', 'd1').status === 'received' && /기록 중/.test(res('w6a', 'd1').note || '')
    && s2.status === 0 && mf.id === 'doc_kickoff-v1' && mf.origin === 'u_b~d1' && fs.existsSync(path.join(d, 'work', 'docs', 'kickoff-v1', 'kickoff.html'))
    && (w2.doc_uploads || []).length === 1 && w2.doc_uploads[0].upload_as === 'kickoff-v1.html.txt' && /doc plan asset doc_kickoff-v1/.test(w2.doc_uploads[0].then) && res('w6b', 'd1').status === 'received'
    && res('w6b', 'd2').status === 'held' && /SCR-77/.test(res('w6b', 'd2').note || '') && !fs.existsSync(path.join(d, 'work', 'docs', 'ia-v1'))
    && res('w6b', 'd3').status === 'held' && /지문/.test(res('w6b', 'd3').note || '')
    && as.status === 0 && s3.status === 0 && res('w6c', 'd1').status === 'recorded' && /착수보고서 1차로 남겼습니다/.test(res('w6c', 'd1').note || '') && !(w3.doc_uploads || []).length && !fs.existsSync(path.join(d, 'work', 'docs', 'kickoff-v2')),
    [s1, s2, as, s3].map(o).join('\n---\n') + JSON.stringify([w1.made_to_fetch, res('w6b', 'd1'), res('w6b', 'd2'), res('w6b', 'd3'), res('w6c', 'd1'), w2.doc_uploads]).slice(0, 2500) + JSON.stringify({ st: [s1.status, s2.status, as.status, s3.status], mf: [mf.id, mf.origin], up3: w3.doc_uploads, r1: res('w6a', 'd1'), n1: (w1.made_to_fetch || []).length, html: fs.existsSync(path.join(d, 'work', 'docs', 'kickoff-v1', 'kickoff.html')), ia: fs.existsSync(path.join(d, 'work', 'docs', 'ia-v1')), k2: fs.existsSync(path.join(d, 'work', 'docs', 'kickoff-v2')) }));
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 plan-docs, 폴더: ${tW})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'plan-docs', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(tW, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
