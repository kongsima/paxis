// P.AXIS 도구 모듈 「cmd/submit」 — 「각자 만들고 함께 다듬기」 구축 1A(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 3·4절, 계약 C9·C10).
//  · paxis submit <작업 폴더>: 내 PC에서 만든 디자인 결과(시안 HTML·캡처·제작 프롬프트 prompt.yaml·검사 결과)를 「버전 후보 묶음」으로 묶어
//    제출 번호(SUB-…)와 묶음 지문(sha256)을 고정하고 프로젝트 저장소 submissions/<제출 번호>/에 올린다(버전 번호는 정하지 않음).
//  · submitProcess: 운영자 동기화(desk sync)가 팀데스크의 `submit` 글을 처리 — 이미 버전이 된 제출인지 먼저 보고, 없으면 지문·계정 셋(㉠ 글 작성자 ·
//    ㉡ 팀 설정의 GitHub 연결 · ㉢ 묶음을 올린 커밋의 GitHub 주체)을 대조해 같을 때만 다음 번호로 stage_design-vN을 만든다(manifest의 submission이 대응표).
//    처리 결과(results)는 저장소 기록에서 매번 다시 만든다 — 버전을 올린 뒤 결과를 올리기 전에 멈춰도 다음 동기화가 같은 결과를 낸다.
// 1A 범위: 한 프로젝트, 본인 제출만, 디자인만, 지금 제출 조건 그대로(관문 이동은 3단계). Claude 앱 통로(원본 manifest·파생 묶음)는 4단계.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EXIT, STAGE_KINDS, actorGithub, commitSignerCheck, currentConfirmed, fail, fileHash, gx, info, insideDir, latestHandoff, normName, now, readTeam, readVersion, readYaml, redactDeep, writeYaml } from '../lib/core.mjs';
import { PROMPT_STAGES, stageBundleCheck, stageScreens, PROMPT_DRAFT_RE, REVISE_KEY_RE, SUBMIT_TOOL_FILES, appliedCheck, bundleBaseLeft, appliedUnknown, bundleFiles, bundleHash, bundleSubmitCheck, pluginBehind, pluginVersion, promptYamlCheck, shotsStale, pushCheck, pushRangeFor, reviseVerify, screenHtmlFor, submissionsDir, submitDeskLink, submitNameProblem, teamPersonBy, teamPluginBaseline } from '../lib/shared.mjs';
export { SUB_ID_RE, bundleVerify, promptYamlCheck, shotsStale, submissionCommitActor, submitProcess } from '../lib/shared.mjs';
const SUBMIT_MAX_FILES = 300; const SUBMIT_MAX_BYTES = 30 * 1024 * 1024;
const TEXTY = /\.(html?|css|js|mjs|json|ya?ml|md|txt|svg)$/i;

// 옛 캡처 판정(shotsStale)은 운영자 동기화(submitOne)도 같이 쓰므로 lib/shared.mjs로 옮김(REV-build-7r F4)

