#!/usr/bin/env node
// P.AXIS 자가 시험 영역 「plan-docs」 — 기획 문서 도구(2026-12-04 설계안 2차 4장: 제안서·IA·와이어프레임·착수보고서).
// 실행: node tools/test.mjs plan-docs (단독: node tools/tests/plan-docs.test.mjs [--keep <폴더>])
// 시험359 만들기·검사 · 시험360 동기화 접수(번호·템플릿) · 시험361 대기열 종료 조건 · 시험365 내 Claude가 쓴 문서(doc-made) · 시험366~368 기획 보강(사용자 흐름 검사·검토 기준 세 곳·와이어 이동처) · 시험378 밖에서 가져온 기획 문서(doc-ext). 가상 프로젝트만 씀(고객 자료 없음).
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
// 시험365b 팀원 탭이 바로 그려 올린 문서(2026-12-08 「팀원이 각자 직접 만들면 바로 게시」): 글의 번호(no)를 그대로 씀
//  · 같은 번호가 먼저 있으면 다음 번호로 그리고 결과에 알림 · 기록은 PC가 그린 것을 올림(Codex REV-20261208-164250 F1·F4)
// 시험365c 그리기 묶음(docDrawBundle): 브라우저와 같은 빈 환경(vm)에서 PC(renderPlanDoc)와 같은 HTML · 틀린 내용은 검사에서 잡음
{
  const d = withPlan('pd65b'); const key = path.basename(d); const cfg = path.join(tW, 'sync6b.yaml');
  fs.writeFileSync(cfg, Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled6b'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const ko = { schema_version: 1, kind: 'kickoff', title: '착수보고서', basis: { plan_version: 'stage_plan-v1', screens_from: 'plan' }, overview: { text: '사업 개요', items: [{ name: '기간', value: '협의' }] }, goals: ['목표 하나'], scope: { in: ['메인 개편'], out: [] },
    team: [{ role: 'PM', duty: '일정' }], schedule: [{ phase: '기획', period: '협의', output: '기획 문서' }], deliverables: [{ name: '화면', stage: '개발', form: 'HTML' }], comms: [{ what: '주간 보고', how: '메일', when: '매주' }], risks: [{ risk: '자료 늦음', plan: '가정으로 진행' }] };
  const t0 = JSON.stringify(ko); const sh = crypto.createHash('sha256').update(Buffer.from(t0)).digest('hex'); const H1 = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', H2 = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const base = { kind: 'doc-made', project: key, doc: 'kickoff', template: 'basic', template_version: '1.0.0', plan: 'stage_plan-v1', sha256: sh };
  const items = { e1: { ...base, uuid: 'e1', asset: 'assetKO1001', no: 3, html: H1, createdAt: '2026-12-08T01:00:00Z' }, e2: { ...base, uuid: 'e2', asset: 'assetKO1002', no: 3, html: H2, createdAt: '2026-12-08T01:00:30Z' } };
  fs.writeFileSync(path.join(pulled, 'posts', 'u_c.json'), JSON.stringify({ items }));
  const run = (w) => Q(tW, 'desk', 'sync', '--config', cfg, '--pulled', pulled, '--work', path.join(tW, w));
  const res = (w, k) => { try { return JSON.parse(fs.readFileSync(path.join(tW, w, 'push', 'results', `u_c~${k}.json`), 'utf8')); } catch { return {}; } };
  const wr = (w) => { try { return JSON.parse(fs.readFileSync(path.join(tW, w, '_writes.json'), 'utf8')); } catch { return {}; } };
  const s1 = run('w6d'); const w1 = wr('w6d'); for (const m of w1.made_to_fetch || []) fs.mkdirSync(path.dirname(m.save_to), { recursive: true }), fs.writeFileSync(m.save_to, t0);
  const s2 = run('w6e'); const w2 = wr('w6e'); const mfOf = (n) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'work', 'docs', `kickoff-v${n}`, 'manifest.json'), 'utf8')); } catch { return {}; } };
  const m3 = mfOf(3), m4 = mfOf(4); const ups = w2.doc_uploads || [];
  okT('시험365b 탭이 그려 올린 문서: 글 번호 그대로(3차) · 같은 번호가 먼저 있으면 4차로 그리고 알림 · 기록은 둘 다 PC가 그린 것을 올림(탭 HTML을 확정하지 않음)',
    s1.status === 0 && s2.status === 0 && m3.origin === 'u_c~e1' && !m3.asset && res('w6e', 'e1').status === 'received' && m4.origin === 'u_c~e2' && !m4.asset
    && ups.map((u) => u.upload_as).sort().join() === 'kickoff-v3.html.txt,kickoff-v4.html.txt' && /3차\)가 먼저 있어 4차로/.test(res('w6e', 'e2').note || '') && !fs.existsSync(path.join(d, 'work', 'docs', 'kickoff-v1')),
    [s1, s2].map(o).join('\n---\n') + JSON.stringify({ m3: [m3.id, m3.origin, m3.asset], m4: [m4.id, m4.origin, m4.asset], ups, r1: res('w6e', 'e1'), r2: res('w6e', 'e2') }));
  const vm = await import('node:vm'); const PD = await import(pathToFileURL(path.join(TOOLS, 'lib', 'plandocs.mjs')).href);
  const win = {}; vm.runInNewContext(PD.docDrawBundle({ fontUrl: '/_blob/x' }), { window: win }); const D = win.PAXIS_DOCDRAW;
  const tpl = D.templates.find((t) => t.id === 'basic'); const shared = { from: 'plan', plan: { version: 'stage_plan-v1' }, screens: [] }; const meta = { brand: D.brand, client: '가상', no: 3, scrub: D.scrubIds };
  const font = 'data:font/woff2;base64,' + fs.readFileSync(path.join(TOOLS, '..', 'templates', 'pt', 'assets', 'pretendard.woff2')).toString('base64');
  const tab = D.renderPlanDocHtml('kickoff', ko, tpl, shared, meta, { tokens: D.tokens, font }).html;
  const pcT = PD.listDocTemplates().find((t) => t.id === 'basic'); const pc = PD.renderPlanDoc('kickoff', ko, pcT, shared, { brand: D.brand, client: '가상', no: 3, scrub: D.scrubIds }).html;
  const errsOk = D.checkDocContentCore('kickoff', ko, tpl, shared, D.schemaErrs('kickoff', ko)).length === 0; const errsBad = D.checkDocContentCore('kickoff', { ...ko, goals: 'x' }, tpl, shared, D.schemaErrs('kickoff', { ...ko, goals: 'x' })).length > 0;
  okT('시험365c 그리기 묶음: 빈 환경에서 PC와 같은 HTML · 맞는 내용 통과 · 틀린 내용 잡음', tab === pc && errsOk && errsBad, JSON.stringify({ same: tab === pc, len: [tab.length, pc.length], errsOk, errsBad }));
}
// ── 기획 보강(2026-12-07 검토안 2차 — docs/paxis-plan-flow-and-diagram-review.md, Codex REV-plan-flow-diagram F1·F3·F4·F5)
// 시험366 사용자 흐름 검사: 옛 글 흐름 통과 · 구조화 흐름의 화면·이동처·kind 대조 · 도구(planContentCheck)와 팀데스크(planContentProblems)가 같은 판정 · 내 PC 제출 검사(planBundleCheck)
//  · 팀데스크에서 만든 기획(made-version)도 동기화가 같은 규칙으로 보류 · 디자인 시작 자료 흐름 줄(scenePathLines)
{
  const S0 = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href);
  const good = { scenes: [{ no: 1, title: '문의', entry: ['메인 배너'], flow: ['옛 글 단계', { step: '보내기', screen: 'SCR-01', action: '누름', to: 'SCR-02' }, { step: '빈 칸', screen: 'SCR-02', kind: 'error', when: '비었을 때', to: 'SCR-02', note: '입력값 유지' }, { step: '그만둠', screen: 'SCR-02', kind: 'return', to: 'SCR-01' }], success: 'SCR-02 완료' }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '문의' }] };
  const old = { scenes: [{ no: 1, title: '메인', flow: ['검색으로 들어옴', '상품 봄'], screen: 'SCR-09' }], screens: [{ id: 'SCR-01', name: '메인' }] }; // 옛 형식(장면 screen이 목록에 없어도 지금처럼 통과)
  const bad = JSON.parse(JSON.stringify(good)); bad.scenes[0].flow[1].to = 'SCR-09'; bad.scenes[0].flow[2].kind = 'oops'; bad.scenes[0].entry = 3;
  const td = fs.readFileSync(path.join(TOOLS, '..', 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const grab = (a, b) => { const i = td.indexOf(a); return i < 0 ? '' : td.slice(i, td.indexOf(b, i)); };
  let T = null; try { T = new Function(`${grab('  const FLOW_KINDS = [', '  async function sha256Hex')}\nreturn { planContentProblems, sceneRefs };`)(); } catch { T = null; }
  const bd = path.join(tW, 'pb366'); fs.mkdirSync(bd, { recursive: true }); fs.writeFileSync(path.join(bd, 'plan.json'), JSON.stringify(bad)); const bc = S0.planBundleCheck(bd);
  const lines = S0.scenePathLines(good.scenes[0]);
  // 동기화: 팀데스크에서 만든 기획 두 건(맞는 것·없는 화면을 가리키는 것)
  const d = mk('p366'); const cr = await import('node:crypto'); const sh = (t) => cr.createHash('sha256').update(t).digest('hex');
  const cGood = JSON.stringify(good); const cBad = JSON.stringify(bad);
  fs.writeFileSync(path.join(tW, 'sync366.yaml'), Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: ['projects/p366'], prune: false }));
  const pulled = path.join(tW, 'pulled366'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  fs.writeFileSync(path.join(pulled, 'posts', 'u_a.json'), JSON.stringify({ items: { g1: { uuid: 'g1', kind: 'made-version', project: 'p366', stage: 'stage_plan', asset: 'abcdef3661', sha256: sh(cGood), line: '1차', run: { prompt: { change: ['1차'] } }, createdAt: '2026-12-07T01:00:00Z' }, b1: { uuid: 'b1', kind: 'made-version', project: 'p366', stage: 'stage_plan', asset: 'abcdef3662', sha256: sh(cBad), line: '2차', run: { prompt: { change: ['2차'] } }, createdAt: '2026-12-07T01:01:00Z' } } }));
  fs.mkdirSync(path.join(tW, 'made'), { recursive: true }); fs.writeFileSync(path.join(tW, 'made', 'abcdef3661.json'), cGood); fs.writeFileSync(path.join(tW, 'made', 'abcdef3662.json'), cBad);
  const sy = Q(tW, 'desk', 'sync', '--config', path.join(tW, 'sync366.yaml'), '--pulled', pulled, '--work', path.join(tW, 'w366'));
  const resOf = (k) => { try { return JSON.parse(fs.readFileSync(path.join(tW, 'w366', 'push', 'results', `u_a~${k}.json`), 'utf8')); } catch { return {}; } };
  const vs = fs.existsSync(path.join(d, 'versions')) ? fs.readdirSync(path.join(d, 'versions')).filter((x) => x.startsWith('stage_plan-v')) : [];
  okT('시험366 사용자 흐름 검사: 옛 형식 통과 · 구조화 흐름 대조(이동처·kind·진입점) · 도구와 팀데스크 같은 판정 · 제출 검사 · 팀데스크에서 만든 기획도 동기화가 보류 · 시작 자료 흐름 줄',
    S0.planContentCheck(good).length === 0 && S0.planContentCheck(old).length === 0 && S0.planContentCheck(bad).length === 3
    && T && T.planContentProblems(good).length === 0 && T.planContentProblems(old).length === 0 && T.planContentProblems(bad).filter((x) => !/entry|진입/.test(x)).length === 2
    && JSON.stringify(T.sceneRefs(good.scenes[0])) === JSON.stringify(S0.sceneScreenRefs(good.scenes[0]))
    && bc.some((x) => /이동처 SCR-09/.test(x)) && bc.some((x) => /kind\(oops\)/.test(x))
    && sy.status === 0 && resOf('g1').status === 'recorded' && resOf('b1').status === 'held' && /기획 내용이 맞지 않아/.test(resOf('b1').note || '') && vs.length === 1
    && lines.includes('진입: 메인 배너') && lines.includes('경로: SCR-01 → SCR-02') && lines.some((l) => /^오류: 빈 칸 \(비었을 때\) SCR-02→SCR-02/.test(l)) && lines.some((l) => /^복귀: /.test(l)) && lines.includes('성공: SCR-02 완료')
    && S0.scenePathLines(old.scenes[0]).length === 0,
    JSON.stringify({ g: S0.planContentCheck(good), o: S0.planContentCheck(old), b: S0.planContentCheck(bad), tb: T && T.planContentProblems(bad), bc, g1: resOf('g1'), b1: resOf('b1'), vs, lines }) + o(sy));
}
// 시험367 검토 기준이 세 곳에: 내 PC 기획 스킬(입구 표·파일 없으면 멈춤 → 참고 문서) · 앱판 manifest docs · 팀데스크 생성 규칙 SB_RULES(흐름 형식·검토 기준) · 와이어 지침의 이동처
{
  const R = path.join(TOOLS, '..'); const rd = (p) => { try { return fs.readFileSync(path.join(R, p), 'utf8'); } catch { return ''; } };
  const sk = rd('skills/plan/SKILL.md'); const ref = rd('skills/plan/references/ia-flow-check.md'); const mf = Y.parse(rd('app-skill/manifest.yaml') || '{}'); const td = rd('templates/teamdesk/teamdesk.html');
  const sb = (td.match(/const SB_RULES = `([\s\S]*?)`;/) || [])[1] || '';
  okT('시험367 IA·흐름 검토 기준: 기획 스킬 입구 표·멈춤 · 참고 문서(흐름 다섯 가지·자체 점검) · 앱판 manifest · 팀데스크 SB_RULES(흐름 형식·검토 기준 다섯) · 와이어 지침 이동처',
    /references\/ia-flow-check\.md/.test(sk) && /없으면 \*\*멈추고\*\*/.test(sk) && /진입/.test(ref) && /성공[\s\S]*kind: "branch"[\s\S]*"error"[\s\S]*자체 점검/.test(ref)
    && (mf.docs || []).some((x) => x.src === 'skills/plan/references/ia-flow-check.md')
    && /검토 기준/.test(sb) && /"kind":"error"/.test(sb) && /"entry"/.test(sb) && /"success"/.test(sb) && /①[\s\S]*②[\s\S]*③[\s\S]*④[\s\S]*⑤/.test(sb)
    && /영역이 다른 화면으로 보내면 `to`/.test(rd('skills/teamdesk/references/queue.md')),
    `sk:${/ia-flow-check/.test(sk)} ref:${ref.length} mf:${(mf.docs || []).length} sb:${sb.slice(0, 200)}`);
}
// 시험368 와이어프레임 영역 이동처(to): 같은 화면 목록이면 만들고 HTML에 「→ SCR-02」 · 목록에 없는 화면이면 거부(폴더 남기지 않음)
{
  const d = withPlan('pd368');
  const rg = [{ no: 1, name: '머리', kind: 'header' }, { no: 2, name: '예약 버튼', kind: 'cta', to: ['SCR-02'] }, { no: 3, name: '바닥', kind: 'footer' }];
  const okW = Q(d, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'w368a.json'), wireC('plan', rg)), '--by', '김기획');
  const html = (() => { try { return fs.readFileSync(path.join(d, 'work', 'docs', 'wire-v1', 'wire.html'), 'utf8'); } catch { return ''; } })();
  const rg2 = JSON.parse(JSON.stringify(rg)); rg2[1].to = ['SCR-77'];
  const badW = Q(d, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'w368b.json'), wireC('plan', rg2)), '--by', '김기획');
  okT('시험368 와이어 영역 이동처: 같은 목록이면 만들고 「→ SCR-02」 표시 · 목록에 없는 이동처는 거부·문서 폴더 없음',
    okW.status === 0 && /<small class="wire-to"[^>]*>→ SCR-02<\/small>/.test(html) && badW.status !== 0 && /영역 2 이동처의 SCR-77/.test(o(badW)) && /이동처는 목록에 있는 화면 번호만/.test(o(badW)) && !fs.existsSync(path.join(d, 'work', 'docs', 'wire-v2')),
    [okW, badW].map(o).join('\n---\n'));
}

