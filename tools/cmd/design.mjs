// P.AXIS 도구 모듈 「cmd/design」 — 2026-11-27 효율화 3단계에서 tools/paxis.mjs의 영역을 글자 그대로 옮김(선언 앞 export만 더함).
// 입구는 tools/paxis.mjs(명령에 필요한 모듈만 불러옴). 공통 기반은 lib/core.mjs이고, core는 다른 모듈을 불러오지 않는다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { createRequire } from 'node:module';
import { EXIT, FIDELITY_KO, FIGMA_RE, LIB, REF_KIND_KO, REF_ROLE_KO, RULE_LEVEL_KO, WANT_STATUS, WANT_STATUS_KO, briefOf, bundlesDir, currentConfirmed, fail, fileHash, gx, handoffsDir, info, insideDir, latestBundle, latestHandoff, list, listBundles, listHandoffs, load, now, objHash, paramsReflected, projectMode, readBundle, readVersion, readYaml, refFidelity, refItem, refKind, refSrc, sameHash, schemaErrors, seqOf, sha256, tagged, uiTokensCss, versionsDir, wantOf, writeYaml, writeYamlList } from '../lib/core.mjs';
import { HANDOFF_HEAD, allInstructions, decisionAdd, desk, devScenesAdded, gateNote, gateRun, handoffEnsure, localDate, report, walk } from '../lib/shared.mjs';
export { derivedHandoffOk, designShare, devConfirmCheck, planScreensOf } from '../lib/shared.mjs';
export { HANDOFF_HEAD, handoffEnsure };


// ---------- 디자인 입력·방향 ----------
// 승인된 기획 버전을 기준으로 디자인 입력을 채운다(승인 번호·실행 번호·화면 목록 지문 기록).
export function approvedPlanning(S) {
  return S.approvals.map((x) => x.data).filter((d) => d.stage === '02-planning' && d.status === 'approved').sort((x, y) => String(y.approved_at).localeCompare(String(x.approved_at)))[0] || null;
}
export function designBrief(dir) {
  const S = load(dir); const ap = approvedPlanning(S);
  // 2026-11-23 재설계(기본 모드): 단계 승인 대신 확정된 제작 계획 판(plan-vN)을 기준으로
  if (!ap && projectMode(S.project) === 'basic') return designBriefFromPlan(dir, S);
  if (!ap) fail('승인된 기획(02-planning) 승인 묶음이 없습니다. 디자인 입력은 승인된 기획 버전에서만 채웁니다 — 기획 승인 뒤 다시 실행하거나, 2단계 없이 시작하면 briefs/03-design.yaml을 직접 채우세요.');
  const run = S.runs.find((r) => r.data.run_id === ap.run_id)?.data;
  const scrArt = (ap.artifacts || []).find((x) => x.locator === 'screens.yaml');
  const bp = path.join(dir, 'briefs', '03-design.yaml');
  if (!fs.existsSync(bp)) { fs.mkdirSync(path.dirname(bp), { recursive: true }); fs.copyFileSync(path.join(LIB, 'templates', 'project', 'briefs', '03-design.yaml'), bp); }
  const doc = YAML.parseDocument(fs.readFileSync(bp, 'utf8'));
  const tplDoc = YAML.parseDocument(fs.readFileSync(path.join(LIB, 'templates', 'project', 'briefs', '03-design.yaml'), 'utf8'));
  const briefApproved = S.approvals.some((x) => x.data.status === 'approved' && (x.data.artifacts || []).some((art) => path.normalize(art.locator) === path.normalize('briefs/03-design.yaml')));
  const added = []; const missingKeys = (tplDoc.contents?.items || []).map((it) => String(it.key)).filter((k) => !doc.has(k));
  if (briefApproved && missingKeys.length) info(`ℹ 승인된 입력 양식이라 새 칸을 자동으로 넣지 않았습니다(넣으면 승인이 깨짐): ${missingKeys.join(', ')} — 다음 수정 실행(revise)에서 필요한 칸만 더하세요.`);
  else for (const it of tplDoc.contents?.items || []) { const k = String(it.key); if (!doc.has(k)) { doc.set(k, it.value?.toJSON ? it.value.toJSON() : it.value); added.push(k); } }
  if (added.length) info(`ℹ 입력 양식에 새 칸을 더했습니다: ${added.join(', ')}`);
  doc.set('planning_basis', { approval: ap.approval_id, run: ap.run_id, approved_at: ap.approved_at, approver: ap.approver, screens_sha256: scrArt?.sha256 || null, source_commit: ap.source_commit || null });
  doc.set('from_planning', (run?.instructions || []).map((i) => ({ ins: i.id, by: i.by, kind: i.kind, ...(i.asked ? { asked: i.asked } : {}), text: i.text })));
  doc.set('screens', (S.screens?.screens || []).map((x) => `${x.id} ${x.name}`));
  fs.writeFileSync(bp, doc.toString(), 'utf8');
  info(`✔ 디자인 입력: 기획 승인 ${ap.approval_id}(${ap.run_id}, ${ap.approver}) 기준으로 채움 — 사람 답변 ${(run?.instructions || []).length}건, 화면 ${(S.screens?.screens || []).length}개 → briefs/03-design.yaml`);
}
export function designBriefFromPlan(dir, S) {
  const c = currentConfirmed(dir, 'stage_plan') || currentConfirmed(dir, 'plan'); // 단계 버전 기획 먼저(디자인 체계 3판 F5)
  if (!c) fail('기본 모드: 확정된 제작 계획 판이 없습니다. 제작 계획을 판으로 만들고(version cut --kind plan) 총괄이 확정한 뒤 다시 실행하세요.');
  const m = readVersion(dir, c.version);
  const bp = path.join(dir, 'briefs', '03-design.yaml');
  if (!fs.existsSync(bp)) { fs.mkdirSync(path.dirname(bp), { recursive: true }); fs.copyFileSync(path.join(LIB, 'templates', 'project', 'briefs', '03-design.yaml'), bp); }
  const doc = YAML.parseDocument(fs.readFileSync(bp, 'utf8'));
  doc.set('planning_basis', { version: c.version, sha256: c.sha256, confirmed_at: c.at, confirmed_by: c.by });
  if (doc.has('from_planning')) doc.delete('from_planning');
  fs.writeFileSync(bp, doc.toString(), 'utf8');
  info(`✔ 디자인 입력(기본 모드): 확정된 제작 계획 ${c.version}(${c.by}, 파일 ${m?.files?.length || 0}개) 기준 → briefs/03-design.yaml`);
}
// 방향 후보·선택·승인 방향·기획 기준을 검사한다.
export function designCheck(dir) {
  const S = load(dir); const errs = []; const warns = [];
  const bp = path.join(dir, 'briefs', '03-design.yaml'); const B = readYaml(bp, {}) || {};
  const basis = B.planning_basis;
  if (basis?.version) { // 기본 모드: 확정된 제작 계획 판 기준
    const c = currentConfirmed(dir, String(basis.version).startsWith('stage_plan') ? 'stage_plan' : 'plan');
    if (!c || c.version !== basis.version || c.sha256 !== basis.sha256) errs.push(`디자인 입력의 기준 제작 계획 ${basis.version}이(가) 지금 확정된 판이 아닙니다(지금: ${c ? c.version : '없음'}). design brief를 다시 실행하세요.`);
  } else if (basis?.approval) {
    const ap = S.approvals.find((x) => x.data.approval_id === basis.approval)?.data;
    if (!ap || ap.status !== 'approved') errs.push(`디자인 입력의 기준 기획 승인 ${basis.approval}이(가) 지금 승인 상태가 아닙니다(${ap?.status || '없음'}). design brief를 다시 실행하세요.`);
    else if (basis.screens_sha256 && !sameHash(dir, 'screens.yaml', basis.screens_sha256)) errs.push('기준 기획 승인 뒤 screens.yaml이 바뀌었습니다. 기획을 다시 승인받고 design brief를 다시 실행하세요.');
    const latest = approvedPlanning(S); if (latest && latest.approval_id !== basis.approval) warns.push(`더 새로운 기획 승인(${latest.approval_id})이 있습니다. design brief를 다시 실행하세요.`);
  } else if (S.approvals.some((x) => x.data.stage === '02-planning')) warns.push('디자인 입력에 기준 기획 버전(planning_basis)이 없습니다. node paxis.mjs design brief');
  for (const p of B.proposals || []) if (p && p.status === 'adopted' && !p.decision) errs.push(`채택한 제안 “${p.idea}”에 결정 번호(decision)가 없습니다 — 제안은 결정으로만 확정됩니다.`);
  const decIds = new Set((S.decisions?.decisions || []).map((x) => x.id));
  const insIds = new Set(allInstructions(S).map((i) => i.id).filter(Boolean));
  // 팀 의견: 원문은 지시 기록(INS)에만 — 브리프에는 해석과 연결만
  for (const p of B.proposals || []) {
    if (!p || typeof p !== 'object') continue;
    if (p.ins && !insIds.has(p.ins)) errs.push(`제안 “${p.idea}”: 없는 지시 기록 ${p.ins}를 가리킵니다.`);
    if (!p.ins && !p.by) warns.push(`제안 “${p.idea}”: 원문(지시 기록 INS) 연결이나 제안자(by)가 없습니다 — 원문은 run note로 남기고 ins로 연결하세요.`);
    if (p.conflict === 'real' && !p.decision) warns.push(`제안 “${p.idea}”: 실제 충돌(real)인데 결정 번호가 없습니다 — 선택지와 영향을 정리해 결정으로 넘기세요.`);
    if (p.decision && !decIds.has(p.decision)) errs.push(`제안 “${p.idea}”: 없는 결정 ${p.decision}을 가리킵니다.`);
  }
  // AI의 가정: 사실·요구사항과 구분, 영향 큰 가정은 사람 확인 없이 확정 못 함
  for (const x of B.assumptions || []) {
    if (!x || typeof x !== 'object') { errs.push('assumptions: 항목은 { text, basis, impact, status } 형식이어야 합니다.'); continue; }
    if (x.impact === 'high' && x.status === 'confirmed' && !x.ins && !x.decision) errs.push(`가정 “${x.text}”: 영향이 큰 가정을 사람의 답(ins)이나 결정(decision) 없이 확정했습니다.`);
    if (x.impact === 'high' && (!x.status || x.status === 'open')) warns.push(`가정 “${x.text}”: 영향이 큰데 아직 열려 있습니다 — 질문하거나 결정으로 넘기세요.`);
    if (x.decision && !decIds.has(x.decision)) errs.push(`가정 “${x.text}”: 없는 결정 ${x.decision}을 가리킵니다.`);
  }
  // 감성어 해석(brand.want·avoid): Claude가 관찰 가능한 말로 풀어 되짚고, 사람이 답하면 확인됨(답·결정 연결)
  let wantOpen = 0; const wantWords = [];
  for (const [k, x] of [...(B.brand?.want || []).map((v) => ['want', v]), ...(B.brand?.avoid || []).map((v) => ['avoid', v])]) {
    const w = wantOf(x); if (!w.word) continue; wantWords.push(w.word);
    if (!w.observable) { warns.push(`인상 “${w.word}”(${k}): 관찰 가능한 해석(observable)이 없습니다 — 화면에서 보이는 말(위계·여백·타이포·색 비중·움직임)로 풀어 되짚으세요. 고정 공식(고급=금색)으로 바꾸지 않습니다.`); wantOpen++; continue; }
    if (w.status && !WANT_STATUS.includes(w.status)) errs.push(`인상 “${w.word}”: status는 ${WANT_STATUS.join('·')} 중 하나입니다.`);
    if (w.ins && !insIds.has(w.ins)) errs.push(`인상 “${w.word}”: 없는 지시 기록 ${w.ins}를 가리킵니다.`);
    if (w.decision && !decIds.has(w.decision)) errs.push(`인상 “${w.word}”: 없는 결정 ${w.decision}을 가리킵니다.`);
    if (['confirmed', 'revised'].includes(w.status) && !w.ins && !w.decision) errs.push(`인상 “${w.word}”: 확인됨으로 적었지만 사람의 답(ins)이나 결정(decision)이 없습니다 — 되짚은 말에 대한 답을 run note로 남기고 연결하세요.`);
    if (!['confirmed', 'revised'].includes(w.status)) wantOpen++;
  }
  // 참고 자료 해석: 자유도는 사람이 정하고(결정 번호), 충실형은 실제 이미지를 봐야 함
  for (const r of B.references || []) {
    const src = refSrc(r); if (!src) continue;
    // 들어온 길(사이트·이미지·Figma·아티팩트)마다 확인할 것
    const o = r && typeof r === 'object' ? r : {}; const kind = refKind(r);
    if (o.kind && !REF_KIND_KO[o.kind]) errs.push(`참고 “${src}”: kind는 ${Object.keys(REF_KIND_KO).join('·')} 중 하나입니다.`);
    if (kind === 'principle' && !loadPrinciples().some((x) => x.id === src)) errs.push(`참고 “${src}”: 공용 참고 원리(library/principles)에 없는 번호입니다 — paxis principle list로 확인하세요.`);
    if (kind === 'name' && !(o.captures || []).length) warns.push(`참고 “${src}”: 출처가 이름뿐입니다 — 사이트 주소·이미지·Figma 프레임으로 넣으면(paxis design ref) 팀이 같은 화면을 보고 짚을 수 있습니다.`);
    if (kind === 'figma' && !FIGMA_RE.test(src)) errs.push(`참고 “${src}”: Figma 참고는 figma.com 파일 주소여야 합니다(프레임은 node 칸 또는 주소의 node-id).`);
    if (kind === 'image' && !fs.existsSync(path.join(dir, src))) errs.push(`참고 “${src}”: 이미지 파일이 프로젝트에 없습니다 — paxis design ref로 넣으면 03-design/refs/에 복사됩니다.`);
    for (const c of o.captures || []) { if (!fs.existsSync(path.join(dir, c))) errs.push(`참고 “${src}”: 캡처 파일이 없습니다 — ${c}`); else if (!/\.(png|jpe?g|webp)$/i.test(c)) errs.push(`참고 “${src}”: 캡처는 PNG·JPG·WebP여야 합니다 — ${c}`); }
    if (['url', 'figma', 'artifact'].includes(kind) && o.seen === 'viewed' && !(o.captures || []).length) warns.push(`참고 “${src}”: 실제로 봤다고(seen: viewed) 적었지만 본 화면 캡처(captures)가 없습니다 — 캡처를 남기면 팀이 디렉팅 보드에서 같은 화면에 영역 의견을 남길 수 있습니다(paxis design ref --capture).`);
    for (const t of [...(o.take || []), ...(o.leave || [])]) if (t && typeof t === 'object' && t.role && !REF_ROLE_KO[t.role]) errs.push(`참고 “${src}”: 역할(role) ${t.role}은(는) ${Object.keys(REF_ROLE_KO).join('·')} 중 하나입니다.`);
    if (typeof r !== 'object' || !r.fidelity) { warns.push(`참고 “${src}”: 자유도가 정해지지 않아 ${FIDELITY_KO.faithful}으로 봅니다(정하려면 fidelity와 결정 번호).`); continue; }
    if (!['faithful', 'reinterpret', 'free'].includes(r.fidelity)) { errs.push(`참고 “${src}”: fidelity는 faithful·reinterpret·free 중 하나입니다.`); continue; }
    if (!r.decision || !decIds.has(r.decision)) errs.push(`참고 “${src}”: 자유도(${FIDELITY_KO[r.fidelity]})는 사람의 결정(decision, decisions.yaml의 DEC)으로 정합니다 — AI가 임의로 넓히거나 좁히지 않습니다.`);
    if (r.fidelity === 'faithful' && r.seen !== 'viewed') errs.push(`참고 “${src}”: 참고 충실형인데 실제 화면·이미지를 확인하지 않았습니다(seen: viewed). 주소만 읽고 봤다고 하지 않습니다.`);
    if (r.fidelity === 'faithful' && !(r.take || []).length) warns.push(`참고 “${src}”: 충실형인데 가져올 특징(take)이 비었습니다 — 무엇이 빠지면 의도 이탈인지 정할 수 없습니다.`);
    for (const g of r.regions || []) if (!g || !g.ins || !insIds.has(g.ins)) errs.push(`참고 “${src}”: 영역 표시(regions)는 디렉팅 보드 의견의 지시 번호(ins)를 가리켜야 합니다${g?.ins ? ` — 없는 번호 ${g.ins}` : ''}.`);
  }
  // 여러 참고를 섞을 때: 가져올 것마다 역할, 같은 역할을 둘 이상에서 가져오면 장면별 판단
  const refIds = (B.references || []).map((r) => r && typeof r === 'object' && r.id).filter(Boolean);
  if (new Set(refIds).size < refIds.length) errs.push('참고 자료 번호(id)가 겹칩니다.');
  const takers = (B.references || []).filter((r) => r && typeof r === 'object' && (r.take || []).length);
  if (takers.length >= 2) {
    const noRole = takers.filter((r) => r.take.some((t) => !t || typeof t !== 'object' || !t.role));
    if (noRole.length) warns.push(`참고 ${takers.length}개를 함께 씁니다 — 가져올 것(take)마다 역할(role: ${Object.values(REF_ROLE_KO).join('·')})을 적으세요. “A와 B를 섞어”가 색·사진까지 섞는 일로 번지지 않게 합니다: ${noRole.map(refSrc).join(', ')}`);
    const byRole = {}; for (const r of takers) for (const t of r.take) if (t && typeof t === 'object' && t.role) (byRole[t.role] ||= { refs: new Set(), scoped: true }).refs.add(refSrc(r)), (t.scene ? null : (byRole[t.role].scoped = false));
    for (const [role, v] of Object.entries(byRole)) if (v.refs.size > 1 && !v.scoped) warns.push(`${REF_ROLE_KO[role] || role}을(를) 참고 ${v.refs.size}개에서 가져옵니다(${[...v.refs].join(', ')}) — 장면별로 어느 쪽을 쓸지(take의 scene) 정하거나 승인 방향 규칙의 scope에 적으세요.`);
  }
  // 탐색 범위·한도(프로젝트별, 기본값 없음 — 넘으면 경고)
  const X = B.exploration || {};
  for (const sc of X.scenes || []) if (sc && typeof sc === 'object' && !sc.why_hard) warns.push(`대표 장면 “${sc.scene}”: 왜 어려운 장면인지(why_hard)가 없습니다 — 쉬운 장면만 고르지 않게 이유를 적으세요.`);
  if (fs.existsSync(path.join(dir, '03-design', 'expressions.yaml'))) { const E = expressionErrors(dir); errs.push(...E.errs); warns.push(...E.warns); } // 표현 기록은 선택 — 있을 때만 검사
  const dp = path.join(dir, '03-design', 'directions.yaml');
  const basicMode = projectMode(S.project) === 'basic'; // 기본 모드: 방향 비교는 탐색이 필요할 때만(결정 6)
  if (!fs.existsSync(dp)) { if (!basicMode) errs.push('03-design/directions.yaml이 없습니다(방향 후보 2~3개).'); }
  else {
    const D = readYaml(dp, { directions: [] }) || { directions: [] }; const ds = D.directions || [];
    errs.push(...schemaErrors('design-directions', D, '03-design/directions.yaml'));
    if (ds.length < 2 && !D.single && !basicMode) errs.push('방향 후보는 여러 안을 기본으로 합니다. 담당자가 방향을 지정했거나 승인된 방향을 이어가는 경우에는 directions.yaml에 single: { basis: assigned | approved }를 적고 한 안으로 진행하세요.');
    else if (ds.length < 2) warns.push(D.single ? `한 안으로 진행합니다(${D.single.basis === 'assigned' ? '담당자가 방향 지정' : '승인된 방향 이어가기'}).` : '한 안으로 진행합니다(기본 모드 — 방향 비교는 탐색이 필요할 때만).');
    const ids = new Set(ds.map((x) => x.id));
    for (const x of ds) for (const c of x.combines || []) if (!ids.has(c.from)) errs.push(`${x.id}: 조합에 쓴 ${c.from}이(가) 방향 후보에 없습니다.`);
    // 추천(결정 도움): Claude가 판단 기준에 대 보고 쓰고, 고르는 것은 AD
    const R = D.recommendation;
    if (R) {
      if (!ids.has(R.pick)) errs.push(`추천(recommendation.pick) ${R.pick}이(가) 방향 후보에 없습니다.`);
      const crit = (B.criteria || []).map((c) => String(typeof c === 'object' ? c.text || c.criterion || '' : c));
      const anchored = (R.why || []).some((w) => /REQ-\d/.test(w) || crit.some((c) => c && (w.includes(c) || c.includes(w))) || (B.priorities || []).some((p) => w.includes(String(p))));
      if (!anchored) warns.push('추천 근거(why)가 브리프의 판단 기준(criteria)·REQ·정보 우선순위 어느 것과도 이어지지 않습니다 — 취향이 아니라 기준에 대어 적으세요.');
      const ch = ds.find((x) => x.status === 'chosen');
      if (ch && ch.id !== R.pick) warns.push(`추천(${R.pick})과 다른 ${ch.id}을(를) 골랐습니다 — 괜찮습니다. 고른 이유는 결정 ${ch.decision || '(없음)'}에 남깁니다.`);
    } else if (ds.length >= 2 && !ds.some((x) => x.status === 'chosen')) warns.push('추천(recommendation)이 없습니다 — 후보를 판단 기준에 대 본 추천·근거·위험을 적으면 AD가 고르기 쉽습니다(고르는 것은 사람).');
    const critSet = new Set((B.criteria || []).map((c) => String(typeof c === 'object' ? c.text || c.criterion || '' : c)));
    for (const x of ds) for (const f of x.fit || []) if (!/^REQ-\d/.test(f.criterion) && critSet.size && !critSet.has(f.criterion)) warns.push(`${x.id}: 적합도 기준 “${f.criterion}”이(가) 브리프 criteria에 없습니다.`);
    for (const x of ds) for (const [k, f] of Object.entries(x.shots || {})) { if (!fs.existsSync(path.join(dir, f))) errs.push(`${x.id}: 비교 화면 캡처(${k})가 없습니다 — ${f}`); else if (!/\.(png|jpe?g|webp)$/i.test(f)) errs.push(`${x.id}: 비교 화면 캡처(${k})는 PNG·JPG·WebP여야 합니다 — ${f}`); }
    if (X.directions_max && ds.length > Number(X.directions_max)) warns.push(`방향 후보 ${ds.length}개 — 정한 탐색 한도(${X.directions_max}개)를 넘었습니다. 같은 방식으로 더 만들지 말고 입력·방향·제작 방식 중 무엇을 바꿀지 보고하세요.`);
    if (X.screens_per_direction) for (const x of ds) if ((x.previews || []).length > Number(X.screens_per_direction)) warns.push(`${x.id}: 미리보기 ${(x.previews || []).length}개 — 한도(${X.screens_per_direction}개)를 넘었습니다.`);
    if (X.decide_by && !ds.some((x) => x.status === 'chosen') && new Date().toISOString().slice(0, 10) > String(X.decide_by)) warns.push(`판단 시점(${X.decide_by})이 지났는데 아직 방향을 고르지 않았습니다.`);
    for (const x of ds) for (const pv of x.previews || []) if (fs.existsSync(path.join(dir, pv)) && !fs.statSync(path.join(dir, pv)).size) errs.push(`${x.id}: 미리보기 파일이 비어 있습니다 — ${pv}`);
    const base = ds.filter((x) => !(x.combines || []).length); // 조합 안은 원래 안의 부분을 일부러 다시 쓰므로 차이 검사에서 뺌
    const lead = new Set(base.map((x) => String(x.leads_with).trim())); const st = new Set(base.map((x) => String(x.structure).trim()));
    if (lead.size < base.length) errs.push('방향마다 먼저 보여 주는 것(leads_with)이 달라야 합니다 — 색만 다른 안은 방향 후보가 아닙니다.');
    if (st.size < base.length) errs.push('방향마다 정보 배치·탐색 구조(structure)가 달라야 합니다.');
    for (const x of ds) for (const pv of x.previews || []) if (!fs.existsSync(path.join(dir, pv))) errs.push(`${x.id}: 미리보기 파일이 없습니다 — ${pv}`);
    const chosen = ds.filter((x) => x.status === 'chosen');
    const decs = new Set((S.decisions?.decisions || []).map((x) => x.id));
    if (chosen.length > 1) errs.push('선택한 방향은 하나여야 합니다.');
    for (const x of ds.filter((y) => y.status !== 'candidate')) if (!x.decision || !decs.has(x.decision)) errs.push(`${x.id}: 선택·탈락에는 결정 번호(decision, decisions.yaml에 있는 DEC)가 필요합니다.`);
    // 표현 비교(variants): 고른 방향 안에서 구조·콘텐츠는 고정하고 표현 하나만 바꿔 본 장면들 — 방향 후보 차이 검사 대상이 아님
    const vIds = new Set();
    for (const v of D.variants || []) {
      if (vIds.has(v.id)) errs.push(`표현 비교 ${v.id}: 번호가 겹칩니다.`); vIds.add(v.id);
      const dv = ds.find((x) => x.id === v.direction);
      if (!dv) { errs.push(`표현 비교 ${v.id}: 방향 후보에 없는 ${v.direction}을(를) 가리킵니다.`); continue; }
      if (dv.status !== 'chosen') warns.push(`표현 비교 ${v.id}: ${v.direction}은(는) 아직 고른 방향이 아닙니다 — 표현 보정은 고른 방향 안에서 합니다(전체 방향 비교는 후보로).`);
      const keys = (v.options || []).map((o) => o.key);
      if (new Set(keys).size < keys.length) errs.push(`표현 비교 ${v.id}: 보기 key가 겹칩니다.`);
      for (const o of v.options || []) {
        if (!fs.existsSync(path.join(dir, o.preview))) errs.push(`표현 비교 ${v.id}-${o.key}: 미리보기 파일이 없습니다 — ${o.preview}`);
        if (o.shot && (!fs.existsSync(path.join(dir, o.shot)) || !/\.(png|jpe?g|webp)$/i.test(o.shot))) errs.push(`표현 비교 ${v.id}-${o.key}: 캡처가 없거나 PNG·JPG·WebP가 아닙니다 — ${o.shot}`);
      }
      if (!(v.fixed || []).length) warns.push(`표현 비교 ${v.id}: 고정한 것(fixed: 구조·콘텐츠·배치 등)을 적으세요 — 한 번에 하나만 바꿔야 무엇이 좋아졌는지 압니다.`);
      if (!v.recommendation) warns.push(`표현 비교 ${v.id}: Claude 추천(recommendation: pick·why)이 없습니다 — 보고 고르기 쉽게 추천과 이유를 적으세요(고르는 것은 사람).`);
      else if (!keys.includes(v.recommendation.pick)) errs.push(`표현 비교 ${v.id}: 추천 ${v.recommendation.pick}이(가) 보기에 없습니다.`);
      if (v.chosen && !keys.includes(v.chosen)) errs.push(`표현 비교 ${v.id}: 고른 보기 ${v.chosen}이(가) 없습니다.`);
      if (v.chosen && (!v.decision || !decs.has(v.decision))) errs.push(`표현 비교 ${v.id}: 고른 보기에는 결정 번호(decision)가 필요합니다 — paxis design variant ${v.id} --pick ${v.chosen} --reason … --by …`);
    }
    // 조절값이 시안·토큰에 실제로 들어갔는지(시안이 생긴 뒤에만)
    for (const x of chosen) { const rf = paramsReflected(dir, x.params); if (rf) for (const [k, fs_] of Object.entries(rf)) if (!fs_.length) warns.push(`${x.id}: 고른 조절값 --${k}: ${x.params[k]}이(가) 시안·tokens.css 어디에도 없습니다 — 기록한 값과 실제 화면이 다릅니다.`); }
    for (const x of [...chosen, ...(D.variants || []).filter((v) => v.chosen)]) if (!(x.from || []).length) warns.push(`${x.id}: 어디서 나왔는지(from: INS·REF·PRN·DEC 번호)가 없습니다 — 디자인 도출 과정 발표가 팀원의 말부터 이어 보여 주려면 출처가 필요합니다.`);
    if (chosen.length === 1 && wantOpen) warns.push(`확인 전 인상 해석 ${wantOpen}건으로 방향을 골랐습니다 — Claude가 해석을 짧게 되짚고 사람의 답을 연결하세요(brand.want·avoid의 status·ins).`);
    const vp = path.join(dir, '03-design', 'direction.yaml');
    if (chosen.length === 1) {
      if (!fs.existsSync(vp)) errs.push('방향을 골랐으면 03-design/direction.yaml(승인 방향 — DESIGN.md의 원본)을 쓰세요.');
      else {
        const V = readYaml(vp, {}); errs.push(...schemaErrors('direction', V, '03-design/direction.yaml')); if (V.chosen !== chosen[0].id) errs.push(`direction.yaml의 chosen(${V.chosen})이 고른 방향(${chosen[0].id})과 다릅니다.`);
        const all = ['hierarchy', 'layout', 'typography', 'imagery', 'motion', 'terms', 'states', 'dont'].flatMap((k) => V[k] || []);
        const plain = all.filter((x) => typeof x === 'string').length;
        if (plain) warns.push(`direction.yaml: 강도 표시가 없는 규칙 ${plain}건 — 기본 권장으로 봅니다. 필수 기준이면 { rule, level: required, scope, reason }으로 적으세요.`);
        const dontNoReason = (V.dont || []).filter((x) => typeof x === 'string' || !x.reason);
        if (dontNoReason.length) warns.push(`direction.yaml: 이유가 없는 금지 ${dontNoReason.length}건 — 금지는 기법·강도·배치·구현 중 무엇이 문제인지(scope)와 이유(reason)를 적습니다. 특정 실패를 기법 전체 금지로 넓히지 않습니다.`);
        // 인상 → 규칙: 확인된 인상이 어떤 규칙으로 구현되는지(rule.want)
        const ruleWants = new Set(all.filter((x) => typeof x === 'object').flatMap((x) => [].concat(x.want || [])));
        const ruleAvoids = new Set(all.filter((x) => typeof x === 'object').flatMap((x) => [].concat(x.avoid || [])));
        for (const w of ruleWants) if (!wantWords.includes(w)) warns.push(`direction.yaml: 규칙이 가리키는 인상 “${w}”이(가) 브리프 brand.want·avoid에 없습니다.`);
        const avoidWords = (B.brand?.avoid || []).map(wantOf).map((w) => w.word).filter(Boolean);
        for (const w of ruleAvoids) if (!avoidWords.includes(w)) warns.push(`direction.yaml: 규칙이 막는 인상(avoid) “${w}”이(가) 브리프 brand.avoid에 없습니다.`);
        const okStatus = (w) => ['confirmed', 'revised'].includes(w.status);
        // 원하는 인상은 구현하는 규칙(want:)으로, 피할 인상은 막는 규칙(avoid:)으로 잇는다(피할 인상에 want:를 요구하지 않음)
        const orphanWant = (B.brand?.want || []).map(wantOf).filter((w) => okStatus(w) && !ruleWants.has(w.word));
        const orphanAvoid = (B.brand?.avoid || []).map(wantOf).filter((w) => okStatus(w) && !ruleAvoids.has(w.word) && !ruleWants.has(w.word));
        if (orphanWant.length) warns.push(`확인된 인상 ${orphanWant.map((w) => `“${w.word}”`).join(', ')}이(가) 승인 방향 규칙 어디에도 연결되지 않았습니다 — 구현하는 규칙에 want: "<인상>"을 적으면 제작 요청 묶음에서 이어집니다.`);
        if (orphanAvoid.length) warns.push(`확인된 피할 인상 ${orphanAvoid.map((w) => `“${w.word}”`).join(', ')}을(를) 막는 규칙이 없습니다 — 그 인상을 막는 규칙(주로 dont)에 avoid: "<인상>"을 적으세요.`);
      }
    } else warns.push('아직 방향을 고르지 않았습니다(후보 비교 단계).');
  }
  report('디자인 입력·방향 검사', errs, warns);
  return errs.length ? EXIT.invalid : EXIT.ok;
}

