// P.AXIS 도구 모듈 「cmd/gate」 — 「각자 만들고 함께 다듬기」 구축 3단계 품질 관문(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 7절, 계약 C11).
//  · paxis gate <버전> [--for base|confirm] [--record] [--json]: 판정 함수 하나 gate(버전, base|confirm)로 그 버전이 기준 시안·디자인 확정이 되려면 남은 것을 보여 줌.
//    --record면 버전 밖 checks/<버전>.yaml(마지막 판정)·checks/log/<id>.yaml(바뀌지 않는 사본)에 남김. 기준 시안 지정(desk sync)·기준 묶음(design bundle make)·
//    디자인 확정(version confirm)·최종 인계(design manifest)는 같은 함수를 스스로 부른다 — 이 명령은 미리 보기와 내 PC에서 채울 때 확인용.
//  · paxis gate accept <버전> --rule <규칙> [--file 화면.html] --reason "…" --by 이름: design lint 미해결을 사람이 받아들인 기록(버전 밖 checks/<버전>.accept.yaml).
//    팀 작업이면 운영자·관리자 PC에서 디자인 확정 권한자 이름으로만(확정 --by와 같은 규칙). 버전이 바뀌면 물려받지 않음(지문이 다르면 읽지 않음).
//    관문은 이 파일을 넣은/바꾼 커밋 주체가 운영자·관리자일 때만 읽는다(make-together 3 보완 F1 — 저장소에 직접 넣은 기록은 인정 안 함).
import fs from 'node:fs';
import path from 'node:path';
import { EXIT, VERSION_ID_RE, actorRole, confirmerOfTeam, fail, info, normName, readTeam, readVersion, readYaml } from '../lib/core.mjs';
import { GATE_ITEMS, GATE_RULES, gateAcceptWrite, gateNote, gateRun } from '../lib/shared.mjs';

const RES_KO = { pass: '통과', fail: '실패', unverified: '확인 못함', na: '해당 없음', missing: '판정 없음' };

export function gateCmd(dir, sub, arg, a) {
  if (sub === 'accept') return gateAccept(dir, arg, a);
  const id = String(sub || ''); if (!VERSION_ID_RE.test(id)) fail('사용법: gate <디자인 버전> [--for base|confirm] [--record] [--json] | gate accept <버전> --rule <규칙> [--file 화면.html] --reason "…" --by 이름', EXIT.usage);
  const m = readVersion(dir, id); if (!m) fail(`버전이 없습니다: ${id}`);
  const g = a.for === 'confirm' ? 'confirm' : 'base';
  const r = gateRun(dir, m, g, { write: !!a.record });
  if (a.json) { console.log(JSON.stringify({ ...r.rec, ok: r.verdict.ok, left: r.verdict.left, ...(r.id ? { check: { id: r.id, sha256: r.hash } } : {}) }, null, 2)); return r.verdict.ok ? EXIT.ok : EXIT.invalid; }
  info(`관문(${GATE_RULES}) ${g === 'confirm' ? '디자인 확정' : '기준 시안'} — ${m.id} · 지문 ${String(m.sha256).slice(0, 12)}`);
  for (const it of r.rec.items) info(`  ${it.result === 'pass' ? '✔' : it.result === 'na' ? '–' : '✖'} ${GATE_ITEMS[it.item] || it.item} · ${RES_KO[it.result] || it.result}${it.detail ? ` — ${it.detail}` : ''}${it.na_reason ? ` (근거: ${it.na_reason})` : ''}`);
  if (r.verdict.ok) info(`✔ 통과 — ${g === 'confirm' ? '디자인 확정' : '기준 시안 지정'}을 받을 수 있습니다${r.id ? ` · 기록 ${r.id}` : ''}`);
  else { info(`✖ ${gateNote(r.verdict, g)}`); info('  채우는 길: 같은 화면을 다시 검사만 할 때는 node PAXIS design lint <버전> --check(버전 그대로) · 화면이나 근거 파일을 바꿔야 하면 팀데스크 「내 PC에서 채우기」(나도 고칠게요 — 새 버전) 또는 「P.AXIS에 맡겨 채우기」'); }
  return r.verdict.ok ? EXIT.ok : EXIT.invalid;
}

function gateAccept(dir, id, a) {
  const m = VERSION_ID_RE.test(String(id || '')) ? readVersion(dir, String(id)) : null; if (!m) fail(`버전이 없습니다: ${id || '(버전)'}`, EXIT.usage);
  if (m.kind !== 'stage_design') fail('디자인 버전의 lint 미해결만 받아들입니다.');
  const rule = String(a.rule && a.rule !== true ? a.rule : ''); const reason = String(a.reason && a.reason !== true ? a.reason : '').trim(); const by = String(a.by && a.by !== true ? a.by : '').trim();
  if (!rule || !reason || !by) fail('--rule 규칙, --reason 이유(왜 받아들이나), --by 받아들인 사람이 필요합니다.', EXIT.usage);
  // 받아들이는 사람 = 디자인 확정 권한자(팀 설정이 있으면 운영자·관리자 PC에서 그 이름으로만 — version confirm --by와 같은 규칙)
  const TM = readTeam(dir); const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  if (TM) { const ar = actorRole(TM); if (!['admin', 'operator'].includes(ar.role)) fail(`팀 작업에서 미해결 받아들이기는 운영자·관리자 PC에서만 합니다(지금 GitHub ${ar.gh || '로그인 없음'}).`); const c = confirmerOfTeam(TM, P.id, 'stage_design', null); if (!c.names.some((n) => normName(n) === normName(by))) fail(`${by}은(는) 디자인 확정 권한자가 아닙니다 — 확정 권한: ${c.names.join(', ') || c.want.join(', ')}`); }
  // 팀 설정이 없는 혼자 쓰기는 이름만(version confirm --by와 같음)
  // make-together 3 보완 F1: 팀 작업에서 믿을 수 없는 기존 기록(팀원 커밋·운영자 아닌 PC에서 만든 것)은 이어 쓰지 않고 새로 — 관문도 그런 기록은 읽지 않음
  //  make-together 7 나.12: 쓰기는 팀데스크 「받아들이기」(동기화)와 같은 함수 gateAcceptWrite
  const w = gateAcceptWrite(dir, m, { rule, file: a.file && a.file !== true ? String(a.file) : null, by, reason });
  if (w.dropped) info('△ 지금 받아들임 기록을 믿을 수 없어(운영자·관리자가 넣은 기록이 아님) 버리고 새로 썼습니다.');
  info(`✔ ${m.id} lint 「${rule}」 미해결을 받아들임 — ${by}: ${reason.slice(0, 80)} (관문을 다시 보려면 node PAXIS gate ${m.id})`);
  return EXIT.ok;
}