// 시험376 화면설계서·스토리보드(2026-12-07 검토안 P1): 기획 버전 기준으로 만듦(배치 그림 + 규칙 표 · 장면별 단계 표) · 목록에 없는 상위 화면·단계 화면·이동처 거부 · 단계 번호 겹침 거부
{
  const d = withPlan('pd376');
  const spec = (extra = {}) => ({ schema_version: 1, kind: 'spec', title: '화면설계서', basis: { plan_version: 'stage_plan-v1', screens_from: 'plan' }, screens: [{ id: 'SCR-01', name: '메인', purpose: '첫 화면', regions: [{ no: 1, name: '머리', kind: 'header', to: ['SCR-02'] }, { no: 2, name: '예약', kind: 'cta', rules: ['예약 주소가 없으면 숨깁니다.'], required: true }], states: [{ name: '빈 목록', desc: '안내 문장을 보입니다.' }] }, { id: 'SCR-02', name: '소개', parent: 'SCR-01', regions: [{ no: 1, name: '본문', kind: 'text' }] }], ...extra });
  const story = (steps) => ({ schema_version: 1, kind: 'story', title: '스토리보드', basis: { plan_version: 'stage_plan-v1', screens_from: 'plan' }, scenes: [{ no: 1, title: '예약', user: '방문객', steps, success: '예약 화면 도착' }] });
  const okS = Q(d, 'doc', 'plan', 'make', '--kind', 'spec', '--content', put(path.join(tW, 's1.json'), spec()));
  const badS = Q(d, 'doc', 'plan', 'make', '--kind', 'spec', '--content', put(path.join(tW, 's2.json'), spec({ screens: [{ id: 'SCR-01', name: '메인', parent: 'SCR-77', regions: [{ no: 1, name: '머리', kind: 'header' }] }] })));
  const okT2 = Q(d, 'doc', 'plan', 'make', '--kind', 'story', '--content', put(path.join(tW, 's3.json'), story([{ no: 1, screen: 'SCR-01', action: '예약을 누릅니다.', to: 'SCR-02' }, { no: 2, kind: 'error', screen: 'SCR-01', action: '주소가 없으면', result: '안내로 보냅니다.' }])));
  const badT = Q(d, 'doc', 'plan', 'make', '--kind', 'story', '--content', put(path.join(tW, 's4.json'), story([{ no: 1, screen: 'SCR-88', action: 'a' }, { no: 1, action: 'b' }])));
  const rd = (k) => { const f = path.join(d, 'work', 'docs', `${k}-v1`, `${k}.html`); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
  const hS = rd('spec'); const hT = rd('story');
  okT('시험376 화면설계서·스토리보드: 기획 기준으로 만듦(배치 그림·규칙 표·상태 · 장면 단계 표·오류 표시) · 없는 상위 화면·단계 화면 거부 · 단계 번호 겹침 거부',
    okS.status === 0 && /wire-frame/.test(hS) && /예약 주소가 없으면 숨깁니다/.test(hS) && /기획 필수/.test(hS) && /빈 목록/.test(hS) && /상위 화면: SCR-01/.test(hS)
    && badS.status !== 0 && /SCR-77/.test(o(badS)) && !fs.existsSync(path.join(d, 'work', 'docs', 'spec-v2'))
    && okT2.status === 0 && /장면 1\. 예약/.test(hT) && /2 \(오류\)/.test(hT) && /SCR-01 화면 SCR-01/.test(hT) && /끝\(성공\): 예약 화면 도착/.test(hT)
    && badT.status !== 0 && /SCR-88/.test(o(badT)) && /단계 번호가 겹칩니다/.test(o(badT)),
    [okS, badS, okT2, badT].map(o).join('\n---\n'));
}

// 시험377 보고서 정리(2026-12-07 보고서 정리 설계안 2차): 보고서 요청의 카드가 정리본 출처(card:)로 찍힘 · 출처에 없는 숫자·내부 번호는 막음 · 문체는 알림만
//  · 과정 문서가 정리본으로 그려짐(한눈에 보기·남은 일, 내부용만 부록) · 정리본이 검사에 걸리면 문서를 만들지 않음
{
  const d = withPlan('pd377'); fs.mkdirSync(path.join(d, 'queue'), { recursive: true });
  fs.writeFileSync(path.join(d, 'queue', 'rq377.yaml'), Y.stringify({ id: 'rq377', job: 'process_doc', status: 'running', at: '2026-12-07T10:00:00Z', report: { audience: 'internal', forms: ['doc', 'deck'] },
    cards: [{ id: 'pl-goal', stage: 'stage_plan', col: 0, col_name: 'Brief', title: '목표', type: 'note', text: '예약을 쉽게. 기간 12주.' }, { id: 'ds-x', stage: 'stage_design', col: 0, col_name: 'In', title: '디자인 카드', type: 'note', text: '다른 단계' }] }));
  const init = Q(d, 'pt', 'digest', 'init', '--queue', 'rq377');
  const f = path.join(d, 'process', 'digest-stage_plan.yaml'); const g = fs.existsSync(f) ? Y.parse(fs.readFileSync(f, 'utf8')) : {};
  const V = 'stage_plan-v1';
  Object.assign(g, { summary: { text: '예약을 먼저 찾게 화면을 정했습니다.', from: [V] }, result: { title: '화면 세 개와 흐름', body: '메인에서 예약으로 갑니다.', shot: null, from: [V] },
    decided: { title: '예약을 먼저 두었습니다', candidates: [], why: [{ text: '기간은 12주입니다.', from: ['card:pl-goal'] }], feedback: null },
    made: { title: '흐름부터 정했습니다', steps: [{ label: '읽기', text: '자료를 읽었습니다.', from: [V] }, { label: '나누기', text: '화면을 나눴습니다.', from: [V] }] },
    rules: { title: '지킨 것', keep: [{ text: '예약 버튼을 늘 보입니다.', from: [V] }], avoid: [{ text: '메뉴를 깊게 두지 않습니다.', from: [V] }] },
    next: [{ text: '디자인 시안을 만듭니다.', from: [V] }], prompt: { title: '이어 고칠 때', purpose: '예약이 쉬운 누리집', keep: ['예약 버튼'], from: [V] } });
  fs.writeFileSync(f, Y.stringify(g));
  const chk = Q(d, 'pt', 'digest', 'check'); const doc = Q(d, 'process'); const docC = Q(d, 'process', '--audience', 'client');
  const hi = fs.existsSync(path.join(d, 'process', 'process-internal.html')) ? fs.readFileSync(path.join(d, 'process', 'process-internal.html'), 'utf8') : '';
  const hc = fs.existsSync(path.join(d, 'process', 'process-client.html')) ? fs.readFileSync(path.join(d, 'process', 'process-client.html'), 'utf8') : '';
  const bad = JSON.parse(JSON.stringify(g)); bad.decided.why[0].text = '기간은 24주로 고도화하였습니다.'; bad.next[0].text = 'INS-0003을 반영합니다.'; fs.writeFileSync(f, Y.stringify(bad));
  fs.rmSync(path.join(d, 'process', 'process-internal.html'), { force: true });
  const chkBad = Q(d, 'pt', 'digest', 'check'); const docBad = Q(d, 'process');
  okT('시험377 보고서 정리: 카드 출처(card:, 그 단계 카드만) · 정리본 통과 → 쉬운 과정 문서(한눈에 보기·남은 일, 부록은 내부용만) · 출처에 없는 숫자·내부 번호 막음 · 어려운 말은 알림만 · 검사 걸리면 문서 안 만듦',
    init.status === 0 && (g.sources?.cards || []).map((c) => c.id).join(',') === 'pl-goal' && /^[0-9a-f]{16}$/.test(g.sources.cards[0].sha256)
    && chk.status === 0 && doc.status === 0 && /한눈에 보기/.test(hi) && /디자인 시안을 만듭니다/.test(hi) && /부록 — 버전 흐름/.test(hi) && /지킨 것과 피한 것/.test(hi)
    && docC.status === 0 && /한눈에 보기/.test(hc) && !/부록 — 버전 흐름/.test(hc) && !/지킨 것과 피한 것/.test(hc)
    && chkBad.status !== 0 && /숫자 「24」/.test(o(chkBad)) && /내부 기록 번호/.test(o(chkBad)) && /「고도화」/.test(o(chkBad))
    && docBad.status !== 0 && !fs.existsSync(path.join(d, 'process', 'process-internal.html')),
    [init, chk, doc, docC, chkBad, docBad].map(o).join('\n---\n'));
}

// 시험378 밖에서 가져온 기획 문서(2026-12-09 REV-extdocs-20261209): 글 doc-ext → 원본 받을 목록 → 지문 대조·원본 그대로 등록(「IA n차 · 외부 작성」, 같은 번호 체계)
//  → 읽기 목록(ext_reads) → doc ext read: 화면 번호 대응표(유지·추가·삭제 후보, 외부 번호 보존)·쪽 없는 값은 가정·대응 없는 연결은 확인 필요·문서가 쓰지 않는 카드는 거부
//  · 읽기 실패는 등록만(반영 보류)·다시 읽기 · Figma는 사본 없이 읽음으로 남지 않음 · 채택(made-version run.ext_doc)은 지문이 다르면 보류, 같으면 버전+채택 기록 · 팀데스크 DOC_USES와 같은 카드 표
{
  const d = withPlan('pd78'); const key = path.basename(d); const cfg = path.join(tW, 'sync78.yaml');
  fs.writeFileSync(cfg, Y.stringify({ artifact: 'https://claude.ai/artifact/test', projects_dir: 'projects', share: [`projects/${key}`], prune: false }));
  const pulled = path.join(tW, 'pulled78'); for (const c of ['posts', 'results', 'members', 'desk', 'projects']) fs.mkdirSync(path.join(pulled, c), { recursive: true });
  const pdf = Buffer.from('%PDF-1.4\n% test IA\n1 0 obj<<>>endobj\ntrailer<<>>\n%%E' + 'OF\n'); const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  const items = {
    x1: { uuid: 'x1', kind: 'doc-ext', project: key, doc: 'ia', no: 1, title: '외부 IA', author_ext: '가상 협력사', note: '', source: { type: 'file', asset: 'assetEXT0001', name: '외부IA.pdf', mime: 'application/pdf', size: pdf.length, sha256: sha(pdf) }, original_url: 'https://example.com/ia.pptx', createdAt: '2026-12-09T01:00:00Z' },
    x2: { uuid: 'x2', kind: 'doc-ext', project: key, doc: 'spec', no: 1, title: 'Figma 화면설계', author_ext: '가상 디자인사', source: { type: 'figma', url: 'https://www.figma.com/design/AbCdEfGhIjKlMn/test?node-id=12-34', page: '설계' }, createdAt: '2026-12-09T01:01:00Z' },
    x3: { uuid: 'x3', kind: 'doc-ext', project: key, doc: 'wire', source: { type: 'file', asset: 'assetEXT0003', name: '와이어.pptx', size: 10, sha256: sha(Buffer.from('a')) }, createdAt: '2026-12-09T01:02:00Z' } };
  const wPosts = () => fs.writeFileSync(path.join(pulled, 'posts', 'u_x.json'), JSON.stringify({ items })); wPosts();
  const run = (w) => Q(tW, 'desk', 'sync', '--config', cfg, '--pulled', pulled, '--work', path.join(tW, w));
  const res = (w, k) => { try { return JSON.parse(fs.readFileSync(path.join(tW, w, 'push', 'results', `u_x~${k}.json`), 'utf8')); } catch { return {}; } };
  const wr = (w) => { try { return JSON.parse(fs.readFileSync(path.join(tW, w, '_writes.json'), 'utf8')); } catch { return {}; } };
  const mfOf = (n) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'work', 'docs', n, 'manifest.json'), 'utf8')); } catch { return {}; } };
  const s1 = run('w78a'); const w1 = wr('w78a'); const fetch1 = (w1.made_to_fetch || []).find((m) => m.asset_id === 'assetEXT0001');
  if (fetch1) { fs.mkdirSync(path.dirname(fetch1.save_to), { recursive: true }); fs.writeFileSync(fetch1.save_to, pdf); }
  const s2 = run('w78b'); const w2 = wr('w78b'); const ia = mfOf('ia-v1'); const sp = mfOf('spec-v1');
  const rd = (w2.ext_reads || []).find((x) => x.id === 'doc_ia-v1') || {};
  // 동기화 실행자가 쓴 반영 후보(가상): 외부 번호 그대로 — 이름 같은 화면·번호 같은 화면은 유지, 새 화면은 추가, IA에 없는 SCR-03은 삭제 후보
  const cands = { read_scope: '1~3쪽', pages: 3, fields: [{ card: 'pl-menu', field: 'note', value: '방문 준비 순서로 나눔', page: 2 }, { card: 'pl-tree', field: 'a', value: '메인 > 소개' }],
    screens: [{ ext_id: '1', name: '화면 SCR-01', page: 1 }, { ext_id: 'SCR-02', name: '다른 이름', parent: '1', page: 1 }, { ext_id: '2.1', name: '오시는 길', parent: '1', next: ['9.9'], page: 3 }] };
  const cf = path.join(tW, 'cands78.json'); fs.writeFileSync(cf, JSON.stringify(cands));
  const badF = path.join(tW, 'cands78bad.json'); fs.writeFileSync(badF, JSON.stringify({ fields: [{ card: 'pl-goal', field: 'goal', value: '목표', page: 1 }] }));
  const rBad = Q(d, 'doc', 'ext', 'read', 'doc_ia-v1', '--file', badF);
  const rOk = Q(d, 'doc', 'ext', 'read', 'doc_ia-v1', '--file', cf);
  const rj = (() => { try { return JSON.parse(fs.readFileSync(path.join(d, 'work', 'docs', 'ia-v1', 'read.json'), 'utf8')); } catch { return {}; } })();
  const scr = Object.fromEntries((rj.screens || []).map((x) => [x.ext_id, x]));
  const rFig = Q(d, 'doc', 'ext', 'read', 'doc_spec-v1', '--file', cf); // 사본 없음 → 거부
  const rFail = Q(d, 'doc', 'ext', 'read', 'doc_spec-v1', '--fail', 'Figma 권한 없음');
  const s3 = run('w78c'); const pj = (() => { try { return JSON.parse(fs.readFileSync(path.join(tW, 'w78c', 'push', 'desk', `${key}.json`), 'utf8')); } catch { return {}; } })();
  const dk = ((pj.work || pj).docs || []); const dIa = dk.find((x) => x.id === 'doc_ia-v1') || {}; const dSp = dk.find((x) => x.id === 'doc_spec-v1') || {};
  // 다시 읽기 → 기다림으로 돌아가 읽기 목록에 다시 나옴
  items.x4 = { uuid: 'x4', kind: 'doc-ext', project: key, retry: 'doc_spec-v1', createdAt: '2026-12-09T01:05:00Z' }; wPosts();
  const s4 = run('w78d'); const w4 = wr('w78d');
  // 채택: 지문이 다른 글은 보류, 같은 글은 버전 + 채택 기록
  const ia2 = mfOf('ia-v1'); const plan = { summary: '외부 IA 채택', scenes: [{ no: 1, title: '메인', screen: 'SCR-01' }], screens: [{ id: 'SCR-01', name: '화면 SCR-01' }, { id: 'SCR-02', name: '다른 이름', parent: 'SCR-01' }, { id: 'SCR-04', name: '오시는 길', parent: 'SCR-01', ext_id: '2.1' }] };
  const pt = JSON.stringify(plan); const psha = sha(Buffer.from(pt));
  const mv = (uuid, pin) => ({ uuid, kind: 'made-version', project: key, stage: 'stage_plan', base: 'stage_plan-v1', line: '외부 문서 채택', note: '채택', asset: `asset${uuid}000`, sha256: psha, run: { prompt: { change: ['외부 문서 채택'] }, model: '없음', ext_doc: pin }, createdAt: '2026-12-09T02:00:00Z' });
  items.m1 = mv('m1', { id: 'doc_ia-v1', sha256: '0'.repeat(64), read: ia2.read?.sha256 }); items.m2 = mv('m2', { id: 'doc_ia-v1', sha256: ia2.sha256, read: ia2.read?.sha256 }); wPosts();
  const s5 = run('w78e'); for (const m of wr('w78e').made_to_fetch || []) if (/^assetm/.test(m.asset_id)) { fs.mkdirSync(path.dirname(m.save_to), { recursive: true }); fs.writeFileSync(m.save_to, pt); }
  const s6 = run('w78f'); const ia3 = mfOf('ia-v1');
  const tdh = fs.readFileSync(path.join(TOOLS, '..', 'templates', 'teamdesk', 'teamdesk.html'), 'utf8'); const XD = await import(pathToFileURL(path.join(TOOLS, 'lib', 'extdocs.mjs')).href);
  const du = (tdh.match(/const DOC_USES = (\{[^\n]*\});/) || [])[1]; let duSame = false; try { duSame = JSON.stringify(Function(`return ${du}`)()) === JSON.stringify(XD.EXT_CARDS); } catch { duSame = false; }
  const c378 = [
    ['받기', s1.status === 0 && !!fetch1 && /원본을 받는 중/.test(res('w78a', 'x1').note || '') && res('w78a', 'x3').status === 'held' && /PDF로 내보내/.test(res('w78a', 'x3').note || '')],
    ['등록', s2.status === 0 && ia.id === 'doc_ia-v1' && ia.source_type === 'external' && ia.source?.sha256 === sha(pdf) && fs.existsSync(path.join(d, 'work', 'docs', 'ia-v1', 'original.pdf')) && ia.author_ext === '가상 협력사' && ia.original_url === 'https://example.com/ia.pptx'],
    ['Figma 등록', sp.id === 'doc_spec-v1' && sp.source?.node_id === '12:34' && sp.source?.page === '설계' && sp.sha256 === null && /IA\(정보 구조도\) 1차 · 외부 작성으로 등록/.test(res('w78b', 'x1').note || '')],
    ['읽기 목록', !!rd.file && rd.screens === true && (rd.cards || []).join(',') === 'pl-screens,pl-menu,pl-tree,pl-iacheck' && /doc ext read doc_ia-v1/.test(rd.then || '')],
    ['카드 거부', rBad.status !== 0 && /쓰는 카드가 아닙니다/.test(o(rBad)) && rOk.status === 0],
    ['대응표', scr['1']?.action === 'keep' && scr['1']?.scr === 'SCR-01' && scr['SCR-02']?.action === 'keep' && scr['2.1']?.action === 'add' && scr['2.1']?.scr === 'SCR-04' && scr['2.1']?.row?.parent === 'SCR-01' && scr['2.1']?.row?.ext_id === '2.1'],
    ['삭제·확인 필요·가정', (rj.drops || []).map((x) => x.scr).join(',') === 'SCR-03' && (rj.issues || []).some((x) => /9\.9/.test(x)) && rj.fields?.find((x) => x.field === 'a')?.assumed === true && rj.fields?.find((x) => x.field === 'note')?.assumed === false],
    ['Figma 사본·실패', rFig.status !== 0 && /사본/.test(o(rFig)) && rFail.status === 0],
    ['현황 후보', s3.status === 0 && dIa.source_type === 'external' && dIa.read?.status === 'done' && (dIa.cands?.screens || []).length === 3 && dSp.read?.status === 'failed' && !dSp.cands && /반영은 보류/.test(res('w78c', 'x2').note || '')],
    ['다시 읽기', s4.status === 0 && (w4.ext_reads || []).some((x) => x.id === 'doc_spec-v1' && x.figma?.node_id === '12:34' && /--snapshot/.test(x.then)) && res('w78d', 'x4').status === 'recorded'],
    ['채택 보류', s5.status === 0 && res('w78e', 'm1').status === 'held' && /원본 지문/.test(res('w78e', 'm1').note || '')],
    ['채택 기록', s6.status === 0 && res('w78f', 'm2').status === 'recorded' && /외부 문서 doc_ia-v1 채택/.test(res('w78f', 'm2').note || '') && (ia3.adopted || []).length === 1 && /^stage_plan-v\d+$/.test(ia3.adopted[0].version)],
    ['카드 표', duSame],
  ];
  const bad378 = c378.filter(([, v]) => !v).map(([n]) => n);
  okT('시험378 밖에서 가져온 기획 문서: 원본 받기·지문 대조·원본 그대로 등록(외부 작성·같은 번호) · 오피스 원본 거부 · 읽기 목록 · 대응표(유지·추가·삭제 후보·외부 번호 보존)·가정·확인 필요 · 안 쓰는 카드 거부 · Figma 사본 필수·읽기 실패는 보류·다시 읽기 · 채택 지문 대조·채택 기록 · 팀데스크 카드 표 같음',
    bad378.length === 0,
    [s1, s2, rBad, rOk, rFig, rFail, s3, s4, s5, s6].map(o).join('\n---\n').slice(-3000) + JSON.stringify({ r: ['x1', 'x2', 'x3'].map((k) => res('w78b', k)), rd, scr, drops: rj.drops, issues: rj.issues, dIa: dIa.read, dSp: dSp.read, m1: res('w78e', 'm1'), m2: res('w78f', 'm2'), ad: ia3.adopted, duSame }).slice(0, 3000) + `\n실패 항목: ${bad378.join(', ')}`);
}