// ---------- 디자인 디렉팅 보조(결정 도움) ----------
// 원본 서식을 지키며 YAML 칸 하나를 바꾼다(주석·여러 줄·한 줄 JSON 형식 유지): 있는 글자 칸은 값만 바꾸고, 새 칸은 그 묶음의 형식을 따른다.
export function yamlSetKey(doc, m, k, v) {
  const cur = m.get(k, true);
  if (YAML.isScalar(cur) && (v === null || typeof v !== 'object')) { cur.value = v; if (typeof v !== 'string' && cur.type !== 'PLAIN') cur.type = 'PLAIN'; return; }
  const nn = doc.createNode(v);
  const quoted = m.flow && YAML.isScalar(m.items[0]?.key) && m.items[0].key.type === 'QUOTE_DOUBLE'; // 한 줄 JSON 형식이면 새 칸도 따옴표
  if (m.flow && YAML.isCollection(nn)) nn.flow = true;
  if (quoted) { YAML.visit(nn, { Scalar(_, s) { if (typeof s.value === 'string') s.type = 'QUOTE_DOUBLE'; } }); if (YAML.isScalar(nn) && typeof v === 'string') nn.type = 'QUOTE_DOUBLE'; }
  if (cur !== undefined) m.set(k, nn);
  else { const key = doc.createNode(k); if (quoted) key.type = 'QUOTE_DOUBLE'; m.add(doc.createPair(key, nn)); }
}
// directions.yaml을 노드 단위로 고친다(writeDirections처럼 파일 전체를 다시 쓰지 않음 — 사람이 단 주석·여러 줄 서식 보존)
export function editDirections(dir, fn) {
  const p = path.join(dir, '03-design', 'directions.yaml');
  const doc = YAML.parseDocument(fs.readFileSync(p, 'utf8'));
  if (doc.errors.length) fail(`03-design/directions.yaml을 읽지 못했습니다: ${doc.errors[0].message}`);
  const find = (list, id) => (doc.get(list, true)?.items || []).find((it) => YAML.isMap(it) && String(it.get('id')) === id) || null;
  fn({ doc, find, set: (m, obj) => { for (const [k, v] of Object.entries(obj)) yamlSetKey(doc, m, k, v); } });
  fs.writeFileSync(p, doc.toString({ lineWidth: 0 }), 'utf8');
}
export function readDirections(dir) {
  const p = path.join(dir, '03-design', 'directions.yaml');
  if (!fs.existsSync(p)) fail('03-design/directions.yaml이 없습니다(방향 후보).');
  const D = readYaml(p, { directions: [] }) || { directions: [] }; D.directions ||= []; return D;
}
// AD가 고른 방향을 결정으로 남기고 후보 상태를 바꾼다(추천과 달라도 됨)
export function designChoose(dir, a) {
  const pick = a._[2]; const by = a.by && a.by !== true ? String(a.by) : null; const reason = a.reason && a.reason !== true ? String(a.reason) : null;
  if (!/^DIR-[A-Z]$/.test(pick || '') || !by || !reason) fail('사용법: design choose DIR-A --reason "고른 이유" --by 이름(AD) [--reject-others]', EXIT.usage);
  const D = readDirections(dir); const ch = D.directions.find((x) => x.id === pick);
  if (!ch) fail(`방향 후보에 없습니다: ${pick}`);
  if (D.directions.some((x) => x.status === 'chosen' && x.id !== pick)) fail('이미 고른 방향이 있습니다. 바꾸려면 그 후보의 상태를 먼저 되돌리는 결정을 남기세요(지난 결정은 고치지 않음).');
  const R = D.recommendation;
  const others = D.directions.filter((x) => x.id !== pick && x.status === 'candidate').map((x) => x.id);
  decisionAdd(dir, { ...a, _: [], decision: `디자인 방향 ${pick} ${ch.name} 선택${R?.pick ? (R.pick === pick ? '(추천과 같음)' : `(추천 ${R.pick}과 다름)`) : ''}${a['reject-others'] && others.length ? ` · ${others.join(', ')} 탈락` : ''}`, reason, by, stage: '03-design', about: [pick, ...others].join(','), run: undefined, alternatives: undefined });
  const decs = (readYaml(path.join(dir, 'decisions.yaml'), { decisions: [] }) || {}).decisions || []; const dec = decs[decs.length - 1].id;
  editDirections(dir, ({ find, set }) => {
    for (const x of D.directions) {
      if (x.id === pick) set(find('directions', x.id), { status: 'chosen', decision: dec });
      else if (a['reject-others'] && x.status === 'candidate') set(find('directions', x.id), { status: 'rejected', decision: dec });
    }
  });
  info(`✔ 방향 선택: ${pick} → ${dec}. 다음: 03-design/direction.yaml(승인 방향)을 쓰고 design check.`);
}
// 조절해 보고 고른 값 저장(design tune 화면이 이 명령을 만들어 줌)
export function designParams(dir, a) {
  const id = a._[2]; const by = a.by && a.by !== true ? String(a.by) : null; const vals = a.values && a.values !== true ? String(a.values) : null;
  if (!/^DIR-[A-Z]$/.test(id || '') || !by || !vals) fail('사용법: design params DIR-A --values "speed=0.6,blur=12px" --by 이름', EXIT.usage);
  const D = readDirections(dir); const x = D.directions.find((y) => y.id === id);
  if (!x) fail(`방향 후보에 없습니다: ${id}`);
  const out = {};
  for (const kv of vals.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = kv.match(/^([a-z][a-z0-9-]{0,39})=([^;{}<>"'\\]{1,40})$/i);
    if (!m) fail(`조절값 형식이 아닙니다: ${kv} (이름=값, 값에 ; { } < > 따옴표 금지)`);
    const v = m[2].trim(); const n = Number(v); out[m[1]] = Number.isFinite(n) && String(n) === v ? n : v;
  }
  x.params = { ...(x.params || {}), ...out }; x.params_by = by;
  editDirections(dir, ({ find, set }) => set(find('directions', id), { params: x.params, params_by: by }));
  info(`✔ ${id} 조절값 ${Object.keys(out).length}개 저장 — ${Object.entries(out).map(([k, v]) => `${k}=${v}`).join(', ')}`);
}
// 표현 비교에서 고른 보기를 결정으로 남긴다(추천과 달라도 됨)
export function designVariant(dir, a) {
  const id = a._[2]; const pick = a.pick && a.pick !== true ? String(a.pick) : null; const by = a.by && a.by !== true ? String(a.by) : null; const reason = a.reason && a.reason !== true ? String(a.reason) : null;
  if (!/^V\d+$/.test(id || '') || !pick || !by || !reason) fail('사용법: design variant V1 --pick b --reason "고른 이유" --by 이름', EXIT.usage);
  const D = readDirections(dir); const v = (D.variants || []).find((x) => x.id === id);
  if (!v) fail(`표현 비교에 없습니다: ${id} — directions.yaml의 variants에 먼저 적으세요.`);
  const o = (v.options || []).find((x) => x.key === pick); if (!o) fail(`${id}에 없는 보기입니다: ${pick}`);
  if (v.chosen && v.chosen !== pick) fail(`${id}는 이미 ${v.chosen}을(를) 골랐습니다. 바꾸려면 새 표현 비교(V번호)로 다시 보고 고르세요(지난 결정은 고치지 않음).`);
  const R = v.recommendation;
  decisionAdd(dir, { ...a, _: [], decision: `표현 비교 ${id}(${v.about}) ${pick} ${o.label} 선택${R?.pick ? (R.pick === pick ? '(추천과 같음)' : `(추천 ${R.pick}과 다름)`) : ''}`, reason, by, stage: '03-design', about: `${v.direction},${id}`, run: undefined, alternatives: undefined });
  const decs = (readYaml(path.join(dir, 'decisions.yaml'), { decisions: [] }) || {}).decisions || [];
  Object.assign(v, { chosen: pick, decision: decs[decs.length - 1].id, by });
  editDirections(dir, ({ find, set }) => set(find('variants', id), { chosen: pick, decision: v.decision, by }));
  info(`✔ 표현 비교 ${id}: ${pick} ${o.label} → ${v.decision}. 승인 방향(direction.yaml)의 해당 규칙에 반영하세요.`);
}
// 참고 자료 넣기 — 사이트 주소·이미지 파일·Figma 주소·아티팩트 주소 어느 길로 와도 같은 형식(브리프 references)으로
export function designRef(dir, a) {
  const src0 = a._[2] ? String(a._[2]) : null;
  if (!src0) fail('사용법: design ref <사이트 주소 | 이미지 파일 | Figma 주소 | 아티팩트 주소> [--label 이름] [--node 1:23] [--capture 캡처.png,…] [--seen] [--license "…"]\n  사이트·Figma는 본 화면을 캡처해 --capture로 함께 넣으면 실제로 본 것(seen: viewed)이 되고, 디렉팅 보드에서 팀이 같은 화면에 영역 의견을 남길 수 있습니다.', EXIT.usage);
  const bp = path.join(dir, 'briefs', '03-design.yaml'); if (!fs.existsSync(bp)) fail('briefs/03-design.yaml이 없습니다 — design brief를 먼저 실행하세요.');
  const doc = YAML.parseDocument(fs.readFileSync(bp, 'utf8'));
  const refs = (doc.get('references')?.toJSON?.() || doc.get('references') || []).map((r) => (typeof r === 'object' ? r : { source: r }));
  const opt = (k) => (a[k] && a[k] !== true ? String(a[k]) : null);
  const local = (p) => { for (const c of [path.isAbsolute(p) ? p : path.resolve(dir, p), path.resolve(process.cwd(), p)]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c; return null; };
  const isWeb = /^https?:\/\//i.test(src0);
  // 공용 참고 원리(PRN-…): 라이선스 없는 사이트에서 본 원리를 우리 말로 적은 것 — 캡처 없이 번호로만 가리킴
  const prn = /^PRN-\d{3,4}$/.test(src0) ? loadPrinciples().find((x) => x.id === src0) : null;
  if (/^PRN-/.test(src0) && !prn) fail(`공용 참고 원리에 없는 번호입니다: ${src0} — paxis principle list로 확인하세요.`);
  if (prn && a.capture) fail('참고 원리에는 캡처를 붙이지 않습니다(원리는 우리 말로 적은 기록) — 사이트 화면을 함께 보려면 그 사이트 주소를 따로 design ref로 넣으세요.');
  const srcFile = isWeb || prn ? null : local(src0);
  if (!isWeb && !prn && !srcFile) fail(`파일이 없습니다: ${src0}`);
  if (srcFile && !/\.(png|jpe?g|webp)$/i.test(srcFile)) fail('이미지 참고는 PNG·JPG·WebP 파일입니다(PDF·영상은 캡처해서 넣으세요).');
  const kind = srcFile ? 'image' : refKind(src0);
  const n = refs.reduce((m, r) => Math.max(m, Number(String(r.id || '').replace(/^REF-/, '')) || 0), 0) + 1;
  const prev = refs.find((r) => r.source === src0 || (srcFile && r.source && path.resolve(dir, r.source) === srcFile));
  const id = prev?.id || `REF-${String(n).padStart(2, '0')}`;
  const refDir = path.join(dir, '03-design', 'refs'); fs.mkdirSync(refDir, { recursive: true });
  const copyIn = (abs, tag) => { const to = path.join(refDir, `${id}-${tag}${path.extname(abs).toLowerCase()}`); if (path.resolve(abs) !== path.resolve(to)) fs.copyFileSync(abs, to); return path.relative(dir, to).replace(/\\/g, '/'); };
  const source = srcFile ? (path.resolve(srcFile).startsWith(path.resolve(refDir)) ? path.relative(dir, srcFile).replace(/\\/g, '/') : copyIn(srcFile, 'source')) : src0;
  const caps = [...new Set([...(prev?.captures || []), ...list(a.capture).map((c, i) => { const f = local(c); if (!f) fail(`캡처 파일이 없습니다: ${c}`); if (!/\.(png|jpe?g|webp)$/i.test(f)) fail(`캡처는 PNG·JPG·WebP입니다: ${c}`); return copyIn(f, `cap${(prev?.captures || []).length + i + 1}`); })])];
  if (a.seen && kind !== 'image' && !caps.length) fail('실제로 봤다는 표시(--seen)에는 본 화면 캡처(--capture)가 필요합니다 — 주소만 읽고 봤다고 하지 않습니다.');
  let node = opt('node');
  if (!node && kind === 'figma') { const m = src0.match(/[?&]node-id=([0-9]+)[-:]([0-9]+)/); if (m) node = `${m[1]}:${m[2]}`; }
  const seen = kind === 'image' || kind === 'principle' || a.seen || prev?.seen === 'viewed' ? 'viewed' : 'url-only';
  // 확인일(checked_at)은 실제 화면·이미지를 본 참고에만 — 주소만 넣은 참고는 넣은 날(added_at)만 남겨 “확인함”으로 읽히지 않게
  const entry = { ...(prev || {}), id, source, kind, ...(opt('label') ? { label: opt('label') } : prn && !prev?.label ? { label: prn.title } : {}), ...(node ? { node } : {}), ...(caps.length ? { captures: caps } : {}), seen, ...(seen === 'viewed' ? { checked_at: localDate() } : { added_at: prev?.added_at || localDate() }), ...(opt('license') ? { license: opt('license') } : {}) };
  if (seen !== 'viewed') delete entry.checked_at;
  if (prn && !prev) Object.assign(entry, { ...(prn.take ? { take: prn.take.map((t) => ({ what: t, role: prn.role })) } : {}), ...(prn.leave ? { leave: [...prn.leave] } : {}) }); // 원리의 가져올 것·안 가져올 것을 출발점으로(프로젝트에 맞게 고침)
  // 브리프는 노드 단위로 고친다 — 다른 참고·다른 칸의 주석과 여러 줄 서식을 그대로 둔다
  const seqNode = doc.get('references', true);
  if (!YAML.isSeq(seqNode) || (!seqNode.items.length && seqNode.flow)) doc.set('references', doc.createNode([entry]));
  else {
    const at = prev ? seqNode.items.findIndex((it) => (YAML.isMap(it) ? it.get('id') === prev.id && prev.id || it.get('source') === prev.source : YAML.isScalar(it) && it.value === prev.source)) : -1;
    if (at >= 0 && YAML.isMap(seqNode.items[at])) { const m = seqNode.items[at]; for (const [k, v] of Object.entries(entry)) if (JSON.stringify(m.get(k, false)?.toJSON?.() ?? m.get(k)) !== JSON.stringify(v)) yamlSetKey(doc, m, k, v); if (seen !== 'viewed' && m.has('checked_at')) m.delete('checked_at'); }
    else if (at >= 0) seqNode.items[at] = doc.createNode(entry);
    else seqNode.items.push(doc.createNode(entry));
  }
  fs.writeFileSync(bp, doc.toString({ lineWidth: 0 }), 'utf8');
  info(`✔ 참고 ${id} ${REF_KIND_KO[kind]}${prev ? ' 갱신' : ' 추가'} — ${entry.label || source}${caps.length ? ` · 캡처 ${caps.length}장` : ''}${entry.seen === 'viewed' ? ' · 실제 화면 확인' : ' · 아직 주소만(캡처를 넣으면 확인됨)'}`);
  info('  다음: 자유도(fidelity — 사람이 결정), 가져올 것·가져오지 않을 것(take·leave, 역할 role)을 브리프에 적습니다. 캡처는 내부 검토용 — 외부 사이트 캡처를 고객 공유·공개 저장소에 넣기 전에 라이선스를 확인하세요.');
}
// 미리보기 HTML에 조절 패널을 붙인 사본(<이름>.tune.html, 같은 폴더 — 상대 경로 유지). 조절할 곳은 미리보기가 data-paxis-param으로 드러낸다.
export function designTune(dir, a) {
  const src = a._[2]; const id = a.direction && a.direction !== true ? String(a.direction) : null;
  if (!src || !/^DIR-[A-Z]$/.test(id || '')) fail('사용법: design tune <미리보기.html> --direction DIR-A [--out 파일]\n  미리보기에서 조절할 요소에 data-paxis-param="이름:최소:최대:간격[:단위]"(여럿은 ;)을 달면, 그 요소의 CSS 변수 --이름을 슬라이더로 바꿔 볼 수 있습니다.', EXIT.usage);
  const sp = path.resolve(dir, src); if (!fs.existsSync(sp)) fail(`미리보기 파일이 없습니다: ${src}`);
  const html = fs.readFileSync(sp, 'utf8');
  if (!/data-paxis-param\s*=/.test(html)) fail('이 미리보기에는 조절할 곳(data-paxis-param)이 없습니다 — 필요한 표현에만 붙입니다(모든 결과물에 강제하지 않음).');
  const D = fs.existsSync(path.join(dir, '03-design', 'directions.yaml')) ? readDirections(dir) : { directions: [] };
  const saved = D.directions.find((x) => x.id === id)?.params || {};
  const cmd = `node "${path.join(LIB, 'tools', 'paxis.mjs').replace(/\\/g, '/')}" --project "${dir.replace(/\\/g, '/')}" design params ${id}`;
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const panel = `<!-- P.AXIS 조절 패널(design tune) — 사본에만 붙음 -->
<style>${uiTokensCss({ prefix: 'px-', scope: '#paxis-tune' })}
#paxis-tune{position:fixed;right:12px;bottom:12px;z-index:2147483647;box-sizing:border-box;width:min(320px,calc(100vw - 24px));max-height:70vh;overflow:auto;background:var(--px-color-surface);color:var(--px-color-text-primary);font:13px/1.5 var(--px-font-family-base);letter-spacing:-0.01em;border-radius:var(--px-radius-card);box-shadow:0 8px 28px rgba(79,42,163,.18);padding:16px}#paxis-tune h2{font-size:14px;font-weight:700;margin:0 0 8px}#paxis-tune label{display:block;margin:10px 0 2px;color:var(--px-color-text-secondary)}#paxis-tune input[type=range]{width:100%;accent-color:var(--px-color-primary)}#paxis-tune output{float:right;color:var(--px-color-primary);font-weight:700;font-variant-numeric:tabular-nums}#paxis-tune button{margin-top:12px;width:100%;min-height:44px;border:0;border-radius:var(--px-radius-control);background:var(--px-color-primary);color:#fff;font:inherit;font-weight:700;cursor:pointer}#paxis-tune textarea{box-sizing:border-box;width:100%;height:72px;margin-top:8px;background:var(--px-color-surface-subtle);color:var(--px-color-text-primary);border:1px solid var(--px-color-border-strong);border-radius:var(--px-radius-control);font:12px ui-monospace,monospace}#paxis-tune .x{float:right;background:none;color:var(--px-color-text-secondary);width:auto;min-height:0;margin:0;padding:0 4px}</style>
<aside id="paxis-tune" aria-label="조절 패널"><button type="button" class="x" aria-label="패널 접기·펼치기" onclick="var b=this.parentNode.querySelector('.b');b.hidden=!b.hidden">–</button><h2>조절해 보기 · ${id}</h2><div class="b"></div></aside>
<script>(()=>{const saved=${js(saved)};const cmd=${js(cmd)};const box=document.querySelector('#paxis-tune .b');const rows=[];
document.querySelectorAll('[data-paxis-param]').forEach(el=>{el.getAttribute('data-paxis-param').split(';').map(s=>s.trim()).filter(Boolean).forEach(spec=>{const [name,min,max,step,unit='']=spec.split(':');if(!/^[a-z][a-z0-9-]*$/i.test(name||''))return;const cur=parseFloat(saved[name]??getComputedStyle(el).getPropertyValue('--'+name));const id='pt-'+name+'-'+rows.length;const lab=document.createElement('label');lab.htmlFor=id;lab.textContent=name;const out=document.createElement('output');out.htmlFor=id;const r=document.createElement('input');Object.assign(r,{type:'range',id,min,max,step:step||'any'});r.value=Number.isFinite(cur)?cur:min;const set=()=>{el.style.setProperty('--'+name,r.value+unit);out.textContent=r.value+unit;};r.addEventListener('input',set);lab.append(out);box.append(lab,r);set();rows.push({name,r,unit});});});
const b=document.createElement('button');b.type='button';b.textContent='고른 값 저장 명령 만들기';const ta=document.createElement('textarea');ta.setAttribute('aria-label','저장 명령');ta.readOnly=true;b.onclick=()=>{const v=rows.map(x=>x.name+'='+x.r.value+x.unit).join(',');ta.value=cmd+' --values "'+v+'" --by "이름"';ta.select();try{navigator.clipboard.writeText(ta.value)}catch(e){}};box.append(b,ta);})();</script>`;
  const out = a.out && a.out !== true ? path.resolve(dir, String(a.out)) : sp.replace(/\.html?$/i, '') + '.tune.html';
  const idx = html.toLowerCase().lastIndexOf('</body>');
  fs.writeFileSync(out, idx >= 0 ? html.slice(0, idx) + panel + '\n' + html.slice(idx) : html + panel, 'utf8');
  info(`✔ 조절 화면 → ${path.relative(dir, out)} — 값을 바꿔 보고 “고른 값 저장 명령”을 실행하면 directions.yaml의 ${id}.params에 남습니다(사본은 결과물이 아님).`);
}
export function designHandoff(dir, a) {
  const S = load(dir); const D = readDirections(dir);
  const ch = D.directions.find((x) => x.status === 'chosen');
  if (!ch) fail('아직 고른 방향이 없습니다 — design choose로 먼저 고르세요.');
  const vp = path.join(dir, '03-design', 'direction.yaml');
  if (!fs.existsSync(vp)) fail('03-design/direction.yaml(승인 방향)이 없습니다.');
  const V = readYaml(vp, {}) || {}; const B = readYaml(path.join(dir, 'briefs', '03-design.yaml'), {}) || {};
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  const out = path.resolve(dir, a.out && a.out !== true ? String(a.out) : '03-design/handoff.md');
  const link = (f) => path.relative(path.dirname(out), path.join(dir, f)).replace(/\\/g, '/').replace(/ /g, '%20');
  const apD = S.approvals.map((x) => x.data).filter((d) => d.stage === '03-design' && d.status === 'approved' && (d.artifacts || []).some((t) => path.normalize(t.locator) === path.normalize('03-design/direction.yaml') && sameHash(dir, t.locator, t.sha256))).sort((x, y) => String(y.approved_at).localeCompare(String(x.approved_at)))[0];
  const apArt = new Map((apD?.artifacts || []).map((t) => [path.normalize(t.locator), t.sha256]));
  const apState = (f) => (!apD ? '승인 전' : !apArt.has(path.normalize(f)) ? '승인 기록에 없음' : sameHash(dir, f, apArt.get(path.normalize(f))) ? `승인 판(${apD.approval_id})` : '승인 뒤 바뀜 — 확인 필요');
  const ins = new Map(allInstructions(S).filter((i) => i.id).map((i) => [i.id, i]));
  const one = (s) => String(s ?? '').replace(/\n+/g, ' ');
  const rule = (x) => (typeof x === 'string' ? `- ${x}` : `- [${RULE_LEVEL_KO[x.level] || x.level || '권장'}] ${x.rule}${x.scope ? ` — 범위: ${x.scope}` : ''}${x.reason ? ` — 이유: ${x.reason}` : ''}${x.want ? ` — 인상: ${[].concat(x.want).join(', ')}` : ''}`);
  const dec = (S.decisions?.decisions || []).find((d) => d.id === ch.decision);
  const R = D.recommendation;
  const linked = new Set();
  const regionLine = (id, note) => { const i = ins.get(id); linked.add(id); return `- 짚은 영역 ${id}${i?.region ? ` [${i.region.label || '이미지'} · x${i.region.rect[0]} y${i.region.rect[1]} w${i.region.rect[2]} h${i.region.rect[3]}%${/^\/_blob\//.test(i.region.image) ? ` · ${i.region.image}` : ''}]` : ''}: ${one(note || i?.text || '')}`; };
  const refs = (B.references || []).map((r) => {
    const src = refSrc(r); if (!src) return null;
    const o = typeof r === 'object' ? r : {}; const kind = refKind(r);
    const name = o.label || (kind === 'image' ? path.basename(src) : src);
    const lines = [`### ${o.id ? `${o.id} ` : ''}${name} — ${REF_KIND_KO[kind] || kind} · ${FIDELITY_KO[o.fidelity || 'faithful']}${o.decision ? `(${o.decision})` : ''}${o.seen === 'viewed' ? '' : ' · 실제 화면 미확인'}`];
    const pr = kind === 'principle' ? loadPrinciples().find((x) => x.id === src) : null;
    if (pr) lines.push(`- 원리(${REF_ROLE_KO[pr.role] || pr.role}): ${one(pr.principle)}${pr.situation ? ` — 상황: ${one(pr.situation)}` : ''}${(pr.avoid_when || []).length ? ` — 맞지 않는 상황: ${pr.avoid_when.join(' / ')}` : ''}`);
    else if (kind !== 'image') lines.push(`- 출처: ${src}${o.node ? ` · 프레임 ${o.node}` : ''}${o.seen === 'viewed' && o.checked_at ? ` · 확인일 ${o.checked_at}` : o.seen === 'url-only' ? ' · 주소만 기록, 화면 확인 안 함' : ''}${o.license ? ` · 권리: ${o.license}` : ''}`);
    const caps = o.captures || (kind === 'image' ? [src] : []);
    if (caps.length) lines.push(`- 본 화면: ${caps.map((c, i) => `![${name} ${i + 1}](${link(c)})`).join(' ')}`);
    for (const [k, ko] of [['take', '가져올 것'], ['keep', '그대로 유지'], ['reinterpret', '재해석할 것'], ['leave', '가져오지 않을 것'], ['compare', '비교할 장면']]) if ((o[k] || []).length) lines.push(`- ${ko}: ${o[k].map(refItem).join(' / ')}`);
    for (const g of o.regions || []) lines.push(regionLine(g.ins, g.note));
    if (o.id) for (const i of ins.values()) if (i.region?.ref === o.id && !linked.has(i.id)) lines.push(regionLine(i.id));
    return lines.join('\n');
  }).filter(Boolean);
  const loose = [...ins.values()].filter((i) => i.region && !linked.has(i.id));
  const reacts = [...ins.values()].filter((i) => i.reaction?.direction === ch.id);
  const ep = path.join(dir, '03-design', 'expressions.yaml');
  const E = fs.existsSync(ep) ? (readYaml(ep, { expressions: [] }) || {}).expressions || [] : [];
  const RK = ['hierarchy', 'layout', 'typography', 'imagery', 'motion', 'terms', 'states', 'dont'];
  const req = RK.flatMap((k) => (V[k] || []).filter((x) => typeof x === 'object' && x.level === 'required'));
  const opens = (V.open_areas || B.open_areas || []);
  // 기준 화면: 고른 안의 미리보기·캡처(승인 판인지 함께)
  const basis = [...(ch.previews || []).map((f) => `- 미리보기: [${f}](${link(f)}) — ${apState(f)}`), ...Object.entries(ch.shots || {}).map(([k, f]) => `- ${k === 'desktop' ? '데스크톱' : '모바일'} 캡처(${apState(f)}): ![${ch.id} ${k}](${link(f)})`)];
  const vs = (D.variants || []).filter((v) => v.direction === ch.id);
  const vLine = (v) => { const o = (v.options || []).find((x) => x.key === v.chosen); return v.chosen ? `- **${v.id} ${v.about}: ${v.chosen} ${o?.label || ''}** — 결정 ${v.decision || '-'}${v.recommendation ? ` · 추천 ${v.recommendation.pick}${v.recommendation.pick === v.chosen ? '(같음)' : '(다름)'}` : ''}${(v.fixed || []).length ? ` · 고정: ${v.fixed.join(', ')}` : ''}${o ? ` · [미리보기](${link(o.preview)})${o.shot ? ` ![${v.id}-${v.chosen}](${link(o.shot)})` : ''}` : ''}` : `- ${v.id} ${v.about}: 아직 고르지 않음(보기 ${(v.options || []).map((x) => x.key).join('·')}${v.recommendation ? ` · 추천 ${v.recommendation.pick}` : ''}) — 제작 전에 고르세요`; };
  // 인상(감성어) → 관찰되는 결과 → 규칙
  const wants = [...(B.brand?.want || []).map((x) => ['원함', wantOf(x)]), ...(B.brand?.avoid || []).map((x) => ['피함', wantOf(x)])].filter(([, w]) => w.word);
  const rulesFor = (word) => RK.flatMap((k) => (V[k] || []).filter((x) => typeof x === 'object' && [].concat(x.want || []).includes(word)).map((x) => x.rule));
  // 조절값 반영 여부
  const rf = paramsReflected(dir, ch.params);
  // 모션: 승인 방향의 모션 규칙과 화면 모션 확인(M-08) 기록
  const Q = (readYaml(path.join(dir, 'qa.yaml'), { items: [] }) || {}).items || [];
  const m08 = Q.filter((q) => q.check === 'M-08');
  // 최근 작업 요청(있으면)과 다음 요청 초안
  const orders = [...ins.values()].filter((i) => i.order).sort((x, y) => String(y.at).localeCompare(String(x.at)));
  const lastOrder = orders[0]; const curSha = fileHash(vp);
  const draft = { mode: 'build', keep: [...req.map((x) => x.rule), `기준 화면: ${(ch.previews || [])[0] || ch.id}의 “${ch.leads_with}” 먼저 보여 주기와 구조(${ch.structure})`, ...vs.filter((v) => v.chosen).map((v) => `${v.id} ${v.about}: ${(v.options || []).find((x) => x.key === v.chosen)?.label || v.chosen}`)], change: [], free: opens.map((x) => (typeof x === 'string' ? x : x.rule)), targets: [], done_when: ['기준 화면과 같은 장면을 나란히 캡처해 유지할 특징이 남았는지 대조(C-09)', ...((V.motion || []).length ? ['모션: 실제 화면에서 시작·순서·인지·다시 보기 확인(M-08)'] : []), ...(B.criteria || []).map((c) => (typeof c === 'object' ? c.text || c.criterion : String(c)))] };
  const lines = [`# 제작 요청 묶음 — ${P.name || '프로젝트'}`, '',
    '> 이 화면을 기준으로 → 이 특징은 유지하고 → 이번에는 이 부분을 바꾸며 → 이 장면에서 결과를 확인한다.', '',
    `- 상태: ${apD ? `**승인됨** ${apD.approval_id}(${apD.approver}, ${String(apD.approved_at).slice(0, 10)})` : '**승인 전 초안** — 제작 입력으로 쓰기 전에 3단계 승인(direction.yaml 포함)을 받으세요'}`,
    `- 만든 때: ${localDate()} · 디자인 프로필: ${P.design_profile || '-'} · 자세한 규칙: 03-design/DESIGN.md`, '',
    '## 1. 승인 방향', '', `**${ch.id} ${ch.name}** — 먼저 보여 주는 것: ${ch.leads_with} · 구조: ${ch.structure}`, '',
    ...(V.why ? [`왜: ${one(V.why)}`, ''] : []),
    `- 고른 결정: ${ch.decision || '-'}${dec ? ` — ${one(dec.reason)}(${dec.by})` : ''}`,
    R ? `- Claude 추천: ${R.pick}${R.pick === ch.id ? '(고른 안과 같음)' : '(고른 안과 다름 — 결정 이유 참고)'} · 근거: ${(R.why || []).join(' / ')} · 위험: ${(R.risks || []).join(' / ')}` : '- Claude 추천: 없음',
    `- 잘 해결하는 것: ${(ch.solves || []).join(', ')} · 양보한 것: ${(ch.tradeoffs || []).join(', ')}`, '',
    '### 기준 화면(이 화면을 기준으로)', '', ...(basis.length ? basis : ['- (미리보기·캡처 없음 — directions.yaml의 previews·shots를 채우세요. 기준 화면 없이 넘기면 작업자가 말로만 다시 해석합니다)']), '',
    '### 고른 표현(표현 비교 결과)', '', ...(vs.length ? vs.map(vLine) : ['- (표현 비교 없음)']), '',
    '### 원하는 인상 → 화면에서 보이는 것 → 규칙', '', ...(wants.length ? wants.map(([k, w]) => { const rs = rulesFor(w.word); return `- ${k} “${w.word}” — ${w.observable ? one(w.observable) : '(관찰 가능한 해석 없음)'} · ${WANT_STATUS_KO[w.status] || WANT_STATUS_KO.proposed}${w.ins ? `(${w.ins})` : ''}${rs.length ? ` → 규칙: ${rs.join(' / ')}` : ''}`; }) : ['- (브리프 brand.want·avoid 없음)']), '',
    '### 꼭 지킬 규칙(필수)', '', ...(req.length ? req.map(rule) : ['- (필수 표시 규칙 없음)']), '- 나머지 권장 규칙은 DESIGN.md', '',
    '## 2. 참고한 부분', '', ...(refs.length ? refs : ['- (참고 자료 없음)']),
    ...(loose.length ? ['', `> 브리프에 아직 정리되지 않은 영역 의견 ${loose.length}건: ${loose.map((i) => `${i.id}(${i.by})`).join(', ')} — 브리프 references.regions에 연결하거나 반영하지 않을 이유를 남기세요.`] : []), '',
    '## 3. 실제 콘텐츠', '', ...((B.real_content || []).length ? B.real_content.map((c) => `- ${typeof c === 'string' ? c : JSON.stringify(c)}`) : ['- (없음 — 가장 긴 제목·본문 길이를 브리프 real_content에 적으세요)']), '',
    '## 4. 고른 조절값', '', ...(Object.keys(ch.params || {}).length ? [...Object.entries(ch.params).map(([k, v]) => `- \`--${k}\`: ${v}${rf ? (rf[k].length ? ` — 반영됨(${rf[k].join(', ')})` : ' — **시안·토큰에 아직 없음**') : ''}`), `- 정한 사람: ${ch.params_by || '-'}`] : ['- (없음)']), '',
    '## 5. 모션 확인', '', ...((V.motion || []).length ? [...V.motion.map(rule), `- 확인 방법: 코드에 animation이 있다는 것만으로 끝내지 않고 실제 화면에서 시작 시점·움직이는 순서·인지되는지·다시 보기를 봅니다(검수 M-08). 기록: ${m08.length ? m08.map((q) => `${q.target} ${q.result}`).join(', ') : '아직 없음'}`] : ['- (승인 방향에 모션 규칙 없음)']), '',
    '## 6. 쓴 표현·소스·버전', '', ...(E.length ? E.map((x) => `- ${x.id} ${x.name}(${x.kind}) — 소스: ${[...(x.assets?.source || []), x.assets?.preview].filter(Boolean).join(', ') || '-'}${x.assets?.version ? ` · 버전 ${x.assets.version}` : ''} · 권리: ${x.rights?.owner}/${x.rights?.reuse}${x.settings ? ` · 설정: ${one(JSON.stringify(x.settings))}` : ''}`) : ['- (표현 기록 없음)']), '',
    '## 7. 열린 영역(새로 탐색해도 되는 곳)', '', ...(opens.length ? opens.map((x) => (typeof x === 'string' ? `- ${x}` : rule(x))) : ['- (없음 — 정해진 것 밖으로 넓히지 않습니다)']), '',
    '## 8. 팀 반응(결정 아님)', '', ...(reacts.length ? reacts.map((i) => `- ${i.reaction.stance === 'like' ? '좋아요' : '우려'} · ${i.by}(${i.id}): ${one(i.text).replace(/^\[[^\]]*\]\s*/, '')}`) : ['- (없음)']), '',
    '## 9. 다음 작업 요청', '',
    ...(lastOrder ? [`- 최근 요청: ${lastOrder.id}(${lastOrder.run?.run_id || '-'}, ${lastOrder.order.mode || '-'}) — 기준 승인 방향 ${lastOrder.order.basis?.direction_sha256 === curSha ? '지금과 같음' : '**그 뒤 바뀜 — 새 요청으로**'}`, ...['keep', 'change', 'free', 'done_when'].filter((k) => (lastOrder.order[k] || []).length).map((k) => `  - ${{ keep: '유지', change: '바꿀 것', free: '자유 제안', done_when: '완료 근거' }[k]}: ${lastOrder.order[k].join(' / ')}`), ''] : []),
    '아래 초안을 파일로 저장해 `change`(이번에 바꿀 것)와 `targets`를 채운 뒤 `run start … --order-file <파일>`로 넘깁니다.', '', '```yaml', YAML.stringify(draft, { lineWidth: 0 }).trimEnd(), '```', ''];
  // 파생 기록: 머리 주석에 본문 지문을 넣어 pr-check가 “도구가 만든 그대로”인지 확인(실행 밖에서 만들어도 됨, 손으로 고치면 잡힘)
  const body = lines.join('\n');
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, `${HANDOFF_HEAD} 지문 sha256:${sha256(body)} -->\n${body}`, 'utf8');
  info(`✔ 제작 요청 묶음 → ${path.relative(dir, out)} (${apD ? `승인 ${apD.approval_id} 기준` : '승인 전 초안'} · 기준 화면 ${basis.length}건 · 고른 표현 ${vs.filter((v) => v.chosen).length}건 · 참고 ${refs.length}건 · 조절값 ${Object.keys(ch.params || {}).length}개 · 표현 ${E.length}건${loose.length ? ` · 정리 전 영역 의견 ${loose.length}건` : ''})`);
}
// ---------- 검수(디자인·화면 품질) ----------
export function loadChecks(dir) {
  const out = new Map();
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  for (const p of [path.join(LIB, 'profiles', 'common', 'checks.yaml'), ...(P.design_profile ? [path.join(LIB, 'profiles', P.design_profile, 'checks.yaml')] : [])]) for (const c of (readYaml(p, { checks: [] }) || {}).checks || []) out.set(c.id, c);
  return out;
}
export function qaCmd(dir, sub, a) {
  const qp = path.join(dir, 'qa.yaml'); const Q = readYaml(qp, { items: [] }) || { items: [] }; Q.items ||= [];
  const checks = loadChecks(dir);
  if (sub === 'add') {
    const target = a._[2]; const by = a.by && a.by !== true ? String(a.by) : null;
    const areas = ['basic', 'consistency', 'craft']; const results = ['pass', 'fail', 'deviation', 'unverified', 'na', 'suggestion'];
    const c = a.check && a.check !== true ? checks.get(String(a.check)) : null;
    if (a.check && a.check !== true && !c) fail(`검수표에 없는 항목입니다: ${a.check}`);
    const area = a.area && a.area !== true ? String(a.area) : c?.area;
    if (!target || !areas.includes(area) || !results.includes(a.result) || !by) fail('사용법: qa add <대상(파일·SCR·컴포넌트)> --result pass|fail|deviation|unverified|na|suggestion --by 이름 [--basis 어긋난 기준] [--impact 영향] [--fix 해결] [--keep 유지할 매력] [--changes 바뀌는 것] [--decision DEC] [--check B-01] [--area basic|consistency|craft] [--note 내용] [--evidence 근거] [--evidence-kind tool|screenshot|interaction|source-review|manual] [--next 추가 확인 방법] [--source 검수 주체]', EXIT.usage);
    if (a.result === 'unverified' && (!a.next || a.next === true)) fail('unverified(확인 못함)는 --next로 추가로 확인할 방법을 적어야 합니다.');
    if (['fail', 'na', 'suggestion'].includes(a.result) && (!a.note || a.note === true)) fail(`${a.result}는 --note로 내용·이유를 적어야 합니다.`);
    const opt = (k) => (a[k] && a[k] !== true ? String(a[k]) : null);
    if (a.result === 'deviation') {
      if (!opt('basis') || !opt('impact')) fail('deviation(승인 의도 이탈)은 --basis(어긋난 기준: direction.yaml 규칙·ref:<참고 자료>·DEC)와 --impact(실제 영향)가 필요합니다. 표현이 낯설다는 것만으로는 이탈이 아닙니다.');
      if (area === 'basic') fail('deviation은 일관성·완성도 영역의 판정입니다. 필수 기준 위반은 fail로 남기세요.');
      const b = opt('basis');
      if (b.startsWith('ref:')) {
        const ref = (briefOf(dir).references || []).find((r) => refSrc(r) === b.slice(4));
        if (!ref) fail(`브리프 references에 없는 참고 자료입니다: ${b.slice(4)}`);
        const fid = refFidelity(ref);
        if (fid === 'free') fail(`${b.slice(4)}는 ${FIDELITY_KO.free}입니다 — 참고와 표현이 다른 것은 이탈이 아닙니다. 목적·사용자·브랜드에 맞지 않으면 근거와 함께 fail, 아니면 suggestion으로 남기세요.`);
        if (fid === 'reinterpret' && !opt('note')) fail('재해석형 참고의 이탈은 --note로 “어떤 원리가 프로젝트 목적에 맞게 변환되지 않았는지”를 적어야 합니다.');
      }
    }
    if (['fail', 'deviation'].includes(a.result) && area !== 'basic' && (!opt('keep') || !opt('impact') || !opt('fix'))) fail('일관성·완성도의 문제·이탈에는 --keep(살려야 할 핵심 표현과 위치), --impact(실제 영향), --fix(핵심 표현을 유지하며 해결할 방법)를 함께 적습니다 — 문제만 지우다 개성까지 지우지 않게.');
    if (opt('decision') && !new Set((load(dir).decisions?.decisions || []).map((x) => x.id)).has(opt('decision'))) fail(`없는 결정: ${opt('decision')}`);
    if (a.result === 'pass' && !c && !opt('evidence')) fail('검수표 항목 없이 통과를 남기려면 --evidence로 실제 확인한 근거를 적으세요(체크리스트 밖의 표현도 근거로 평가).');
    const EK = ['tool', 'screenshot', 'interaction', 'source-review', 'manual', 'reference-compare', 'visual-regression']; // schemas/qa.schema.json evidence_kind과 같게
    if (a['evidence-kind'] && a['evidence-kind'] !== true && !EK.includes(String(a['evidence-kind']))) fail(`--evidence-kind는 ${EK.join('·')} 중 하나입니다(받은 값: ${a['evidence-kind']}) — 잘못 남기면 검토 요청 검사(pr-check)에서 막힙니다.`, EXIT.usage);
    if (a.result === 'pass' && c?.how === 'interaction' && a['evidence-kind'] !== 'interaction') fail(`${c.id}는 실제 조작으로 확인하는 항목입니다. 캡처·코드만으로는 통과로 볼 수 없습니다 — --evidence-kind interaction으로 확인했거나, 못 했으면 unverified.`);
    if (a.result === 'pass' && area === 'craft' && /claude|ai|impeccable|gpt/i.test(String(a.source || by))) fail('디자인 완성도(craft)는 사람(AD)이 판단합니다. 도구·AI 의견은 suggestion으로 남기세요.');
    const n = Q.items.reduce((m, x) => Math.max(m, seqOf(x.id)), 0) + 1;
    const it = { id: tagged(`QA-${String(n).padStart(3, '0')}`), target, ...(c ? { check: c.id } : {}), area, result: a.result, ...(a.note && a.note !== true ? { note: String(a.note) } : {}), ...(a.evidence && a.evidence !== true ? { evidence: String(a.evidence) } : {}), ...(a['evidence-kind'] && a['evidence-kind'] !== true ? { evidence_kind: String(a['evidence-kind']) } : {}), ...(a.next && a.next !== true ? { next: String(a.next) } : {}), ...(a.source && a.source !== true ? { source: String(a.source) } : {}), ...Object.fromEntries(['basis', 'impact', 'fix', 'keep', 'changes', 'decision'].filter((k) => a[k] && a[k] !== true).map((k) => [k, String(a[k])])), at: now(), by, ...(a.run && a.run !== true ? { run: String(a.run) } : {}) };
    Q.items.push(it); writeYamlList(qp, 'items', Q.items, '# 검수 기록 — paxis qa add로 추가합니다. 손으로 고치지 않습니다. 한 기록 = 한 줄(팀 병합용).');
    info(`✔ 검수 ${it.id}: ${target} ${c ? c.id + ' ' : ''}${a.result}`); info(it.id); return;
  }
  if (sub === 'report') {
    const AREA = { basic: '기본 품질', consistency: '일관성', craft: '디자인 완성도' };
    const RES = { pass: '통과', fail: '문제', deviation: '의도 이탈', unverified: '확인 못함', na: '해당 없음', suggestion: '제안' };
    const resLabel = (x) => (x.result === 'deviation' && resolved.has(x.id) ? (x.decision ? `의도 이탈 → 새 방향 채택(${x.decision})` : '의도 이탈 → 해결(재검수 통과)') : x.result === 'fail' && resolved.has(x.id) ? '문제 → 해결(재검수 통과)' : x.result === 'unverified' && !latestUnver.has(x.id) ? '확인 못함 → 이후 확인' : RES[x.result]);
    const key = (x) => `${x.target}|${x.check || x.note || x.id}`;
    const resolved = new Set(Q.items.filter((x) => ['fail', 'deviation'].includes(x.result) && ((x.result === 'deviation' && x.decision) || Q.items.some((y) => key(y) === key(x) && y.result === 'pass' && String(y.at) > String(x.at)))).map((x) => x.id));
    const latestUnver = new Set(Q.items.filter((x) => x.result === 'unverified' && !Q.items.some((y) => key(y) === key(x) && ['pass', 'fail', 'na'].includes(y.result) && String(y.at) > String(x.at))).map((x) => x.id));
    const cnt = (r) => Q.items.filter((x) => x.result === r && !(['fail', 'deviation'].includes(r) && resolved.has(x.id)) && !(r === 'unverified' && !latestUnver.has(x.id))).length;
    const L = ['<!-- 자동 생성 — qa.yaml에서 paxis qa report로 만듦. 직접 고치지 않음 -->', '# 검수 보고', '',
      `- 통과 ${cnt('pass')} · 필수 결함 ${cnt('fail')} · 의도 이탈 ${cnt('deviation')}${resolved.size ? `(해결 ${resolved.size}건 별도)` : ''} · **확인 못함 ${cnt('unverified')}** · 해당 없음 ${cnt('na')} · 제안 ${cnt('suggestion')}`,
      '- 확인 못함은 통과가 아니다. 의도 이탈은 승인 방향에 맞추거나 새 방향을 결정(DEC)으로 채택해야 해소된다. 제안은 선택 사항으로 문제와 따로 본다. 디자인 완성도는 사람(AD) 판단이다.', ''];
    for (const ar of ['basic', 'consistency', 'craft']) {
      const its = Q.items.filter((x) => x.area === ar && x.result !== 'suggestion'); if (!its.length) continue;
      L.push(`## ${AREA[ar]}`, '', '| 번호 | 대상 | 항목 | 결과 | 근거·내용 | 유지할 매력 · 영향 · 해결 | 다음 확인 |', '| --- | --- | --- | --- | --- | --- | --- |',
        ...its.map((x) => `| ${x.id} | ${x.target} | ${x.check ? `${x.check} ${(checks.get(x.check)?.check || '').replace(/\|/g, '/')}` : '-'} | ${resLabel(x)} | ${[x.basis && `기준: ${x.basis}`, x.note, x.evidence && `근거(${x.evidence_kind || '-'}): ${x.evidence}`].filter(Boolean).join(' · ').replace(/\|/g, '/') || '-'} | ${[x.keep && `유지: ${x.keep}`, x.impact && `영향: ${x.impact}`, x.fix && `해결: ${x.fix}`, x.changes && `바뀜: ${x.changes}`].filter(Boolean).join(' · ').replace(/\|/g, '/') || '-'} | ${x.next || '-'} |`), '');
    }
    // 판단 차이 기록 — 사람별 평가가 아니라 기준·입력을 고치기 위한 것
    const S2 = load(dir);
    const revByKey = {}; for (const { data: r } of S2.runs) if (r.mode === 'revise') revByKey[r.task_key] = (revByKey[r.task_key] || 0) + 1;
    const repeat = Object.entries(Q.items.filter((x) => ['fail', 'deviation'].includes(x.result) && x.check).reduce((m, x) => ((m[x.check] = (m[x.check] || 0) + 1), m), {})).filter(([, v]) => v > 1);
    const crRuns = new Set((S2.changeRequests?.change_requests || []).filter((c) => ['addition', 'in_scope'].includes(c.category)).flatMap((c) => c.runs || []));
    const revs = S2.runs.map((r) => r.data).filter((r) => r.mode === 'revise');
    const scopeRev = revs.filter((r) => crRuns.has(r.run_id) || (r.instructions || []).some((i) => i.cause === 'scope')).length;
    const reasons = S2.runs.map((r) => r.data).flatMap((r) => (r.events || []).filter((e) => e.event === 'finish:changes_requested').map((e) => `${r.task_key}: ${e.detail || '-'}`));
    L.push('## 판단 차이(사람별 평가에 쓰지 않음)', '', `- 수정 회차(작업별 revise 실행): ${Object.entries(revByKey).map(([k, v]) => `${k} ${v}회`).join(', ') || '없음'}`,
      `- 수정 원인: 고객 범위 변경 ${scopeRev}회 · 그 밖(입력·방향·제작 방식·생성 품질) ${revs.length - scopeRev}회`,
      `- 반복 지적(같은 항목의 문제·이탈 2건 이상): ${repeat.map(([k, v]) => `${k} ${v}건`).join(', ') || '없음'}`,
      `- 검토자 반려 이유: ${reasons.join(' / ') || '없음'}`, '');
    const sug = Q.items.filter((x) => x.result === 'suggestion');
    if (sug.length) L.push('## 제안(취향·방향)', '', ...sug.map((x) => `- ${x.id} ${x.target}: ${x.note}${x.source ? ` (${x.source})` : ''}`), '');
    const out = path.resolve(dir, a.out && a.out !== true ? String(a.out) : '03-design/qa-report.md');
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, L.join('\n') + '\n', 'utf8');
    if (!Q.items.length) { console.log(`✖ 검수 기록이 없습니다(qa.yaml 0건) — 검수하지 않은 것은 통과가 아닙니다 → ${path.relative(dir, out)}`); process.exit(EXIT.invalid); }
    const bad = cnt('fail') + cnt('deviation'); const un = cnt('unverified');
    console.log(bad ? `✖ 검수: 필수 결함 ${cnt('fail')}건 · 의도 이탈 ${cnt('deviation')}건${un ? ` · 확인 못함 ${un}건` : ''} → ${path.relative(dir, out)}` : un ? `△ 검수: 문제 0 · 확인 못함 ${un}건(통과 아님 — 조건부로 다루세요) → ${path.relative(dir, out)}` : `✔ 검수: 문제 0 · 확인 못함 0 → ${path.relative(dir, out)}`);
    process.exit(bad ? EXIT.invalid : un ? EXIT.unverified : EXIT.ok);
  }
  fail('사용법: qa add <대상> … | qa report [--out 경로]', EXIT.usage);
}

// ---------- 디자인 토큰 ----------
// 토큰 원본: tokens/*.tokens.json (DTCG 형식: { "$type": "color", "$value": "#1d4ed8" }). 예외: tokens/exceptions.yaml.
// 이탈 검사: 시안·코드(CSS·HTML)에 쓰인 색(#hex, rgb())과 길이(px·rem)가 토큰 값에 없으면 이탈로 보고한다.
// 기본 모드(디자인 체계 3판)는 토큰을 기준 묶음(bundles/B-번호/tokens/)에 둔다 — 프로젝트 tokens/가 비었거나 --bundle을 주면 그 묶음(없으면 가장 최근 ready 묶음)의 토큰을 읽는다(C-10, 2026-11-27)
export function tokenDir(dir, a = {}) {
  const own = path.join(dir, 'tokens'); const has = (d) => fs.existsSync(d) && fs.readdirSync(d).some((x) => x.endsWith('.tokens.json'));
  if (a.bundle && a.bundle !== true) { const b = readBundle(dir, String(a.bundle)); if (!b) fail(`기준 묶음이 없습니다: ${a.bundle}`, EXIT.usage); return path.join(bundlesDir(dir), b.id, 'tokens'); }
  if (has(own)) return own;
  const b = listBundles(dir).filter((x) => x.status === 'ready').pop(); if (b && has(path.join(bundlesDir(dir), b.id, 'tokens'))) { if (!a.quiet) info(`ℹ 프로젝트 tokens/가 비어 있어 기준 묶음 ${b.id}의 토큰으로 검사합니다(--bundle로 바꿀 수 있음).`); return path.join(bundlesDir(dir), b.id, 'tokens'); }
  return own;
}
export function tokenFiles(dir, a = {}) { const d = tokenDir(dir, a); return fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith('.tokens.json')).map((x) => path.join(d, x)) : []; }
export function flattenTokens(obj, pre = '', inherited = null, out = []) {
  const type = obj.$type || inherited;
  if (Object.prototype.hasOwnProperty.call(obj, '$value')) { out.push({ name: pre, type, value: obj.$value, ...(obj.$description ? { description: obj.$description } : {}) }); return out; }
  for (const [k, v] of Object.entries(obj)) if (!k.startsWith('$') && v && typeof v === 'object') flattenTokens(v, pre ? `${pre}.${k}` : k, type, out);
  return out;
}
export const normColor = (c) => {
  c = String(c).trim().toLowerCase();
  let m = c.match(/^#([0-9a-f]{3,8})$/);
  if (m) { let h = m[1]; if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join(''); return '#' + h.slice(0, 6) + (h.length === 8 && h.slice(6) !== 'ff' ? h.slice(6) : ''); }
  m = c.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) { const hx = [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join(''); const al = m[4] === undefined ? 1 : (String(m[4]).endsWith('%') ? parseFloat(m[4]) / 100 : Number(m[4])); return '#' + hx + (al < 1 ? Math.round(al * 255).toString(16).padStart(2, '0') : ''); }
  return null;
};
export const normDim = (v) => { const m = String(v).trim().match(/^(-?[\d.]+)(px|rem)$/); return m ? (m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1])) : null; };
export function tokensCheck(dir, a) {
  const tdir = tokenDir(dir, a); const files = tokenFiles(dir, { ...a, quiet: true });
  if (!files.length) fail('토큰 파일이 없습니다: tokens/*.tokens.json (DTCG 형식) — 기본 모드는 기준 묶음(bundles/B-번호/tokens/)이 생긴 뒤 검사합니다.');
  const toks = []; const errs = []; let refCount = 0; const refs = [];
  for (const p of files) {
    let j; try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { errs.push(`${path.relative(dir, p)}: JSON 오류 — ${e.message}`); continue; }
    for (const t of flattenTokens(j)) {
      if (!t.type) errs.push(`${t.name}: $type이 없습니다(상위 그룹에도 없음).`);
      if (typeof t.value === 'string' && /^\{.+\}$/.test(t.value)) { refCount++; refs.push(t); continue; } // 참조 토큰
      if (t.type === 'color' && !normColor(t.value)) errs.push(`${t.name}: 색 값이 아닙니다 — ${t.value}`);
      toks.push(t);
    }
  }
  const allNames = new Set([...toks, ...refs].map((t) => t.name));
  for (const t of refs) if (!allNames.has(t.value.slice(1, -1))) errs.push(`${t.name}: 참조를 찾을 수 없습니다 — ${t.value}`);
  const colors = new Set(toks.filter((t) => t.type === 'color').map((t) => normColor(t.value)).filter(Boolean));
  const dimOf = (v) => normDim(typeof v === 'object' && v !== null && !Array.isArray(v) ? `${v.value}${v.unit}` : v);
  const dims = new Set([...toks.filter((t) => ['dimension', 'fontSize'].includes(t.type)).map((t) => dimOf(t.value)), ...toks.filter((t) => t.type === 'typography' && t.value && typeof t.value === 'object' && typeof t.value.fontSize !== 'string').map((t) => dimOf(t.value.fontSize)), ...toks.filter((t) => t.type === 'typography' && t.value && typeof t.value.fontSize === 'string' && !/^\{/.test(t.value.fontSize)).map((t) => dimOf(t.value.fontSize))].filter((x) => x !== null && x !== undefined));
  const ex = readYaml(path.join(tdir, 'exceptions.yaml'), { exceptions: [] }) || {};
  const exVals = new Set((ex.exceptions || []).map((e) => normColor(e.value) || String(normDim(e.value))));
  const exFiles = (ex.exceptions || []).filter((e) => e.file).map((e) => path.normalize(e.file));
  const targets = list(a.files);
  if (!targets.length) fail('사용법: tokens check --files 03-design/시안.html,04-proposal/style.css [--dims]', EXIT.usage);
  // HTML만 주면 연결된 CSS(<link rel=stylesheet href=…>)를 따라 함께 읽는다. 따라가지 못한 것(외부 주소·없는 파일)은 안내
  for (const rel of [...targets].filter((x) => /\.html?$/i.test(x) && fs.existsSync(path.join(dir, x)))) {
    const html = fs.readFileSync(path.join(dir, rel), 'utf8');
    for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
      if (!/rel=["']?stylesheet/i.test(m[0])) continue; const href = (m[0].match(/href=["']([^"']+)["']/i) || [])[1]; if (!href) continue;
      if (/^(https?:)?\/\//i.test(href) || /^data:/i.test(href)) { if (!/fonts\.googleapis|cdn\.jsdelivr|pretendard/i.test(href)) console.log(`ℹ ${rel}: 외부 CSS는 따라가지 못했습니다(${href}) — 내려받아 --files에 넣으면 함께 검사합니다.`); continue; }
      const css = path.relative(dir, path.join(path.dirname(path.join(dir, rel)), href.split(/[?#]/)[0])).replace(/\\/g, '/');
      if (!fs.existsSync(path.join(dir, css))) { console.log(`△ ${rel}: 연결된 CSS를 찾지 못했습니다(${href}) — 경로를 확인하거나 --files에 직접 넣으세요.`); continue; }
      if (!targets.some((x) => path.normalize(x) === path.normalize(css))) { targets.push(css); console.log(`ℹ ${rel}이(가) 연결한 CSS도 검사합니다: ${css}`); }
    }
  }
  const drift = []; const unknown = []; const skipped = []; let checkedFiles = 0; let seen = 0;
  for (const rel of targets) {
    const p = path.join(dir, rel);
    if (!fs.existsSync(p)) { errs.push(`검사할 파일이 없습니다: ${rel}`); continue; }
    if (exFiles.includes(path.normalize(rel))) { skipped.push(rel); continue; }
    const buf = fs.readFileSync(p);
    if (buf.subarray(0, 4096).includes(0)) { errs.push(`글자 파일이 아닙니다(이진 파일): ${rel} — 시안 HTML·CSS를 지정하세요.`); continue; }
    checkedFiles++;
    const text = buf.toString('utf8').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/data:[^)"']+/g, ' ');
    const lines = text.split('\n');
    lines.forEach((ln, i) => {
      for (const m of ln.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)) { seen++; const c = normColor(m[0]); if (!c) unknown.push(`${rel}:${i + 1} ${m[0]}`); else if (!colors.has(c) && !colors.has(c.slice(0, 7)) && !exVals.has(c)) drift.push(`${rel}:${i + 1} 색 ${m[0]}`); }
      for (const m of ln.matchAll(/\b(?:hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/gi)) { seen++; unknown.push(`${rel}:${i + 1} ${m[0]}`); }
      for (const m of ln.matchAll(/(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-[a-z]+)?-color|fill|stroke|outline-color)\s*:\s*([a-z]+)\b(?!\s*\()/gi)) { if (!/^(transparent|currentcolor|inherit|initial|unset|none|var)$/i.test(m[1])) { seen++; unknown.push(`${rel}:${i + 1} 색 이름 ${m[1]}`); } }
      if (a.dims && !/@media|@container/.test(ln)) for (const m of ln.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)(px|rem)\b/g)) { seen++; const d = normDim(m[0]); if (d !== null && d !== 0 && d !== 1 && !dims.has(d) && !exVals.has(String(d))) drift.push(`${rel}:${i + 1} 길이 ${m[0]}`); }
    });
  }
  for (const e of errs) console.log(`✖ ${e}`);
  for (const d of drift.slice(0, 50)) console.log(`△ 토큰에 없는 값: ${d}`);
  if (drift.length > 50) console.log(`  … 외 ${drift.length - 50}건`);
  for (const u of unknown.slice(0, 30)) console.log(`△ 판정 못 한 색 표기(토큰과 비교 못 함): ${u}`);
  if (skipped.length) console.log(`ℹ 예외 파일이라 검사하지 않음: ${skipped.join(', ')}`);
  const ok = !errs.length && !drift.length;
  if (ok && (unknown.length || !checkedFiles || !seen)) { console.log(`△ 토큰 이탈 검사: 확인 못함 — ${!checkedFiles ? '검사한 파일 0개(모두 예외)' : !seen ? '검사한 색·길이 값이 0개' : `판정 못 한 색 표기 ${unknown.length}건(hsl·oklch·색 이름 등 — 토큰 값과 같은 표기로 바꾸거나 예외로)`} · 검사 파일 ${checkedFiles}개 · 예외로 건너뜀 ${skipped.length}개`); return EXIT.unverified; }
  console.log(ok ? `✔ 토큰 이탈 검사: 통과 (토큰 ${toks.length + refCount}개(참조 ${refCount}), 검사 파일 ${checkedFiles}개 · 값 ${seen}개${skipped.length ? ` · 예외로 건너뜀 ${skipped.length}개` : ''})` : `✖ 토큰 이탈 검사: 형식 오류 ${errs.length}건 · 이탈 ${drift.length}건 — 토큰에 넣거나 tokens/exceptions.yaml에 이유와 함께 예외로 적으세요.`);
  return ok ? EXIT.ok : EXIT.invalid;
}

// ---------- 디자인 스타일 가이드 ----------
// 토큰(tokens/*.tokens.json, DTCG)과 컴포넌트 목록(03-design/components.yaml)으로 KRDS처럼 보는 스타일 가이드 HTML과 CSS 변수를 만든다.
export function resolveTokens(toks) {
  const map = new Map(toks.map((t) => [t.name, t]));
  const val = (t, seen = new Set()) => {
    if (typeof t.value === 'string' && /^\{(.+)\}$/.test(t.value)) {
      const ref = t.value.slice(1, -1); const r = map.get(ref);
      if (!r || seen.has(ref)) return { error: `참조를 찾을 수 없습니다: ${t.value}` };
      seen.add(ref); const v = val(r, seen); return { ...v, type: t.type || r.type, ref };
    }
    if (t.value && typeof t.value === 'object' && !Array.isArray(t.value)) {
      const v = {}; for (const [k, x] of Object.entries(t.value)) { if (typeof x === 'string' && /^{(.+)}$/.test(x)) { const r = map.get(x.slice(1, -1)); v[k] = r ? val(r, new Set(seen)).value : x; } else v[k] = x; }
      return { value: v, type: t.type };
    }
    return { value: t.value, type: t.type };
  };
  return toks.map((t) => ({ ...t, ...val(t) }));
}
export const cssVar = (name) => '--' + name.replace(/[^\w-]+/g, '-');
export function tokenText(type, v) {
  if (v === null || v === undefined) return '';
  if ((type === 'dimension' || type === 'duration') && typeof v === 'object' && !Array.isArray(v)) return `${v.value}${v.unit}`;
  if (type === 'cubicBezier' && Array.isArray(v) && v.length === 4) return `cubic-bezier(${v.join(', ')})`; // DTCG [x1, y1, x2, y2] → CSS에서 바로 쓰는 값
  if (type === 'fontFamily') return Array.isArray(v) ? v.map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(', ') : String(v);
  if (type === 'typography' && typeof v === 'object') return ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight'].filter((k) => v[k] !== undefined).map((k) => `${k} ${typeof v[k] === 'object' && !Array.isArray(v[k]) ? `${v[k].value}${v[k].unit}` : v[k]}`).join(' · ');
  if (type === 'shadow' && v && typeof v === 'object') { const one = (o) => [o.inset ? 'inset' : '', o.offsetX || '0px', o.offsetY || '0px', o.blur || '0px', o.spread || '0px', o.color || '#0000'].filter(Boolean).join(' '); return Array.isArray(v) ? v.map(one).join(', ') : one(v); }
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}
export function luminance(hex) {
  const n = hex.replace('#', '').slice(0, 6); const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
export function styleguide(dir, a) {
  const files = tokenFiles(dir);
  if (!files.length) fail('토큰 파일이 없습니다: tokens/*.tokens.json (DTCG 형식). 스타일 가이드는 토큰 원본에서 만듭니다.');
  let toks = []; const issues = []; const notes = [];
  for (const p of files) { try { toks.push(...flattenTokens(JSON.parse(fs.readFileSync(p, 'utf8')))); } catch (e) { fail(`${path.relative(dir, p)}: JSON 오류 — ${e.message}`); } }
  toks = resolveTokens(toks);
  for (const t of toks) if (t.error) issues.push(`${t.name}: ${t.error}`);
  const cssLines = []; const out = [];
  for (const t of toks.filter((x) => !x.error)) {
    const type = t.type; const text = tokenText(type, t.value);
    const o = { name: t.name, type, text, description: t.description || null };
    if (type === 'color') { const c = normColor(t.value); if (!c) { issues.push(`${t.name}: 색 값이 아닙니다`); continue; } o.css = c; o.contrast = c.length > 7 ? null : { white: contrast(c, '#ffffff'), black: contrast(c, '#000000') }; if (c.length > 7) notes.push(`${t.name}: 반투명 색이라 명도 대비를 판정하지 못했습니다(겹치는 바탕에서 직접 확인)`); o.role = /background|surface|subtle|inverse|bg|배경|바탕/i.test(t.name) ? 'background' : /line|border|focus|divider|outline|선|테두리/i.test(t.name) ? 'border' : 'text'; cssLines.push(`${cssVar(t.name)}: ${c}`); }
    else if (type === 'dimension') { o.px = normDim(text) ?? 0; cssLines.push(`${cssVar(t.name)}: ${text}`); }
    else if (type === 'typography' && typeof t.value === 'object') {
      const v = t.value; const dimv = (x) => (typeof x === 'object' && !Array.isArray(x) ? `${x.value}${x.unit}` : x);
      o.style = [v.fontFamily && `font-family:${tokenText('fontFamily', v.fontFamily)}`, v.fontSize && `font-size:${dimv(v.fontSize)}`, v.fontWeight && `font-weight:${v.fontWeight}`, v.lineHeight && `line-height:${v.lineHeight}`].filter(Boolean).join(';');
      for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight']) if (v[k] !== undefined) cssLines.push(`${cssVar(t.name + '-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()))}: ${k === 'fontFamily' ? tokenText('fontFamily', v[k]) : dimv(v[k])}`);
    } else {
      const prop = { fontFamily: 'font-family', fontSize: 'font-size', fontWeight: 'font-weight', lineHeight: 'line-height' }[type];
      if (prop) o.style = `${prop}:${text}`;
      cssLines.push(`${cssVar(t.name)}: ${text}`);
    }
    out.push(o);
  }
  const cp = path.join(dir, '03-design', 'components.yaml');
  const C = readYaml(cp, { components: [] }) || { components: [] };
  if (fs.existsSync(cp)) issues.push(...schemaErrors('components', C, '03-design/components.yaml'));
  const names = new Set(toks.map((t) => t.name));
  const scr = new Set((readYaml(path.join(dir, 'screens.yaml'), { screens: [] })?.screens || []).map((x) => x.id));
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {};
  for (const c of C.components || []) {
    if (['modified', 'custom'].includes(c.origin) && !c.change_reason) issues.push(`${c.id} ${c.name}: ${c.origin === 'modified' ? '허용 범위 변경' : '프로젝트 전용'}인데 바꾼·만든 이유(change_reason)가 없습니다.`);
    for (const t of c.tokens || []) if (!names.has(t)) issues.push(`${c.id}: 없는 토큰 ${t}`);
    for (const sid of c.screens || []) if (scr.size && !scr.has(sid)) issues.push(`${c.id}: 없는 화면 ${sid}`);
    if (P.design_profile === 'krds' && c.origin === 'custom' && c.status !== 'approved') notes.push(`${c.id} ${c.name}: KRDS 프로젝트 전용 컴포넌트 — 사용성·접근성·시각 일관성 별도 검토 필요`);
  }
  const guide = C.guide || {};
  const fontLinks = (guide.fonts || []).filter((u) => /^https:\/\//.test(u)).map((u) => `<link rel="stylesheet" href="${u.replace(/"/g, '')}">`).join('');
  const ex = (readYaml(path.join(dir, 'tokens', 'exceptions.yaml'), { exceptions: [] }) || {}).exceptions || [];
  const cssVars = cssLines.join(';');
  const data = { title: guide.title || `${P.name || '프로젝트'} 디자인 스타일 가이드`, project: `${P.client || ''} ${P.name || ''}`.trim(), basis: guide.basis || (P.design_profile === 'krds' ? 'KRDS(판본은 profiles/krds 기준 확인)' : null), version: guide.version || null, principles: guide.principles || [], generated: new Date().toLocaleString('sv-SE').slice(0, 16), tokens: out, components: C.components || [], issues: [...issues, ...notes], exceptions: ex, cssVars, fontLinks };
  const tpl = fs.readFileSync(path.join(LIB, 'templates', 'styleguide', 'styleguide.html'), 'utf8');
  const html = tpl.replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c')).replace('/*__TOKENS_CSS__*/', () => `:root{${cssVars.replace(/<\//g, '')}}`).replace('/*__UI_TOKENS__*/', () => uiTokensCss({ prefix: 'px-' })).replace('<!--__FONTS__-->', () => fontLinks);
  const outP = path.resolve(dir, a.out ? String(a.out) : '03-design/styleguide.html');
  // --check는 대조만(파일을 쓰면 등록·승인 지문이 깨짐). 일반 실행도 생성 시각만 다르면 그대로 둔다 — 내용이 같은 재실행이 승인 묶음을 ‘바뀜’으로 만들지 않게
  const sameButTime = (p) => { if (!fs.existsSync(p)) return false; const strip = (s) => s.replace(/"generated":"[^"]*"/g, '"generated":""'); return strip(fs.readFileSync(p, 'utf8')) === strip(html); };
  if (!a.check && !sameButTime(outP)) { fs.mkdirSync(path.dirname(outP), { recursive: true }); fs.writeFileSync(outP, html, 'utf8'); }
  // DESIGN.md — 승인 방향(direction.yaml)·토큰·컴포넌트에서 생성. 손으로 고치지 않는다.
  const vpath = path.join(dir, '03-design', 'direction.yaml');
  let designMd = null;
  if (fs.existsSync(vpath)) {
    const V = readYaml(vpath, {}) || {}; const D = readYaml(path.join(dir, '03-design', 'directions.yaml'), { directions: [] }) || {};
    const ch = (D.directions || []).find((x) => x.id === V.chosen);
    const B = readYaml(path.join(dir, 'briefs', '03-design.yaml'), {}) || {};
    const srcHash = objHash({ V, ch: ch || null, toks: toks.map((t) => [t.name, t.value]), comps: C.components || [] }).slice(0, 12);
    const li = (xs) => (xs || []).map((x) => (typeof x === 'string' ? `- ${x}` : `- [${RULE_LEVEL_KO[x.level] || x.level}] ${x.rule}${x.scope ? ` — 범위: ${x.scope}` : ''}${x.reason ? ` — 이유: ${x.reason}` : ''}`)).join('\n') || '- (없음)';
    const order = V.priority_order?.length ? V.priority_order : ['프로젝트 필수 기준·KRDS·브랜드 요구', '승인된 디자인 방향(이 문서)', '프로젝트 토큰·컴포넌트', '화면별 구성 규칙', '외부 스타일 참고·개선 제안'];
    designMd = [`<!-- 자동 생성 — 03-design/direction.yaml·tokens/*.tokens.json·03-design/components.yaml에서 paxis styleguide로 만듦. 직접 고치지 않음. 원본 지문 ${srcHash} -->`,
      `# DESIGN.md — ${P.name || '프로젝트'}`, '',
      `- 기준 기획: ${B.planning_basis?.approval ? `${B.planning_basis.approval}(${B.planning_basis.run})` : '-'} · 선택 방향: ${V.chosen}${ch ? ` ${ch.name}` : ''} · 디자인 프로필: ${P.design_profile || '-'}`, '',
      '## 기준 적용 순서', '', ...order.map((x, i) => `${i + 1}. ${x}`), '', '외부 참고는 이 순서의 마지막이며, 앞 기준을 덮어쓰지 않는다. 화면별 예외는 tokens/exceptions.yaml에 이유와 함께 적고 승인받는다.', '',
      '## 디자인 방향', '', V.why || '', ...(ch ? ['', `- 먼저 보여 주는 것: ${ch.leads_with}`, `- 구조: ${ch.structure}`, `- 잘 해결하는 것: ${(ch.solves || []).join(', ')}`, `- 양보한 것: ${(ch.tradeoffs || []).join(', ')}`] : []), '',
      '## 정보 위계', '', li(V.hierarchy), '', '## 레이아웃', '', li(V.layout), '', '## 타이포그래피', '', li(V.typography), '',
      '## 색·간격·형태 (승인 토큰에서 자동)', '', '| 토큰 | 유형 | 값 |', '| --- | --- | --- |', ...out.map((t) => `| ${t.name} | ${t.type} | ${String(t.css || t.text).replace(/\|/g, '/')} |`), '',
      '## 이미지·아이콘', '', li(V.imagery), '', '## 컴포넌트·상태 (components.yaml에서 자동)', '',
      ...(C.components || []).map((c) => `- **${c.name}**(${c.id}, ${{ official: '공식 그대로', modified: '허용 범위 변경', custom: '프로젝트 전용' }[c.origin]})${c.states?.length ? ` — 상태: ${c.states.join('·')}` : ''}${c.usage?.length ? ` — 쓰는 법: ${c.usage.join('; ')}` : ''}`), '',
      '## 상태 표현', '', li(V.states), '', '## 용어', '', li(V.terms), '', '## 모션', '', li(V.motion), '', '## 피할 것', '', li(V.dont), '', ...(V.open_areas?.length ? ['## 열린 영역(새 표현을 탐색해도 되는 곳)', '', li(V.open_areas), ''] : []),
      '## 예외·검수', '', ...(ex.length ? ex.map((e) => `- 예외 ${e.value || e.file}: ${e.reason}`) : ['- 예외 없음']), '- 검수: profiles/common/checks.yaml(기본 품질·일관성·완성도), 결과는 qa.yaml·03-design/qa-report.md', ''].join('\n');
  } else notes.push('03-design/direction.yaml이 없어 DESIGN.md를 만들지 않았습니다(방향 승인 뒤 생성).');
  const mdP = path.join(dir, '03-design', 'DESIGN.md');
  if (a.check) {
    const drift = [];
    if (designMd && (!fs.existsSync(mdP) || fs.readFileSync(mdP, 'utf8') !== designMd)) drift.push('03-design/DESIGN.md가 원본(direction.yaml·토큰·컴포넌트)과 다릅니다 — 손으로 고쳤거나 원본이 바뀌었습니다. paxis styleguide로 다시 만드세요.');
    for (const i of issues) drift.push(`원본 문제: ${i}`);
    for (const d of drift) console.log(`✖ ${d}`);
    if (!drift.length && !designMd) { console.log('△ 03-design/direction.yaml이 없어 DESIGN.md를 비교하지 못했습니다(확인 못함).'); return EXIT.unverified; }
    console.log(drift.length ? '✖ 디자인 문서 불일치' : '✔ 디자인 문서가 원본과 같습니다.');
    return drift.length ? EXIT.invalid : EXIT.ok;
  }
  if (designMd) fs.writeFileSync(mdP, designMd, 'utf8');
  const cssP = path.resolve(dir, a.css && a.css !== true ? String(a.css) : '03-design/tokens.css');
  fs.writeFileSync(cssP, `/* 자동 생성 — tokens/*.tokens.json에서 paxis styleguide로 만듦. 직접 고치지 않음 */\n:root {\n${cssLines.map((l) => '  ' + l + ';').join('\n')}\n}\n`, 'utf8');
  for (const i of issues) console.log(`✖ ${i}`);
  for (const n of notes) console.log(`△ ${n}`);
  info(`✔ 스타일 가이드: 토큰 ${out.length}개 · 컴포넌트 ${(C.components || []).length}개 · 오류 ${issues.length}건 · 확인 ${notes.length}건 → ${path.relative(dir, outP)}, ${path.relative(dir, cssP)}`);
  return issues.length ? EXIT.invalid : EXIT.ok;
}
export const BUNDLE_REQUIRED = [['components.yaml', '컴포넌트(components.yaml)'], ['styleguide.html', '스타일 가이드(styleguide.html)'], ['DESIGN.md', 'DESIGN.md'], ['tokens.css', 'tokens.css']];
// design bundle make --base <디자인 버전> --from <묶음 원본 폴더> [--request <대기열 키>]
export function designBundleMake(dir, a) {
  const base = String(a.base || ''); const m = readVersion(dir, base); if (!m || m.kind !== 'stage_design') fail(`기준 시안(디자인 버전)이 없습니다: ${base || '(--base)'}`, EXIT.usage);
  // make-together 3: 기준 묶음(S5)은 기준 시안 관문(gate base — 디자인 확정과 같은 판정 함수)을 통과한 버전으로만
  { const g = gateRun(dir, m, 'base', { write: true }); if (!g.verdict.ok) fail(`기준 시안 관문을 통과하지 못한 버전으로는 기준 묶음을 만들지 않습니다 — ${gateNote(g.verdict, 'base')}`); }
  const src = path.resolve(dir, String(a.from || '')); if (!a.from || !fs.existsSync(src) || !fs.statSync(src).isDirectory()) fail('묶음 원본 폴더(--from)가 없습니다.', EXIT.usage);
  if (!insideDir(dir, src)) fail('묶음 원본 폴더는 프로젝트 안이어야 합니다.');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = walk(src).map((f) => path.relative(src, f).replace(/\\/g, '/')).filter((f) => !f.startsWith('.'));
  const miss = BUNDLE_REQUIRED.filter(([b]) => !files.includes(b)).map(([, l]) => l);
  if (!files.some((f) => /^tokens\/[^/]+\.tokens\.json$/.test(f))) miss.push('토큰(tokens/*.tokens.json)');
  if (!files.some((f) => /^drawings\/[^/]+\.html$/.test(f))) miss.push('도면(drawings/*.html — Dimensional Drawing, 핵심 컴포넌트)');
  if (miss.length) fail(`기준 묶음에 빠진 것: ${miss.join(', ')}`);
  // 컴포넌트 사용 지침(F 7-4): 컴포넌트마다 why·stress
  const comps = (readYaml(path.join(src, 'components.yaml'), {}) || {}).components || [];
  const weak = comps.filter((c) => !c || !c.why || !c.stress).map((c) => c && (c.id || c.name)).filter(Boolean);
  if (!comps.length) fail('components.yaml에 컴포넌트가 없습니다.'); if (weak.length) fail(`사용 지침(why·stress)이 없는 컴포넌트: ${weak.slice(0, 8).join(', ')}`);
  if (files.includes('scenes.yaml')) { const sc = readYaml(path.join(src, 'scenes.yaml'), null); const rows = Array.isArray(sc) ? sc : sc?.scenes; if (!Array.isArray(rows) || rows.some((r) => !r || !r.scene || !r.why)) fail('장면표(scenes.yaml)는 장면마다 scene·why가 필요합니다.'); }
  // 2026-12-03 장면표 고치기(--scenes-only): 지금 기준 묶음(같은 기준 시안)에서 장면표(scenes.yaml)·장면 정지 이미지(scenes/)만 바뀐 새 묶음 — 나머지 파일은 지문이 같아야 함
  const isScene = (p) => p === 'scenes.yaml' || p.startsWith('scenes/');
  let prevB = null;
  if (a['scenes-only']) {
    prevB = latestBundle(dir); if (!prevB || prevB.status !== 'ready' || prevB.base_version !== m.id) fail(`--scenes-only는 지금 기준 묶음과 같은 기준 시안에서만 씁니다(지금 기준 묶음: ${prevB ? `${prevB.id} · 기준 ${prevB.base_version}` : '없음'}).`);
    if (!files.includes('scenes.yaml')) fail('--scenes-only에는 장면표(scenes.yaml)가 있어야 합니다.');
    const pf = new Map((prevB.files || []).filter((x) => !isScene(x.path)).map((x) => [x.path, x.sha256])); const nf = new Map(files.filter((x) => !isScene(x)).map((x) => [x, fileHash(path.join(src, x))]));
    const diff = [...new Set([...pf.keys(), ...nf.keys()])].filter((k) => pf.get(k) !== nf.get(k));
    if (diff.length) fail(`--scenes-only인데 장면표 밖 파일이 ${prevB.id}와 다릅니다: ${diff.slice(0, 8).join(', ')}${diff.length > 8 ? ` 외 ${diff.length - 8}개` : ''} — 장면표·장면 정지 이미지만 바꿉니다(node PAXIS design bundle copy --out <폴더>로 받아서 고침).`);
    const ps = (prevB.files || []).filter((x) => isScene(x.path)).map((x) => `${x.path}:${x.sha256}`).sort().join('|'); const ns = files.filter(isScene).map((x) => `${x}:${fileHash(path.join(src, x))}`).sort().join('|');
    if (ps === ns) fail(`장면표가 ${prevB.id}와 같습니다 — 바뀐 것이 없어 새 묶음을 만들지 않습니다.`);
  }
  const same = listBundles(dir).find((b) => b.base_version === m.id && b.status === 'ready'); if (same && !a.force && !prevB) { info(`ℹ 이 기준 시안의 묶음이 이미 있습니다(${same.id}) — 새로 만들지 않습니다.`); console.log(same.id); return same.id; }
  const n = listBundles(dir).reduce((mx, b) => Math.max(mx, Number(String(b.id).slice(2))), 0) + 1; const id = `B-${String(n).padStart(3, '0')}`;
  const bdir = path.join(bundlesDir(dir), id); const tdir = path.join(bundlesDir(dir), `.tmp-${id}-${process.pid}`); fs.mkdirSync(tdir, { recursive: true });
  const recs = files.map((f) => { const to = path.join(tdir, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(src, f), to); return { path: f, sha256: fileHash(to) }; });
  const sha = crypto.createHash('sha256').update(recs.map((r) => `${r.path}:${r.sha256}`).join('\n')).digest('hex');
  const b = { id, base_version: m.id, base_sha256: m.sha256, request: a.request && a.request !== true ? String(a.request) : null, status: 'ready', created_at: now(), by: gx(dir, ['config', 'user.name']).out || null, ...(prevB ? { scenes_of: prevB.id } : {}), files: recs, sha256: sha };
  writeYaml(path.join(tdir, 'bundle.yaml'), b, '# 스타일 기준 묶음(S5) — paxis design bundle make가 만든 불변 사본. 손으로 고치지 않는다(새 묶음으로)'); fs.renameSync(tdir, bdir);
  const bf = path.join(dir, 'work', 'design-base.yaml'); const cur = readYaml(bf, null) || { bases: [] }; const last = [...cur.bases].reverse().find((x) => x.version === m.id);
  // 장면표 고치기는 기준 시안 기록에 새 줄(같은 버전·새 묶음) — 지금 기준 묶음(latestBundle)이 새 묶음이 되고, 예전 줄(B-001)은 그대로 남음
  if (prevB) { cur.bases.push({ version: m.id, by: b.by, at: now(), request: b.request, bundle: id, scenes_only: true, prev_bundle: prevB.id }); fs.mkdirSync(path.dirname(bf), { recursive: true }); writeYaml(bf, cur, '# 기준 시안 기록 — 팀데스크 「기준 시안으로 정하기」(desk sync가 계정 확인 뒤 쌓음, 손으로 고치지 않음)'); }
  else if (last) { last.bundle = id; writeYaml(bf, cur, '# 기준 시안 기록 — 팀데스크 「기준 시안으로 정하기」(desk sync가 계정 확인 뒤 쌓음, 손으로 고치지 않음)'); }
  // 생성 중 기준이 다른 버전으로 바뀌었으면(같은 요청 아님) 이 묶음은 쓰이지 않음을 알림
  const latestBase = cur.bases[cur.bases.length - 1]; if (latestBase && latestBase.version !== m.id) info(`⚠ 지금 기준 시안은 ${latestBase.version}입니다 — 이 묶음(${id}, 기준 ${m.id})은 다음 화면 작업에 쓰이지 않습니다.`);
  info(`✔ 기준 묶음 ${id} — 기준 ${m.id} · 파일 ${recs.length}개 · 지문 ${sha.slice(0, 12)}`); console.log(id); return id;
}
// 2026-12-03 2차(장면표 밖 모션은 개발이 만든다): 확정된 개발 버전의 dev/scenes-added.yaml을 지금 장면표에 합쳐 새 기준 묶음(--scenes-only)·새 인계를 만든다.
//  versionConfirm(개발 확정)이 부름. 같은 개발 버전으로 만든 묶음이 이미 있으면 그대로(두 번 합치지 않음). 장면 번호가 같거나 replaces가 가리키는 장면은 바꾸고, 나머지는 뒤에 더함
//  design bundle fold --dev <개발 버전> [--by 이름]
export function designBundleFold(dir, a) {
  const dv = String(a.dev || ''); const m = readVersion(dir, dv); if (!m || m.kind !== 'stage_dev') fail(`개발 버전이 없습니다: ${dv || '(--dev)'}`, EXIT.usage);
  const sa = devScenesAdded(dir, m); if (!sa || !sa.rows.length) { info(`ℹ ${dv}에 더한 장면(dev/scenes-added.yaml)이 없습니다 — 장면표 그대로.`); return null; }
  if (sa.bad) fail('dev/scenes-added.yaml의 장면마다 scene·why가 필요합니다.');
  const done = listBundles(dir).find((b) => b.request === dv && b.status === 'ready'); if (done) { info(`ℹ ${dv}의 장면은 이미 ${done.id}에 합쳤습니다.`); console.log(done.id); return done.id; }
  const lb = latestBundle(dir); const lh = latestHandoff(dir);
  if (!lb || lb.status !== 'ready') fail('지금 기준 묶음이 없습니다.');
  if (!lh || !lh.bundle || lh.bundle.id !== lb.id) fail(`지금 기준 묶음(${lb.id})이 인계(${lh ? lh.id : '없음'})의 묶음과 다릅니다 — 디자인을 먼저 확정해 주세요.`);
  const tmp = path.join(dir, 'work', `.fold-${process.pid}`); fs.rmSync(tmp, { recursive: true, force: true });
  try {
    for (const x of lb.files || []) { const to = path.join(tmp, x.path); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(bundlesDir(dir), lb.id, x.path), to); }
    const sf = path.join(tmp, 'scenes.yaml'); const cur = fs.existsSync(sf) ? readYaml(sf, {}) : {}; const rows = Array.isArray(cur) ? cur : Array.isArray(cur && cur.scenes) ? cur.scenes : [];
    const idOf = (s) => (String(s || '').match(/SC-\d+/) || [null])[0];
    const out = rows.slice(); const changed = [];
    for (const r0 of sa.rows) {
      const r = { ...r0, from_dev: dv }; const rid = idOf(r.replaces) || idOf(r.scene);
      const at = rid ? out.findIndex((x) => idOf(x && x.scene) === rid) : -1;
      if (at >= 0) { if (!r.replaces) r.replaces = `예전 ${out[at].scene}(${lb.id})`; out[at] = r; changed.push(`${rid} 바꿈`); } else { out.push(r); changed.push(`${idOf(r.scene) || r.scene} 더함`); }
    }
    writeYaml(sf, Array.isArray(cur) ? out : { ...(cur || {}), scenes: out }, `# 장면표 — ${lb.id}에 개발 ${dv}에서 더한 장면을 합침(design bundle fold)`);
    for (const f of (m.files || []).filter((x) => /(^|\/)dev\/scenes\/[^/]+$/.test(String(x.path)))) { const to = path.join(tmp, 'scenes', path.basename(String(f.path))); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), to); }
    const nb = designBundleMake(dir, { base: lb.base_version, from: tmp, 'scenes-only': true, request: dv });
    const h = handoffEnsure(dir, readVersion(dir, lb.base_version), { by: a.by && a.by !== true ? String(a.by) : null });
    if (!h.ok) { info(`⚠ 장면표는 ${nb}에 합쳤지만 새 인계를 만들지 못했습니다 — ${h.note}`); return nb; }
    info(`✔ 장면표에 합침: ${changed.join(', ')} → 기준 묶음 ${nb} · 인계 ${h.id}`); return nb;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
export function designBundleCmd(dir, sub, a) {
  if (sub === 'make') return designBundleMake(dir, a);
  if (sub === 'fold') return designBundleFold(dir, a);
  // 장면표 고치기 준비: 지금 기준 묶음의 파일을 그대로 받아 옴(bundle.yaml 제외) — 장면표·장면 정지 이미지만 고친 뒤 make --scenes-only
  if (sub === 'copy') { const lb = latestBundle(dir); if (!lb || lb.status !== 'ready') fail('지금 기준 묶음이 없습니다.'); const out = path.resolve(dir, String(a.out || '')); if (!a.out || a.out === true || !insideDir(dir, out)) fail('사용법: design bundle copy --out <프로젝트 안 폴더>', EXIT.usage); if (fs.existsSync(out) && fs.readdirSync(out).length) fail(`이미 내용이 있는 폴더입니다: ${out}`);
    for (const x of lb.files || []) { const to = path.join(out, x.path); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(bundlesDir(dir), lb.id, x.path), to); }
    info(`✔ 기준 묶음 ${lb.id}(기준 ${lb.base_version}) 파일 ${(lb.files || []).length}개 → ${out}`); console.log(out); return out; }
  if (sub === 'list' || !sub) { const bs = listBundles(dir); if (a.json) { console.log(JSON.stringify(bs, null, 2)); return; } if (!bs.length) { info('기준 묶음 없음'); return; } for (const b of bs) info(`${b.id}  기준 ${b.base_version}  ${b.status}  파일 ${(b.files || []).length}  ${String(b.created_at || '').slice(0, 16)}`); return; }
  fail('사용법: design bundle make --base <디자인 버전> --from <묶음 원본 폴더> [--request 키] [--scenes-only] | design bundle copy --out <폴더> | design bundle list', EXIT.usage);
}
export function designHandoffCmd(dir, a) {
  const id = String(a.version || ''); const m = readVersion(dir, id); if (!m || m.kind !== 'stage_design') fail(`디자인 버전이 없습니다: ${id || '(--version)'}`, EXIT.usage);
  const r = handoffEnsure(dir, m); if (!r.ok) fail(r.note); info(`✔ 인계 manifest ${r.id}${r.existing ? '(이미 있음)' : ''} — ${m.id}`); console.log(r.id); return r.id;
}
// ---------- 표현 기록(선택) ----------
// 다시 쓸 가치가 있는 표현만 남긴다. 미리보기·소스·영상·이미지·재현 지시문 중 있는 것 하나면 되고, 조절값·토큰 연결·조건은 선택(GetLayers 방식 차용, 의무화하지 않음).
export const EXP_LIB = process.env.PAXIS_EXP_LIB ? path.resolve(process.env.PAXIS_EXP_LIB) : path.join(LIB, 'library', 'expressions'); // 자가 시험은 임시 폴더로
export const REUSE_KO = { free: '자유 재사용', ask: '쓸 때마다 확인', 'same-client': '같은 고객사만', no: '재사용 안 함' };
export function expressionFiles(where) {
  if (where === 'library') {
    if (!fs.existsSync(EXP_LIB)) return [];
    return fs.readdirSync(EXP_LIB).map((d) => path.join(EXP_LIB, d, 'expression.yaml')).filter((f) => fs.existsSync(f))
      .map((f) => ({ file: f, base: path.dirname(f), label: path.relative(LIB, f).replace(/\\/g, '/'), inLib: true }));
  }
  const f = path.join(where, '03-design', 'expressions.yaml');
  return fs.existsSync(f) ? [{ file: f, base: where, label: '03-design/expressions.yaml', inLib: false }] : [];
}
export const expressionPaths = (A = {}) => [A.preview, ...(A.source || []), ...(A.media || []), A.prompt && /\.(md|txt)$/i.test(A.prompt) ? A.prompt : null].filter(Boolean);
export function expressionErrors(where) {
  const errs = [], warns = [], items = [];
  for (const F of expressionFiles(where)) {
    let D; try { D = readYaml(F.file, null); } catch (e) { errs.push(`${F.label}: YAML을 읽지 못했습니다 — ${e.message}`); continue; }
    if (!D) { errs.push(`${F.label}: 비어 있습니다.`); continue; }
    errs.push(...schemaErrors('expressions', D, F.label));
    for (const x of D.expressions || []) {
      items.push({ ...x, _file: F });
      for (const p of expressionPaths(x.assets)) {
        const fp = path.resolve(F.base, p);
        if (!fs.existsSync(fp)) errs.push(`${x.id}: 파일이 없습니다 — ${p}`); else if (!fs.statSync(fp).size) errs.push(`${x.id}: 파일이 비어 있습니다 — ${p}`);
      }
      const R = x.rights || {};
      if (F.inLib && (R.reuse === 'no' || R.reuse === 'same-client')) errs.push(`${x.id}: 재사용 권리가 “${REUSE_KO[R.reuse]}”이라 공용 라이브러리에 둘 수 없습니다 — 프로젝트 폴더에만 남깁니다.`);
      if (R.owner === 'client' && R.reuse === 'free') warns.push(`${x.id}: 고객 소유인데 자유 재사용으로 적었습니다 — 근거(${R.basis})를 다시 확인하세요.`);
      if (R.owner === 'third-party' && !/라이선스|licen|OFL|MIT|CC|Apache|구매/i.test(R.basis || '')) warns.push(`${x.id}: 외부 자료인데 근거에 라이선스가 보이지 않습니다.`);
      if (R.reuse === 'ask') warns.push(`${x.id}: 쓸 때마다 확인이 필요한 표현입니다(${R.basis}).`);
    }
  }
  const seen = new Map();
  for (const x of items) { if (seen.has(x.id)) errs.push(`${x.id}: 번호가 겹칩니다 (${seen.get(x.id)} · ${x._file.label})`); else seen.set(x.id, x._file.label); }
  return { errs, warns, items };
}
// ---------- 참고 원리(공용 라이브러리) ----------
// 라이선스가 없는 참고 사이트는 화면·코드·이미지를 쓰지 않고, 본 원리만 우리 말로 한 항목씩 적는다(방향 카드·스타일 묶음이 아님).
export const PRN_FILE = () => process.env.PAXIS_PRINCIPLES || path.join(LIB, 'library', 'principles', 'principles.yaml'); // 시험은 PAXIS_PRINCIPLES로 따로
export function loadPrinciples() { const f = PRN_FILE(); return fs.existsSync(f) ? ((readYaml(f, { principles: [] }) || {}).principles || []) : []; }
export function principleErrors(list = loadPrinciples()) {
  const errs = [...schemaErrors('principles', { principles: list }, 'library/principles/principles.yaml')]; const ids = new Set();
  for (const x of list) {
    if (ids.has(x.id)) errs.push(`${x.id}: 번호가 겹칩니다.`); ids.add(x.id);
    const text = JSON.stringify({ ...x, seen: undefined });
    if (/\.(png|jpe?g|webp|gif|svg|mp4)\b|\/_blob\/|data:image|[A-Za-z]:[\\/]/i.test(text)) errs.push(`${x.id}: 화면·이미지·파일 경로는 넣지 않습니다 — 본 곳은 seen의 링크로만.`);
    if (/#[0-9a-f]{3}([0-9a-f]{3})?\b/i.test(text)) errs.push(`${x.id}: 색 값(${text.match(/#[0-9a-f]{3}([0-9a-f]{3})?\b/i)[0]})은 원리가 아닙니다 — 구체 값은 프로젝트 토큰에서 정합니다.`);
  }
  return errs;
}
export function principleCmd(dir, sub, a) {
  const opt = (k) => (a[k] && a[k] !== true ? String(a[k]) : null);
  const items = (k) => (opt(k) ? opt(k).split(/\s*;\s*/).filter(Boolean) : []);
  if (sub === 'add') {
    const need = ['title', 'role', 'principle', 'seen-url', 'by']; const miss = need.filter((k) => !opt(k));
    if (miss.length) fail(`사용법: principle add --title "짧은 이름" --role typography|layout|rhythm|color|imagery|motion|interaction|tone|content --principle "우리 말로 쓴 원리(왜 효과가 있는지)" --seen-url https://… [--seen-name 사이트] [--situation "쓰는 상황"] [--take "가져올 것;…"] [--leave "가져오지 않을 것;…"] [--avoid-when "…;…"] [--tags a,b] --by 이름\n  빠짐: ${miss.join(', ')}`, EXIT.usage);
    const cur = loadPrinciples(); const n = cur.reduce((m, x) => Math.max(m, Number(String(x.id).slice(4)) || 0), 0) + 1;
    const x = { id: `PRN-${String(n).padStart(3, '0')}`, title: opt('title'), role: opt('role'), principle: opt('principle'), ...(opt('situation') ? { situation: opt('situation') } : {}), ...(items('take').length ? { take: items('take') } : {}), ...(items('leave').length ? { leave: items('leave') } : {}), ...(items('avoid-when').length ? { avoid_when: items('avoid-when') } : {}), seen: [{ ...(opt('seen-name') ? { site: opt('seen-name') } : {}), url: opt('seen-url'), checked_at: localDate() }], ...(opt('tags') ? { tags: list(opt('tags')) } : {}), by: opt('by'), added_at: now() };
    const errs = principleErrors([...cur, x]); if (errs.length) fail(errs.join('\n'));
    fs.mkdirSync(path.dirname(PRN_FILE()), { recursive: true });
    writeYamlList(PRN_FILE(), 'principles', [...cur, x], '# 참고 원리 — 라이선스가 없는 참고 사이트에서 본 것을 우리 말로 적은 원리 하나씩. 화면·코드·이미지는 넣지 않고 본 곳은 링크로만. paxis principle add로 추가. 한 줄 = 한 원리(팀 병합용).');
    if (!x.leave) info('△ 가져오지 않을 것(--leave: 본 사이트의 색·사진·문구·브랜드 등)을 적으면 참고가 통째로 옮겨지는 일을 막습니다.');
    info(`✔ 참고 원리 ${x.id} ${x.title}(${REF_ROLE_KO[x.role] || x.role}) — 프로젝트 브리프에서는 paxis design ref ${x.id}로 씁니다. 라이브러리 변경이므로 PR로 올립니다.`);
    return;
  }
  if (sub === 'list') {
    const role = opt('role'); const tag = opt('tag');
    const xs = loadPrinciples().filter((x) => (!role || x.role === role) && (!tag || (x.tags || []).includes(tag)));
    if (!xs.length) { info('참고 원리가 없습니다.'); return; }
    for (const x of xs) info(`${x.id} [${REF_ROLE_KO[x.role] || x.role}] ${x.title} — ${x.principle}${x.situation ? ` (상황: ${x.situation})` : ''}`);
    return;
  }
  if (sub === 'check') { const errs = principleErrors(); report('참고 원리 검사', errs, []); process.exit(errs.length ? EXIT.invalid : EXIT.ok); }
  fail('사용법: principle add | list [--role 역할] [--tag 태그] | check', EXIT.usage);
}
export function expressionCmd(dir, sub, arg, a) {
  const where = a.library ? 'library' : dir;
  if (sub === 'check') {
    if (!expressionFiles(where).length) { info(a.library ? '공용 라이브러리에 표현 기록이 없습니다.' : '03-design/expressions.yaml이 없습니다(표현 기록은 선택 — 다시 쓸 표현이 있을 때만 남깁니다).'); process.exit(EXIT.ok); }
    const { errs, warns, items } = expressionErrors(where);
    for (const w of warns) console.log(`△ ${w}`);
    for (const e of errs) console.error(`✖ ${e}`);
    if (errs.length) process.exit(EXIT.invalid);
    info(`✔ 표현 기록 검사 통과: ${items.length}개`); process.exit(EXIT.ok);
  }
  if (sub === 'list') {
    const rows = expressionErrors(where).items.filter((x) => (!a.kind || x.kind === a.kind) && (!a.tag || (x.tags || []).includes(String(a.tag))));
    if (!rows.length) { info('해당하는 표현이 없습니다.'); return; }
    for (const x of rows) info(`${x.id}  [${x.kind}] ${x.name} — ${x.summary} · 재사용: ${REUSE_KO[x.rights?.reuse] || '-'} · 있는 자료: ${Object.keys(x.assets || {}).join(', ')}`);
    return;
  }
  if (sub === 'promote') {
    const id = arg; if (!id) fail('사용법: expression promote <EXP-번호> --checked', EXIT.usage);
    const E = expressionErrors(dir); const x = E.items.find((i) => i.id === id);
    if (!x) fail(`${id}: 03-design/expressions.yaml에 없습니다.`);
    const mine = E.errs.filter((e) => e.startsWith(`${id}:`) || e.startsWith('03-design/expressions.yaml'));
    if (mine.length) fail(`${id}: 먼저 표현 기록 검사를 통과해야 합니다 — ${mine[0]}`);
    const R = x.rights || {};
    if (R.reuse === 'no' || R.reuse === 'same-client') fail(`${id}: 재사용 권리가 “${REUSE_KO[R.reuse]}”이라 공용 라이브러리로 옮기지 않습니다.`);
    if (!a.checked) fail(`${id}: 공용 라이브러리는 팀 전체가 봅니다. 고객사 이름·대외비·개인정보를 지웠거나 없음을 확인했으면 --checked를 붙이세요.`, EXIT.needMode);
    const to = path.join(EXP_LIB, id);
    if (fs.existsSync(to) && !a.force) fail(`${id}: 이미 공용 라이브러리에 있습니다(덮어쓰려면 --force).`, EXIT.busy);
    fs.mkdirSync(path.join(to, 'assets'), { recursive: true });
    const move = (p) => { const name = path.basename(p); fs.copyFileSync(path.resolve(dir, p), path.join(to, 'assets', name)); return `assets/${name}`; };
    const A = { ...x.assets };
    if (A.preview) A.preview = move(A.preview);
    if (A.source) A.source = A.source.map(move);
    if (A.media) A.media = A.media.map(move);
    if (A.prompt && /\.(md|txt)$/i.test(A.prompt)) A.prompt = move(A.prompt);
    const { _file, ...entry } = x;
    fs.writeFileSync(path.join(to, 'expression.yaml'), `# 공용 표현 기록 — ${now()} 프로젝트에서 옮김(고객 정보 확인: --checked)\n` + YAML.stringify({ expressions: [{ ...entry, assets: A }] }), 'utf8');
    info(`✔ ${id} → ${path.relative(LIB, to).replace(/\\/g, '/')} (재사용: ${REUSE_KO[R.reuse]}). PR로 올리고 검토자(PM·AD)가 확인합니다.`);
    return;
  }
  fail('사용법: expression check [--library] | expression list [--library] [--kind 종류] [--tag 태그] | expression promote <EXP-번호> --checked [--force]', EXIT.usage);
}