// ---------- paxis submit <작업 폴더> ----------
export function submitCmd(dir, a) {
  const src0 = a._[1]; if (!src0) fail('사용법: submit <작업 폴더> [--project 프로젝트 폴더] [--revise-of <수정 작업 키>] [--dry-run] [--no-push] [--model 모델]\n  작업 폴더: 제출 필수 = prompt.yaml + 화면마다 <화면>.html + design/(shots.yaml·캡처·assets.yaml·run.json) · 기준 시안 지정 때 볼 것(있으면 함께) = design/(refs.yaml·lint.json·critique.md·design-criteria.md·order.md·decision.md)', EXIT.usage);
  const P = readYaml(path.join(dir, 'project.yaml'), null); if (!P) fail(`P.AXIS 프로젝트 폴더가 아닙니다(project.yaml 없음): ${dir} — --project로 프로젝트 폴더를 주세요.`, EXIT.usage);
  if (P.mode !== 'basic') fail('제출은 기본 모드 프로젝트에서만 합니다(정밀 모드는 단계 승인 흐름).');
  const src = path.resolve(String(src0)); if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) fail(`작업 폴더가 없습니다: ${src}`, EXIT.usage);
  if (insideDir(path.join(dir, 'versions'), src) || insideDir(submissionsDir(dir), src)) fail('버전·제출 폴더 안의 파일은 다시 제출하지 않습니다 — 작업 폴더를 주세요.');
  const key = String(P.id || path.basename(dir)).replace(/[^A-Za-z0-9_\-.~:@+]/g, '-').slice(0, 80);
  // 누가 — 지금 PC의 GitHub 로그인 → 팀 설정의 사람·팀데스크 계정(㉡). 계정 근거는 팀데스크 글 작성자(㉠)와 묶음 커밋 주체(㉢)로 동기화가 다시 대조한다
  const gh = actorGithub(); if (!gh) fail('GitHub 로그인을 확인하지 못했습니다(gh auth status) — 제출자는 GitHub 계정으로 확인합니다.');
  const T = readTeam(dir); if (!T) fail('팀 설정(team.yaml)을 찾지 못했습니다 — 제출은 팀 설정의 GitHub·팀데스크 계정 연결로 확인합니다(paxis join --team).');
  const who = teamPersonBy(T, (p) => normName(p.github || '') === normName(gh));
  if (who.revoked) fail(`GitHub ${gh}은(는) 권한이 회수된 계정입니다 — 제출할 수 없습니다.`);
  if (!who.person) fail(`팀 설정에 GitHub ${gh}이(가) 없습니다 — 운영자에게 초대(paxis invite)를 요청하세요.`);
  if (!who.person.teamdesk) fail(`팀 설정에서 ${who.person.name}님의 팀데스크 계정이 연결되지 않았습니다 — 운영자에게 연결(paxis invite … --teamdesk u_…)을 요청하세요(제출 글의 계정과 대조합니다).`);
  // 작업 폴더 → 묶음 파일
  const picked = bundleFiles(src, { skipTool: true });
  if (!picked.length) fail('작업 폴더에 파일이 없습니다.');
  // 파일 이름 규칙(Codex F6): 쉼표·공백·한글은 받음, 제어 문자·Windows 금지 문자·끝 공백/점·예약 이름은 팀원 PC마다 깨지므로 받지 않음
  const badNames = picked.map((f) => [f.path, submitNameProblem(f.path)]).filter(([, w]) => w);
  if (badNames.length) fail(`쓸 수 없는 파일 이름이 있습니다 — 이름을 바꿔 다시 내 주세요: ${badNames.slice(0, 5).map(([p, w]) => `${p}(${w})`).join(', ')}`);
  if (picked.length > SUBMIT_MAX_FILES) fail(`파일이 너무 많습니다(${picked.length}개 > ${SUBMIT_MAX_FILES}) — 화면·캡처·검사 결과만 담아 주세요.`);
  const bytes = picked.reduce((s, f) => s + fs.statSync(f.abs).size, 0); if (bytes > SUBMIT_MAX_BYTES) fail(`묶음이 30MB를 넘습니다(${(bytes / 1048576).toFixed(1)}MB).`);
  if (!picked.some((f) => f.path === 'prompt.yaml')) fail('작업 폴더에 제작 프롬프트(prompt.yaml)가 없습니다 — 형식: 계약 C9(prompt·stage·based_on·intent·keep·text).');
  // 제작 프롬프트: 출발점이 비었으면 도구가 채움(사람이 쓰지 않는 칸) — 디자인 = 지금 확정 기획(based_on.plan), 개발 = 지금 인계(based_on.handoff), 기획 = 출발점 없음(make-together 6)
  let py; try { py = readYaml(path.join(src, 'prompt.yaml'), null); } catch { py = null; }
  const stage = py && typeof py === 'object' && PROMPT_STAGES[py.stage] ? py.stage : 'design'; const kind = PROMPT_STAGES[stage];
  if (py && typeof py === 'object' && !Array.isArray(py) && stage === 'dev') { py.based_on = py.based_on && typeof py.based_on === 'object' ? py.based_on : {}; if (!py.based_on.handoff) { const lh = latestHandoff(dir); if (lh) { py.based_on.handoff = { id: lh.id, sha256: lh.sha256 }; info(`ℹ based_on.handoff를 지금 디자인 인계 ${lh.id}(디자인 ${lh.design_version})(으)로 채웠습니다.`); } } if (!('from' in py.based_on)) py.based_on.from = null; }
  else if (py && typeof py === 'object' && !Array.isArray(py) && stage === 'plan') { py.based_on = py.based_on && typeof py.based_on === 'object' ? py.based_on : {}; if (!('from' in py.based_on)) py.based_on.from = null; }
  else if (py && typeof py === 'object' && !Array.isArray(py)) { py.based_on = py.based_on && typeof py.based_on === 'object' ? py.based_on : {}; if (!py.based_on.plan) { const cur = currentConfirmed(dir, 'stage_plan'); const pm = cur ? readVersion(dir, cur.version) : null; if (pm) { py.based_on.plan = { version: pm.id, sha256: pm.sha256 }; info(`ℹ based_on.plan을 지금 확정 기획 ${pm.id}(으)로 채웠습니다.`); } } if (!('bundle' in py.based_on)) py.based_on.bundle = null; if (!('from' in py.based_on)) py.based_on.from = null; }
  const pc = promptYamlCheck(dir, py);
  // make-together 5: 도구가 만든 초안(paxis prompt draft — 첫 줄 「# paxis: 초안」)은 만든 사람이 확인하고 그 줄을 지운 뒤에만 받음(설계 3절 「만든 사람이 확인·고친다」)
  { let raw = ''; try { raw = fs.readFileSync(path.join(src, 'prompt.yaml'), 'utf8'); } catch { raw = ''; } if (PROMPT_DRAFT_RE.test(raw)) pc.errors.unshift('아직 도구가 만든 초안입니다 — 의도(concept)·지킬 것(keep)·지시문(text)을 확인해 고친 뒤 첫 줄 「# paxis: 초안 …」을 지우고 다시 내 주세요.'); }
  // 설계 6-1·13절: 만든 사람의 플러그인 버전(묶음에 기록)이 팀 기준보다 낮으면 경고(제출은 됨)
  { const mine = pluginVersion(); const base = teamPluginBaseline(dir, T); if (pluginBehind(mine, base)) info(`△ 이 PC의 P.AXIS 플러그인 ${mine}이(가) 팀 기준 ${base}보다 낮습니다 — claude plugin update paxis@paxis 뒤 Claude를 다시 시작하세요(제출은 됩니다 — 버전은 묶음에 기록).`); }
  // 지금 제출 조건 — 작업 폴더 그대로 검사(단계별 제출 필수: 디자인 = 캡처·자산·실행 조건·화면 HTML, 기획 = 작업물 plan.json, 개발 = 미리보기 HTML·같은 인계의 검사 결과)
  const miss = stageBundleCheck(dir, src, kind, py);
  // make-together 7(리허설 R6): 화면을 고친 뒤 캡처를 다시 찍지 않은 제출 — 팀데스크에 옛 화면이 보이고 관문에서야 잡히므로 제출 때 막는다
  const stale = stage === 'design' ? shotsStale(dir, src, py) : [];
  // 비밀 검사: 글 파일 전체
  const sec = []; for (const f of picked.filter((x) => TEXTY.test(x.path))) { const h = []; redactDeep(fs.readFileSync(f.abs, 'utf8'), h); if (h.length) sec.push(`${f.path}(${[...new Set(h)].join('·')})`); }
  // 수정 고리(make-together 2, 설계 6절 3번·4번): 반영 보고(applied.yaml — 의견마다 반영함·살림·이번에 안 함)와 원래 수정 작업 키(--revise-of — 「나도 고칠게요」로 받은 본인 작업).
  //  작업의 소유 계정·기반 버전·지문·합본 갈래·고른 의견을 동기화와 같은 함수(reviseVerify)로 먼저 확인 — 동기화가 다시 확인한다
  const revOf = a['revise-of'] && a['revise-of'] !== true ? String(a['revise-of']) : null; const rvErr = [];
  if (a['revise-of'] === true || (revOf && !REVISE_KEY_RE.test(revOf))) rvErr.push('--revise-of에는 팀데스크 「나도 고칠게요」의 수정 작업 키(<계정>~<글 번호>)를 줍니다.');
  let applied = []; const hasAp = picked.some((f) => f.path === 'applied.yaml');
  if (hasAp) { let raw = null; try { raw = readYaml(path.join(src, 'applied.yaml'), null); } catch { raw = null; } const ac = appliedCheck(raw); rvErr.push(...ac.errors); applied = ac.items; const unk = appliedUnknown(dir, applied); if (unk.length) rvErr.push(`반영 보고에 없는 의견 키가 있습니다: ${unk.slice(0, 5).join(', ')}`); }
  if (revOf && stage !== 'design') rvErr.push('--revise-of(「나도 고칠게요」 수정 작업)는 디자인만 받습니다 — 기획·개발은 prompt.yaml based_on.from에 원래 버전을 적어 고친 버전을 냅니다.');
  if (revOf && !rvErr.length) { if (!hasAp) rvErr.push('반영 보고(applied.yaml)가 없습니다 — node PAXIS revise prompt가 만든 applied.yaml에 의견마다 status를 채워 주세요.'); else { const rv = reviseVerify(dir, revOf, { account: who.person.teamdesk, py, applied }); if (rv.why) rvErr.push(rv.why); } }
  // make-together 7 나.20(2026-12-01 담당자 변경): 내 작업의 「셋 다 아니에요」·「겹쳐요」는 한도가 없어 제출을 막지 않음(design/redo.yaml은 기록일 뿐 — 담당자에게 넘김·held 없음)
  const errs = [...pc.errors.map((e) => `제작 프롬프트: ${e}`), ...miss.map((m) => `제출 조건: ${m}${stage !== 'design' || /^자산: /.test(m) ? '' : ' 없음'}`), ...sec.map((s) => `비밀처럼 보이는 값: ${s}`), ...rvErr.map((e) => `수정 작업·반영 보고: ${e}`),
    ...(stale.length ? [`캡처: 화면을 고친 뒤 캡처를 다시 찍지 않았습니다 — ${stale.slice(0, 4).join(', ')}. node PAXIS capture <화면>.html --screen <화면> --out <작업 폴더>/design/shots로 다시 찍어 주세요(팀데스크에 옛 화면이 보임)`] : [])];
  for (const w of pc.warnings) info(`△ ${w}`);
  if (errs.length) { for (const e of errs) info(`✖ ${e}`); fail(`제출하지 않았습니다 — 위 ${errs.length}건을 고친 뒤 다시 내 주세요.`); }
  // lint 요약(제출 때는 보여 주기만 — 실패도·없어도 제출 가능, 기준 시안 지정 때 관문 gate base가 막음: 설계 7절·14절 2번)
  const baseLeft = stage === 'design' ? bundleBaseLeft(src) : { left: [], lint_left: null };
  let lint = null; if (stage === 'design') try { const L = JSON.parse(fs.readFileSync(path.join(src, 'design', 'lint.json'), 'utf8')); const c = (r) => (L.results || []).filter((x) => x.result === r).length; lint = { mode: L.mode, spec: L.spec || null, pass: c('pass'), fail: c('fail'), unverified: c('unverified'), unresolved: [].concat(L.unresolved || []).length, left: baseLeft.lint_left }; } catch { lint = null; }
  const shots = [].concat(readYaml(path.join(src, 'design', 'shots.yaml'), []) || []).filter(Boolean);
  let model = a.model && a.model !== true ? String(a.model).slice(0, 60) : null; if (!model) { try { model = JSON.parse(fs.readFileSync(path.join(src, 'design', 'run.json'), 'utf8')).model || null; } catch { model = null; } }
  // 제출 번호: SUB-<날짜시각>-<계정 앞부분>-<임의 4자>
  const stamp = now().replace(/[-:]/g, '').replace(/\.\d+Z$/, '').slice(0, 15); let acc = String(gh).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 8) || 'me';
  if (/^app(-|$)/.test(acc)) acc = `pc${acc}`.slice(0, 8); // make-together 4b: 「-app-」은 Claude 앱 통로 표시(APP_SUB_RE) — 내 PC 제출 번호와 겹치지 않게
  const A = 'abcdefghijklmnopqrstuvwxyz0123456789'; const rand = [...crypto.randomBytes(4)].map((x) => A[x % 36]).join('');
  const id = `SUB-${stamp}-${acc}-${rand}`;
  const by = { github: gh, name: String(who.person.name).slice(0, 40), teamdesk: String(who.person.teamdesk) };
  const basis = stage === 'plan' ? (py.based_on.from ? `이전 기획 ${py.based_on.from.version}` : '없음(새 기획)') : stage === 'dev' ? `인계 ${py.based_on.handoff.id}` : py.based_on.plan.version;
  if (a['dry-run']) { info(`✔ 검사 통과(시험 실행 — 묶지 않음): ${STAGE_KINDS[kind]} · 파일 ${picked.length}개 · 화면 ${stage === 'design' ? [...new Set(shots.map((x) => x.screen))].length : stageScreens(src, kind).length}개${stage !== 'design' ? '' : lint ? ` · 검사 남음 ${lint.left ?? lint.fail}` : ' · 검사 남음(lint 결과 없음)'} · 출발점 ${basis}`); if (baseLeft.left.length) info(`  ℹ 기준 시안이 되려면 남은 것: ${baseLeft.left.join(', ')}`); return null; }
  if (!gx(dir, ['rev-parse', '--git-dir']).ok) fail('프로젝트가 git 저장소가 아닙니다 — 제출 묶음은 저장소 커밋으로 올립니다(paxis git-init 또는 paxis join).');
  // 묶음 만들기: 임시 폴더에 다 만든 뒤 이름을 바꿔 넣음(끊기면 묶음이 아예 없음)
  const root = submissionsDir(dir); fs.mkdirSync(root, { recursive: true }); const tmp = path.join(root, `.tmp-${id}`); fs.rmSync(tmp, { recursive: true, force: true });
  for (const f of picked) { const dst = path.join(tmp, f.path); if (!insideDir(tmp, dst)) continue; fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(f.abs, dst); }
  writeYaml(path.join(tmp, 'prompt.yaml'), py, '# 제작 프롬프트(계약 C9) — 다음 사람이 같은 결로 이어 고칠 수 있게 정제한 지시. based_on은 도구가 채움');
  const content = bundleFiles(tmp).filter((f) => !SUBMIT_TOOL_FILES.includes(f.path)).map((f) => ({ path: f.path, sha256: fileHash(f.abs) }));
  const screens = stage !== 'design' ? stageScreens(tmp, kind) : [...new Set(shots.map((x) => String(x.screen || '')).filter(Boolean))].map((sc) => ({ screen: sc, source: (screenHtmlFor(content, sc) || {}).path || null /* REV-build-5 F2: 묶음 뿌리 HTML 먼저, 시안 폴더·비교 자료 제외 */, shots: shots.filter((x) => String(x.screen) === sc).map((x) => ({ shot: x.shot || null, w: x.viewport?.w || null, file: x.file || null })) }));
  writeYaml(path.join(tmp, 'files.yaml'), { by, channel: 'pc', model, plugin_version: pluginVersion(), at: now(), ...(revOf ? { revise_of: revOf } : {}), screens, files: content }, '# 제출 파일 목록(계약 C9 files.yaml) — paxis submit이 채움(사람이 쓰지 않음). revise_of = 원래 수정 작업 키(묶음 지문에 듦)');
  fs.writeFileSync(path.join(tmp, 'check.json'), JSON.stringify({ at: now(), prompt: { ok: true, warnings: pc.warnings }, submit_conditions: { missing: [] }, base_left: baseLeft.left, secrets: 0, lint, plugin_version: pluginVersion() }, null, 2), 'utf8');
  const all = bundleFiles(tmp).map((f) => ({ path: f.path, sha256: fileHash(f.abs) }));
  const sha = bundleHash(all);
  writeYaml(path.join(tmp, 'submission.yaml'), { submission: 1, id, project: key, stage: kind, channel: 'pc', by, created_at: now(), based_on: py.based_on, ...(revOf ? { revise_of: revOf } : {}), plugin_version: pluginVersion(), files: all, sha256: sha }, '# 제출 묶음 기록(계약 C10) — 제출 번호·묶음 지문 고정. 손으로 고치지 않는다(고치면 지문이 달라져 보류). 버전 번호는 동기화가 정함');
  fs.renameSync(tmp, path.join(root, id));
  // 커밋(묶음 폴더만) — 끝 표시 Paxis-Submitter-GitHub는 GitHub 저장소가 아닐 때 ㉢ 근거(GitHub면 GitHub가 연결한 계정을 씀)
  gx(dir, ['add', '--', `submissions/${id}`]);
  const cm = gx(dir, ['commit', '-q', '-m', `제출 ${id} — ${String(py.intent.concept).replace(/\s+/g, ' ').slice(0, 50)}\n\nPaxis-Submitter-GitHub: ${gh}`, '--', `submissions/${id}`]);
  if (!cm.ok) fail(`묶음을 커밋하지 못했습니다(PC에는 ${path.join('submissions', id)}가 있음): ${cm.err.split('\n').pop()}`);
  // make-together 7 나.1: 서명 키를 등록한 사람이면 묶음 커밋이 그 키로 서명됐는지 바로 알림(동기화가 같은 함수로 보류함)
  { const sg = commitSignerCheck(dir, gx(dir, ['rev-parse', 'HEAD']).out, gh, T); if (!sg.ok) info('△ ' + sg.why + ' — 이대로 제출하면 담당자 동기화가 보류합니다(서명 설정: node PAXIS team signing — 설정한 뒤 다시 제출).'); }
  let pushed = 'local';
  if (!a['no-push'] && gx(dir, ['remote', 'get-url', 'origin']).ok) {
    const chk = pushCheck(dir, pushRangeFor(dir).range);
    if (chk.errs.length) { for (const e of chk.errs) info(`✖ ${e}`); info('△ 묶음은 PC에만 있습니다 — 위 문제를 정리한 뒤 paxis push.'); }
    else { const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const env = { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } };
      let r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], env);
      if (!r.ok) { const pl = gx(dir, ['pull', '--rebase', '--quiet', 'origin', br]); if (pl.ok) r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], env); else gx(dir, ['rebase', '--abort']); }
      pushed = r.ok ? 'pushed' : 'local'; if (!r.ok) info(`△ 묶음을 저장소에 올리지 못했습니다(PC에는 있음 — paxis push로 다시): ${r.err.split('\n').pop()}`); }
  }
  // 제출 코드 넷째 칸: 디자인 = 출발 기획 버전, 개발 = 인계한 디자인 버전, 기획 = 없음(make-together 6)
  const codeBase = stage === 'design' ? py.based_on.plan.version : stage === 'dev' ? (latestHandoff(dir) && latestHandoff(dir).id === py.based_on.handoff.id ? latestHandoff(dir).design_version : null) : null;
  const code = `PAXIS-SUBMIT:${key}:${id}:${sha}${codeBase ? `:${codeBase}` : ''}${revOf ? `:${revOf}` : ''}`; // 수정 작업 키가 있으면 끝에(팀데스크 글의 revise_of)
  info(`✔ 제출 묶음 ${id} — 파일 ${all.length}개 · 지문 ${sha.slice(0, 12)} · ${by.name}(GitHub ${gh})${pushed === 'pushed' ? ' · 저장소에 올림' : ' · PC에만 있음'}`);
  info(`  다음: 팀데스크 → 이 프로젝트 ${STAGE_KINDS[kind]} 단계 → 「내 작업 제출」에서 이 제출을 고르거나 아래 제출 코드를 붙여 넣어 제출하세요(본인 계정으로).\n  제출 코드: ${code}`);
  // make-together 5(1A 넘김 4번): 팀 설정에 팀데스크 주소(teamdesk_url)가 있으면 제출 화면 링크 — 열면 「내 작업 제출」에 이 코드가 채워짐(누르는 것은 본인)
  { const link = submitDeskLink(T.data && T.data.teamdesk_url, key, code, stage); if (link) info(`  팀데스크에서 열기: ${link} — 열면 「내 작업 제출」에 이 제출 코드가 채워집니다(제출하기는 본인이 누릅니다).`); }
  if (stage !== 'design') { /* 기획·개발은 lint 안내 없음 */ } else if (lint && lint.left) info(`  ℹ 검사 남음 ${lint.left}건 — 제출은 됩니다(기준 시안 지정 때 관문이 다시 봅니다).`); else if (!lint) info('  ℹ 검사 남음 — design lint 결과(design/lint.json)가 없습니다. 제출은 됩니다(기준 시안 지정 때 관문이 봅니다).');
  if (baseLeft.left.length) info(`  ℹ 기준 시안이 되려면 남은 것: ${baseLeft.left.join(', ')} — 버전이 된 뒤 팀데스크 버전 카드에 보입니다(node PAXIS gate <버전> --for base).`);
  if (revOf) info(`  ℹ 수정 작업 ${revOf}의 제출입니다 — 버전이 되면 「고치는 중」 표시가 지워지고 ${String(py.based_on.from.version)}에서 갈라진 갈래로 보입니다.`);
  console.log(JSON.stringify({ id, sha256: sha, code, pushed, ...(revOf ? { revise_of: revOf } : {}) }));
  return { id, sha256: sha, code, pushed, ...(revOf ? { revise_of: revOf } : {}) };
}