// 시험382 기획 버전 없이 문서 만들기(2026-12-09 담당자 「rfp든 제안서든 뭐라도 하나 있거나.. 주제라도 있다면 저런걸 니가 생성해줘야」):
//  초안 파일 없이 IA가 자기 화면 목록으로 첫 초안 · 같은 목록의 IA 2차는 초안을 새로 만들지 않음 · 목록이 바뀐 IA는 새 초안 · 와이어프레임은 최신 초안을 쓰고 없는 번호는 거부 · 팀데스크 현황에 초안 · 화면에 막는 문구 없음
{
  const e = mk('pd382');
  const ia1 = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c382a.json'), iaC('draft')));
  const ia2 = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c382b.json'), iaC('draft')));
  const d2 = fs.existsSync(path.join(e, 'work', 'docs', 'screens-draft-v2.json'));
  const ia3 = Q(e, 'doc', 'plan', 'make', '--kind', 'ia', '--content', put(path.join(tW, 'c382c.json'), iaC('draft', { tree: [{ name: '메인', screen: 'SCR-01', children: [{ name: '소개', screen: 'SCR-02' }, { name: '문의', screen: 'SCR-03' }] }], screens: [{ id: 'SCR-01', name: '메인' }, { id: 'SCR-02', name: '소개', parent: 'SCR-01' }, { id: 'SCR-03', name: '문의', parent: 'SCR-01' }] })));
  const wOk = Q(e, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'c382d.json'), { ...wireC('draft', R3), screens: [{ id: 'SCR-03', name: '문의', regions: R3 }] }));
  const wBad = Q(e, 'doc', 'plan', 'make', '--kind', 'wire', '--content', put(path.join(tW, 'c382e.json'), { ...wireC('draft', R3), screens: [{ id: 'SCR-09', name: '없는 화면', regions: R3 }] }));
  const wm = fs.existsSync(path.join(e, 'work', 'docs', 'wire-v1', 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(e, 'work', 'docs', 'wire-v1', 'manifest.json'), 'utf8')) : {};
  const { deskWork } = await import(pathToFileURL(path.join(TOOLS, 'lib', 'shared.mjs')).href); const dw = deskWork(e);
  const td = fs.readFileSync(path.join(TOOLS, '..', 'templates', 'teamdesk', 'teamdesk.html'), 'utf8');
  okT('시험382 기획 버전 없이 문서 만들기: IA가 화면 목록 초안을 정함(같은 목록이면 그대로·바뀌면 새 초안) · 와이어프레임은 최신 초안(없는 번호 거부) · 현황에 초안 · 팀데스크는 막지 않고 자료가 없어도 만듦',
    ia1.status === 0 && fs.existsSync(path.join(e, 'work', 'docs', 'screens-draft-v1.json')) && ia2.status === 0 && !d2 && ia3.status === 0 && fs.existsSync(path.join(e, 'work', 'docs', 'screens-draft-v2.json'))
    && wOk.status === 0 && wm.basis?.draft === 'work/docs/screens-draft-v2.json' && wBad.status !== 0 && /SCR-09/.test(o(wBad)) && dw.screens_draft?.n === 2 && dw.screens_draft.screens.length === 3
    && !/기획 버전이 있어야|기획 버전 먼저|읽을 수 있는 자료가 없습니다/.test(td) && /function docBasisOf\(p, kind\)/.test(td) && td.includes('[이미 만든 기획 문서]'),
    [ia1, ia2, ia3, wOk, wBad].map(o).join('\n---\n') + JSON.stringify(dw.screens_draft));
}

console.log(`\n결과: 통과 ${pass} · 실패 ${failN}  (영역 plan-docs, 폴더: ${tW})`);
console.log('@@RESULT ' + JSON.stringify({ area: 'plan-docs', pass, fail: failN }));
if (keepIdx < 0) fs.rmSync(tW, { recursive: true, force: true });
process.exit(failN ? 1 : 0);
