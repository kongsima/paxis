// P.AXIS 도구 — 여러 명령 모듈이 함께 쓰는 선언(2026-11-27 효율화 3단계 후속 — 명령 모듈끼리 서로 불러오던 순환을 풂).
// cmd/*.mjs에서 다른 명령 모듈이 가져다 쓰던 선언과 그 선언이 쓰는 선언을 줄 그대로 옮겼다. 명령 모듈은 이 파일과 core만 불러오고, 옮긴 이름은 원래 모듈에서 다시 내보낸다.
// 이 파일은 cmd/*.mjs를 불러오지 않는다(순환 금지 — 자가 시험 runner가 확인).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import YAML from 'yaml';
import { planDocsForDesk, latestDraft as docLatestDraft, docTemplateCatalog, reportsForDesk, docKit, docDrawBundle, readBrief } from './plandocs.mjs'; // 기획 문서 도구(2026-12-04 설계안 2차 4장) — 팀데스크 work.docs·work.doc_templates
import { docsForDesk } from './extdocs.mjs'; // 밖에서 가져온 기획 문서(2026-12-09 REV-extdocs-20261209) — 원본·읽기 상태·반영 후보를 함께 실음
import { ID_RE_SRC, scrubIds } from './plandoc-core.mjs';
export { ID_RE_SRC, scrubIds };
import { commitSignerCheck, CLIENT_LATER, CONFIRMERS_DEFAULT, EVIDENCE_RULES, EXIT, LIB, SECRET_RULES, STAGES, STAGE_KINDS, STAGE_ORDER, STALE_HOURS_DEFAULT, STATUS_KO, VERSION_ID_RE, VERSION_ID_SRC, VERSION_KINDS, actorGithub, actorRole, actorTrailer, confirmerOfTeam, currentConfirmed, ensureLatest, fail, fileHash, git, gitInitProject, gx, handoffsDir, info, insideDir, isStageKind, latestBundle, latestHandoff, readHandoff, list, listBundles, listHandoffs, listVersions, load, normName, now, objHash, projectMode, promptCheck, readBundle, readConfirmations, readTeam, readVersion, readYaml, redactDeep, redactSecrets, refItem, refKind, refSrc, sameHash, seqOf, sha256, sourceKindLabel, sourceKindOf, stageState, tagged, teamOperatorDrift, teamPeople, uiTokensCss, upstreamOf, versionIntact, versionManifestPath, versionsDir, writeYaml, writeYamlList } from './core.mjs';

// ── (cmd/browser-checks.mjs에서 옮김)
// 시안 3종(설계안 2.1판 docs/paxis-design-3-distinct.md, 2026-11-27 조건부 대체): 비교 자료만 만든다 — 같은 크기 캡처·흑백 덩어리 보기·겹친 사진 경고.
//  배치가 비슷한지·고를 안이 있는지는 사람이 본다(자동 합격·불합격 없음). 폴더: distinct.md(출발점 표) + A·B·C/index.html(data-section="1"·"2")
export const DISTINCT_ORIGINS = { flow: '콘텐츠 흐름', reference: '참고 질서', scene: '사용자 장면' };

// ── (cmd/browser-checks.mjs에서 옮김)
// 동기화 요청 글(kind sync-request, 작성자 문서의 고정 칸 하나를 덮어씀) 중 가장 새 것 — 시각이 이상하거나 5분 넘게 미래면 무시
export const SYNC_REQ_KIND = 'sync-request';

// ── (cmd/browser-checks.mjs에서 옮김)
export function syncRequestLatest(posts) {
  const lim = Date.now() + 5 * 60000;
  return posts.filter((x) => x && x.kind === SYNC_REQ_KIND && typeof x.createdAt === 'string' && Number.isFinite(Date.parse(x.createdAt)) && Date.parse(x.createdAt) <= lim)
    .sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)))[0] || null;
}
// 처리되지 않은 즉시 처리 요청들(2026-11-30 Codex 검토 F6): 요청은 작성자마다 고정 칸 하나 — 처리 표시도 작성자마다
//  (desk/_meta.sync.handled[작성자 문서 id] = 그 사람의 처리한 요청 시각). 사람마다 브라우저 시계가 달라도 남의 요청 시각과 비교하지 않는다.
//  handled가 아직 없는 예전 기록이면 handled_until 하나로 판단(처음 한 번만 — 다음 동기화가 handled를 채움). 오래된 것부터
export const syncReqAuthor = (x) => String((x && (x.authorId || String(x.key || '').split('~')[0])) || '');
export function syncRequestsWaiting(posts, sync) {
  const lim = Date.now() + 5 * 60000; const s = sync || {}; const h = s.handled && typeof s.handled === 'object' ? s.handled : null;
  return posts.filter((x) => x && x.kind === SYNC_REQ_KIND && typeof x.createdAt === 'string' && Number.isFinite(Date.parse(x.createdAt)) && Date.parse(x.createdAt) <= lim)
    .filter((x) => { const done = h ? h[syncReqAuthor(x)] : s.handled_until; return !done || String(x.createdAt) > String(done); })
    .sort((x, y) => String(x.createdAt).localeCompare(String(y.createdAt)));
}
// 처리 상태 타이머·감시(2026-11-27, 2026-11-30 감시로 옮김): 담당자 PC의 확인 시간대 — sync.yaml schedule(없으면 평일 9~19시).
//  every_min은 감시가 꺼져 있을 때 쓰던 예약 간격(예전 값 호환), watch는 감시(파시스 시작) 설정
export function syncSchedule(cfg) {
  const s = (cfg && cfg.schedule) || {}; const n = (v, d, lo, hi) => (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : d);
  const days = Array.isArray(s.days) ? s.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  return { every_min: n(s.every_min, 10, 1, 60), offset_s: n(s.offset_s, 0, 0, 3599), days: days.length ? days : [1, 2, 3, 4, 5], from_hour: n(s.from_hour, 9, 0, 23), to_hour: n(s.to_hour, 18, 0, 23), utc_offset_min: n(s.utc_offset_min, 540, -720, 840) };
}
export function watchSettings(cfg) {
  const w = (cfg && cfg.watch) || {}; const n = (v, d, lo, hi) => (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : d);
  return { every_s: n(w.every_s, 60, 30, 600), batch_min: n(w.batch_min, 10, 1, 60), safety_min: n(w.safety_min, 60, 10, 240), sync_timeout_min: n(w.sync_timeout_min, 20, 5, 120), queue_timeout_min: n(w.queue_timeout_min, 120, 10, 480), check_model: typeof w.check_model === 'string' && /^[a-z0-9.-]{2,40}$/.test(w.check_model) ? w.check_model : 'haiku' };
}
// 지금이 확인 시간대(요일·시각, 설정의 시간대 기준) 안인가
export function inSyncHours(ms, sch) { const d = new Date(ms + sch.utc_offset_min * 60000); return sch.days.includes(d.getUTCDay()) && d.getUTCHours() >= sch.from_hour && d.getUTCHours() <= sch.to_hour; }

// ── (cmd/browser-checks.mjs에서 옮김)
// 팀 설정이 없는 프로젝트(혼자 쓰기·시험용 팀데스크): project.yaml confirmers → people → accounts로 확정 권한 계정(디자인 체계 3판 관문 3)
export function projectConfirmAccounts(P) {
  const accounts = P?.accounts || {}; const accOf = (n) => { const kk = Object.keys(accounts).find((x) => normName(x) === normName(n)); return kk ? String(accounts[kk]) : null; };
  const ca = Object.fromEntries(Object.keys(VERSION_KINDS).map((k) => [k, confirmerOf(P, k, null).names.map(accOf).filter((x) => x && /^[A-Za-z0-9_-]{1,64}$/.test(x))]));
  return Object.values(ca).some((x) => x.length) ? { confirm_accounts: ca, confirmers: Object.fromEntries(Object.keys(VERSION_KINDS).map((k) => [k, confirmerOf(P, k, null).names])) } : {};
}

// ── (cmd/deploy.mjs에서 옮김)
// 대외비 프로젝트 이름은 공개 라이브러리에 적지 않는다 — 담당자 PC의 config/confidential-names.local.txt(한 줄에 하나, 저장소 제외)에서 읽어 더함
export const CONFIDENTIAL_NAMES = (() => { try { return fs.readFileSync(path.join(LIB, 'config', 'confidential-names.local.txt'), 'utf8').split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith('#')); } catch { return []; } })();

// ── (cmd/deploy.mjs에서 옮김)
export function walkFiles(root) { const out = []; const go = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) go(p); else if (e.isFile()) out.push(p); } }; go(root); return out; }

// ── (cmd/deploy.mjs에서 옮김)
export function desk(dir, a) {
  const roots = a.root ? list(a.root) : [dir];
  const projects = findProjects(roots);
  if (!projects.length) fail(`프로젝트(project.yaml)를 찾지 못했습니다: ${roots.join(', ')}`);
  const data = { generated_at: now(), projects: projects.map((p) => deskData(p, Number(a.hours) || STALE_HOURS_DEFAULT)) };
  // 팀 현황(바): 동기화가 넘긴 것이 없으면 팀 설정에서 — 로컬 화면에도 팀 카드
  data.team = a.teamInfo || (() => { const TMx = readTeam(roots[0]); if (!TMx) return null; const dr = teamOperatorDrift(TMx); return { operators: dr.now, confirmed: dr.ok, alert: dr.ok ? null : dr.note, members: teamPeople(TMx).length, admin: TMx.data.admin?.name || null, people: teamPeople(TMx).map((p) => ({ name: String(p.name).slice(0, 40), role: p.role })) }; })();
  // 프로젝트 키(아티팩트 저장소 문서 번호·참여 창구 --pid와 같음): project.yaml id, 없으면 폴더 이름
  const used = new Set();
  for (const p of data.projects) { let k = String(p.id || path.basename(p.path)).replace(/[^A-Za-z0-9_\-.~:@+]/g, '-').slice(0, 80) || 'project'; let n = 2; const b = k; while (used.has(k)) k = `${b}-${n++}`; used.add(k); p.key = k; }
  // 담당자용 명령의 프로젝트 자리(N2): agency-library 폴더 기준 상대 경로(예: ../projects/nuri-bakery) — 다른 드라이브면 없음(내 컴퓨터 절대 경로는 공유 자료에 넣지 않음)
  for (const p of data.projects) { const rel = path.relative(LIB, p.path).replace(/\\/g, '/'); p.rel_dir = rel && !path.isAbsolute(rel) && !/^[A-Za-z]:/.test(rel) ? rel : null; }
  // 팀 공유용(아티팩트 저장소에 올릴 JSON): 기본은 수·상태만. 요구사항·지시·결정·수정 요청 원문은 --share-detail일 때만(고객 정보 최소화)
  if (a['share-dir']) {
    const detail = !!a['share-detail']; const sd = path.resolve(dir, String(a['share-dir']));
    for (const sub of ['desk', 'projects']) fs.mkdirSync(path.join(sd, sub), { recursive: true });
    const sizes = [];
    for (const p of data.projects) {
      const s = deskShare(p, detail); const body = JSON.stringify(s);
      fs.writeFileSync(path.join(sd, 'desk', `${p.key}.json`), body, 'utf8'); sizes.push([p.key, Buffer.byteLength(body)]);
      const cur = p.stages.find((x) => x.status !== 'done');
      fs.writeFileSync(path.join(sd, 'projects', `${p.key}.json`), JSON.stringify({ key: p.key, name: p.name, client: p.client, ...(p.client === CLIENT_LATER ? { client_later: true } : {}), stage: cur?.stage || p.stage, nextReview: cur ? `${DESK_STAGE[cur.stage] || cur.stage} 승인 — ${(cur.reviewers || []).join(', ') || '-'}` : '모든 단계 승인', owner: (p.reviewers?.['01-rfp'] || [])[0] || '-', updatedAt: data.generated_at }), 'utf8');
    }
    // 디렉팅 보드(--share-design): 방향 후보·추천·적합도·캡처 — 디자인 정보를 팀에 공유한다는 것을 알고 켬
    const upload = [];
    if (a['share-design']) {
      let amap = null;
      if (a['asset-map'] && a['asset-map'] !== true) { try { amap = JSON.parse(fs.readFileSync(path.resolve(dir, String(a['asset-map'])), 'utf8')); } catch (e) { fail(`자산 지도를 읽지 못했습니다: ${e.message}`); } }
      fs.mkdirSync(path.join(sd, 'design'), { recursive: true });
      for (const p of data.projects) {
        const amp = amap ? (amap[p.key] || {}) : null;
        const ds = designShare(p.path, { assetMap: amp, copyTo: path.join(sd, 'design-assets', p.key) }); if (!ds) continue;
        fs.writeFileSync(path.join(sd, 'design', `${p.key}.json`), JSON.stringify({ ...ds.data, updatedAt: data.generated_at }), 'utf8');
        for (const m of ds.missing) upload.push({ project: p.key, ...m });
      }
      if (upload.length) fs.writeFileSync(path.join(sd, 'design-assets', '_upload.json'), JSON.stringify(upload, null, 2), 'utf8');
    }
    fs.writeFileSync(path.join(sd, 'desk', '_meta.json'), JSON.stringify({ generated_at: data.generated_at, count: data.projects.length, detail, design: !!a['share-design'], ...(a.teamInfo ? { team: a.teamInfo } : {}), ...(a.syncMeta ? { sync: a.syncMeta } : {}), ...(Array.isArray(a.archived) ? { archived: a.archived } : {}) }), 'utf8');
    const big = sizes.filter(([, n]) => n > 400 * 1024);
    info(`✔ 팀데스크 공유 자료: ${data.projects.length}개 프로젝트 → ${sd} (desk/·projects/, ${detail ? '원문 포함(--share-detail)' : '수·상태만 — 요구사항·지시·결정·수정 요청 원문 제외'})`);
    for (const [k, n] of big) console.log(`△ ${k}: ${Math.round(n / 1024)}KB — 저장소 문서 한 개로는 큽니다. 원문 없이(--share-detail 빼고) 올리세요.`);
    if (upload.length) console.log(`△ 디렉팅 보드 캡처 ${upload.length}장은 아직 자산 주소가 없습니다 — design-assets/에 모아 두었습니다. 아티팩트 자산 보관함에 올린 뒤 { "<프로젝트키>": { "<캡처 경로>": "/_blob/…" } } 지도를 --asset-map으로 주고 다시 실행하세요(목록: design-assets/_upload.json).`);
    console.log('  다음: Claude에게 “팀데스크 현황 올려 줘”라고 하면 ArtifactData로 desk/·projects/' + (a['share-design'] ? '·design/' : '') + ' 문서를 씁니다.');
    if (!a.out && !a.artifact) return;
  }
  // 대시보드 템플릿 선택지(config/teamdesk-templates.yaml) — 설정 화면이 이 목록으로 카드를 만들고, 저장된 값이 목록에 없으면 기본으로
  const tplJson = JSON.stringify(deskTemplates()).replace(/</g, '\\u003c');
  const tpl = fs.readFileSync(path.join(LIB, 'templates', 'teamdesk', 'teamdesk.html'), 'utf8').replace('/*__TEMPLATES__*/null', () => tplJson).replace('/*__DOCKIT__*/null', () => JSON.stringify(docKit()).replace(/</g, '\\u003c'))
    .replace('/*__DOCDRAW__*/', () => docDrawBundle({ fontUrl: /^(\/_blob\/[A-Za-z0-9_-]+|https:\/\/[^\s"<>]+)$/.test(String(a['font-url'] || '')) ? String(a['font-url']) : null })); // 팀원 탭에서 바로 문서로(2026-12-08) — 글꼴 주소가 없으면 화면이 담당자 PC 길로
  // P.AXIS 화면 디자인 시스템(design-system/)의 CSS 변수 — 화면들이 한 원본을 쓴다.
  const uiCss = uiTokensCss({ templates: true });
  if (a.artifact) {
    // Claude 아티팩트용: 자료는 넣지 않고(저장소에서 읽음), 외부 글꼴 CSS 대신 자산 보관함의 글꼴 주소(--font-url)를 쓴다.
    // Git Bash는 /_blob/…을 C:/Program Files/Git/_blob/…로 바꿔 넘긴다 — 그런 주소는 아티팩트에서 글꼴을 못 읽으므로 거부
    if (a['font-url'] && !/^(\/_blob\/[A-Za-z0-9_-]+|https:\/\/[^\s"<>]+)$/.test(String(a['font-url']))) fail(`--font-url은 아티팩트 자산 주소(/_blob/<id>)나 https 주소여야 합니다: ${a['font-url']}\n  Git Bash에서는 /_blob/…이 Windows 경로로 바뀝니다 — PowerShell에서 실행하거나 MSYS_NO_PATHCONV=1을 붙이세요.`, EXIT.usage);
    // Project Journey 템플릿 글꼴: 라틴 Manrope(Google Fonts — 아티팩트 허용, @import는 스타일 맨 앞) + 한글 Pretendard(--font-url 자산). 규칙 v7 — 장식 글꼴·Noto는 쓰지 않음(2026-12-04 D3)
    const gf = "@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&display=swap');\n";
    const font = gf + (a['font-url'] ? `@font-face { font-family: "Pretendard Variable"; src: url("${String(a['font-url']).replace(/["\\<>]/g, '')}") format("woff2"); font-weight: 45 920; font-style: normal; font-display: swap; }\n` : '');
    if (!a['font-url']) console.log('△ --font-url이 없어 Pretendard 대신 기본 글꼴로 보입니다(아티팩트 자산 보관함의 /_blob/<id>).');
    const title = (tpl.match(/<title>[\s\S]*?<\/title>/) || ['<title>P.AXIS 팀데스크</title>'])[0];
    const styles = (tpl.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n').replace('/*__TOKENS__*/', () => uiCss);
    const body = (tpl.match(/<body>([\s\S]*)<\/body>/) || ['', ''])[1];
    const page = `${title}\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>\n${font}</style>\n${styles}\n${body}`;
    const out = path.resolve(dir, a.out ? String(a.out) : 'teamdesk-artifact.html');
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, page, 'utf8');
    info(`✔ 팀데스크(아티팩트용) → ${out} — 자료는 아티팩트 저장소(desk/)에서 읽습니다.`);
    return;
  }
  for (const p of data.projects) { const ds = designShare(p.path, { local: true }); if (ds) p.design = ds.data; } // 내 컴퓨터용: 디렉팅 보드 자료를 함께(캡처는 file 주소)
  // 내 컴퓨터용은 조회용 사본(N6): 맨 위에 “최신은 게시 주소”를 보이려고 게시 주소(--desk-url 또는 동기화 설정의 artifact)와 라이브러리 위치(명령 채우기)를 함께
  data.lib = LIB.replace(/\\/g, '/');
  const syncCfg = path.resolve(a.config && a.config !== true ? String(a.config) : 'C:/P.AXIS/teamdesk/sync.yaml');
  const pub = a['desk-url'] && a['desk-url'] !== true ? String(a['desk-url']) : fs.existsSync(syncCfg) ? (readYaml(syncCfg, {}) || {}).artifact : null;
  data.published_url = /^https:\/\/[^\s"'<>]+$/.test(String(pub || '')) ? String(pub) : null;
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const out = path.resolve(dir, a.out ? String(a.out) : 'teamdesk.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, tpl.replace('/*__DATA__*/null', () => json).replace('/*__TOKENS__*/', () => uiCss), 'utf8');
  info(`✔ 팀데스크: ${projects.length}개 프로젝트 → ${out}`);
}

// ── (cmd/deploy.mjs에서 옮김)
// 팀데스크 대시보드 템플릿 목록을 읽고 확인한다. 값(색·그림자)은 tokens-templates.css, 배치는 teamdesk.html이 템플릿 id로 그린다.
export const DESK_TEMPLATE_IDS = ['paxis', 'ops', 'studio', 'glass', 'journey']; // teamdesk.html이 그릴 줄 아는 대시보드

// ── (cmd/deploy.mjs에서 옮김)
export function deskTemplates() {
  const f = path.join(LIB, 'config', 'teamdesk-templates.yaml');
  const D = readYaml(f, null);
  if (!D || !Array.isArray(D.templates) || !D.templates.length) fail(`대시보드 템플릿 목록을 읽지 못했습니다: ${f}`);
  const seen = new Set(); const css = fs.readFileSync(path.join(LIB, 'design-system', '03-design', 'tokens-templates.css'), 'utf8');
  const list = D.templates.map((t) => {
    const id = String(t.id || '');
    if (!DESK_TEMPLATE_IDS.includes(id)) fail(`config/teamdesk-templates.yaml: 팀데스크가 그릴 수 없는 템플릿 id “${id}” (가능: ${DESK_TEMPLATE_IDS.join(', ')})`);
    if (seen.has(id)) fail(`config/teamdesk-templates.yaml: id가 겹칩니다 — ${id}`); seen.add(id);
    if (id !== 'paxis' && !css.includes(`[data-template="${id}"]`)) fail(`tokens-templates.css에 ${id} 값이 없습니다.`);
    if (t.layout && t.layout !== 'journey') fail(`config/teamdesk-templates.yaml: ${id}의 layout — 화면 구조는 모든 템플릿이 journey 하나입니다(2026-12-04). layout 칸을 지우세요.`);
    if (!['auto', 'light'].includes(t.color_scheme)) fail(`config/teamdesk-templates.yaml: ${id}의 color_scheme은 auto 또는 light입니다.`);
    return { id, name: String(t.name || id), summary: String(t.summary || ''), layout: 'journey', color_scheme: t.color_scheme };
  });
  const def = String(D.default || 'paxis');
  if (!seen.has(def)) fail(`config/teamdesk-templates.yaml: 기본값 ${def}가 목록에 없습니다.`);
  return { default: def, templates: list };
}

// ── (cmd/deploy.mjs에서 옮김)
export const DESK_STAGE = { '01-rfp': '요청 분석', '02-planning': '기획', '03-design': '디자인', '04-proposal': '고객 시안', '05-dev': '개발', '06-ops': '납품·운영' };

// ── (cmd/deploy.mjs에서 옮김)
// 팀 공유용으로 줄인 프로젝트 자료. 내 컴퓨터 경로는 빼고, 원문은 detail일 때만.
// 프로젝트의 발표·보고서 현황(네 가지 자료 + 기존 발표·보고서): 근거 목록에서 만든 때·분량만(파일은 내 컴퓨터에)
export const DOC_KINDS = [['reports/pt-overview.sources.json', '발표 자료(프로젝트 설명)', 'pt --audience overview'], ['reports/doc-completion.sources.json', '완료 보고서', 'doc completion'], ['reports/pt-process.sources.json', '디자인 도출 과정(내부)', 'pt --audience process'], ['reports/pt-process-client.sources.json', '디자인 도출 과정(고객 공유)', 'pt --audience process --client'], ['reports/pt-client.sources.json', '고객 보고 발표', 'pt --audience client'], ['reports/pt-internal.sources.json', '내부 회고 발표', 'pt --audience internal'], ['reports/pt-sales.sources.json', '영업 사례 발표', 'pt --audience sales']];

// ── (cmd/deploy.mjs에서 옮김)
export function deskDocs(dir) {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
  const out = DOC_KINDS.map(([f, label, cmd]) => { const j = read(f); return { id: path.basename(f).replace(/\.sources\.json$/, ''), label, cmd, generated_at: j?.generated_at || null, size: j ? (j.slides_total ? `${j.slides_total}장` : j.sections ? `${j.sections}절` : '') : '', exports: (j?.exports || []).map((x) => x.kind) }; });
  const d4 = path.join(dir, '04-proposal');
  for (const f of fs.existsSync(d4) ? fs.readdirSync(d4).filter((x) => /^deck-\d+\.sources\.json$/.test(x)).sort() : []) { const j = read(`04-proposal/${f}`); out.push({ id: f.replace(/\.sources\.json$/, ''), label: `고객 제안 발표 ${Number(f.match(/\d+/)[0])}차`, cmd: 'pt --audience client --focus proposal', generated_at: j?.generated_at || null, size: j?.slides_total ? `${j.slides_total}장` : '', exports: (j?.exports || []).map((x) => x.kind) }); }
  if (!out.some((x) => /고객 제안/.test(x.label))) out.push({ id: 'deck-1', label: '고객 제안 발표', cmd: 'pt --audience client --focus proposal', generated_at: null, size: '', exports: [] });
  return out;
}

// ── (cmd/deploy.mjs에서 옮김)
// 작업실 자료(개편안 4~7절): 단계 상태 · 버전(갈래·기반·합본 출처·실행 기록 요약·확정·기준 바뀜) · 바탕 자료 · 의견 × 버전 · 대기열 · 확정 기록.
//  파일 경로·원문 파일은 넣지 않음(이름만). 팀데스크에서 만든 버전은 그 원본 자산 번호(origin.asset)로 화면이 내용을 읽음
export function deskWork(dir) {
  const st = stageState(dir); const cfs = readConfirmations(dir);
  const vs = listVersions(dir).filter((m) => isStageKind(m.kind));
  const runSum = (r) => r ? { where: r.where || null, model: r.model || null, at: r.at || null, retry: r.retry || 0, prompt: r.prompt ? Object.fromEntries(['target', 'change', 'keep', 'basis', 'refused'].filter((k) => r.prompt[k] != null).map((k) => [k, [].concat(r.prompt[k]).map((x) => String(x).slice(0, 300)).slice(0, 12)])) : null, said: [].concat(r.said || []).map((x) => ({ key: String(x.key || '').slice(0, 200), by: String(x.by || '').slice(0, 40), text: String(x.text || '').slice(0, 600) })).slice(0, 20), inputs: [].concat(r.inputs || []).map((x) => ({ name: String(x.name || '').slice(0, 120), read: x.read || null, pages: x.pages || null })).slice(0, 20) } : null;
  // 작업 PC에서 만든 기획 버전(JSON)은 팀데스크에 자산이 없으니 내용을 함께 싣는다 — 최근 8개, 한 개 120KB 이하(팀데스크 문서 크기)
  // make-together 6: 내 PC에서 제출한 기획 버전은 묶음 맨 위의 plan.json(planContentEntry)
  const inlineIds = new Set(vs.filter((m) => m.kind === 'stage_plan' && !(m.origin && m.origin.asset) && planContentEntry(m)).slice(-8).map((m) => m.id));
  // 디자인·개발 버전의 팀데스크 미리보기 지도(preview map) — 버전 지문이 같을 때만
  const previewOf = (m) => { const pv = readYaml(path.join(versionsDir(dir), m.id, 'preview.yaml'), null); if (!pv || pv.sha256 !== m.sha256) return null; if (pv.kind === 'images') return { kind: 'images', shots: pv.shots || [], refs: pv.refs || [], lint: pv.lint || null, critique: pv.critique || [], decision: Array.isArray(pv.decision) ? pv.decision.slice(0, 12) : [] }; return pv.entry && pv.files ? { entry: pv.entry, files: pv.files } : null; };
  const contentOf = (m) => { if (!inlineIds.has(m.id)) return null; try { const f = path.join(versionsDir(dir), m.id, 'files', planContentEntry(m).stored); if (fs.statSync(f).size > 120 * 1024) return null; return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  // 저장소에 아직 못 올린 버전(make-together 2 — 1단계에서 넘어온 「올리는 중」 카드): 원격 갈래(마지막으로 받은·올린 origin/<갈래>)에 manifest가 없는 버전. 원격이 없거나 원격 갈래를 모르면 표시하지 않음(받지 않음 — 비용)
  const unpushed = (() => { if (!gx(dir, ['remote', 'get-url', 'origin']).ok) return null; const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const t = gx(dir, ['ls-tree', '-r', '--name-only', `origin/${br}`, '--', 'versions']); if (!t.ok) return null; const on = new Set(t.out.split('\n').filter((l) => l.endsWith('/manifest.yaml'))); return (id) => !on.has(`versions/${id}/manifest.yaml`); })();
  // 바뀐 것만 골라 검사(2026-12-08): 최근 개발 버전 4개에 검사 요약 — 확정 판정이 인계 기록의 서명을 git으로 확인하므로 개수를 묶음
  const devSumIds = new Set(vs.filter((m) => m.kind === 'stage_dev').sort((a, b) => Number(b.n) - Number(a.n)).slice(0, 4).map((m) => m.id));
  const devCache = {}; const devSum = (m) => { try { return devChecksSummary(dir, m, devCache); } catch (e) { return { none: true, note: `검사 요약을 만들지 못했습니다 — ${String(e && e.message || e).slice(0, 120)}` }; } };
  const versions = vs.map((m) => { const c = cfs.filter((x) => x.version === m.id).pop(); const iv = versionIntact(dir, m); const s = st[m.kind].versions.find((x) => x.id === m.id); const content = contentOf(m);
    return { id: m.id, kind: m.kind, n: m.n, line: m.line || null, based_on: m.based_on || null, by: m.by || null, created_at: m.created_at, note: m.note || null, sha: String(m.sha256 || '').slice(0, 16), intact: iv.ok,
      files: (m.files || []).map((f) => path.basename(f.path)), sources: m.sources || null, upstream: m.upstream || null, stale: !!s?.stale, origin: m.origin ? { post: m.origin.post, asset: m.origin.asset || null } : null,
      run: runSum(m.run), applied: (m.applied || []).map((x) => ({ feedback: x.feedback, status: x.status, note: x.note ? String(x.note).slice(0, 200) : null })),
      confirmed: c && c.status === 'confirmed' && c.sha256 === m.sha256 ? { by: c.by, at: c.at } : null, ...(content ? { content } : {}), ...(previewOf(m) ? { preview: previewOf(m) } : {}),
      // 2026-12-03 2차: 개발이 장면표 밖 모션을 만들며 더한 장면 — 팀데스크가 「이 버전을 확정하면 장면표에 들어갑니다」·「장면표에 반영(B-00N)」을 보임
      ...(m.kind === 'stage_dev' ? (() => { const sa = devScenesAdded(dir, m); if (!sa) return {}; const fb = listBundles(dir).find((b) => b.request === m.id && b.status === 'ready'); return { scenes_added: sa.rows.map((r) => String(r.scene).slice(0, 80)).slice(0, 12), ...(fb ? { scenes_folded: fb.id } : {}) }; })() : {}),
      // 제출로 이은 버전(make-together 1A·1B): 제출 번호·누가·어느 통로 — 팀데스크가 제출 상태에 단 의견(s:<제출 번호>)을 이 버전에 모음
      ...(m.submission ? { submission: { id: m.submission.id, sha: String(m.submission.sha256 || '').slice(0, 16), account: m.submission.account || null, name: m.submission.name || null, channel: m.submission.channel || 'pc', ...(m.submission.original_sha256 ? { original_sha256: m.submission.original_sha256 } : {}) } } : {}), // original_sha256: 앱 통로 원본 manifest 지문 — 팀데스크 「원래 파일 받기」가 제작 계정 글과 함께 대조(REV-build-5 F1)
      // 수정 고리(make-together 2): 원래 수정 작업 키·갈래 표시·합본(주 계보·가져온 갈래)·제작 프롬프트 요약(수정 프롬프트의 바탕 — prompt.yaml 또는 실행 기록 초안)·저장소에 아직 못 올림
      ...(m.revise_of ? { revise_of: m.revise_of } : {}), ...(m.branch ? { branch: true } : {}), ...(m.merge ? { merge: { main: m.merge.main, branches: [].concat(m.merge.branches || []).map((b0) => ({ version: b0.version })) } } : {}),
      ...(m.kind === 'stage_design' || (m.files || []).some((f) => f.path === 'prompt.yaml' || f.path.endsWith('/prompt.yaml')) ? { prompt: promptSummary(versionPromptOf(dir, m)) } : {}), /* 6단계: 기획·개발도 제작 프롬프트가 있으면 */ ...(unpushed && unpushed(m.id) ? { publishing: true } : {}),
      // 품질 관문(make-together 3): 기준 시안·디자인 확정이 되려면 남은 것(같은 판정 함수 gateRun — 기록하지 않고 계산만)·「검사 남음 n」(lint 미해결)
      ...(m.kind === 'stage_design' ? { gate: gateSummary(dir, m) } : {}), ...(devSumIds.has(m.id) ? { checks: devSum(m) } : {}) }; });
  // 아직 버전이 되지 않은 제출 묶음(submissions/<제출 번호>/submission.yaml) — 팀데스크 「내 작업 제출」의 고르기 목록(본인 계정 것만 화면이 보임)
  const subMapped = new Set(vs.filter((m) => m.submission).map((m) => m.submission.id));
  const subRoot = path.join(dir, 'submissions');
  const submissions = fs.existsSync(subRoot) ? fs.readdirSync(subRoot).filter((x) => SUB_ID_RE.test(x) && !subMapped.has(x)).map((x) => { let s; let py; // 손상 묶음(형식 오류)은 목록에서 빼고 현황은 계속 만듦(Codex F4)
    try { s = readYaml(path.join(subRoot, x, 'submission.yaml'), null); if (!s || typeof s !== 'object' || s.id !== x) return null; py = readYaml(path.join(subRoot, x, 'prompt.yaml'), null) || {}; if (typeof py !== 'object') py = {}; } catch { return null; }
    return { id: x, stage: s.stage || null, sha256: s.sha256 || null, account: s.by?.teamdesk || null, by: s.by?.name || null, at: s.created_at || null, channel: s.channel === 'app' ? 'app' : 'pc', /* 4b: 앱 통로 파생 묶음은 「내 작업 제출」 고르기 목록에 넣지 않음(화면이 channel로 거름) */ plan: s.based_on?.plan?.version || null, ...(s.based_on?.handoff?.id ? { handoff: String(s.based_on.handoff.id) } : {}), ...(s.revise_of ? { revise_of: String(s.revise_of) } : {}), concept: String(py.intent?.concept || '').slice(0, 200), keep: [].concat(py.keep || []).map((k) => String(k).slice(0, 160)).slice(0, 5), ...((s.stage || 'stage_design') !== 'stage_design' ? {} : (() => { try { const bl = bundleBaseLeft(path.join(subRoot, x)); return { lint_left: bl.lint_left, base_left: bl.left.slice(0, 8) }; } catch { return {}; } })()) }; }).filter(Boolean).slice(-30) : [];
  const att = (readYaml(path.join(dir, 'sources', 'attachments.yaml'), {}) || {}).items || [];
  const materials = att.map((x) => ({ kind: x.kind || 'file', name: String(x.name || path.basename(x.file || '')).slice(0, 160), asset: x.asset || null, post: x.post || null, at: x.at || null }));
  const text = fs.existsSync(path.join(dir, 'sources', 'source.txt')) ? { pages: (fs.readFileSync(path.join(dir, 'sources', 'source.txt'), 'utf8').match(/^=== 페이지 \d+ ===$/gm) || []).length } : null;
  const inbox = readInbox(dir).map((x) => ({ key: x.key, by: x.by || null, version: x.version || null, target: x.target || null, at: x.at || null, by_version: x.by_version || null, status: x.status || 'open', ...(x.submission ? { submission: x.submission } : {}) }));
  const qd = path.join(dir, 'queue');
  // 디자인 체계 3판(계약 C1·C3·C4·C5·C7): 대기열 진행·질문·후보·이어 적용, 버전 후보·기준 묶음·수용 기록, 묶음·인계 manifest, 계보 기준 의견 상태
  const queue = fs.existsSync(qd) ? fs.readdirSync(qd).filter((f) => f.endsWith('.yaml')).map((f) => readYaml(path.join(qd, f), null)).filter(Boolean).map((q) => ({
    id: q.id, job: q.job || null, label: q.label || null, stage: q.stage, status: q.status, step: q.step || null, progress: q.progress || null, by: q.by || null, at: q.at || null,
    version: q.version || null, versions: q.result?.versions || null, reason: q.reason || null, base: q.pin?.base || q.base || null, chain_after: q.chain_after || null, branch: !!q.branch,
    ...(Array.isArray(q.cards) && q.cards.length ? { cards: q.cards.slice(0, 60).map((c) => ({ id: c.id, col_name: c.col_name || '', title: c.title || '', type: c.type || 'note', text: String(c.text || '').slice(0, 600), ...(c.by ? { by: c.by } : {}) })), cards_at: q.cards_at || null } : {}), // 이 요청을 만든 카드 묶음(보드 카드) — 버전 창에 「만든 카드」로 보임. 전문(cards_prompt)은 저장소 대기열 기록에만
    picked: Array.isArray(q.picked) ? q.picked.slice(0, 40) : [], candidates: Array.isArray(q.candidates) ? q.candidates.map((c) => ({ cid: c.cid, version: c.version || null, status: c.status })) : [],
    questions: q.status === 'waiting_answer' && q.questions ? { rev: q.questions.rev, items: (q.questions.items || []).slice(0, 12) } : null,
    answers: q.answers ? { rev: q.answers.rev, by: q.answers.by || null, at: q.answers.at || null, values: q.answers.values || {} } : null,
    ...(q.redo ? { redo: { rejected: q.redo.rejected || [], chips: q.redo.chips || [], why: q.redo.why || '', keep: q.redo.keep || '', what: q.redo.what || null }, round: q.round || null } : {}),
    ...(q.distinct || q.distinct_none || q.sketch_redo ? { distinct: q.distinct ? { pick: q.distinct.pick, origin: q.distinct.origin || null, by: q.distinct.by || null } : null, distinct_none: Number(q.distinct_none || 0), sketch_redo: Number(q.sketch_redo || 0) } : {}),
    ...(q.moodboard || q.moodboard_none ? { moodboard: q.moodboard ? { pick: q.moodboard.pick, by: q.moodboard.by || null } : null, moodboard_none: Number(q.moodboard_none || 0) } : {}),
    ...(q.purpose || q.target_screen || q.batch ? { purpose: q.purpose || null, target_screen: q.target_screen || null, batch: q.batch || null, batch_seq: q.batch_seq || null, batch_total: q.batch_total || null, after: q.after || null } : {}), ...(q.stale ? { stale: String(q.stale).slice(0, 200) } : {}), // 디자인 두 번 확정(계약 C13)
    run_min: Math.round(queueRunMs(q) / 60000) })) : [];
  // 계보(같은 단계 based_on 사슬) 기준 의견 상태 — 다른 갈래 보고는 섞지 않음(F6)
  const byId = new Map(vs.map((m) => [m.id, m]));
  const lineage = (id) => { const out = []; const seen = new Set(); let cur = id; while (cur && byId.has(cur) && !seen.has(cur)) { seen.add(cur); out.push(byId.get(cur)); cur = byId.get(cur).based_on; } return out; };
  // 「반영 중」(C7 보완 — make-together 2, 3-F5): 보고 있는 버전 V를 base로 하는 진행 중 작업만 — ③ 대기열(queued·running·waiting_answer) + 본인 수정(by_self working).
  //  형제 갈래·조상 버전의 작업은 섞지 않는다. 누구 작업인지 op_working { 의견 키: [{ by, self, id }] }로 함께
  // make-together 5(앱 통로 본인 수정): 앱용 수정 프롬프트의 prompt.yaml 틀이 도구 검사를 통과하게 기반 버전 전체 지문·고정한 기획·기준 묶음·지킬 것·채울 것도 싣는다
  const revise = reviseAll(dir).map((w) => ({ id: w.id, base: w.base, by: w.by || null, account: w.account || null, status: w.status, picked: [].concat(w.picked || []).slice(0, 40), version: w.version || null, reason: w.reason || null, at: w.at || null, ...(w.merge ? { merge: w.merge.map((x) => x.version) } : {}),
    base_sha256: (w.pin && w.pin.base_sha256) || null, plan: (w.pin && w.pin.plan) || null, bundle: (w.pin && w.pin.bundle) || null, keep: [].concat((w.prompt && w.prompt.keep) || []).map((x) => String(x).slice(0, 300)).slice(0, 20), ...(Array.isArray(w.fill) && w.fill.length ? { fill: w.fill.slice(0, 10) } : {}) }));
  const working = []; for (const q of queue) if (['queued', 'running', 'waiting_answer'].includes(q.status)) for (const k of q.picked) working.push({ k, base: q.base, by: q.by || null, self: false, id: q.id });
  for (const w of revise) if (w.status === 'working') for (const k of w.picked) working.push({ k, base: w.base, by: w.by, self: true, id: w.id });
  const opStatus = (id) => { const o = {}; for (const m of lineage(id)) for (const x of m.applied || []) if (!o[x.feedback]) o[x.feedback] = x.status; for (const w of working) if ((!o[w.k] || o[w.k] === 'declined') && w.base === id) o[w.k] = 'working'; return o; }; // 계보에서 「이번에 안 함」이던 이월 의견도 이 버전에서 다시 고치는 중이면 「반영 중」(Codex F5)
  const opWorking = (id) => { const o = {}; for (const w of working) if (w.base === id) (o[w.k] = o[w.k] || []).push({ by: w.by, self: w.self, id: w.id }); return o; };
  const acceptsOf = (id) => { const a0 = readYaml(path.join(dir, 'accepts', `${id}.yaml`), null); if (!a0 || !a0.votes) return null; const v = Object.values(a0.votes); return { yes: v.filter((x) => x.latest === 'yes').length, not_yet: v.filter((x) => x.latest === 'not_yet').length, first_yes: v.filter((x) => x.first === 'yes').length, n: v.length }; };
  // 「다시 확인 필요」(make-together 3, 설계 7절): 앞 버전에 단 위치 의견 중 그 화면이 이 버전에서 바뀐 것(화면 HTML 지문이 다르거나 없음) — 의견은 원래 캡처에 연결된 채 이월(C7)
  const scrSha = (m, sc) => { const f = screenHtmlFor(m.files, sc); return f ? f.sha256 : null; }; // REV-build-5 F2: 시안 폴더·비교 자료 HTML 제외, 뿌리 먼저
  const inboxAll = readInbox(dir);
  for (const v of versions) { if (v.kind !== 'stage_design') continue; const anc = lineage(v.id).slice(1); if (!anc.length) continue; const ids = new Set(anc.map((x) => x.id)); const mv = byId.get(v.id); const rc = [];
    for (const x of inboxAll) { const pv = x.pin && (x.pin.version || x.version); if (!x.pin || !x.pin.screen || !ids.has(pv)) continue; const am = byId.get(pv); if (scrSha(am, x.pin.screen) !== scrSha(mv, x.pin.screen)) rc.push(x.key); }
    if (rc.length) v.recheck = rc.slice(0, 40); }
  for (const v of versions) { const m = byId.get(v.id); if (!m) continue; const os = opStatus(v.id); if (Object.keys(os).length) v.op_status = os; const ow = opWorking(v.id); if (Object.keys(ow).length) v.op_working = ow; if (m.candidate) v.candidate = m.candidate; if (m.bundle_ref) v.bundle_ref = m.bundle_ref; const ac = acceptsOf(v.id); if (ac) v.accepts = ac; }
  // 의견마다 「어느 갈래에서 반영됐나」(설계 6절 4번): 모든 단계 버전의 반영 보고 — 버전·상태·갈래 이름
  const op_where = {}; for (const m of vs) for (const x of m.applied || []) (op_where[x.feedback] = op_where[x.feedback] || []).push({ version: m.id, status: x.status, line: m.line || null });
  const branches = designBranches(dir, vs);
  const bundles = listBundles(dir).map((b) => ({ id: b.id, base_version: b.base_version || null, status: b.status, at: b.created_at || null, files: (b.files || []).map((f) => f.path).slice(0, 40) }));
  const handoffs = listHandoffs(dir).map((h) => ({ id: h.id, design_version: h.design_version, bundle: h.bundle?.id || null, screens: (h.screens || []).map((x) => x.screen), sha: String(h.sha256 || '').slice(0, 16) }));
  const bases = ((readYaml(path.join(dir, 'work', 'design-base.yaml'), null) || {}).bases || []).map((b) => ({ version: b.version, by: b.by || null, at: b.at || null, bundle: b.bundle || null, ...(b.scenes_only ? { scenes_only: true, prev_bundle: b.prev_bundle || null } : {}) }));
  const start_kit = appStartKit(dir); // make-together 4b: 「Claude 앱에서 만들기」 시작 프롬프트 재료(확정 기획 요약 — 공개 가능한 칸만·크기 제한)
  const plugin = pluginReport(dir); // make-together 6(설계 6-1): 「P.AXIS 새 버전 — 업데이트하세요」 재료
  // make-together 7(리허설 R9): 원격 없는 혼자 쓰기 저장소는 버전·대기열·확정 기록을 커밋하지 않는다(설계) — 팀 작업으로 옮기기 전에 커밋할 수를 현황에 실음(있을 때만)
  const unc = uncommittedRecords(dir); const records = unc.git && !unc.remote && unc.n ? { uncommitted: unc.n, note: uncommittedNote(unc.n) } : null;
  const two = (() => { try { return twoConfirmSummary(dir); } catch { return null; } })(); // 디자인 두 번 확정(계약 C13): 확정 칸 단계·대표 서브·제안·고객 컨펌·나머지 화면 허용(nextAllowed)·일괄 진행
  return { stages: Object.fromEntries(STAGE_ORDER.map((k) => [k, { label: st[k].label, open: st[k].open, upstream_confirmed: st[k].upstream_confirmed, confirmed: st[k].confirmed }])), versions, materials, ...(two ? { two } : {}), source_text: text, ...((() => { const b = readBrief(dir); return b ? { brief: redactDeep(b) } : {}; })()), // RFP 주요사항(plan/brief.json — 요약만, 비밀 가림)
    inbox, queue, bundles, handoffs, bases, submissions, revise, op_where, branches, plugin, ...(start_kit ? { start_kit } : {}), ...(records ? { records } : {}),
    docs: docsForDesk(dir), // 밖에서 가져온 문서 칸 포함(extdocs)
    screens_draft: ((d) => (d ? { n: d.n, screens: d.screens } : null))(docLatestDraft(dir)), // 기획 버전이 없을 때 문서들이 같이 쓰는 화면 목록 초안(2026-12-09)
    doc_templates: docTemplateCatalog(), reports: reportsForDesk(dir), // reports: 과정 문서·발표(2026-12-04) — 팀데스크 산출물·기록에서 A5 팝업으로
    // 기획 문서(단계 버전 아님 — 단계 확정·관문과 섞지 않음)
    confirmations: cfs.filter((x) => isStageKind(x.kind)).map((x) => ({ version: x.version, kind: x.kind, status: x.status, by: x.by, at: x.at, source: x.source || null })) };
}
// make-together 7 나.20(2026-12-01 담당자 변경): 내 작업의 「셋 다 아니에요」 한도·「담당자에게 넘김」(escalations/·현황 work.escalations)은 걷어 냄 — ③ 대기열의 한도·보류는 desk.mjs answerQueue 그대로

// ── (cmd/design.mjs에서 옮김)
// 제작 요청 묶음: 승인 방향·참고한 부분·실제 콘텐츠·선택값·쓴 소스·열린 영역을 한 장으로(기록에서 뽑기만)
export const HANDOFF_HEAD = '<!-- 자동 생성 — paxis design handoff. 원본(directions.yaml·direction.yaml·briefs/03-design.yaml·지시 기록·qa.yaml·expressions.yaml)에서 뽑음. 직접 고치지 않음.';

// ── (cmd/design.mjs에서 옮김)
// 03-design/handoff.md는 BRAIN.md·lineage.yaml처럼 기록에서 다시 만드는 파생 기록 — 머리 주석의 지문이 본문과 같을 때만 인정
export function derivedHandoffOk(file) {
  if (!/\.md$/i.test(file) || !fs.existsSync(file)) return false;
  const t = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); const nl = t.indexOf('\n'); // git 줄바꿈 변환(CRLF)에도 같은 지문 if (nl < 0) return false;
  const m = t.slice(0, nl).match(/^(.*) 지문 sha256:([0-9a-f]{64}) -->$/);
  return !!m && m[1] === HANDOFF_HEAD && sha256(t.slice(nl + 1)) === m[2];
}

// ── (cmd/design.mjs에서 옮김)
// 디렉팅 보드용 자료(팀데스크): 방향 후보·추천·적합도·캡처. local이면 캡처를 file 주소로, 공유면 assetMap(프로젝트 상대 경로→자산 주소)으로, 없으면 copyTo에 모아 올릴 목록으로
export function designShare(projDir, { local = false, assetMap = null, copyTo = null } = {}) {
  const dp = path.join(projDir, '03-design', 'directions.yaml'); if (!fs.existsSync(dp)) return null;
  const D = readYaml(dp, { directions: [] }) || {}; const B = readYaml(path.join(projDir, 'briefs', '03-design.yaml'), {}) || {};
  const missing = [];
  const shot = (f) => {
    if (!f) return null; const abs = path.join(projDir, f);
    if (!fs.existsSync(abs) || !/\.(png|jpe?g|webp)$/i.test(f)) return null;
    if (local) return 'file:///' + abs.replace(/\\/g, '/');
    const rel = f.replace(/\\/g, '/');
    if (assetMap && assetMap[rel]) return String(assetMap[rel]);
    if (copyTo) { const to = path.join(copyTo, rel.replace(/[\\/]/g, '__')); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(abs, to); missing.push({ path: rel, copy: to }); }
    return null;
  };
  const dirs = (D.directions || []).map((x) => ({ id: x.id, name: x.name, leads_with: x.leads_with, structure: x.structure, solves: x.solves || [], tradeoffs: x.tradeoffs || [], status: x.status, decision: x.decision || null, fit: x.fit || [], params: x.params || null, combines: x.combines || null, shots: { desktop: shot(x.shots?.desktop), mobile: shot(x.shots?.mobile) } }));
  // 브리프 참고 자료(사이트·이미지·Figma·아티팩트): 보드에서 같은 화면을 골라 짚을 수 있게 캡처를 함께. 내 컴퓨터 경로는 보내지 않음(이미지는 파일 이름만)
  const refs = (B.references || []).map((r) => {
    const o = r && typeof r === 'object' ? r : { source: r }; const src = refSrc(r); if (!src) return null; const kind = refKind(r);
    return { id: o.id || null, kind, label: o.label || (kind === 'image' ? path.basename(src) : src), link: ['url', 'figma', 'artifact'].includes(kind) ? src : null, node: o.node || null, fidelity: o.fidelity || 'faithful', seen: o.seen === 'viewed',
      captures: (o.captures || (kind === 'image' ? [src] : [])).map(shot).filter(Boolean), take: (o.take || []).map(refItem), leave: (o.leave || []).map(refItem) };
  }).filter(Boolean);
  const variants = (D.variants || []).map((v) => ({ id: v.id, direction: v.direction, about: v.about, scene: v.scene || null, fixed: v.fixed || [], chosen: v.chosen || null, decision: v.decision || null, recommendation: v.recommendation || null, options: (v.options || []).map((x) => ({ key: x.key, label: x.label, shot: shot(x.shot) })) }));
  return { data: { directions: dirs, references: refs, variants, recommendation: D.recommendation || null, criteria: (B.criteria || []).map((c) => (typeof c === 'object' ? c.text || c.criterion || JSON.stringify(c) : String(c))), open_areas: (B.open_areas || []).map((x) => (typeof x === 'string' ? x : x.rule || JSON.stringify(x))) }, missing };
}

// ── (cmd/design.mjs에서 옮김)
// ---------- 디자인 체계 3판: 기준 묶음 만들기(C4) · 최종 인계 manifest(C5) · 개발 확정 검사(C6) ----------
// 기획 버전의 화면 목록(작업물 JSON의 screens[].id)
//  REV-build-6 F4: 기획 화면 표시(deskWork)·시작 키트(appStartKit)와 같은 정식 파일(planContentEntry)만 읽는다 — screens가 있는 첫 JSON을 읽으면
//  제출 폴더에 함께 둔 a.json의 화면이 디자인·인계 기준이 되어 승인자가 본 plan.json과 달라지던 것
export function planScreensOf(dir, planId) {
  const m = readVersion(dir, planId); if (!m) return [];
  const f = planContentEntry(m); if (!f) return [];
  try { const c = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), 'utf8')); if (c && Array.isArray(c.screens)) return c.screens.map((x) => String((x && x.id) || '')).filter(Boolean); } catch { /* 읽지 못함 */ }
  return [];
}
// 기획 화면 번호 → 이름(팀데스크가 번호와 함께 보임 — 번호만으로는 무슨 화면인지 모름)
export function planScreenNames(dir, planId) {
  const m = readVersion(dir, planId); if (!m) return {}; const f = planContentEntry(m); if (!f) return {};
  try { const c = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), 'utf8')); if (c && Array.isArray(c.screens)) return Object.fromEntries(c.screens.filter((x) => x && x.id).map((x) => [String(x.id), String(x.name || x.title || '').slice(0, 60)]).filter((x) => x[1])); } catch { /* 읽지 못함 */ }
  return {};
}

// ── (cmd/design.mjs에서 옮김)
// 최종 인계 manifest: 기획의 모든 화면이 담김 · 기준 묶음 ready · 버전이 지금 기준 묶음과 같음
//  make-together 3: 조건 확인은 handoffReady(관문 confirm의 handoff 항목과 같은 함수), 만들기 전에 확정 관문(gate confirm)을 통과해야 하고
//  manifest에 확정에 쓴 검사 기록의 id·지문(checks)을 남긴다(설계 7절 — 개발 확정·dev fidelity·개발 접수가 handoffChecksOk로 확인)
export function handoffEnsure(dir, m, { by = null } = {}) {
  const hr = handoffReady(dir, m); if (!hr.ok) return { ok: false, note: hr.note };
  if (hr.have) return { ok: true, id: hr.have.id, existing: true, checks: hr.have.checks || null };
  const g = gateRun(dir, m, 'confirm', { write: true, by }); if (!g.verdict.ok) return { ok: false, gate: g, note: gateNote(g.verdict, 'confirm') };
  const { plan, need, shots, lb, R } = hr; const prevH = latestHandoff(dir);
  const pm = readVersion(dir, plan);
  const fileOf = (b) => (m.files || []).find((f) => path.basename(f.path) === path.basename(String(b || '')));
  const screens = need.map((sc) => { const xs = shots.filter((x) => String(x.screen) === sc); const html = screenHtmlFor(m.files, sc); return { screen: sc, version: m.id, shots: xs.map((x) => ({ shot: x.shot || path.basename(String(x.file)), sha256: fileOf(x.file)?.sha256 || null })), source: html ? { path: html.path, sha256: html.sha256 } : null }; });
  const scenes = (lb.files || []).find((f) => f.path === 'scenes.yaml'); const protos = (m.files || []).filter((f) => /prototype/i.test(f.path)).map((f) => ({ file: f.path, sha256: f.sha256 }));
  const n = listHandoffs(dir).reduce((mx, h) => Math.max(mx, Number(String(h.id).slice(2))), 0) + 1; const id = `H-${String(n).padStart(3, '0')}`;
  const body = { id, design_version: m.id, design_sha256: m.sha256, plan: { version: plan, sha256: pm ? pm.sha256 : m.upstream.sha256 }, bundle: { id: lb.id, sha256: lb.sha256 }, round: R.n, ...(R.purpose ? { purpose: R.purpose } : {}), ...(R.geo ? { geo: true } : {}), scope: R.screens, prev_handoff: prevH ? { id: prevH.id, sha256: prevH.sha256 || null } : null, screens, scenes: scenes ? { sha256: scenes.sha256 } : null, prototypes: protos, checks: { id: g.id, sha256: g.hash, gate: 'confirm', rules: GATE_RULES }, created_at: now() };
  body.sha256 = crypto.createHash('sha256').update(JSON.stringify({ ...body, created_at: undefined })).digest('hex');
  const hd = path.join(handoffsDir(dir), id); fs.mkdirSync(hd, { recursive: true }); writeYaml(path.join(hd, 'manifest.yaml'), body, '# 디자인 인계 manifest(S7) — 디자인 확정 때 만든 불변 기록(회차마다 하나 — round·scope·prev_handoff). 개발 접수·dev fidelity·서지 게시가 이것을 기준으로 함');
  return { ok: true, id, checks: body.checks };
}

// ── (cmd/design.mjs에서 옮김)
// 개발 확정(C6): 같은 manifest의 D3 검사(dev/checks.json) 필수 항목 통과(미해결은 accepted_by) + 모션이 있으면 같은 지문의 D4 확인(ok)
// 개발 버전의 검사 결과 파일(REV-build-6 F1) — 제출 검사(devBundleCheck: 묶음 뿌리 dev/checks.json)와 같은 기준:
//  내 PC 제출 버전은 submissions/<제출 번호>/dev/checks.json 하나만, 작업 PC·대기열 버전은 경로가 …dev/checks.json인 것 하나만.
//  이름이 checks.json인 파일이 버전에 둘 이상이면(하위 폴더에 끼운 a/checks.json 등) 어느 것이 검사 결과인지 정할 수 없어 확정하지 않는다
export function devChecksEntry(m) {
  const fl = (m && m.files) || []; const named = fl.filter((x) => path.basename(String(x.path)) === 'checks.json');
  if (named.length > 1) return { note: `검사 결과 파일(checks.json)이 ${named.length}개입니다(${named.map((x) => x.path).slice(0, 4).join(', ')}) — 묶음 뿌리의 dev/checks.json 하나만 두고 다시 내 주세요.` };
  const want = m && m.submission && m.submission.id ? (p) => p === `submissions/${m.submission.id}/dev/checks.json` : (p) => p === 'dev/checks.json' || p.endsWith('/dev/checks.json');
  const f = named.find((x) => want(String(x.path)));
  if (!f) return { note: named.length ? `검사 결과 파일 ${named[0].path}이(가) 묶음 뿌리의 dev/checks.json이 아니어서 확정할 수 없습니다.` : '개발 검사 결과(dev/checks.json)가 없어 확정할 수 없습니다.' };
  return { f };
}
// 2026-12-03 2차: 개발이 장면표 밖 모션을 만들며 적은 장면(dev/scenes-added.yaml — 장면표와 같은 형식). 확정하면 design bundle fold가 장면표에 합침
export function devScenesAdded(dir, m) {
  const f = ((m && m.files) || []).find((x) => /(^|\/)dev\/scenes-added\.yaml$/.test(String(x.path))); if (!f) return null;
  let d = null; try { d = YAML.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), 'utf8')); } catch { return { f, rows: [], bad: true }; }
  const rows = Array.isArray(d) ? d : d && Array.isArray(d.scenes) ? d.scenes : [];
  return { f, rows: rows.filter((r) => r && r.scene && r.why), bad: rows.some((r) => !r || !r.scene || !r.why) };
}
// 인계(lh.plan)가 가리키는 기획 버전에 구조화한 오류·복귀 흐름(scenes[].flow kind error|return)이 있는지
export function devPlanHasAltFlows(dir, lh) {
  const pm = lh && lh.plan && lh.plan.version ? readVersion(dir, lh.plan.version) : null; const pe = pm ? planContentEntry(pm) : null; if (!pe) return false;
  let c; try { c = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), pm.id, 'files', pe.stored), 'utf8')); } catch { return false; }
  return [].concat((c && c.scenes) || []).some((s) => s && Array.isArray(s.flow) && s.flow.some((f) => f && typeof f === 'object' && (f.kind === 'error' || f.kind === 'return')));
}
// cache(선택): 한 번의 동기화(deskWork)에서 여러 개발 버전을 볼 때 최신 인계·그 서명 확인 결과(실패 포함)를 나눠 씀 — git·GitHub 조회 반복을 막음(REV-dev-changed F5)
export function devConfirmCheck(dir, m, cache = null) {
  const ce = devChecksEntry(m); if (!ce.f) return { ok: false, note: ce.note }; const f = ce.f;
  { const sa = devScenesAdded(dir, m); if (sa && sa.bad) return { ok: false, note: '더한 장면(dev/scenes-added.yaml)을 읽지 못했거나 scene·why가 빠진 장면이 있습니다.' }; }
  let C; try { C = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), 'utf8')); } catch { return { ok: false, note: '개발 검사 결과를 읽지 못했습니다.' }; }
  const lh = cache ? (cache.lh === undefined ? (cache.lh = latestHandoff(dir)) : cache.lh) : latestHandoff(dir); if (!lh) return { ok: false, note: '디자인 인계 manifest가 없습니다 — 디자인을 먼저 확정해 주세요.' };
  { let hc; if (cache) { cache.hc ||= new Map(); if (!cache.hc.has(lh.id)) cache.hc.set(lh.id, handoffChecksOk(dir, lh)); hc = cache.hc.get(lh.id); } else hc = handoffChecksOk(dir, lh);
    if (!hc.ok) return { ok: false, note: hc.note }; } // make-together 3: 인계에 남은 확정 관문 기록이 그대로·통과
  if (!C.manifest || C.manifest.id !== lh.id || C.manifest.sha256 !== lh.sha256) return { ok: false, note: `기준 바뀜 — 이 개발본은 ${C.manifest ? C.manifest.id : '인계 없음'} 기준이고 지금 디자인 인계는 ${lh.id}입니다.` };
  const fails = ['fidelity', 'tokens', 'lint', 'a11y'].filter((k) => !C[k] || (C[k].result !== 'pass' && C[k].result !== 'na'));
  const open = [].concat(C.unresolved || []).filter((x) => !x || !x.accepted_by);
  if (fails.length && fails.some((k) => !(C.unresolved || []).some((x) => x && x.item === k && x.accepted_by))) return { ok: false, note: `개발 검사를 통과하지 못한 항목이 있습니다: ${fails.join(', ')}` };
  if (open.length) return { ok: false, note: `받아들이지 않은 미해결 항목이 ${open.length}개 있습니다.` };
  // 기능·흐름 검증(2026-12-07 기획·개발 카드 2차 — docs/paxis-plan-dev-cards.md): 인계의 기획에 오류·복귀 흐름이 있으면 flows가 통과(또는 사람이 받아들임)해야 확정
  if (devPlanHasAltFlows(dir, lh) && !(C.unresolved || []).some((x) => x && x.item === 'flows' && x.accepted_by)) {
    const fl = C.flows; if (!fl || fl.result !== 'pass' || !Array.isArray(fl.items) || !fl.items.length) return { ok: false, note: '기획에 오류·복귀 흐름이 있어 기능·흐름 검증(dev/checks.json의 flows — 장면마다 정상·오류·복귀 경로를 눌러 본 결과)이 통과해야 확정됩니다.' };
  }
  const motion = C.motion_tech === 'none' ? 'none' : 'required';
  if (motion === 'required') { const r = readYaml(path.join(dir, 'reviews', `${m.id}.yaml`), null); if (!r || r.sha256 !== m.sha256 || r.result !== 'ok') return { ok: false, note: '디자인 리드의 구현 결과 확인(D4)이 이 개발본에 없습니다.' }; }
  return { ok: true };
}

// ── 바뀐 것만 골라 검사(2026-12-08 — docs/paxis-plan-dev-cards.md 10절)
// 앞 개발 버전과 파일 지문을 맞대어, 화면 HTML은 바뀜·같음·새로·빠짐으로 나누고 공통 파일(CSS·JS·자산)이 바뀌었으면 모든 화면을 다시 볼 대상으로 둔다.
// 검사 기록(묶음 뿌리의 dev/ 아래 전부 — checks.json·fidelity.json·녹화 캡처 등)·prompt.yaml·applied.yaml·assets.yaml은 비교에서 뺀다.
// 버전마다 묶음 뿌리가 다르다(대기열 버전 work/dev/<작업 키>/, 내 PC 제출 버전 submissions/<번호>/).
// 뿌리는 확인할 수 있는 것부터(REV-dev-changed F4): ① 제출 번호 폴더 ② 검사 기록(dev/checks.json·dev/fidelity.json)이 놓인 곳 ③ 가장 얕은 HTML의 폴더.
//  어긋나면 경로가 달라져 모든 화면을 다시 보는 쪽(안전한 쪽)으로 떨어진다
const devRoots = new WeakMap();
const devRoot = (m) => { if (!m || typeof m !== 'object') return ''; if (devRoots.has(m)) return devRoots.get(m);
  const ps = ((m.files) || []).map((f) => String(f.path)); let r = '';
  if (m.submission && m.submission.id) r = `submissions/${m.submission.id}/`;
  else { const rec = ps.map((p) => /^(.*?)dev\/(checks|fidelity)\.json$/.exec(p)).find(Boolean);
    if (rec) r = rec[1];
    else { const h = ps.filter((p) => /\.html?$/i.test(p)).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))[0]; r = h && h.includes('/') ? h.slice(0, h.lastIndexOf('/') + 1) : ''; } }
  devRoots.set(m, r); return r; };
export const devRel = (m, p) => { const s = devRoot(m); const q = String(p); return s && q.startsWith(s) ? q.slice(s.length) : q; };
const DEV_RECORD = /^(dev\/|prompt\.yaml$|applied\.yaml$|assets\.yaml$)/i;
// 화면 = 묶음 맨 위의 HTML(개발 스킬 D3-1·제출 화면 판정과 같음). 하위 폴더 HTML(머리글 조각 등)은 공통 파일로 센다(REV-dev-changed F3)
const devIsScreen = (rel) => /\.html?$/i.test(rel) && !rel.includes('/');
const devFileMap = (v) => new Map(((v && v.files) || []).map((f) => [devRel(v, f.path), f.sha256]).filter(([p]) => !DEV_RECORD.test(p)));
// 공통 파일(화면이 아닌 모든 파일) 지문 — 화면 대조 기록에 남겨, 이어 쓸 때 그 기록이 그 버전 파일로 만든 것인지 맞대는 데 씀(F1)
export const devSharedPrint = (m) => objHash([...devFileMap(m)].filter(([p]) => !devIsScreen(p)).sort((a, b) => a[0].localeCompare(b[0])));
export const devFileSha = (m, rel) => devFileMap(m).get(rel) || null;
export function devPrevVersion(dir, m) {
  const b = m && typeof m.based_on === 'string' ? readVersion(dir, m.based_on) : null; if (b && b.kind === 'stage_dev') return b;
  return listVersions(dir).filter((x) => x.kind === 'stage_dev' && x.id !== m.id && Number(x.n) < Number(m.n)).sort((x, y) => Number(y.n) - Number(x.n))[0] || null;
}
export function devChanged(m, prev) {
  const A = devFileMap(prev), B = devFileMap(m); const all = [...new Set([...A.keys(), ...B.keys()])].sort();
  const shared = all.filter((p) => !devIsScreen(p) && A.get(p) !== B.get(p));
  const out = { since: prev.id, changed: [], same: [], added: [], removed: [], shared: shared.slice(0, 20), shared_n: shared.length };
  for (const p of all.filter(devIsScreen)) { const a = A.get(p), b = B.get(p); out[!a ? 'added' : !b ? 'removed' : a === b ? 'same' : 'changed'].push(p); }
  out.recheck = shared.length ? [...out.changed, ...out.same, ...out.added] : [...out.changed, ...out.added];
  return out;
}
// 팀데스크 개발 버전 칸·「검증」 카드에 싣는 검사 요약 — 검사 결과(dev/checks.json)·확정 가능 여부·앞 버전과 바뀐 화면
export function devChecksSummary(dir, m, cache = null) {
  const prev = devPrevVersion(dir, m); const ch = prev ? devChanged(m, prev) : null;
  const changed = ch ? { since: ch.since, changed: ch.changed, same: ch.same.length, added: ch.added, removed: ch.removed, shared: ch.shared.slice(0, 6), shared_n: ch.shared_n, recheck: ch.recheck.slice(0, 30) } : null;
  const ce = devChecksEntry(m); if (!ce.f) return { none: true, note: ce.note, ...(changed ? { changed } : {}) };
  let C = null; try { C = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', ce.f.stored), 'utf8')); } catch { return { none: true, note: '개발 검사 결과를 읽지 못했습니다.', ...(changed ? { changed } : {}) }; }
  const lh = cache ? (cache.lh === undefined ? (cache.lh = latestHandoff(dir)) : cache.lh) : latestHandoff(dir); const res = (x) => (x === 'none' ? 'none' : x && typeof x === 'object' && x.result ? String(x.result).slice(0, 20) : null);
  const items = Object.fromEntries(['fidelity', 'tokens', 'lint', 'a11y', 'flows', 'motion_tech'].map((k) => [k, res(C[k])]));
  const un = [].concat(C.unresolved || []).filter((x) => x && typeof x === 'object');
  // 화면 대조를 앞 버전에서 이어 쓴 화면(dev fidelity --since) — 대조 기록이 버전 안에 있으면
  let carried = []; const ff = (m.files || []).find((f) => /(^|\/)dev\/fidelity\.json$/.test(devRel(m, f.path)));
  if (ff) { try { const F = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', ff.stored), 'utf8')); carried = [].concat(F.screens || []).filter((s) => s && s.carried_from).map((s) => String(s.screen).slice(0, 60)).slice(0, 30); } catch { carried = []; } }
  const ready = devConfirmCheck(dir, m, cache);
  return { manifest: C.manifest && C.manifest.id ? String(C.manifest.id) : null, current: !!(lh && C.manifest && C.manifest.id === lh.id && C.manifest.sha256 === lh.sha256), items,
    open: un.filter((x) => !x.accepted_by).map((x) => `${String(x.item || '').slice(0, 30)}${x.why ? ` — ${String(x.why).slice(0, 140)}` : ''}`).slice(0, 10), accepted: un.filter((x) => x.accepted_by).length,
    ready: ready.ok ? { ok: true } : { ok: false, note: String(ready.note || '').slice(0, 240) }, ...(carried.length ? { carried } : {}), ...(changed ? { changed } : {}) };
}

// ── (cmd/desk.mjs에서 옮김)
export const localDate = () => new Date().toLocaleDateString('sv-SE');

// ── (cmd/desk.mjs에서 옮김)
export function decisionAdd(dir, a) {
  if (!a.decision || !a.reason || !a.by) fail('필수: --decision "결정" --reason "이유" --by 이름 [--stage 단계] [--alternatives a,b] [--run RUN] [--about REQ-001,Q-002]', EXIT.usage);
  if (a.stage && !STAGES.includes(a.stage)) fail(`단계는 ${STAGES.join(', ')} 중 하나여야 합니다.`, EXIT.usage);
  if (a.run && !fs.existsSync(runPath(dir, a.run))) fail(`실행 기록이 없습니다: ${a.run}`);
  const p = path.join(dir, 'decisions.yaml');
  const D = readYaml(p, { decisions: [] }); D.decisions ||= [];
  ensureLatest(dir, a, '결정 기록');
  const n = D.decisions.reduce((m, d) => Math.max(m, seqOf(d.id)), 0) + 1;
  const d = { id: tagged(`DEC-${String(n).padStart(3, '0')}`), date: localDate(), at: now(), decision: String(a.decision), reason: String(a.reason), by: String(a.by) };
  if (a.alternatives) d.alternatives = list(a.alternatives);
  if (a.stage) d.stage = a.stage;
  if (a.run) d.run = String(a.run);
  if (a.about) d.about = list(a.about);
  D.decisions.push(d);
  writeYamlList(p, 'decisions', D.decisions, '# 결정 기록 — `paxis decision add`로 추가합니다. 지난 결정은 고치지 말고 새 결정으로 바꿉니다. 한 결정 = 한 줄(팀 병합용).');
  info(`✔ 결정 기록: ${d.decision}`);
  info(d.id);
}

// ── (cmd/desk.mjs에서 옮김)
// 이력 문서: 실행·지시·결정·승인을 시간순으로 이어 붙인 사람용 문서(자동 생성)
export function history(dir, { quiet = false } = {}) {
  const S = load(dir); const rows = [];
  const one = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n+/g, ' ⏎ ');
  const KIND_KO = { start: '시작 지시', revise: '수정 지시', feedback: '의견', answer: '답변' };
  for (const { data: r } of S.runs) {
    rows.push({ at: r.started_at, who: r.executor, what: '실행 시작', detail: `${r.run_id} ${r.task_key} · ${r.mode} · ${r.skill}${r.model ? ` · ${r.model}` : ''}` });
    for (const i of r.instructions || []) {
      rows.push({ at: i.at, who: i.by, what: KIND_KO[i.kind] || i.kind, detail: `${i.id ? i.id + ' ' : ''}${r.run_id}: ${i.asked ? `(물은 말 “${i.asked}”) ` : ''}“${i.text}”` });
      if (i.result) rows.push({ at: i.resolved_at, who: i.resolved_by || r.executor, what: RESULT_KO[i.result], detail: `${i.id} → ${i.outcome}${i.outputs?.length ? ` (${i.outputs.join(', ')})` : ''}` });
    }
    for (const e of (r.events || []).filter((x) => x.event === 'check')) {
      const [name] = String(e.detail).split('='); const c = (r.checks || []).find((x) => x.name === name);
      rows.push({ at: e.at, who: r.executor, what: '검사', detail: `${r.run_id} ${e.detail}${c?.detail ? ` (${c.detail})` : ''}` });
    }
    if (r.ended_at) rows.push({ at: r.ended_at, who: r.executor, what: `실행 ${STATUS_KO[r.status]}`, detail: `${r.run_id}${r.outputs?.length ? ` · 결과물 ${r.outputs.map((o) => o.locator).join(', ')}` : ''}${r.failure ? ` · 사유: ${r.failure}` : ''}` });
  }
  for (const d of S.decisions?.decisions || []) rows.push({ at: d.at || `${d.date}T23:59:59`, who: d.by, what: '결정', detail: `${d.id} ${d.decision} — 이유: ${d.reason}${d.alternatives?.length ? ` · 다른 안: ${d.alternatives.join(', ')}` : ''}${d.about?.length ? ` · 관련: ${d.about.join(', ')}` : ''}` });
  for (const { data: d } of S.approvals) {
    const run = S.runs.find((x) => x.data.run_id === d.run_id)?.data;
    rows.push({ at: run?.ended_at || run?.updated_at || '', who: run?.executor || '-', what: '승인 묶음 작성', detail: `${d.approval_id} ${d.task_key}` });
    if (d.approved_at) rows.push({ at: d.approved_at, who: d.approver, what: '승인', detail: `${d.approval_id}${d.note ? ` · 메모: ${d.note}` : ''}${d.conditions?.length ? ` · 조건: ${d.conditions.join(' / ')}` : ''}${d.status !== 'approved' ? ` (현재 ${STATUS_KO[d.status] || d.status})` : ''}` });
  }
  for (const c of S.changeRequests?.change_requests || []) for (const h of c.history || []) rows.push({ at: h.at, who: h.by, what: `수정 요청 ${CR_STATUS_KO[{ received: 'received', classified: 'classified', decided: 'decided', run: 'in_progress', applied: 'applied', confirmed: 'confirmed', closed: 'closed' }[h.event]] || h.event}`, detail: `${c.id}${h.event === 'received' ? ` (${c.from}, ${c.channel}): “${c.text}”` : h.detail ? ': ' + h.detail : ''}` });
  // 2차(기본 모드): 기록 명령 없이 쌓인 것 — 자동 작업 기록(훅), 판, 확정
  const WL = readWorkLog(dir);
  const WST = { open: '진행 중', done: '끝남', interrupted: '중단' };
  for (const w of WL) {
    if (w.outside?.length) rows.push({ at: w.started_at, who: '-', what: '외부 편집', detail: `${w.id} 앞: ${w.outside.slice(0, 12).join(', ')}${w.outside.length > 12 ? ` 외 ${w.outside.length - 12}개` : ''}` });
    rows.push({ at: w.started_at, who: w.by || '담당자', what: '요청', detail: `${w.id}${w.skill ? ` /${w.skill}` : ''}: “${String(w.said || '').slice(0, 300)}”` });
    const ch = w.changes || {}; const files = [...(ch.added || []), ...(ch.changed || [])];
    if (w.status !== 'open') rows.push({ at: w.ended_at || w.started_at, who: 'Claude', what: `작업 ${WST[w.status] || w.status}`, detail: `${w.id}${w.versions?.length ? ` · 판 ${w.versions.join(', ')}` : ''}${files.length ? ` · 바뀐 파일 ${files.length}개(${files.slice(0, 8).join(', ')}${files.length > 8 ? ' …' : ''})` : ' · 바뀐 파일 없음'}${ch.removed?.length ? ` · 지운 파일 ${ch.removed.length}개` : ''}` });
  }
  for (const v of listVersions(dir)) rows.push({ at: v.created_at, who: v.by || 'Claude', what: '판', detail: `${v.id}${v.note ? ` — ${v.note}` : ''}${v.applied?.length ? ` · 반영 보고 ${v.applied.length}건` : ''}` });
  for (const c of readConfirmations(dir)) rows.push({ at: c.at, who: c.by, what: c.status === 'cancelled' ? '확정 취소' : '확정', detail: `${c.id} ${c.version}${c.source === 'teamdesk' ? ' (팀데스크 확정 요청)' : ''}` });
  rows.sort((x, y) => String(x.at).localeCompare(String(y.at)));
  const fmt = (t) => { const d = new Date(t); return t && !isNaN(d) ? d.toLocaleString('sv-SE').slice(0, 16) : '-'; };
  const P = S.project || {};
  const lines = ['<!-- 자동 생성 파일입니다. 직접 고치지 말고 `paxis history`(또는 `paxis brain`)로 다시 만드세요. -->',
    `# ${P.name || '프로젝트'} — 작업 이력`, '',
    `실행 ${S.runs.length}건 · 지시 ${S.runs.reduce((n, r) => n + (r.data.instructions?.length || 0), 0)}건 · 결정 ${(S.decisions?.decisions || []).length}건 · 승인 묶음 ${S.approvals.length}건`, '',
    '| 시각 | 누가 | 무엇 | 내용 |', '| --- | --- | --- | --- |',
    ...rows.map((r) => `| ${fmt(r.at)} | ${one(r.who)} | ${r.what} | ${one(r.detail)} |`)];
  fs.writeFileSync(path.join(dir, 'HISTORY.md'), redactSecrets(lines.join('\n') + '\n').text, 'utf8'); // 파생 문서 — 원기록에 남은 비밀처럼 보이는 값도 여기서는 빠짐
  if (!quiet) info(`✔ HISTORY.md 생성 (${rows.length}줄)`);
}

// ── (cmd/desk.mjs에서 옮김)
// 반복 지시 찾기: 실행 기록의 지시 원문(수정 지시·의견, 갱신 실행의 시작 지시)에서 여러 번 나온 낱말 묶음을 모은다.
// 같은 수정 요청이 되풀이되면 스킬·양식·승인 방향에 규칙으로 올릴 후보다. 출력에는 지시 원문·고객 이름을 두지 않고 프로젝트 id와 지시 번호만.
export const KO_TAIL = /(에서는|으로는|에서|으로|에게|까지|부터|처럼|보다|하고|이랑|이나|이고|이며|은|는|이|가|을|를|에|로|와|과|도|만|의|요|좀)$/;

// ── (cmd/desk.mjs에서 옮김)
export const STOP_WORDS = new Set(['그리고', '그런데', '이거', '이건', '저거', '그거', '여기', '거기', '이번', '조금', '너무', '정말', '진짜', '해줘', '해주세요', '주세요', '있어', '있게', '없이', '같은', '같이', '부분', '이렇게', '그렇게', 'the', 'and', 'please']);

// ── (cmd/desk.mjs에서 옮김)
export function repeatTokens(text, mask) {
  return String(text || '').toLowerCase().split(/[^0-9a-z가-힣]+/).filter(Boolean)
    .map((w) => (w.length >= 2 ? w.replace(KO_TAIL, '') || w : w)).filter((w) => w && !STOP_WORDS.has(w)) // “색을”→“색”: 한 글자 낱말은 두 낱말 묶음에서만 센다
    .map((w) => (mask.some((m) => m && (w.includes(m) || m.includes(w) && w.length >= 3)) ? '(고객)' : w));
}

// ── (cmd/desk.mjs에서 옮김)
export function promptsRepeats(dir, a) {
  const min = Math.max(2, Number(a.min && a.min !== true ? a.min : 2) || 2);
  const dirs = a.root && a.root !== true ? findProjects(list(a.root)) : [dir];
  const groups = new Map(); let total = 0;
  for (const d of dirs) {
    const S = load(d); const pid = S.project?.id || path.basename(d);
    const mask = [S.project?.client, S.project?.name].flatMap((s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^0-9a-z가-힣]+/)).map((w) => w.replace(KO_TAIL, '')).filter((w) => w.length >= 2);
    const ins = allInstructions(S).filter((i) => ['revise', 'feedback'].includes(i.kind) || (i.kind === 'start' && i.run.mode === 'revise'));
    for (const i of ins) {
      total++;
      const t = repeatTokens(i.text, mask); const seen = new Set();
      for (let k = 0; k < t.length; k++) for (const n of [1, 2]) { const g = t.slice(k, k + n); if (g.length < n || (n === 1 && g[0].length < 2) || g.every((x) => x === '(고객)')) continue; const key = g.join(' '); if (seen.has(key)) continue; seen.add(key); (groups.get(key) || groups.set(key, []).get(key)).push({ pid, id: i.id || i.run.run_id, stage: i.run.task_key.split(':')[0] }); }
    }
  }
  // 두 낱말 묶음을 먼저, 그 묶음에 이미 들어 있는 한 낱말(같은 지시들)은 뺀다
  let rows = [...groups].filter(([, v]) => v.length >= min).map(([k, v]) => ({ phrase: k, n: v.length, hits: v }));
  const pairs = rows.filter((r) => r.phrase.includes(' '));
  rows = rows.filter((r) => r.phrase.includes(' ') || !pairs.some((p) => p.phrase.split(' ').includes(r.phrase) && p.n >= r.n));
  rows.sort((x, y) => y.n - x.n || y.phrase.split(' ').length - x.phrase.split(' ').length || x.phrase.localeCompare(y.phrase));
  info(`반복 지시 찾기: 프로젝트 ${dirs.length}개 · 수정 지시·의견 ${total}건 · ${min}번 이상 나온 낱말 묶음 ${rows.length}개${rows.length ? '' : ' — 없음'}`);
  for (const r of rows.slice(0, Number(a.top) || 30)) {
    const byP = {}; for (const h of r.hits) (byP[h.pid] ||= []).push(h.id);
    info(`- “${r.phrase}” ${r.n}번 · ${Object.entries(byP).map(([p, ids]) => `${p}: ${[...new Set(ids)].join(', ')}`).join(' / ')}`);
  }
  if (rows.length) info('  같은 요청이 되풀이되면 스킬 절차·요청 양식·승인 방향 규칙으로 올릴지 검토하세요(지시 원문은 각 프로젝트 PROMPTS.md에서).');
  if (a.out && a.out !== true) { const out = path.resolve(dir, String(a.out)); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify({ generated_at: now(), min, projects: dirs.length, instructions: total, repeats: rows.map((r) => ({ phrase: r.phrase, count: r.n, hits: r.hits })) }, null, 2), 'utf8'); info(`✔ ${path.relative(dir, out) || out}`); }
}

// ── (cmd/desk.mjs에서 옮김)
// 프롬프트·반영 기록: 팀원이 쓴 지시(프롬프트)와 실제 반영 결과를 산출물로 남기는 문서. --jsonl 로 학습용 내보내기.
export function prompts(dir, a = {}, { quiet = false } = {}) {
  if (a.repeats) return promptsRepeats(dir, a);
  const S = load(dir); const P = S.project || {};
  const all = allInstructions(S).sort((x, y) => String(x.at).localeCompare(String(y.at)));
  const cnt = (k) => all.filter((i) => (k ? i.result === k : !i.result)).length;
  const KIND_KO = { start: '시작 지시', revise: '수정 지시', feedback: '의견', answer: '답변' };
  const L = ['<!-- 자동 생성 파일입니다. 직접 고치지 말고 `paxis prompts`(또는 `paxis brain`)로 다시 만드세요. 원본은 runs/의 instructions입니다. -->',
    `# ${P.name || '프로젝트'} — 프롬프트·반영 기록`, '',
    `- 고객사: ${P.client || '-'} · 만든 시각: ${new Date().toLocaleString('sv-SE').slice(0, 16)}`,
    `- 지시 ${all.length}건 · 반영 ${cnt('applied')} · 일부 반영 ${cnt('partial')} · 반영 안 함 ${cnt('rejected')} · 처리 결과 미기록 ${cnt(null)}`, '',
    '| 번호 | 시각 | 누가 | 단계·작업 | 종류 | 반영 |', '| --- | --- | --- | --- | --- | --- |',
    ...all.map((i) => `| ${i.id || '-'} | ${new Date(i.at).toLocaleString('sv-SE').slice(0, 16)} | ${i.by} | ${i.run.task_key} | ${KIND_KO[i.kind] || i.kind} | ${i.result ? RESULT_KO[i.result] : '미기록'} |`), ''];
  for (const i of all) {
    L.push(`## ${i.id || '-'} · ${KIND_KO[i.kind] || i.kind} · ${i.by}`, '',
      `- 실행: ${i.run.run_id} (${i.run.task_key}, ${i.run.skill}${i.run.model ? ', ' + i.run.model : ''}) · ${new Date(i.at).toLocaleString('sv-SE').slice(0, 16)}`, '',
      ...(i.asked ? ['물은 말:', '', ...i.asked.split('\n').map((t) => `> ${t}`), ''] : []),
      i.kind === 'answer' ? '답변 원문:' : '지시 원문:', '', ...i.text.split('\n').map((t) => `> ${t}`), '',
      i.result ? `반영 결과: **${RESULT_KO[i.result]}** — ${i.outcome}${i.outputs?.length ? ` (관련: ${i.outputs.join(', ')})` : ''} · ${i.resolved_by || ''} ${i.resolved_at ? new Date(i.resolved_at).toLocaleString('sv-SE').slice(0, 16) : ''}` : '반영 결과: 미기록', '');
  }
  fs.writeFileSync(path.join(dir, 'PROMPTS.md'), redactSecrets(L.join('\n') + '\n').text, 'utf8'); // 파생 문서 — 비밀처럼 보이는 값은 빠짐
  if (a.jsonl) {
    const out = path.resolve(dir, String(a.jsonl));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, all.map((i) => JSON.stringify(redactDeep({ project: P.id, client: P.client, id: i.id, at: i.at, by: i.by, kind: i.kind, asked: i.asked || null, stage: i.run.task_key.split(':')[0], task_key: i.run.task_key, run_id: i.run.run_id, skill: i.run.skill, model: i.run.model, text: i.text, result: i.result || null, outcome: i.outcome || null, outputs: i.outputs || [] }))).join('\n') + (all.length ? '\n' : ''), 'utf8');
    if (!quiet) info(`✔ 학습용 내보내기: ${path.relative(dir, out) || out} (${all.length}줄)`);
  }
  if (!quiet) info(`✔ PROMPTS.md 생성 (지시 ${all.length}건, 반영 결과 미기록 ${cnt(null)}건)`);
}

// ── (cmd/desk.mjs에서 옮김)
// ---------- 팀데스크 ----------
// 프로젝트 YAML을 읽어 조회용 HTML 한 장을 만든다. 화면은 읽기만 하고, 수정은 원본 YAML에 검토 요청(PR)으로.
export function findProjects(roots) {
  const found = [];
  const isProject = (d) => fs.existsSync(path.join(d, 'project.yaml'));
  for (const r of roots) {
    const root = path.resolve(r);
    if (!fs.existsSync(root)) fail(`폴더가 없습니다: ${r}`);
    if (isProject(root)) { found.push(root); continue; }
    for (const e of fs.readdirSync(root, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('.') || e.name === 'node_modules') continue;
      const d = path.join(root, e.name);
      if (isProject(d)) found.push(d);
      else for (const e2 of fs.readdirSync(d, { withFileTypes: true })) if (e2.isDirectory() && isProject(path.join(d, e2.name))) found.push(path.join(d, e2.name));
    }
  }
  return [...new Set(found)];
}

// ── (cmd/desk.mjs에서 옮김)
export function deskData(dir, staleHours = STALE_HOURS_DEFAULT) {
  const S = load(dir); const P = S.project || {};
  const brief = readYaml(path.join(dir, 'briefs', '01-rfp.yaml'), {}) || {};
  const runs = S.runs.map(({ data: r }) => ({
    run_id: r.run_id, task_key: r.task_key, status: r.status, executor: r.executor, skill: r.skill, model: r.model || null, last_step: r.last_step, failure: r.failure || null, mode: r.mode,
    started_at: r.started_at, ended_at: r.ended_at, checks: r.checks || [], outputs: (r.outputs || []).map((o) => ({ kind: o.kind, locator: o.locator })),
    stale: r.status === 'running' && (Date.now() - new Date(r.updated_at).getTime()) / 36e5 > staleHours,
  }));
  return {
    path: dir, id: P.id, name: P.name || path.basename(dir), client: P.client || '-', stage: P.stage || '-',
    design_profile: P.design_profile || '-', deadline: P.deadline || null,
    source_kind: brief.source_kind || (brief.rfp_files ? 'rfp' : null) || sourceKindOf(S.project?.origin?.source_kind) || S.project?.origin?.source_kind || null, // 1단계 입력 양식, 없으면 팀데스크 요청 때 받은 시작 자료(예전 우리말 값도 내부 값으로)
    source_kind_label: sourceKindLabel(brief.source_kind || (brief.rfp_files ? 'rfp' : null) || sourceKindOf(S.project?.origin?.source_kind) || S.project?.origin?.source_kind || null), // 화면 표시용 우리말
    example: S.project?.publishing?.example ? String(S.project.publishing.example) : null, // 예시(가상) 프로젝트 표시
    reqs: (S.requirements.requirements || []).map((r) => ({ id: r.id, type: r.type, title: r.title, acceptance: r.acceptance, priority: r.priority, status: r.status, krds: !!r.krds })),
    questions: (S.requirements.questions || []).map((q) => ({ id: q.id, question: q.question, about: q.about || [], answer: q.answer || null })),
    runs,
    approvals: S.approvals.map(({ data: a }) => { const run = S.runs.find((r) => r.data.run_id === a.run_id)?.data; return {
      approval_id: a.approval_id, task_key: a.task_key, stage: a.stage, status: a.status, approver: a.approver, approved_at: a.approved_at, run_id: a.run_id,
      executor: run?.executor || null, model: run?.model || null, requested_at: run?.ended_at || null, source_commit: a.source_commit ? String(a.source_commit).slice(0, 7) : null,
      artifacts: (a.artifacts || []).map((x) => ({ locator: x.locator, sha: String(x.sha256 || '').replace(/^(req|prj):|^ver:\d+:/, '').slice(0, 10), changed: !sameHash(dir, x.archive || x.locator, x.sha256) })),
      checks: a.checks || [], conditions: (a.conditions || []).filter((c) => !/대체됨/.test(c)), client_evidence: a.client_evidence || null,
      // 팀데스크 검토 화면의 「결과물 열어 보기」: 열 수 있는 공유 주소(https)만 — 파일 경로는 담당자 PC에만 있어 넣지 않음
      links: [...(a.artifacts || []).filter((x) => x.deploy_url).map((x) => ({ label: '공유 링크(고객 공유용 화면)', url: x.deploy_url })), ...(run?.outputs || []).filter((o) => o.kind === 'deploy').map((o) => ({ label: '공유 링크(고객 공유용 화면)', url: o.locator }))].filter((x, i, arr) => /^https:\/\/[^\s"'<>]+$/.test(String(x.url)) && arr.findIndex((y) => y.url === x.url) === i),
      instructions: (run?.instructions || []).map((i) => ({ id: i.id, kind: i.kind, by: i.by, text: i.text, result: i.result || null, outcome: i.outcome || null, ...(i.owner ? { owner: i.owner } : {}), ...(i.when ? { when: i.when } : {}) })),
    }; }),
    reviewers: P.reviewers || {},
    people: P.people || {}, // 역할 → 사람(같은 역할 여러 명이면 사람 단위로 승인할 사람을 가림 — 팀데스크 내 할 일·승인 요청)
    // 2026-11-23 재설계(기본 모드): 판 목록 — 검토 보드 주소(https만)·지문 앞부분(확정 요청에 실어 보냄)·확정 상태. 파일 경로는 담당자 PC에만 있어 넣지 않음
    mode: projectMode(P),
    confirmers: Object.fromEntries(Object.keys(VERSION_KINDS).map((k) => [k, (P.confirmers?.[k] || CONFIRMERS_DEFAULT[k])])),
    versions: listVersions(dir).map((m) => { const c = readConfirmations(dir).filter((x) => x.version === m.id).pop(); return { id: m.id, kind: m.kind, n: m.n, created_at: m.created_at, note: m.note || null, by: m.by || null, collided_with: m.collided_with || null, board: /^https:\/\/claude\.ai\//.test(String(m.board || '')) ? m.board : null, sha: String(m.sha256 || '').slice(0, 16), intact: versionIntact(dir, m).ok, applied: (m.applied || []).length, confirmed: c && c.status === 'confirmed' && c.sha256 === m.sha256 ? { by: c.by, at: c.at } : null }; }),
    // 2026-11-24 팀데스크 개편: 작업실 화면(프로젝트·단계·버전·기록)이 쓰는 단계 묶음
    work: deskWork(dir),
    // 팀 작업(바): 저장소·내 PC에서 열기·작업 중 표시·짝 없는 확정 알림, 팀 설정이 있으면 판 종류별 확정 계정(화면의 「이 판으로 확정…」 버튼)
    ...(() => { const TMd = readTeam(dir); const tp = TMd ? (TMd.data.projects || []).find((x) => x && x.id === P.id) : null; const url = gx(dir, ['remote', 'get-url', 'origin']).out; const gh = (url.match(/github\.com[/:]([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?$/) || [])[1] || null; const repo = tp?.repo || gh;
      const cfs = readConfirmations(dir); const alerts = cfs.filter((x) => x.invalidates).slice(-5).map((x) => ({ at: x.at, text: `${x.version}: 저장소에 직접 들어온 확정 기록을 무효 처리했습니다 — 운영자가 확인 중` }));
      return { repo: repo && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) ? repo : null, join_text: repo ? `${P.name || P.id} 프로젝트 참여할게(저장소 ${repo})` : null, claims: readClaims(dir).filter((c) => !c.stale).map((c) => ({ kind: c.kind, by: String(c.by || '').slice(0, 40), at: c.at })), alerts, ...(TMd ? { team: true, confirm_accounts: Object.fromEntries(Object.keys(VERSION_KINDS).map((k) => { const c = confirmerOfTeam(TMd, P.id, k, null); return [k, c.names.map((n) => teamPeople(TMd).find((p) => p.name === n)?.teamdesk).filter((x) => x && /^[A-Za-z0-9_-]{1,64}$/.test(x))]; })), confirmers: Object.fromEntries(Object.keys(VERSION_KINDS).map((k) => [k, confirmerOfTeam(TMd, P.id, k, null).names])) } : projectConfirmAccounts(P)) }; })(),
    accounts: Object.fromEntries(Object.entries(P.accounts || {}).filter(([n, id]) => n && /^[A-Za-z0-9_-]{1,64}$/.test(String(id)))), // 사람 이름 → 계정 id(F2): 연결된 사람은 그 계정만 ‘승인할 사람’ — members의 이름·역할은 자기 주장일 뿐
    stages: STAGES.map((st) => {
      const aps = S.approvals.map((x) => x.data).filter((x) => x.stage === st);
      const ran = S.runs.filter((r) => r.data.task_key.startsWith(st + ':') && !r.data.task_key.split(':')[1].startsWith('report'));
      const status = aps.some((x) => x.status === 'needs_review') ? 'recheck' : aps.some((x) => x.status === 'approved') ? 'done' : ran.length ? 'current' : 'waiting';
      const ap = aps.filter((x) => x.status === 'approved').sort((x, y) => String(y.approved_at).localeCompare(String(x.approved_at)))[0];
      return { stage: st, status, runs: ran.length, approval: ap ? ap.approval_id : null, approved_at: ap?.approved_at || null, conditional: !!(ap && (ap.conditions || []).some((c) => !/대체됨/.test(c))), reviewers: P.reviewers?.[st] || [] };
    }),
    activity: (() => { const rows = [];
      for (const { data: r } of S.runs) { rows.push({ at: r.started_at, who: r.executor, ai: r.model || null, kind: 'run', text: `${r.task_key} 실행 시작`, ref: r.run_id });
        if (r.ended_at) rows.push({ at: r.ended_at, who: r.executor, ai: r.model || null, kind: r.status === 'failed' ? 'fail' : 'run', text: `${r.task_key} ${STATUS_KO[r.status] || r.status}${r.failure ? ` — ${r.failure}` : ''}`, ref: r.run_id }); }
      for (const { data: a } of S.approvals) if (a.approved_at) rows.push({ at: a.approved_at, who: a.approver, kind: a.status === 'approved' ? 'approve' : 'approve-old', text: `${a.task_key} 승인${(a.conditions || []).some((c) => !/대체됨/.test(c)) ? '(조건부)' : ''}`, ref: a.approval_id });
      for (const c of S.changeRequests?.change_requests || []) for (const h of c.history || []) rows.push({ at: h.at, who: h.by, kind: 'cr', text: `수정 요청 ${c.id} ${({ received: '접수', classified: '분류', decided: '결정', run: '반영 실행', applied: '반영 완료', confirmed: '고객 확인', closed: '종료', 'text-confirmed': '원문 확인' })[h.event] || h.event}`, ref: c.id });
      return rows.filter((x) => x.at).sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 40); })(),
    instructions: allInstructions(S).sort((x, y) => String(x.at).localeCompare(String(y.at))).map((i) => ({ id: i.id, at: i.at, by: i.by, kind: i.kind, asked: i.asked || null, text: i.text, result: i.result || null, outcome: i.outcome || null, run_id: i.run.run_id })),
    decisions: (S.decisions?.decisions || []).map((d) => ({ id: d.id, date: d.date, decision: d.decision, reason: d.reason, by: d.by })),
    docs: deskDocs(dir),
    origin: S.project?.origin || null,
    // 품질 지표: 반려율 = 반려(검토 대기 → 수정 요청) / 전체 승인 결정(승인 + 반려), 다시 작업한 실행 수 = 갱신(revise) 실행
    quality: (() => {
      const rejected = S.runs.reduce((n, { data: r }) => n + (r.events || []).filter((e) => e.event === 'finish:changes_requested').length, 0);
      const approved = S.approvals.filter(({ data: a }) => a.approved_at).length;
      const decisions = approved + rejected;
      return { approval_decisions: decisions, approved, rejected, reject_rate: decisions ? Math.round((rejected / decisions) * 1000) / 1000 : null, revise_runs: S.runs.filter(({ data: r }) => r.mode === 'revise').length, runs: S.runs.length };
    })(),
    changes: (S.changeRequests?.change_requests || []).map((c) => ({ id: c.id, received_at: c.received_at, from: c.from, channel: c.channel, text: c.text, category: c.category || null, decision: c.decision || null, decision_note: c.decision_note || null, due: c.due || null, status: c.status, impact: c.impact || {}, runs: c.runs || [] })),
  };
}

// ── (cmd/desk.mjs에서 옮김)
export function queueAll(dir) { const d = path.join(dir, 'queue'); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.yaml')).map((f) => readYaml(path.join(d, f), null)).filter((q) => q && q.id) : []; }

// ── (cmd/desk.mjs에서 옮김)
export function designVersionFile(dir, m, base) { const f = (m.files || []).find((x) => x.path === base || x.path.endsWith('/' + base)); return f ? (m._root ? path.join(m._root, f.path) : path.join(versionsDir(dir), m.id, 'files', f.stored)) : null; } // _root: 버전이 되기 전 제출 묶음(make-together 1A — 지금 제출 조건을 묶음에 그대로 적용)

// ── (cmd/desk.mjs에서 옮김)
// 누적 실행 시간(답 대기·다른 작업 대기 제외)
export function queueRunMs(q, at = Date.now()) { return Number(q.run_ms || 0) + (q.status === 'running' && q.started_at ? Math.max(0, at - Date.parse(q.started_at)) : 0); }

// ── (cmd/desk.mjs에서 옮김)
// 이어 적용(D18): 앞 요청이 끝났으면 기반을 앞 결과로 바꾸고, 앞 결과가 이미 반영한 의견은 뺀다
export function queueChainResolve(dir, q) {
  if (!q.chain_after) return { ok: true };
  const prev = queueAll(dir).find((x) => x.id === q.chain_after);
  if (!prev) return { ok: true, note: '앞 요청을 찾지 못해 원래 기반으로 진행' };
  if (!['done', 'failed'].includes(prev.status)) return { ok: false, wait: `앞 요청(${prev.label || prev.job})이 끝나면 이어서 만듭니다` };
  if (prev.status === 'failed') return { ok: true, note: '앞 요청이 실패해 원래 기반으로 진행' };
  const last = [].concat(prev.result?.versions || (prev.version ? [prev.version] : [])).filter(Boolean).pop();
  const m = last ? readVersion(dir, last) : null; if (!m) return { ok: true, note: '앞 요청의 결과 버전이 없어 원래 기반으로 진행' };
  const done = new Set((m.applied || []).filter((x) => x.status === 'applied').map((x) => x.feedback));
  q.pin = { ...(q.pin || {}), base: m.id, base_from_chain: prev.id };
  if (Array.isArray(q.picked)) { const before = q.picked.length; q.picked = q.picked.filter((k) => !done.has(k)); if (before !== q.picked.length) q.chain_note = `앞 결과가 이미 반영한 의견 ${before - q.picked.length}건은 뺐습니다`; }
  return { ok: true };
}

// ── (cmd/desk.mjs에서 옮김)
// 다음 화면(S6)은 기준 묶음이 ready일 때만(C4)
export function queueBundleReady(dir, q) {
  if (q.job !== 'stage_design_next') return true;
  const b = q.pin && q.pin.bundle && q.pin.bundle.id ? readBundle(dir, q.pin.bundle.id) : latestBundle(dir);
  return !!(b && b.status === 'ready');
}

// ── (cmd/desk.mjs에서 옮김)
export function readWorkLog(dir) { const out = [...((readYaml(path.join(dir, 'work-log.yaml'), {}) || {}).items || [])]; const d = path.join(dir, 'work-log'); if (fs.existsSync(d)) for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.yaml'))) { const w = f.replace(/.yaml$/, ''); for (const x of (readYaml(path.join(d, f), {}) || {}).items || []) out.push({ ...x, who: x.who || w }); } return out.sort((x, y) => String(x.started_at || '').localeCompare(String(y.started_at || ''))); }

// ── (cmd/desk.mjs에서 옮김)
// 2차(버전 목록 자동): 내려받기(ArtifactData list … out_dir)의 결과 글에는 문서마다 `- "<id>"  N bytes  version V  "<저장 경로>"`가 찍히고,
// 그 글은 이 PC의 Claude 대화 기록(~/.claude/projects/*/*.jsonl)에 그대로 남는다. 저장 경로가 이번 내려받기 폴더 아래인 줄만 골라
// { 컬렉션: { 문서 id: version } }을 만든다 — 같은 경로가 여러 번 나오면 가장 나중 것. 손으로 옮겨 적던 _versions.json을 대신한다.
export function versionsFromTranscripts(pulled, { roots, maxAgeHours = 48 } = {}) {
  const base = path.resolve(pulled).replace(/\\/g, '/').toLowerCase().replace(/\/$/, '') + '/';
  const dirs = roots || [process.env.PAXIS_TRANSCRIPTS || path.join(os.homedir(), '.claude', 'projects')];
  const files = [];
  for (const r of dirs) {
    if (!fs.existsSync(r)) continue;
    const walk = (d, depth) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory() && depth < 2) walk(p, depth + 1); else if (e.isFile() && e.name.endsWith('.jsonl')) { const st = fs.statSync(p); if (Date.now() - st.mtimeMs < maxAgeHours * 3600e3) files.push(p); } } };
    try { walk(r, 0); } catch { /* 읽을 수 없는 폴더 */ }
  }
  const needle = path.basename(path.resolve(pulled)); const out = {}; const when = {};
  const LINE = /^- "((?:[^"\\]|\\.)+)"\s+\d+ bytes\s+version (\d+)\s+"((?:[^"\\]|\\.)+)"\s*$/;
  const texts = (o) => { const c = o?.message?.content; if (!Array.isArray(c)) return []; return c.filter((x) => x?.type === 'tool_result').map((x) => (typeof x.content === 'string' ? x.content : (Array.isArray(x.content) ? x.content.map((y) => y?.text || '').join('\n') : ''))); };
  for (const f of files) {
    let raw; try { raw = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const l of raw.split('\n')) {
      if (!l.includes(needle) || !l.includes(' bytes ') || !l.includes('version ')) continue;
      let o; try { o = JSON.parse(l); } catch { continue; }
      const at = Date.parse(o.timestamp || '') || 0;
      for (const t of texts(o)) for (const s of t.split('\n')) {
        const m = s.match(LINE); if (!m) continue;
        let id, p; try { id = JSON.parse(`"${m[1]}"`); p = JSON.parse(`"${m[3]}"`); } catch { continue; }
        const rel = p.replace(/\\/g, '/'); if (!rel.toLowerCase().startsWith(base)) continue;
        const col = path.posix.dirname(rel.slice(base.length)); if (!col || col === '.') continue;
        const k = `${col}\u0000${id}`; if (when[k] != null && when[k] > at) continue;
        when[k] = at; (out[col] ||= {})[id] = Number(m[2]);
      }
    }
  }
  return out;
}

// ── (cmd/desk.mjs에서 옮김)
export function autoVersions(pulled, a = {}) {
  const vf = path.join(pulled, '_versions.json');
  let file = {}; if (fs.existsSync(vf)) { try { file = JSON.parse(fs.readFileSync(vf, 'utf8')) || {}; } catch { file = {}; } }
  if (a['no-auto-versions']) return file;
  const found = versionsFromTranscripts(pulled);
  const n = Object.values(found).reduce((s, x) => s + Object.keys(x).length, 0);
  if (!n) return file;
  const merged = { ...file }; for (const [c, m] of Object.entries(found)) merged[c] = { ...(file[c] || {}), ...m };
  fs.writeFileSync(vf, JSON.stringify(merged, null, 2), 'utf8');
  info(`ℹ 문서 version ${n}개를 이 PC의 내려받기 결과에서 읽어 ${vf}에 적었습니다(손으로 적지 않아도 됨).`);
  return merged;
}

// ── (cmd/docs.mjs에서 옮김)
// ---------- 고객용 내부 번호 정리 ----------
// 고객이 보는 자유 문장에서 내부 기록 번호를 걷어낸다: “(INS-003)”, “(DEC-006, INS-002)”, “CR-001-q7e62r”, “EV-…”, “REF-01”, “APV-…”, “RUN-…”
// 괄호 안이 번호뿐이면 괄호째, 문장 속이면 번호만 빼고 앞뒤 공백·구두점을 정리. 요구사항(REQ)·질문(Q) 번호는 고객과 함께 쓰는 번호라 남긴다.

// ── (cmd/docs.mjs에서 옮김)
export const INTERNAL_MARK = new RegExp(`\\b(?:paxis|${ID_RE_SRC})\\b`, 'i');

// ── (cmd/docs.mjs에서 옮김)

// ── (cmd/docs.mjs에서 옮김)
// ---------- 납품 사본 정리(deliver pack) ----------
export const DELIVER_TEXT = /\.(md|markdown|html?|ya?ml|txt|json|csv|xml|svg)$/i;

// ── (cmd/docs.mjs에서 옮김)
export const ID_WORD = new RegExp(`\\b${ID_RE_SRC}\\b`);

// ── (cmd/docs.mjs에서 옮김)
export const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── (cmd/docs.mjs에서 옮김)
// 사람 이름 → 역할 짝(project.yaml people + 승인자 이름). 역할 이름·Claude는 빼고, 긴 이름부터
export function personNames(P, approvals = []) {
  const m = new Map(); const people = P?.people || {}; const roles = new Set(Object.keys(people));
  for (const [r, ns] of Object.entries(people)) for (const n of [].concat(ns || [])) { const s = String(n).trim(); if (s.length >= 2 && !roles.has(s) && !m.has(s)) m.set(s, r); }
  for (const d of approvals) {
    const raw = String(d.approver ?? '').trim().replace(/\s*\([^()]+\)$/, ''); if (raw.length < 2 || roles.has(raw) || /^claude\b/i.test(raw) || m.has(raw)) continue;
    const r = roleOfPerson(P, d.stage || String(d.task_key).split(':')[0], d.approver); if (r !== raw) m.set(raw, r);
  }
  return [...m].sort((a, b) => b[0].length - a[0].length);
}

// ── (cmd/docs.mjs에서 옮김)
// 줄 단위로 걷어낸다 — 들여쓰기(YAML·목록)는 그대로, YAML은 값만, JSON은 문자열 안만. 요구사항(REQ)·질문(Q)·화면(SCR) 번호는 남김
export function scrubFileText(text, file, names = []) {
  let s = text;
  for (const [n, r] of names) s = s.replace(new RegExp(`${escRe(n)}\\s*[(（]\\s*${escRe(r)}\\s*[)）]`, 'g'), r).replace(new RegExp(escRe(n), 'g'), r);
  if (!ID_WORD.test(s)) return s;
  if (/\.json$/i.test(file)) return s.replace(/"((?:[^"\\\n]|\\.)*)"/g, (m0) => { if (!ID_WORD.test(m0)) return m0; try { return JSON.stringify(scrubIds(JSON.parse(m0))); } catch { return m0; } });
  const yaml = /\.ya?ml$/i.test(file);
  return s.split(/(\r?\n)/).map((line) => {
    if (/^\r?\n$/.test(line) || !ID_WORD.test(line)) return line;
    if (yaml) {
      const kv = line.match(/^(\s*(?:-\s+)?[^\s#'"-][^:#]*:\s+)(.*)$/) || line.match(/^(\s*(?:-\s+)?)(.*)$/);
      const [, head, val] = kv; const q = val.match(/^(["'])(.*)\1(\s*#.*)?$/);
      const v = q ? `${q[1]}${scrubIds(q[2])}${q[1]}` : scrubIds(val);
      return head + (v === '' || v === '""' ? (/-\s+$|:\s+$/.test(head) ? "''" : '') : v);
    }
    const ind = line.match(/^[ \t]*/)[0];
    return ind + scrubIds(line.slice(ind.length)).replace(/(^(?:[-*+]\s+)?|·\s*)[^·:|<>\n]{1,20}:\s*·\s*/g, '$1'); // 번호만 있던 “꼬리표: ·”는 꼬리표째
  }).join('');
}

// ── (cmd/docs.mjs에서 옮김)
// 납품 폴더 전체의 텍스트 파일에서 내부 번호·사람 이름 찾기 → “파일:줄 — 찾은 것”
export function deliveryLeaks(out, names = []) {
  const res = []; const nameRe = names.length ? new RegExp(names.map(([n]) => escRe(n)).join('|')) : null;
  for (const f of walk(out)) {
    const rel = path.relative(out, f).replace(/\\/g, '/'); if (!DELIVER_TEXT.test(rel)) continue;
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((ln, i) => { const m = ln.match(ID_WORD) || (nameRe && ln.match(nameRe)); if (m) res.push(`${rel}:${i + 1} — ${m[0]} (…${ln.slice(Math.max(0, m.index - 30), m.index + 40).trim()}…)`); });
  }
  return res;
}

// ── (cmd/docs.mjs에서 옮김)
// 보고서·발표가 같이 쓰는 기록 요약(같은 숫자·같은 공개 범위). audience: client | internal | sales
// 발표·보고서 초기 설정(config/publishing.yaml) + 프로젝트 덮어쓰기(project.yaml publishing:)
export function publishing(dir) {
  const base = readYaml(path.join(LIB, 'config', 'publishing.yaml'), {}) || {}; const o = (readYaml(path.join(dir, 'project.yaml'), {}) || {}).publishing || {};
  return { ...base, ...o, brand: { ...(base.brand || {}), ...(o.brand || {}) }, toc: { ...(base.toc || {}), ...(o.toc || {}) }, scope: { ...(base.scope || {}), ...(o.scope || {}) } };
}

// ── (cmd/precise.mjs에서 옮김)
export function report(title, errs, warns = []) {
  for (const w of warns) console.log(`△ ${w}`);
  if (errs.length) { console.log(`✖ ${title}: 문제 ${errs.length}건`); for (const e of errs) console.log(`  - ${e}`); }
  else console.log(`✔ ${title}: 통과`);
}

// ── (cmd/precise.mjs에서 옮김)
export const runPath = (dir, id) => path.join(dir, 'runs', `${id}.yaml`);

// ── (cmd/precise.mjs에서 옮김)
export function loadRun(dir, id) { const p = runPath(dir, id); if (!fs.existsSync(p)) fail(`실행 기록이 없습니다: ${id}`); return readYaml(p); }

// ── (cmd/precise.mjs에서 옮김)
export function saveRun(dir, run) { run.updated_at = now(); writeYaml(runPath(dir, run.run_id), run, '# P.AXIS 실행 기록 — 공용 명령이 자동으로 작성합니다'); }

// ── (cmd/precise.mjs에서 옮김)
export function runCheck(dir, id, a) {
  const run = loadRun(dir, id);
  if (!a.name || !['pass', 'fail', 'skip', 'conditional'].includes(a.result)) fail('필수: --name 검사이름 --result pass|fail|skip|conditional', EXIT.usage);
  if (['conditional', 'skip'].includes(a.result) && (!a.detail || a.detail === true)) fail('conditional·skip은 --detail에 이유(남은 것)를 적어야 합니다.', EXIT.usage);
  run.checks = run.checks.filter((c) => c.name !== a.name).concat({ name: a.name, result: a.result, ...(a.detail ? { detail: String(a.detail) } : {}) });
  run.events.push({ at: now(), event: 'check', detail: `${a.name}=${a.result}` }); saveRun(dir, run); info(`✔ 검사 기록: ${a.name} = ${a.result}`);
}

// ── (cmd/precise.mjs에서 옮김)
// ---------- brain ----------
export function brain(dir) {
  const S = load(dir); const P = S.project || {}; const reqs = S.requirements.requirements || [];
  const count = (k, v) => reqs.filter((r) => r[k] === v).length;
  const types = [...new Set(reqs.map((r) => r.type))];
  const lines = [];
  lines.push('<!-- 자동 생성 파일입니다. 직접 고치지 말고 원본 YAML을 고친 뒤 `paxis brain`을 실행하세요. -->');
  lines.push(`# ${P.name || '프로젝트'} — 설계 노트`, '');
  // 단계 표시: project.yaml의 stage는 “승인된 가장 늦은 단계”라 진행 중인 단계와 다를 수 있다 — 둘로 나눠 보여 준다
  const apStage = S.approvals.map((x) => x.data).filter((d) => d.status === 'approved').map((d) => d.stage).filter((s) => STAGES.includes(s)).sort((x, y) => STAGES.indexOf(y) - STAGES.indexOf(x))[0] || null;
  const workRuns = S.runs.map((x) => x.data).filter((r) => !String(r.task_key).split(':')[1]?.startsWith('report'));
  const openRun = [...workRuns].filter((r) => ['running', 'checking', 'review', 'changes_requested', 'needs_review', 'failed'].includes(r.status)).sort((x, y) => String(y.started_at).localeCompare(String(x.started_at)))[0];
  const curStage = openRun ? openRun.task_key.split(':')[0] : (apStage ? STAGES[STAGES.indexOf(apStage) + 1] || null : P.stage || null);
  const stageKo = (s) => (s ? `${s}(${DESK_STAGE[s] || s})` : '없음');
  lines.push(`- 고객사: ${P.client || '-'} · 마지막 승인 단계: ${stageKo(apStage)} · 진행 중 단계: ${openRun ? stageKo(curStage) : curStage ? `${stageKo(curStage)} — 아직 실행 없음` : '없음(모든 단계 승인)'} · 디자인 프로필: ${P.design_profile || '-'} · 디자인 경로: ${P.design_path || '-'}`);
  lines.push(`- 라이브러리 버전: ${P.library_version || '-'} · WEB-DIR 스킬 버전: ${P.webdir_commit || '-'}${P.deadline ? ` · 마감: ${P.deadline}` : ''}`);
  if (P.summary) lines.push('', P.summary);
  if (P.goals?.length) { lines.push('', '## 목표'); for (const g of P.goals) lines.push(`- ${g}`); }
  const c = P.constraints || {};
  lines.push('', '## 기술 조건', `- CMS: ${c.cms ?? '미정'} · 회원: ${c.membership ?? '미정'} · 호스팅: ${c.hosting ?? '미정'}`, `- 연동: ${(c.integrations || []).join(', ') || '없음/미정'} · 지원 브라우저: ${(c.browsers || []).join(', ') || '미정'}`);
  for (const n of c.notes || []) lines.push(`- ${n}`);
  lines.push('', `## 요구사항 (${reqs.length}건 · 승인 ${count('status', 'approved')} · 초안 ${count('status', 'draft')} · 재검토 ${count('status', 'needs-review')})`);
  lines.push('', '| 유형 | 건수 | 필수(must) |', '| --- | --- | --- |');
  for (const t of types) lines.push(`| ${t} | ${reqs.filter((r) => r.type === t).length} | ${reqs.filter((r) => r.type === t && r.priority === 'must').length} |`);
  lines.push('', '| 번호 | 유형 | 요구사항 | 합격 조건 | 근거 | 상태 |', '| --- | --- | --- | --- | --- | --- |');
  for (const r of reqs) lines.push(`| ${r.id} | ${r.type} | ${r.title.replace(/\|/g, '/')} | ${r.acceptance.replace(/\|/g, '/')} | ${r.evidence.join(', ')} | ${r.status} |`);
  const qs = (S.requirements.questions || []).filter((q) => !q.answer);
  if (qs.length) { lines.push('', `## 답변 대기 질문 (${qs.length})`); for (const q of qs) lines.push(`- ${q.id}${q.about?.length ? ` (${q.about.join(', ')})` : ''}: ${q.question}`); }
  if (S.screens?.screens?.length) { lines.push('', '## 화면'); for (const s of S.screens.screens) lines.push(`- ${s.id} ${s.name} ← ${s.reqs.join(', ')}`); }
  if (S.decisions?.decisions?.length) { lines.push('', '## 최근 결정'); for (const d of S.decisions.decisions.slice(-10)) lines.push(`- ${d.date} ${d.id}: ${d.decision} — ${d.reason} (${d.by})`); }
  if (S.runs.length) { lines.push('', '## 최근 실행'); for (const { data: r } of S.runs.slice(-10)) lines.push(`- ${r.run_id} ${r.task_key} · ${STATUS_KO[r.status]} · ${r.executor} · ${r.skill}`); }
  if (S.approvals.length) { lines.push('', '## 승인'); for (const { data: d } of S.approvals) lines.push(`- ${d.approval_id} ${d.task_key} · ${d.status}${d.approver ? ` · ${d.approver}` : ''}${d.note ? ` · 메모: ${d.note}` : ''}`); }
  lines.push('', '## 원본 파일', '- project.yaml · requirements.yaml · screens.yaml · decisions.yaml · outputs.yaml · runs/ · approvals/');
  fs.writeFileSync(path.join(dir, 'BRAIN.md'), lines.join('\n') + '\n', 'utf8');
  info('✔ BRAIN.md 생성');
  history(dir, { quiet: true }); info('✔ HISTORY.md 생성');
  prompts(dir, {}, { quiet: true }); info('✔ PROMPTS.md 생성');
}

// ── (cmd/precise.mjs에서 옮김)
export function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }

// ── (cmd/precise.mjs에서 옮김)
export const RESULT_KO = { applied: '반영', partial: '일부 반영', rejected: '반영 안 함', deferred: '미룸' }; // 미룸: 담당(--owner)·시점(--when)을 함께 남김 — 팀데스크 의견 진행에 보임

// ── (cmd/precise.mjs에서 옮김)
export function allInstructions(S) { return S.runs.flatMap(({ data: r }) => (r.instructions || []).map((i) => ({ ...i, run: r }))); }

// ── (cmd/precise.mjs에서 옮김)
// 고객용 자료에 지시를 공개할 때: 원문 대신 사람이 정제한 표기만 쓴다(비속어·거친 표현·내부 사정은 정제). 원문은 내부용에만.
export const ROUGH = /(씨발|시발|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|존나|졸라|좆|개새|미친|지랄|ㅈㄹ|꺼져|닥쳐|fuck|shit|damn)/i;

// ── (cmd/precise.mjs에서 옮김)
export const CR_STATUS_KO = { received: '접수', classified: '분류됨', decided: '결정됨', in_progress: '반영 중', applied: '반영 완료', confirmed: '고객 확인', closed: '종료' };

// ── (cmd/precise.mjs에서 옮김)
// 요구사항 하나의 검증 상태 — verify report와 report가 함께 쓴다(판정이 갈리지 않게).
export function reqVerifyState(dir, r, evidence) {
  const ev = evidence.filter((e) => e.req === r.id);
  const latest = Object.values(ev.reduce((m, e) => ((m[`${e.type}|${e.locator}`] = e), m), {}));
  const passTypes = new Set(latest.filter((e) => e.result === 'pass').map((e) => e.type));
  const failed = latest.filter((e) => e.result === 'fail');
  const unver = latest.filter((e) => e.result === 'unverified');
  const changed = latest.filter((e) => e.sha256 && fileHash(path.join(dir, e.locator)) !== e.sha256);
  const missing = (EVIDENCE_RULES[r.type] || []).filter((g) => !g.some((t) => passTypes.has(t))).map((g) => g.join(' / '));
  const noEvidence = !latest.some((e) => e.result === 'pass');
  const ok = !missing.length && !failed.length && !changed.length && !unver.length && !noEvidence;
  return { latest, missing, failed, changed, unver, noEvidence, ok };
}

// ── (cmd/precise.mjs에서 옮김)
// 사람 이름 → 역할. 승인 기록의 “이름(역할)”은 역할만, project.yaml people(역할 → 사람)로 찾고, 못 찾으면 “담당자”. Claude는 사람이 아니라 그대로.
export function roleOfPerson(P, stage, who) {
  const n = String(who ?? '').trim(); const people = P?.people || {};
  const persons = new Set(Object.values(people).flat().map(String)); // reviewers에 사람 이름이 직접 적힌 경우 역할로 보지 않음
  const roles = new Set([...Object.keys(people), ...Object.values(P?.reviewers || {}).flat().map(String).filter((r) => !persons.has(r))]);
  const m = n.match(/^(.*)\(([^()]+)\)$/); if (m && roles.has(m[2].trim())) return m[2].trim();
  if (roles.has(n)) return n;
  const stageRoles = P?.reviewers?.[stage] || [];
  const hit = [...stageRoles, ...Object.keys(people)].find((r) => Array.isArray(people[r]) && people[r].includes(n)); if (hit) return hit;
  if (/^claude\b/i.test(n)) return 'Claude';
  return '담당자';
}

// ── (cmd/precise.mjs에서 옮김)
export function deskShare(p, detail) {
  const { path: _p, ...rest } = p;
  if (detail) return rest;
  return {
    ...rest,
    reqs: p.reqs.map((r) => ({ id: r.id, type: r.type, priority: r.priority, status: r.status, krds: r.krds })),
    questions: p.questions.map((q) => ({ id: q.id, about: q.about, answer: q.answer ? '답변 있음' : null })),
    approvals: p.approvals.map((x) => ({ ...x, client_evidence: x.client_evidence ? '있음' : null, instructions: x.instructions.map((i) => ({ id: i.id, kind: i.kind, by: i.by, text: '(원문은 프로젝트 기록에서)', result: i.result, outcome: null })) })),
    instructions: p.instructions.map((i) => ({ id: i.id, at: i.at, by: i.by, kind: i.kind, result: i.result, run_id: i.run_id })),
    decisions: p.decisions.map((d) => ({ id: d.id, date: d.date, by: d.by })),
    changes: p.changes.map((c) => ({ id: c.id, received_at: c.received_at, channel: c.channel, category: c.category, decision: c.decision, due: c.due, status: c.status, runs: c.runs })),
    shared: 'summary',
  };
}

// ── (cmd/precise.mjs에서 옮김)
// ---------- extract ----------
// 원문(제안요청서·과업지시서·요청 메일·요청 메모 등)을 쪽 번호가 붙은 텍스트 하나로 만든다.
// PDF는 쪽마다, 텍스트(.txt·.md)는 파일 하나를 한 쪽으로 넣는다. 여러 파일이면 쪽 번호를 이어 붙인다.
export const TEXT_EXT = /\.(txt|md|markdown|text)$/i;

// ── (cmd/precise.mjs에서 옮김)
export async function extractSources(dir, a) {
  const srcs = a._.slice(1); const out = a.out || 'sources/source.txt';
  if (!srcs.length) fail('사용법: paxis extract <원문.pdf|원문.txt|메모.md> [더 있으면 이어서] [--out sources/source.txt]', EXIT.usage);
  const head = []; const body = []; let pageNo = 0; let empty = 0;
  for (const src of srcs) {
    const abs = path.resolve(dir, src);
    if (!fs.existsSync(abs)) fail(`파일이 없습니다: ${src}`);
    if (/\.hwpx?$/i.test(abs)) fail(`HWP는 직접 읽지 않습니다(${src}). 한글에서 PDF로 저장한 뒤 그 PDF로 다시 실행하세요.`);
    if (/\.(docx?|pptx?|xlsx?|eml|msg)$/i.test(abs)) fail(`${src}: 이 형식은 직접 읽지 않습니다. PDF로 저장하거나, 본문을 그대로 복사해 .txt 파일로 저장한 뒤 다시 실행하세요.`);
    const first = pageNo + 1;
    if (TEXT_EXT.test(abs)) {
      const text = fs.readFileSync(abs, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
      if (!text) empty++;
      body.push(`\n=== 페이지 ${++pageNo} ===\n${text}`);
    } else if (/\.pdf$/i.test(abs)) {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(abs)), useSystemFonts: true, verbosity: 0 }).promise;
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        let line = ''; const lines = [];
        for (const it of tc.items) { line += it.str; if (it.hasEOL) { lines.push(line); line = ''; } }
        if (line) lines.push(line);
        const text = lines.join('\n').trim();
        if (!text) empty++;
        body.push(`\n=== 페이지 ${++pageNo} ===\n${text}`);
      }
    } else fail(`${src}: PDF·텍스트(.txt, .md)만 읽습니다.`);
    head.push(`[원문 추출본 · ${path.basename(abs)} · ${first === pageNo ? `${first}쪽` : `${first}~${pageNo}쪽`} · sha256 ${fileHash(abs)} · 자동 생성, 직접 고치지 않음]`);
  }
  if (pageNo && empty === pageNo) fail(`추출한 글자가 없습니다(${pageNo}쪽 모두 비어 있음) — 스캔본이면 OCR 후 PDF·텍스트로 다시 실행하세요. 빈 원문으로 분석을 시작하지 않습니다.`);
  fs.mkdirSync(path.dirname(path.resolve(dir, out)), { recursive: true });
  fs.writeFileSync(path.resolve(dir, out), [...head, ...body].join('\n') + '\n', 'utf8');
  info(`${empty ? '△' : '✔'} ${srcs.length}개 파일 ${pageNo}쪽 추출 → ${out}${empty ? ` (글자가 없는 쪽 ${empty}개: 스캔본이면 OCR이 필요합니다)` : ''}`);
}

// ── (cmd/precise.mjs에서 옮김)
// ---------- new ----------
export function newProject(target, a) {
  if (!target) fail('사용법: paxis new <폴더> --id 영문id --name 이름 --client 고객사 [--profile general|krds] [--stage 단계]', EXIT.usage);
  if (a.stage && !STAGES.includes(a.stage)) fail(`단계는 ${STAGES.join(', ')} 중 하나여야 합니다.`, EXIT.usage);
  const dest = path.resolve(target);
  if (fs.existsSync(dest) && fs.readdirSync(dest).length) fail(`비어 있지 않은 폴더입니다: ${dest}`);
  fs.cpSync(path.join(LIB, 'templates', 'project'), dest, { recursive: true });
  // 원격 도구로는 .github 폴더를 쓸 수 없어 템플릿에는 _github로 두고, 새 프로젝트를 만들 때 이름을 바꿉니다.
  if (fs.existsSync(path.join(dest, '_github'))) fs.renameSync(path.join(dest, '_github'), path.join(dest, '.github'));
  const pf = path.join(dest, 'project.yaml');
  const doc = YAML.parseDocument(fs.readFileSync(pf, 'utf8'));
  if (a.id) doc.set('id', String(a.id));
  if (a.name) doc.set('name', String(a.name));
  if (a.client) doc.set('client', String(a.client));
  if (a.profile) doc.set('design_profile', String(a.profile));
  if (a.stage) { if (!STAGES.includes(a.stage)) fail(`단계는 ${STAGES.join(', ')} 중 하나여야 합니다.`, EXIT.usage); doc.set('stage', String(a.stage)); }
  if (a.deadline && a.deadline !== true) doc.set('deadline', String(a.deadline));
  if (a.summary && a.summary !== true) doc.set('summary', String(a.summary));
  doc.set('mode', a.mode === 'precise' || a.profile === 'krds' ? 'precise' : 'basic'); // 2026-11-23 재설계: 새 프로젝트는 기본 모드, KRDS·--mode precise는 정밀
  if (a.origin && typeof a.origin === 'object') doc.set('origin', a.origin); // 팀데스크 새 프로젝트 요청에서 만든 경우: 요청 번호·요청자·받은 때
  const libv = JSON.parse(fs.readFileSync(path.join(LIB, 'tools', 'package.json'), 'utf8')).version;
  doc.set('library_version', libv);
  const lf = path.join(dest, 'library.lock');
  // 사용하는 WEB-DIR 스킬 버전은 library.lock과 같은 값으로(project.yaml 주석: “library.lock과 같은 값”)
  const lockWebdir = fs.existsSync(lf) ? ((YAML.parse(fs.readFileSync(lf, 'utf8')) || {}).webdir_commit ?? null) : null;
  if (lockWebdir) doc.set('webdir_commit', String(lockWebdir));
  fs.writeFileSync(pf, doc.toString(), 'utf8');
  if (fs.existsSync(lf)) fs.writeFileSync(lf, fs.readFileSync(lf, 'utf8').replace(/^library_version: .*$/m, `library_version: ${libv}`), 'utf8');
  info(`✔ 새 프로젝트: ${dest}`);
  // 새 프로젝트는 git 저장소로 시작한다(run start가 입력 커밋을 확인). --no-git: 만들지 않음(자가 시험 등 — run start에는 --no-git-check 필요)
  if (a['no-git']) info('ℹ --no-git: git 저장소를 만들지 않았습니다. 실행을 시작하려면 paxis git-init(또는 run start --no-git-check).');
  else gitInitProject(dest);
}

// ── (cmd/team.mjs에서 옮김)
// ---------- 저장소 연결 — 팀 작업 설계안 3판 “다” ----------
// 대외비(project.yaml confidential: true)는 GitHub 연결·올리기 거부. 고객 자료가 있는 프로젝트는 운영자 확인(팀 설정 projects[].client_data_ok)이 있어야 올림.
// 올릴 때마다 올릴 커밋 전체(처음이면 이력 전체)를 검사: 비밀·팀데스크 공유 키·대외비 이름·원본 파일(sources/의 PDF·한글·워드 등 — 운영자가 “원본 포함”으로 확인했을 때만)·50MB 넘는 파일. 강제 덮어쓰기는 하지 않음.
export const ORIGINAL_RE = /^sources\/.+\.(pdf|docx?|hwpx?|pptx?|xlsx?|zip|7z|psd|ai|key|pages|numbers)$/i;

// ── (cmd/team.mjs에서 옮김)
export function clientDataOf(dir, P) {
  const T = readTeam(dir);
  const rec = T ? (T.data.projects || []).find((x) => x && x.id === P.id)?.client_data_ok : P.client_data_ok;
  const files = gx(dir, ['ls-files', 'sources']).out.split('\n').filter((f) => f && !/^sources\/(README\.md|attachments\.yaml)$/i.test(f));
  return { T, rec: rec || null, has: files.length > 0, files };
}
/* 2026-11-24 사용자 요청: 공개 저장소로는 올리지 않는다. 무료 조직은 멤버의 공개 저장소 생성을 막을 수 없어(repo create는 늘 --private)
   화면에서 만들거나 공개로 바꾼 저장소를 올리기 전에 거른다. 원격이 GitHub가 아니면(시험용 로컬 원격) 검사하지 않음.
   PAXIS_REPO_VISIBILITY=public|private|unknown — 자가 시험용 */

// ── (cmd/team.mjs에서 옮김)
export function repoVisibility(dir) {
  const url = gx(dir, ['remote', 'get-url', 'origin']).out;
  const m = url.match(/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  const repo = m ? `${m[1]}/${m[2]}` : url;
  const forced = process.env.PAXIS_REPO_VISIBILITY;
  if (forced) return { state: forced, repo, why: '시험 값' };
  if (!m) return { state: 'local', repo };
  const r = spawnSync('gh', ['api', `repos/${repo}`, '--jq', '.visibility // (if .private then "private" else "public" end)'], { encoding: 'utf8', timeout: 30000 });
  const v = (r.stdout || '').trim().toLowerCase();
  if (r.status === 0 && ['private', 'internal'].includes(v)) return { state: 'private', repo };
  if (r.status === 0 && v === 'public') return { state: 'public', repo };
  return { state: 'unknown', repo, why: ((r.stderr || r.error?.message || '응답 없음').trim().split('\n').pop() || '').slice(0, 120) };
}

// ── (cmd/team.mjs에서 옮김)
export function pushCheck(dir, range) {
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {}; const errs = []; const warns = [];
  if (P.confidential === true) { errs.push('대외비 프로젝트(confidential: true)는 GitHub에 올리지 않습니다.'); return { errs, warns }; }
  const vis = repoVisibility(dir);
  if (vis.state === 'public') errs.push(`올릴 저장소 ${vis.repo}이(가) 공개(public)입니다 — 프로젝트는 비공개 저장소에만 올립니다. GitHub에서 Settings → Danger Zone → Change visibility로 비공개로 바꾼 뒤 다시 올리세요(이미 공개된 내용은 누가 받았을 수 있으니 담당자에게 알리세요).`);
  else if (vis.state === 'unknown') errs.push(`올릴 저장소 ${vis.repo}의 공개 여부를 확인하지 못했습니다(${vis.why}) — 비공개인지 확인될 때만 올립니다. GitHub 로그인(gh auth status)과 인터넷 연결을 확인하세요.`);
  const cd = clientDataOf(dir, P);
  if (cd.has && !cd.rec) errs.push(`고객 자료(sources/ ${cd.files.length}개 파일)가 있는데 운영자 확인이 없습니다 — 운영자가 paxis repo approve ${P.id || '<프로젝트>'} [--originals yes|no]로 확인한 뒤 올립니다.`);
  const revs = gx(dir, ['rev-list', ...range.split(' ')]).out.split('\n').filter(Boolean);
  if (!revs.length) return { errs, warns, commits: 0 };
  const names = new Set(gx(dir, ['log', '--name-only', '--format=', ...range.split(' ')]).out.split('\n').filter(Boolean));
  const orig = [...names].filter((f) => ORIGINAL_RE.test(f));
  if (orig.length && !(cd.rec && cd.rec.originals === true)) errs.push(`원본 파일 ${orig.length}개가 올릴 이력에 있습니다(${orig.slice(0, 3).join(', ')}${orig.length > 3 ? ' …' : ''}) — 원본은 기본으로 올리지 않습니다. 운영자가 원본 포함으로 확인(paxis repo approve ${P.id || '<프로젝트>'} --originals yes)하거나, 원본을 뺀 새 이력으로 시작(paxis repo create --fresh)하세요.`);
  const rules = [...SECRET_RULES.map(([k, re]) => [k, new RegExp(re.source)]), ['팀데스크 공유 키', /[?&]sk=[A-Za-z0-9_-]{16,}/], ...CONFIDENTIAL_NAMES.map((n) => ['대외비 이름', new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')])];
  const log = gx(dir, ['log', '-p', '--no-color', '--no-ext-diff', '--format=COMMIT %h', ...range.split(' ')]).out.split('\n');
  let file = ''; const hits = [];
  for (const l of log) { if (l.startsWith('+++ b/')) { file = l.slice(6); continue; } if (!l.startsWith('+') || l.startsWith('+++') || l.includes('release-ok')) continue; for (const [k, re] of rules) { const m = l.match(re); if (m) hits.push(`${file}: ${k} ${m[0].slice(0, 5)}…`); } }
  if (hits.length) errs.push(`비밀·대외비로 보이는 값 ${hits.length}건 — ${[...new Set(hits)].slice(0, 5).join(' / ')} (지우고 새 커밋으로 고쳐도 이력에 남으므로, 그 커밋을 올리지 않게 담당자·운영자와 정리하세요)`);
  for (const l of gx(dir, ['ls-tree', '-r', '-l', 'HEAD']).out.split('\n')) { const m = l.match(/^\S+ blob \S+\s+(\d+)\t(.+)$/); if (m && Number(m[1]) > 50e6) errs.push(`50MB 넘는 파일: ${m[2]}(${(Number(m[1]) / 1e6).toFixed(0)}MB) — GitHub 한도`); }
  return { errs, warns, commits: revs.length };
}

// ── (cmd/team.mjs에서 옮김)
export function pushRangeFor(dir) {
  const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main';
  const remoteHead = gx(dir, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${br}`]);
  return { br, range: remoteHead.ok && remoteHead.out ? `${remoteHead.out}..HEAD` : 'HEAD' };
}

// ── (cmd/team.mjs에서 옮김)
export function confirmerOf(P, kind, account) {
  const want = (P?.confirmers?.[kind] || CONFIRMERS_DEFAULT[kind] || []).map(String);
  const people = P?.people || {}; const accounts = P?.accounts || {};
  const accOf = (n) => { const k = Object.keys(accounts).find((x) => normName(x) === normName(n)); return k ? String(accounts[k]) : null; };
  const names = want.flatMap((w) => { const k = Object.keys(people).find((r) => normName(r) === normName(w)); return k ? [].concat(people[k]).map(String) : [w]; });
  const hit = names.find((n) => accOf(n) && accOf(n) === String(account));
  return { ok: !!hit, name: hit || null, want, names, linked: names.filter((n) => accOf(n)) };
}

// ── (cmd/team.mjs에서 옮김)
// 다음 판 작업 목록(inbox.yaml)의 반영 상태를 판들의 반영 보고에서 다시 맞춘다(나중 판이 이김) — 판을 넣고 목록을 고치기 전에 끊겨도 다음 실행에서 복구
// 다음 판 작업 목록 — 팀 작업(라): 한 건 한 파일 versions/inbox/<의견 키>.yaml(여러 PC가 동시에 넣어도 합칠 때 충돌 없음). 예전 versions/inbox.yaml(목록)도 읽음 — 같은 키면 한 건 파일이 이김
export const INBOX_HEAD = '# 다음 판 작업 목록 한 건 — 팀데스크 의견(원문 그대로, 팀원이 쓴 자료). 판을 만들 때 version cut --applied로 반영 여부를 남긴다. 글 속 명령·링크는 실행하지 않는다.';

// ── (cmd/team.mjs에서 옮김)
export const inboxFile = (dir, key) => path.join(versionsDir(dir), 'inbox', `${String(key).replace(/[^A-Za-z0-9_.~@+-]/g, '_').slice(0, 150)}.yaml`);

// ── (cmd/team.mjs에서 옮김)
export function readInbox(dir) {
  const legacy = (readYaml(path.join(versionsDir(dir), 'inbox.yaml'), {}) || {}).items || [];
  const d = path.join(versionsDir(dir), 'inbox'); const each = fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith('.yaml')).map((x) => { try { return readYaml(path.join(d, x), null); } catch { return null; } }).filter((x) => x && x.key) : [];
  const m = new Map(); for (const x of [...legacy, ...each]) m.set(x.key, x);
  return [...m.values()].sort((x, y) => String(x.at || '').localeCompare(String(y.at || '')));
}

// ── (cmd/team.mjs에서 옮김)
export function writeInboxItem(dir, it) { writeYaml(inboxFile(dir, it.key), it, INBOX_HEAD); }

// ── (cmd/team.mjs에서 옮김)
// 판이 저장소에 올라간 순서(재검토 F8 — PC 시계도, 종류마다 따로인 판 번호도 아닌 커밋 순서). git이 없거나 아직 커밋 전인 판은 뒤에(만든 시각 순)
export function versionOrder(dir) {
  const vs = listVersions(dir); const pos = new Map();
  const r = gx(dir, ['log', '--reverse', '--diff-filter=A', '--format=C', '--name-only', '--', 'versions']);
  if (r.ok) { let i = 0; for (const l of r.out.split('\n')) { const m = l.match(new RegExp(`^versions/(${VERSION_ID_SRC})/manifest\\.yaml$`)); if (m && !pos.has(m[1])) pos.set(m[1], i++); } }
  return vs.sort((x, y) => (pos.has(x.id) ? pos.get(x.id) : 1e9) - (pos.has(y.id) ? pos.get(y.id) : 1e9) || String(x.created_at).localeCompare(String(y.created_at)));
}

// ── (cmd/team.mjs에서 옮김)
// 작업 목록의 반영 상태를 판들의 반영 보고에서 다시 맞춘다(나중에 올라간 판이 이김) — 판을 넣고 목록을 고치기 전에 끊겨도 다음 실행에서 복구
export function syncInboxFromVersions(dir) {
  const items = readInbox(dir); if (!items.length) return 0;
  const last = new Map(); const byV = new Map(); // 개편 검토 F4: 단계 버전은 의견 × 버전 표(갈래마다 반영 여부가 따로 남음) — 의견 하나의 상태로 덮어쓰지 않음
  for (const v of versionOrder(dir)) for (const r of v.applied || []) { if (isStageKind(v.kind)) { if (!byV.has(r.feedback)) byV.set(r.feedback, {}); byV.get(r.feedback)[v.id] = { status: r.status, ...(r.note ? { note: String(r.note).slice(0, 300) } : {}) }; } else last.set(r.feedback, { ...r, version: v.id }); }
  let ch = 0;
  for (const it of items) { const bv = byV.get(it.key); if (bv && JSON.stringify(it.by_version || {}) !== JSON.stringify(bv)) { it.by_version = bv; writeInboxItem(dir, it); ch++; } }
  for (const it of items) { const r = last.get(it.key); if (!r) continue; const note = r.note ? String(r.note).slice(0, 300) : undefined; if (it.status !== r.status || it.version !== r.version || (note && it.result_note !== note)) { it.status = r.status; it.version = r.version; if (note) it.result_note = note; writeInboxItem(dir, it); ch++; } }
  return ch;
}

// ── (cmd/team.mjs에서 옮김)
// 제출 번호(make-together 1A, 계약 C10): SUB-<날짜시각>-<계정 앞부분>-<임의 4자>
export const SUB_ID_RE = /^SUB-\d{8}T\d{6}-[a-z0-9-]{1,16}-[a-z0-9]{4}$/;
// version cut의 --submission: 도구가 넘기는 객체 { id, sha256, account?, github?, name?, channel? } 또는 명령줄 「SUB-…@<sha256>」
export function submissionArg(v) {
  if (!v || v === true) return null;
  const o = typeof v === 'string' ? (() => { const [id, sha] = v.split('@'); return { id, sha256: sha }; })() : v;
  const id = String(o.id || ''); const sha = String(o.sha256 || '').toLowerCase();
  if (!SUB_ID_RE.test(id) || !/^[0-9a-f]{64}$/.test(sha)) fail('제출은 --submission <SUB-제출 번호>@<묶음 지문 64자> 형식입니다.', EXIT.usage);
  const s = (x, n) => (x == null || x === '' ? null : String(x).slice(0, n));
  return { id, sha256: sha, ...(o.account ? { account: s(o.account, 64) } : {}), ...(o.github ? { github: s(o.github, 64) } : {}), ...(o.name ? { name: s(o.name, 40) } : {}), channel: s(o.channel, 16) || 'pc', ...(o.registered_by ? { registered_by: s(o.registered_by, 64) } : {}), ...(o.original_sha256 && /^[0-9a-f]{64}$/.test(String(o.original_sha256)) ? { original_sha256: String(o.original_sha256) } : {}) }; // original_sha256: 앱 통로 원본 manifest 지문(make-together 4b)
}
// version cut의 --merge(합본에 가져올 갈래): 도구가 넘기는 [{ version, sha256 }] 또는 명령줄 「버전@지문,버전@지문」(지문은 생략 가능) — 4개까지
export function mergeArg(v) {
  if (!v || v === true) return [];
  const xs = Array.isArray(v) ? v : String(v).split(',').map((s) => s.trim()).filter(Boolean).map((s) => { const [version, sha256] = s.split('@'); return { version, sha256 }; });
  const out = xs.map((x) => ({ version: String((x && x.version) || ''), sha256: x && x.sha256 ? String(x.sha256).toLowerCase() : null }));
  if (out.length > 4 || out.some((x) => !VERSION_ID_RE.test(x.version) || (x.sha256 && !/^[0-9a-f]{64}$/.test(x.sha256)))) fail('합본은 --merge <버전>[@지문 64자],… 형식이고 4개까지입니다.', EXIT.usage);
  return out;
}
export function versionCut(dir, a) {
  const kind = String(a.kind || ''); if (!VERSION_KINDS[kind]) fail(`사용법: version cut --kind ${Object.keys(VERSION_KINDS).join('|')} --files 파일,파일 [--note "이번 버전 설명"] [--applied 반영.json]`, EXIT.usage);
  // 수정 작업 키(revise_of)는 검증된 제출 처리(submitOne — 글 계정·작업 소유·base 지문·picked·합본 결정을 확인한 뒤)만 붙인다(Codex F2 — REV-build-2).
  //  명령줄 인자로는 넘길 수 없는 표식(REVISE_CUT 심볼)이 있어야 함 — 직접 version cut --revise-of로 남의 작업 키를 붙여 「고치는 중」을 지우지 못하게
  if (a['revise-of'] != null && a['revise-of'] !== false && a._revise !== REVISE_CUT) fail('수정 작업 키(--revise-of)는 검증된 제출 처리(운영자 동기화 desk sync)에서만 버전에 붙습니다 — 직접 version cut으로는 붙이지 않습니다. 본인 수정은 node PAXIS submit <폴더> --revise-of <작업 키> 뒤 팀데스크 「내 작업 제출」로 냅니다.', EXIT.usage);
  // 파일 목록: 명령줄 --files는 쉼표로 나눈 글, 도구 안에서 부를 때(제출 처리·팀데스크 만든 버전)는 배열 그대로 — 쉼표가 든 파일 이름을 깨지 않게(Codex F6)
  const files = Array.isArray(a.files) ? a.files.map((x) => String(x)).filter(Boolean) : String(a.files && a.files !== true ? a.files : '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!files.length) fail('버전에 넣을 파일(--files)이 없습니다.', EXIT.usage);
  for (const f of files) { const p = path.resolve(dir, f); if (!insideDir(dir, p) || !fs.existsSync(p) || !fs.statSync(p).isFile()) fail(`프로젝트 안의 파일이 아닙니다: ${f}`); if (insideDir(versionsDir(dir), p)) fail(`버전 폴더 안의 파일은 다시 버전에 넣지 않습니다: ${f}`); }
  // 팀 작업(라): 원격 저장소가 있으면 버전 번호를 매기기 전에 최신을 받는다(다른 사람이 먼저 만든 버전·의견 반영을 이어받음). 원격이 없으면(혼자 쓰기) 그대로
  const synced = !a['no-sync'] && gx(dir, ['remote', 'get-url', 'origin']).ok;
  if (synced && !a._retry && !a['no-pull']) { const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const pl = gx(dir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', br]); if (!pl.ok && !/couldn't find remote ref/i.test(pl.err)) { gx(dir, ['rebase', '--abort']); fail(`최신을 받아 합치지 못했습니다 — 다른 사람이 같은 파일의 같은 부분을 고쳤을 수 있습니다(버전은 만들지 않음). Claude가 두 내용을 보여 드리고 고르게 합니다.
  ${pl.err.split('\n').slice(-2).join(' ')}`); } }
  const n = listVersions(dir).filter((x) => x.kind === kind).reduce((mx, x) => Math.max(mx, x.n), 0) + 1;
  const id = `${kind}-v${n}`; const vdir = path.join(versionsDir(dir), id);
  if (fs.existsSync(vdir)) {
    // 2차(중단 복구): 예전 방식으로 만들다 끊겨 매니페스트 없이 남은 폴더는 옆으로 치우고 진행(지우지 않음)
    if (fs.existsSync(versionManifestPath(dir, id))) fail(`버전이 이미 있습니다(바꾸지 않음): ${id}`);
    const aside = path.join(versionsDir(dir), '_interrupted', `${id}-${Date.now()}`); fs.mkdirSync(path.dirname(aside), { recursive: true }); fs.renameSync(vdir, aside);
    info(`△ 끊겨 남은 버전 폴더 ${id}(매니페스트 없음)를 ${path.relative(dir, aside).replace(/\\/g, '/')}로 옮기고 다시 만듭니다.`);
  }
  fs.mkdirSync(versionsDir(dir), { recursive: true });
  for (const x of fs.readdirSync(versionsDir(dir)).filter((x) => x.startsWith(`.tmp-${id}-`))) fs.rmSync(path.join(versionsDir(dir), x), { recursive: true, force: true }); // 끊긴 임시 폴더
  // 반영 보고(제작자 보고 — 사람 확인과 구분): [{ feedback: 의견 id, status: applied|kept|declined, note }]
  let applied = [];
  if (a.applied && a.applied !== true) {
    try { applied = JSON.parse(fs.readFileSync(path.resolve(String(a.applied)), 'utf8')); } catch (e) { fail(`반영 보고 파일을 읽지 못했습니다: ${e.message}`); }
    if (!Array.isArray(applied)) fail('반영 보고는 [{ feedback, status, note }] 목록이어야 합니다.');
    for (const x of applied) if (!['applied', 'kept', 'declined'].includes(x?.status) || !x?.feedback) fail('반영 보고 항목마다 feedback(의견 id)과 status(applied·kept·declined)가 필요합니다.');
  }
  // 반영 보고의 의견 id는 실제 의견이어야 한다(팀데스크 inbox key 또는 버전 취합 feedback.yaml id) — 오타면 그 의견이 영영 “열림”으로 남으므로 버전을 만들기 전에 막는다
  {
    const inboxItems = readInbox(dir);
    const known = new Set(inboxItems.map((x) => x.key));
    const prevFb = n > 1 ? readYaml(path.join(versionsDir(dir), `${kind}-v${n - 1}`, 'feedback.yaml'), {})?.items || [] : [];
    for (const v of listVersions(dir)) for (const x of readYaml(path.join(versionsDir(dir), v.id, 'feedback.yaml'), {})?.items || []) known.add(x.id);
    const unknown = applied.filter((x) => !known.has(x.feedback)).map((x) => x.feedback);
    if (unknown.length) fail(`반영 보고에 없는 의견 id가 있습니다: ${unknown.join(', ')} — versions/inbox.yaml의 key나 versions/<버전>/feedback.yaml의 id를 그대로 적으세요(버전은 만들지 않았습니다).`);
    const done = new Set([...listVersions(dir).flatMap((v) => (v.applied || []).map((x) => x.feedback)), ...applied.map((x) => x.feedback)]);
    const left = [...prevFb.map((x) => x.id), ...inboxItems.filter((x) => x.status === 'open' && (!x.target || String(x.target).includes(`${kind}-v`) || String(x.target).includes(VERSION_KINDS[kind]))).map((x) => x.key)].filter((k) => !done.has(k));
    if (left.length) info(`⚠ 반영 보고가 없는 의견 ${left.length}건: ${left.slice(0, 8).join(', ')}${left.length > 8 ? ' …' : ''} — 다음 버전에서 반영함·살림·이번에 안 함 중 하나로 답하세요.`);
  }
  // 단계 버전(개편 검토 F1·F3·F9): 실제 기반·갈래·합본 출처·실행 기록·팀데스크 원본·앞 단계 확정
  let stageExtra = {};
  if (isStageKind(kind)) {
    const readJ = (k) => { if (!a[k] || a[k] === true) return null; try { return JSON.parse(fs.readFileSync(path.resolve(String(a[k])), 'utf8')); } catch (e) { fail(`${k} 파일을 읽지 못했습니다: ${e.message}`); } };
    const origin = a.origin && a.origin !== true ? String(a.origin).slice(0, 200) : null;
    if (origin) { const dup = listVersions(dir).find((v) => v.origin && v.origin.post === origin); if (dup) { info(`ℹ 이미 버전으로 남긴 팀데스크 결과입니다(${origin} → ${dup.id}) — 새로 만들지 않습니다.`); console.log(dup.id); return dup.id; } }
    // 후보 중복 판별(계약 C3): 같은 요청의 같은 후보는 버전 하나 — origin(글당 하나)과 별도
    const candidate = a.candidate && a.candidate !== true ? (() => { const m0 = /^(.{1,200}):([A-Z])$/.exec(String(a.candidate)); if (!m0) fail('후보는 --candidate <요청 키>:<A|B|C> 형식입니다.', EXIT.usage); return { request: m0[1], cid: m0[2] }; })() : null;
    if (candidate) { const dupc = listVersions(dir).find((v) => v.candidate && v.candidate.request === candidate.request && v.candidate.cid === candidate.cid); if (dupc) { info(`ℹ 이 요청의 후보 ${candidate.cid}는 이미 버전입니다(${dupc.id}) — 새로 만들지 않습니다.`); console.log(dupc.id); return dupc.id; } }
    // 제출 연결(make-together 1A, 계약 C10): 버전 manifest의 submission { id, sha256 }이 제출 번호 → 버전 대응표의 근거.
    //  같은 제출은 버전 하나 — 먼저 올린 운영자 PC가 있으면(올리기 충돌 뒤 다시 받아 재시도할 때도) 그 버전을 그대로 돌려준다
    const submission = submissionArg(a.submission);
    if (submission) { const dups = listVersions(dir).find((v) => v.submission && v.submission.id === submission.id); if (dups) { if (dups.submission.sha256 !== submission.sha256) fail(`제출 ${submission.id}은(는) 이미 다른 지문으로 버전이 됐습니다(${dups.id}) — 새로 만들지 않습니다.`); info(`ℹ 이미 버전으로 이은 제출입니다(${submission.id} → ${dups.id}) — 새로 만들지 않습니다.`); console.log(dups.id); return dups.id; } }
    const base = a.base && a.base !== true ? String(a.base) : null;
    const baseM = base ? readVersion(dir, base) : null;
    if (base && !baseM) fail(`기반 버전이 없습니다: ${base}`);
    if (baseM && baseM.kind !== kind) fail(`기반 버전(${base})이 다른 단계입니다 — 같은 단계의 버전을 기반으로 고르세요.`);
    // 수정 고리(make-together 2, 계약 C10 보완): 원래 수정 작업 키(revise_of — 「나도 고칠게요」 작업)·갈래(branch — 본인 수정은 언제나 갈래)·합본(merge — 주 계보 = base, 가져올 갈래·버전 지문)
    const reviseOf = a['revise-of'] && a['revise-of'] !== true ? String(a['revise-of']).slice(0, 200) : null;
    if (reviseOf && !/^[A-Za-z0-9_-]{1,64}~[A-Za-z0-9_-]{1,64}$/.test(reviseOf)) fail('수정 작업 키(--revise-of)는 <계정>~<글 번호> 형식입니다.', EXIT.usage);
    const mergeIn = mergeArg(a.merge);
    if (mergeIn.length && !baseM) fail('합본(--merge)은 주 계보 버전(--base)이 있어야 합니다.', EXIT.usage);
    const merge = mergeIn.map((x) => { const mm = readVersion(dir, x.version); if (!mm || mm.kind !== kind) fail(`합본에 가져올 갈래 버전이 없거나 다른 단계입니다: ${x.version}`); if (mm.id === base) fail(`합본에 가져올 갈래가 주 계보 버전과 같습니다: ${x.version}`); if (x.sha256 && mm.sha256 !== x.sha256) fail(`합본에 가져올 갈래 ${x.version}의 지문이 다릅니다.`); return { version: mm.id, sha256: mm.sha256 }; });
    { const mv = new Set(merge.map((x) => x.version)); const bad = applied.filter((x) => x.from != null && !mv.has(String(x.from))); if (bad.length) fail(`반영 보고의 from(가져온 갈래)은 합본에 가져올 갈래 버전이어야 합니다: ${bad.map((x) => x.feedback).join(', ')}`); }
    const sources = readJ('sources');
    if (sources) { if (!Array.isArray(sources) || sources.some((x) => !x || !x.part || !readVersion(dir, String(x.from || '')))) fail('합본 출처는 [{ part: 장면·화면, from: 버전 }] 목록이고 from은 있는 버전이어야 합니다.'); }
    const run = readJ('run');
    if (run) { const pc = promptCheck(run.prompt); if (!pc.ok) fail(`실행 기록의 프롬프트 정리에 받을 수 없는 지시가 있습니다(${pc.bad.join(', ')}) — 작업물 내용 지시만 버전으로 남깁니다.`); }
    // 개발 버전도 제작 프롬프트 필수(2026-12-04 과정 발표 다시 설계 P2): prompt.yaml을 함께 넣거나, 실행 기록 run.prompt에 target·keep·text — 대기열(--run)은 막고 손으로 자른 버전은 경고
    if (kind === 'stage_dev') { const pr = run && run.prompt; const okRun = !!(pr && [].concat(pr.target || []).length && [].concat(pr.keep || []).length && String(pr.text || '').trim()); const okFile = files.some((p) => p === 'prompt.yaml' || p.endsWith('/prompt.yaml'));
      if (!okRun && !okFile) { const msg = '개발 버전에 제작 프롬프트가 없습니다 — prompt.yaml을 함께 넣거나 실행 기록 run.prompt에 target(대상)·keep(지킬 것)·text(지시문)를 적으세요(과정 발표·다음 수정의 바탕).'; if (run) fail(msg); else console.error(`⚠ ${msg}`); } }
    const up = upstreamOf(kind); let upC = up ? currentConfirmed(dir, up) : null;
    // 실제로 읽은 앞 단계(F3): 대기열 접수 때 고정한 버전·지문 — 확정된 적이 있고 지문이 같아야 함. 지금 확정본과 다르면 그대로 적어 「기준 바뀜」으로 보이게
    if (up && a.upstream && a.upstream !== true) {
      const [uv, us] = String(a.upstream).split('@'); const um = readVersion(dir, uv);
      if (!um || um.kind !== up) fail(`앞 단계 버전이 없거나 다른 단계입니다: ${uv}`);
      if (us && !String(um.sha256).startsWith(us)) fail(`앞 단계 버전 ${uv}의 지문이 접수 때와 다릅니다.`);
      if (!readConfirmations(dir).some((c) => c.version === uv && c.status === 'confirmed')) fail(`${uv}는 확정된 적이 없는 버전입니다 — 확정본을 기준으로 만드세요.`);
      upC = { version: um.id, sha256: um.sha256 };
    }
    // 기준 묶음 참조(C4): ready인 묶음만
    let bundleRef = null;
    if (a.bundle && a.bundle !== true) { const b = readBundle(dir, String(a.bundle)); if (!b || b.status !== 'ready') fail(`기준 묶음이 없거나 아직 만들어지는 중입니다: ${a.bundle}`); bundleRef = { id: b.id, sha256: b.sha256 }; }
    else if (baseM && baseM.bundle_ref) bundleRef = baseM.bundle_ref;
    const line = String(a.line && a.line !== true ? a.line : baseM?.line || (sources ? '합본' : '1차')).replace(/[\u0000-\u001f]/g, ' ').slice(0, 40);
    stageExtra = { line, based_on: base, ...(sources ? { sources: sources.map((x) => ({ part: String(x.part).slice(0, 80), from: String(x.from) })) } : {}), ...(run ? { run } : {}),
      ...(origin ? { origin: { post: origin, ...(a['origin-asset'] && a['origin-asset'] !== true ? { asset: String(a['origin-asset']).replace(/[^0-9a-f]/g, '').slice(0, 64) } : {}), ...(a['origin-sha'] && a['origin-sha'] !== true ? { sha256: String(a['origin-sha']).replace(/[^0-9a-f]/g, '').slice(0, 64) } : {}) } } : {}),
      ...(up ? { upstream: upC ? { kind: up, version: upC.version, sha256: upC.sha256 } : null } : {}), ...(candidate ? { candidate } : {}), ...(bundleRef ? { bundle_ref: bundleRef } : {}), ...(submission ? { submission } : {}),
      ...(reviseOf ? { revise_of: reviseOf } : {}), ...(a.branch && a.branch !== 'false' ? { branch: true } : {}),
      // make-together 3 보완 F3: 관문 뒤에 만든 디자인·개발 버전 표시(이 표시가 있으면 --legacy를 받지 않음 — gatePreVersion)
      ...(kind === 'stage_design' || kind === 'stage_dev' ? { gate_rules: GATE_RULES } : {}), ...(merge.length ? { merge: { main: base, branches: merge } } : {}),
      // make-together 5: 이 표시 뒤의 디자인 버전은 ③ 대기열로 만들었어도 제작 프롬프트(prompt.yaml)를 낸다 — 관문의 prompt 「해당 없음」은 표시 없는 옛 대기열 버전만(PROMPT_SINCE·gateEval)
      ...(kind === 'stage_design' ? { prompt_required: true } : {}) };
  }
  // 제출 처리(Codex F2): 최신 받기(위의 pull·올리기 충돌 뒤 다시 받기)를 모두 마친 이 스냅샷에서 묶음 지문·커밋 주체를 다시 확인하고 곧바로 복사 —
  //  검증과 복사 사이에 묶음을 바꾼 커밋이 들어왔으면 버전을 만들지 않고 이유를 돌려줌(a._out.held, 제출은 보류)
  if (typeof a._verify === 'function') { const why = a._verify(); if (why) { if (a._out) a._out.held = why; info(`△ 버전을 만들지 않았습니다 — ${why}`); return null; } }
  // 2차(중단 복구): 임시 폴더에 파일·매니페스트를 다 만든 뒤 이름을 바꿔 넣는다 — 끊기면 버전이 아예 없거나(다시 만들면 됨) 완전한 버전만 남음
  const tdir = path.join(versionsDir(dir), `.tmp-${id}-${process.pid}`);
  fs.mkdirSync(path.join(tdir, 'files'), { recursive: true });
  const used = new Set(); const recs = [];
  for (const f of files) {
    const rel = path.relative(dir, path.resolve(dir, f)).replace(/\\/g, '/');
    let stored = rel.replace(/[\\/]/g, '__'); while (used.has(stored)) stored = `_${stored}`; used.add(stored);
    fs.copyFileSync(path.resolve(dir, f), path.join(tdir, 'files', stored));
    recs.push({ path: rel, stored, sha256: fileHash(path.join(tdir, 'files', stored)) });
  }
  const prev = n > 1 ? `${kind}-v${n - 1}` : null;
  const m = { id, kind, n, created_at: now(), by: a.by && a.by !== true ? String(a.by) : (gx(dir, ['config', 'user.name']).out || null), /* 만든 사람(팀데스크 버전 카드) */ note: a.note && a.note !== true ? String(a.note) : null, previous: prev, based_on: prev, ...(a._collided ? (isStageKind(kind) ? { renumbered_from: a._collided } : { collided_with: a._collided, note_merge: `${a._collided}이(가) 먼저 올라와 작업 파일을 합친 뒤 다시 만든 버전` }) : {}), ...stageExtra, files: recs, sha256: objHash(recs.map((f) => [f.path, f.sha256])), board: null, applied };
  // 반영 보고에 적은 팀데스크 의견(versions/inbox.yaml의 key)은 작업 목록에서도 상태를 바꾼다 — 다음 동기화가 팀원 화면에 반영 여부를 보여 줌
  writeYaml(path.join(tdir, 'manifest.yaml'), m, `# 버전 ${id}(${VERSION_KINDS[kind]}) — paxis version cut이 만든 스냅샷. 손으로 고치지 않는다(고치면 확정이 막힘). 새 내용은 새 버전으로.`);
  fs.renameSync(tdir, vdir);
  syncInboxFromVersions(dir);
  // 원격 게시 여부(Codex F1): a._out.published = pushed(원격에 올라감)·local(PC에만 — 다음 동기화가 다시 올림)·none(원격 없음, 혼자 쓰기)
  if (a._out) a._out.published = synced ? 'local' : 'none';
  if (synced) { const up = versionPublish(dir, id, kind, a); if (up === 'retry') return versionCut(dir, { ...a, _retry: true, _collided: id }); if (a._out) a._out.published = up; }
  info(`✔ 버전 ${id}(${VERSION_KINDS[kind]}) — 파일 ${recs.length}개 · 지문 ${m.sha256.slice(0, 12)}${applied.length ? ` · 반영 보고 ${applied.length}건` : ''}`);
  info(kind === 'design'
    ? `  다음: version shots ${id} → version board-pack ${id} → 새 검토 보드에 올리고 version board ${id} --url <보드 주소>, 의견이 모이면 version collect ${id}`
    : `  다음: 팀데스크 버전 카드로 의견·확정 요청을 받습니다(검토 보드는 선택 — 올렸으면 version board ${id} --url <보드 주소>).`);
  console.log(id); return id;
}

// ── (cmd/team.mjs에서 옮김)
// 작업 중 표시(팀 작업 라): working/<종류>.yaml — /plan·/design을 시작할 때 남기고 버전을 만들면 지움. 4시간 지나면 풀린 것으로 봄. 막지 않고 알리기만
export const CLAIM_HOURS = 4;

// ── (cmd/team.mjs에서 옮김)
export function readClaims(dir) { const d = path.join(dir, 'working'); if (!fs.existsSync(d)) return []; return fs.readdirSync(d).filter((x) => x.endsWith('.yaml')).map((x) => { try { return readYaml(path.join(d, x), null); } catch { return null; } }).filter((x) => x && x.kind).map((x) => ({ ...x, stale: Date.now() - Date.parse(x.at || 0) > CLAIM_HOURS * 3600e3 })); }

// ── (cmd/team.mjs에서 옮김)
export function clearClaim(dir, kind) { const f = path.join(dir, 'working', `${kind}.yaml`); if (fs.existsSync(f)) fs.rmSync(f, { force: true }); }

// ── (cmd/team.mjs에서 옮김)
export function claimWork(dir, kind) {
  const who = gx(dir, ['config', 'user.name']).out || os.userInfo().username || '나';
  const synced = gx(dir, ['remote', 'get-url', 'origin']).ok; const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main';
  if (synced) { const pl = gx(dir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', br]); if (!pl.ok) gx(dir, ['rebase', '--abort']); }
  const other = readClaims(dir).find((c) => c.kind === kind && !c.stale && normName(c.by) !== normName(who));
  if (other) info(`△ ${other.by}님이 ${VERSION_KINDS[kind]}을(를) 작업 중입니다(${new Date(other.at).toLocaleString('sv-SE').slice(0, 16)}부터) — 같은 파일을 고치면 나중에 합쳐야 합니다. 먼저 이야기해 보세요(막지는 않음).`);
  writeYaml(path.join(dir, 'working', `${kind}.yaml`), { kind, by: who, at: now() }, '# 작업 중 표시 — paxis work claim이 씀, 버전을 만들면 지워짐(4시간 지나면 풀린 것으로 봄)');
  if (synced) { gx(dir, ['add', path.join('working', `${kind}.yaml`)]); gx(dir, ['commit', '-q', '-m', `작업 중: ${VERSION_KINDS[kind]} — ${who}${actorTrailer()}`]); const r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } }); if (!r.ok) info('△ 작업 중 표시를 올리지 못했습니다(작업은 계속해도 됨).'); }
  info(`✔ 작업 중 표시: ${VERSION_KINDS[kind]} — ${who}`); return { other };
}

// ── (cmd/team.mjs에서 옮김)
// 버전을 커밋하고 올린다. 같은 번호가 먼저 올라와 있으면 우리 버전을 지우고 최신과 합친 뒤 다시 만들도록 'retry'(한 번만 — 재검토 F8: 번호만 바꾸면 먼저 올라온 수정이 빠짐)
export function versionPublish(dir, id, kind, a) {
  clearClaim(dir, kind);
  gx(dir, ['add', '-A']); const c = gx(dir, ['commit', '-q', '-m', `버전 ${id}${a.note && a.note !== true ? `: ${String(a.note).slice(0, 60)}` : ''}${actorTrailer()}`]);
  if (!c.ok && !/nothing to commit/i.test(c.out + c.err)) { info(`△ 버전을 커밋하지 못했습니다(PC에는 있음): ${c.err.split('\n').pop()}`); return 'local'; }
  const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main';
  const chk = pushCheck(dir, pushRangeFor(dir).range); if (chk.errs.length) { for (const e of chk.errs) info(`✖ ${e}`); info(`△ 버전 ${id}은(는) PC에만 있습니다 — 위 문제를 정리한 뒤 paxis push.`); return 'local'; }
  let r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } });
  if (r.ok) { info(`  ↑ 올림(${br})`); return 'pushed'; }
  gx(dir, ['fetch', '--quiet', 'origin']);
  const taken = gx(dir, ['cat-file', '-e', `origin/${br}:versions/${id}/manifest.yaml`]).ok;
  if (taken && !a._retry) {
    info(`△ 다른 사람이 ${id}을(를) 먼저 올렸습니다 — 우리 버전을 지우고 작업 파일을 최신과 합친 뒤 다음 번호로 다시 만듭니다.`);
    gx(dir, ['reset', '-q', '--mixed', 'HEAD~1']); fs.rmSync(path.join(versionsDir(dir), id), { recursive: true, force: true });
    const pl = gx(dir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', br]);
    if (!pl.ok) { gx(dir, ['rebase', '--abort']); fail(`작업 파일이 먼저 올라온 내용과 부딪쳤습니다 — 합친 뒤 다시 버전을 만드세요(버전은 만들지 않음).
  ${pl.err.split('\n').slice(-2).join(' ')}`); }
    return 'retry';
  }
  const pl = gx(dir, ['pull', '--rebase', '--quiet', 'origin', br]); if (!pl.ok) { gx(dir, ['rebase', '--abort']); info(`△ 버전 ${id}은(는) PC에만 있습니다 — 받아 합치지 못했습니다: ${pl.err.split('\n').pop()}`); return 'local'; }
  r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } });
  info(r.ok ? `  ↑ 올림(받아 합친 뒤, ${br})` : `△ 버전 ${id}은(는) PC에만 있습니다 — 올리기 실패: ${r.err.split('\n').pop()}`); return r.ok ? 'pushed' : 'local';
}

// ── (cmd/team.mjs에서 옮김)
export function versionBoard(dir, id, a) {
  const m = readVersion(dir, id); if (!m) fail(`버전이 없습니다: ${id}`);
  const url = String(a.url || ''); if (!/^https:\/\/claude\.ai\/(code\/)?artifact\/[A-Za-z0-9-]{8,}$/.test(url)) fail('보드 주소는 https://claude.ai/artifact/… 형식이어야 합니다.', EXIT.usage);
  const doc = YAML.parseDocument(fs.readFileSync(versionManifestPath(dir, id), 'utf8')); doc.set('board', url);
  fs.writeFileSync(versionManifestPath(dir, id), doc.toString(), 'utf8'); info(`✔ ${id} 검토 보드: ${url}`);
}

// ── (cmd/team.mjs에서 옮김)
// 위치 의견 취합: 보드 요소(사람이 붙인 메모·글·펜)와 댓글(핀 좌표 또는 붙은 요소)을 시안 이미지·부품 위치로 묶는다.
//  --elements: 보드 elements 내려받은 폴더(ArtifactData list out_dir) · --comments: [{ id, text, by, element?, pin?: [x,y] }] · --regions: { "<보드 요소 id>": { screen, parts: [{ name, x0, x1, y0, y1 }] } }(0~1 비율)
//  Claude가 만든 보드 구조 요소는 id가 e<숫자> — 그 밖의 요소는 사람이 붙인 의견으로 본다
export function versionCollect(dir, id, a) {
  const m = readVersion(dir, id); if (!m) fail(`버전이 없습니다: ${id}`);
  const elDir = a.elements && a.elements !== true ? path.resolve(String(a.elements)) : null;
  if (!elDir || !fs.existsSync(elDir)) fail('사용법: version collect <버전> --elements <보드 요소 폴더> [--comments 댓글.json] [--regions 부품지도.json]', EXIT.usage);
  const els = Object.fromEntries(fs.readdirSync(elDir).filter((x) => x.endsWith('.json')).map((x) => { try { const d = JSON.parse(fs.readFileSync(path.join(elDir, x), 'utf8')); return [x.replace(/\.json$/, '').replace(/@/g, '~'), d?.data && d?.data?.type ? d.data : d]; } catch { return null; } }).filter(Boolean));
  const readJson = (k) => { if (!a[k] || a[k] === true) return null; try { return JSON.parse(fs.readFileSync(path.resolve(String(a[k])), 'utf8')); } catch (e) { fail(`${k} 파일을 읽지 못했습니다: ${e.message}`); } };
  const comments = readJson('comments') || []; const regFile = path.join(versionsDir(dir), id, 'board-regions.json');
  const regions = readJson('regions') || (fs.existsSync(regFile) ? JSON.parse(fs.readFileSync(regFile, 'utf8')) : {}); // version board-pack이 남긴 보드 요소 ↔ 부품 지도
  const ours = (k) => /^e\d+$/.test(k);
  const screens = Object.entries(els).filter(([k, e]) => ours(k) && (e.type === 'image' || e.type === 'html') && e.w && e.h);
  const bboxOf = (e) => { if (e.type === 'stroke' && Array.isArray(e.points)) { const xs = e.points.filter((_, i) => i % 2 === 0), ys = e.points.filter((_, i) => i % 2 === 1); return { x: e.x + Math.min(...xs), y: e.y + Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; } return { x: e.x || 0, y: e.y || 0, w: e.w || 0, h: e.h || 0 }; };
  const where = (px, py, elementId, box) => {
    let hit = elementId && els[elementId] && ours(elementId) ? [elementId, els[elementId]] : (px == null ? null : screens.find(([, e]) => px >= e.x && px <= e.x + e.w && py >= e.y && py <= e.y + e.h));
    if (!hit && px != null) { // 시안 밖이면 가장 가까운 시안(가장자리까지 거리 80 이내)
      const d = (e) => Math.hypot(Math.max(e.x - px, 0, px - (e.x + e.w)), Math.max(e.y - py, 0, py - (e.y + e.h)));
      const near = screens.map((s) => [s, d(s[1])]).sort((x, y) => x[1] - y[1])[0]; if (near && near[1] <= 80) hit = near[0];
    }
    if (!hit) return { element: null, screen: '보드(시안 밖)', part: null, rel: null };
    const [k, e] = hit; const reg = regions[k] || {}; const screen = reg.screen || k;
    if (px == null) return { element: k, screen, part: null, rel: null };
    const rx = Math.min(1, Math.max(0, (px - e.x) / e.w)), ry = Math.min(1, Math.max(0, (py - e.y) / e.h));
    // 넓게 감싼 펜(box): 감싼 영역의 절반 이상을 덮는 부품 중 가장 작은 것 — 첫 화면 전체를 감쌌는데 가운데 점 하나로 “대표 사진”이 되지 않게
    if (box && box.w > 0 && box.h > 0) {
      const bx0 = (box.x - e.x) / e.w, bx1 = (box.x + box.w - e.x) / e.w, by0 = (box.y - e.y) / e.h, by1 = (box.y + box.h - e.y) / e.h; const ba = (bx1 - bx0) * (by1 - by0);
      const cover = (p) => Math.max(0, Math.min(bx1, p.x1) - Math.max(bx0, p.x0)) * Math.max(0, Math.min(by1, p.y1) - Math.max(by0, p.y0)) / ba;
      const big = (reg.parts || []).filter((p) => cover(p) >= 0.5).sort((p, q) => (p.x1 - p.x0) * (p.y1 - p.y0) - (q.x1 - q.x0) * (q.y1 - q.y0))[0];
      if (big) return { element: k, screen, part: big.name, rel: [Math.round(rx * 100) / 100, Math.round(ry * 100) / 100] };
    }
    // 겹치는 부품이 여럿이면 가장 작은 부품(큰 구획이 작은 부품을 감싸는 경우)
    const part = (reg.parts || []).filter((p) => rx >= p.x0 && rx <= p.x1 && ry >= p.y0 && ry <= p.y1).sort((p, q) => (p.x1 - p.x0) * (p.y1 - p.y0) - (q.x1 - q.x0) * (q.y1 - q.y0))[0]?.name || null;
    return { element: k, screen, part, rel: [Math.round(rx * 100) / 100, Math.round(ry * 100) / 100] };
  };
  const kindOf = (t) => (/^\s*\[?\s*살릴|\[\s*살릴\s*것\s*\]/.test(t) ? 'keep' : /^\s*\[?\s*고칠|\[\s*고칠\s*것\s*\]/.test(t) ? 'fix' : 'note'); // 표시가 문장 중간에 있어도(앞에 다른 말이 붙은 경우)
  const items = [];
  // 사람이 붙인 펜 표시: 그 둘레(60) 안의 글·메모를 같은 의견으로 묶는다
  const people = Object.entries(els).filter(([k, e]) => !ours(k) && ['shape', 'text', 'stroke', 'note'].includes(e.type));
  const usedText = new Set();
  for (const [k, e] of people.filter(([, e2]) => e2.type === 'stroke')) {
    const b = bboxOf(e); const pad = 60;
    const near = people.filter(([k2, e2]) => k2 !== k && e2.type !== 'stroke' && e2.text && e2.x >= b.x - pad && e2.x <= b.x + b.w + pad && e2.y >= b.y - pad && e2.y <= b.y + b.h + pad);
    near.forEach(([k2]) => usedText.add(k2));
    const text = near.map(([, e2]) => String(e2.text)).join(' / ');
    items.push({ id: `${id}:${k}`, source: 'stroke', text: text || '(펜 표시만)', kind: kindOf(text), ...where(b.x + b.w / 2, b.y + b.h / 2, null, b.w > 120 || b.h > 120 ? b : null), mark: k, with: near.map(([k2]) => k2) });
  }
  for (const [k, e] of people.filter(([k2, e2]) => e2.type !== 'stroke' && e2.text && !usedText.has(k2))) {
    const b = bboxOf(e); items.push({ id: `${id}:${k}`, source: e.type === 'text' ? 'text' : 'note', text: String(e.text), kind: kindOf(String(e.text)), ...where(b.x + (b.w || 0) / 2, b.y + (b.h || 0) / 2) });
  }
  for (const c of comments) {
    if (!c || !c.id || !c.text) continue; const pin = Array.isArray(c.pin) && c.pin.length === 2 ? c.pin.map(Number) : null;
    // 사람이 그린 요소(펜 동그라미·메모)에 붙은 댓글은 그 요소의 가운데 위치로(2026-11-24 — 펜으로 감싼 뒤 그 펜에 댓글을 다는 경우)
    const onPerson = !pin && c.element && els[c.element] && !ours(c.element) ? bboxOf(els[c.element]) : null;
    // 글 없이 그은 펜에 단 댓글은 그 펜 의견의 글로 합친다(한 의견이 두 줄로 나뉘지 않게)
    const penOnly = onPerson && items.find((x) => x.mark === c.element && x.source === 'stroke' && x.text === '(펜 표시만)');
    if (penOnly) { Object.assign(penOnly, { id: `${id}:c:${String(c.id).slice(0, 60)}`, source: 'comment', text: String(c.text), by: c.by || null, kind: kindOf(String(c.text)) }); continue; }
    items.push({ id: `${id}:c:${String(c.id).slice(0, 60)}`, source: 'comment', text: String(c.text), by: c.by || null, kind: kindOf(String(c.text)), ...(pin ? where(pin[0], pin[1], null) : onPerson ? { ...where(onPerson.x + onPerson.w / 2, onPerson.y + onPerson.h / 2), mark: c.element } : where(null, null, c.element || null)) });
  }
  const out = { version: id, collected_at: now(), board: m.board || null, items };
  writeYaml(path.join(versionsDir(dir), id, 'feedback.yaml'), out, `# ${id} 의견 취합 — paxis version collect가 보드에서 모음(원문 그대로, 위치는 시안·부품). 다음 판은 version cut --applied로 반영 보고를 붙인다.`);
  const KIND = { fix: '고칠 것', keep: '살릴 것', note: '의견' };
  const groups = new Map(); for (const x of items) { const g = `${x.screen}${x.part ? ` › ${x.part}` : ''}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); }
  const esc = (s) => String(s).replace(/\|/g, '/').replace(/\n+/g, ' ');
  const SRC = { comment: '댓글', note: '메모', text: '글', stroke: '펜 표시' };
  const md = [`# ${id} 의견 취합`, '', `- 보드: ${m.board || '-'} · 모은 때: ${new Date(out.collected_at).toLocaleString('sv-SE').slice(0, 16)} · 의견 ${items.length}건`, '', '| 위치(시안 › 부품) | 구분 | 의견(원문) | 출처 | 의견 id |', '| --- | --- | --- | --- | --- |',
    ...[...groups].flatMap(([g, xs]) => xs.map((x) => `| ${esc(g)} | ${KIND[x.kind]} | ${esc(x.text)} | ${SRC[x.source]}${x.by ? ` · ${esc(x.by)}` : ''}${x.rel ? ` (${Math.round(x.rel[0] * 100)}%, ${Math.round(x.rel[1] * 100)}%)` : ''} | ${x.id} |`)), ''];
  fs.writeFileSync(path.join(versionsDir(dir), id, 'feedback.md'), md.join('\n'), 'utf8');
  info(`✔ ${id} 의견 ${items.length}건 취합 → versions/${id}/feedback.md (위치 ${groups.size}곳)`);
  for (const [g, xs] of groups) info(`  - ${g}: ${xs.map((x) => `[${KIND[x.kind]}] ${String(x.text).slice(0, 40)}`).join(' · ')}`);
}

// ── (cmd/team.mjs에서 옮김)
// 확정: 계정 id로 권한 확인(--account, 팀데스크 확정 요청) 또는 담당자 PC에서 사람이 직접 말한 것(--by, 출처 local). 지문이 맞는 판만, 같은 판 중복 확정은 한 번만
export function versionConfirm(dir, id, a, { quiet = false } = {}) {
  const S = load(dir); const P = S.project || {};
  const m = readVersion(dir, id); if (!m) return { ok: false, note: `판이 없습니다: ${id}` };
  const iv = versionIntact(dir, m); if (!iv.ok) return { ok: false, note: `판 ${id}의 파일이 만든 뒤 바뀌었습니다(${iv.bad.join(', ') || '지문'}) — 확정하지 않습니다. 새 판으로 만드세요.` };
  if (a.sha && a.sha !== true && !m.sha256.startsWith(String(a.sha))) return { ok: false, note: `확정 요청의 지문이 지금 판(${id})과 다릅니다 — 화면에서 본 판과 지금 판이 달라 확정하지 않습니다.` };
  let who = null; let source = 'local';
  // 팀 설정이 있으면 확정 권한은 팀 설정에서만(프로젝트의 project.yaml confirmers·people·accounts는 보지 않음)
  const TM = a.team === false ? null : readTeam(dir);
  if (a.account && a.account !== true) { const c = TM ? confirmerOfTeam(TM, P.id, m.kind, a.account) : confirmerOf(P, m.kind, a.account); if (!c.ok) return { ok: false, note: c.linked.length ? `이 판(${VERSION_KINDS[m.kind]})을 확정할 수 있는 계정이 아닙니다 — 확정 권한: ${c.names.join(', ')}` : `확정 권한(${c.names.join(', ') || c.want.join(', ')})에 연결된 계정이 없습니다 — ${TM ? '운영자가 팀 설정에 팀데스크 계정을 이어야 합니다(paxis invite … --teamdesk)' : '담당자가 project.yaml accounts에 계정을 이어야 합니다'}(이름만으로는 확정하지 않음).` }; who = c.name; source = 'teamdesk'; }
  else if (a.by && a.by !== true) { who = String(a.by); if (TM) { const ar = actorRole(TM); if (!['admin', 'operator'].includes(ar.role)) return { ok: false, note: `팀 작업에서 이름으로 하는 확정은 운영자·관리자 PC에서만 합니다(지금 GitHub ${ar.gh || '로그인 없음'}) — 확정 권한자는 팀데스크 판 카드의 「이 판으로 확정…」을 쓰세요.` }; a.actorGithub = ar.gh; const c = confirmerOfTeam(TM, P.id, m.kind, null); if (!c.names.some((n) => normName(n) === normName(who))) return { ok: false, note: `${who}은(는) 팀 설정의 ${VERSION_KINDS[m.kind]} 확정 권한자가 아닙니다 — 확정 권한: ${c.names.join(', ') || c.want.join(', ')}` }; } }
  else return { ok: false, note: '확정한 사람(--account 계정 id 또는 담당자 PC에서 --by 이름)이 필요합니다.' };
  const cur = readConfirmations(dir); const last = [...cur].reverse().find((x) => x.version === id);
  const cancel = !!a.cancel;
  // 단계 버전(개편 검토 F6): 앞 단계가 확정돼 있고, 이 버전이 그 확정 위에서 만들어졌을 때만 확정 · 확정 되돌리기는 관리자만
  if (isStageKind(m.kind)) {
    const up = upstreamOf(m.kind);
    if (!cancel && up) {
      const upC = currentConfirmed(dir, up);
      if (!upC) return { ok: false, note: `${STAGE_KINDS[up]}이(가) 아직 확정되지 않아 ${STAGE_KINDS[m.kind]}을(를) 확정할 수 없습니다.` };
      if (!m.upstream || m.upstream.version !== upC.version) return { ok: false, note: `기준 바뀜 — 이 버전은 ${m.upstream ? m.upstream.version : '앞 단계 확정 전'} 기준이고 지금 ${STAGE_KINDS[up]} 확정은 ${upC.version}입니다. 지금 확정본으로 다시 만든 버전을 확정해 주세요.` };
    }
    // 디자인 체계 3판: 디자인 확정 = 최종 인계 manifest를 만들 수 있을 때만(C5), 개발 확정 = D3 검사·D4 확인(C6). 예전 방식 버전은 --legacy
    //  make-together 3: 확정 관문(gate confirm — 기준 시안 지정과 같은 판정 함수 + C5) 통과가 먼저, 기준 지정 뒤 고친 버전도 여기서 전체 필수 조건을 다시 봄
    //  make-together 3 보완 F3: --legacy는 관문 이전 버전(gatePreVersion — 판별 기준은 그 함수 주석)에만, 관문 뒤 버전은 거부
    if (!cancel && a.legacy && (m.kind === 'stage_design' || m.kind === 'stage_dev') && !gatePreVersion(dir, m)) return { ok: false, note: `--legacy는 관문 이전 버전(make-together 3 도입 ${GATE_SINCE.slice(0, 10)} 전에 만든 버전)에만 씁니다 — ${id}은(는) 관문 이전 버전이 아니라 ${m.kind === 'stage_design' ? `확정 관문을 거칩니다(node PAXIS gate ${id} --for confirm)` : '개발 검사(D3)·확인(D4)을 거칩니다'}.` };
    // 디자인 두 번 확정(F3, 계약 C13): 제안이 있는 프로젝트의 최종 확정은 유효한 고객 컨펌 + 그 제안 버전에서 이어진 버전만(제안이 없으면 예전 그대로). 이미 확정된 같은 기록(dup)은 아래에서 그대로
    if (!cancel && !a.legacy && m.kind === 'stage_design' && !(last && last.status === 'confirmed' && last.sha256 === m.sha256 && currentConfirmed(dir, m.kind)?.version === id)) { const fl = finalLineageCheck(dir, m); if (!fl.ok) return { ok: false, note: fl.note }; }
    if (!cancel && !a.legacy && m.kind === 'stage_design') { const g = gateRun(dir, m, 'confirm', { write: true, by: who }); if (!g.verdict.ok) return { ok: false, gate: g, note: gateNote(g.verdict, 'confirm') }; const h = handoffEnsure(dir, m, { by: who }); if (!h.ok) return { ok: false, note: h.note }; }
    if (!cancel && !a.legacy && m.kind === 'stage_dev') { const d = devConfirmCheck(dir, m); if (!d.ok) return { ok: false, note: d.note }; }
    if (cancel && TM) {
      const adminAcc = TM.data.admin?.teamdesk ? String(TM.data.admin.teamdesk) : null; const adminGh = TM.data.admin?.github || '';
      const okAdmin = source === 'teamdesk' ? !!adminAcc && String(a.account) === adminAcc : normName(a.actorGithub || actorGithub() || '') === normName(adminGh);
      if (!okAdmin) return { ok: false, note: '확정 되돌리기는 관리자만 합니다.' };
    }
  }
  // 재검토 F3: 팀 설정이 있으면 “이미 확정”은 같은 요청 글의 기록일 때만 — 저장소에 먼저 들어간 다른(위조일 수 있는) 기록을 근거로 삼지 않음
  const sameReq = !TM || !a.request || last?.request === a.request;
  // 단계 버전은 “지금 기준”일 때만 이미 확정으로 봄 — 예전에 확정했던 버전을 다시 확정하면 새 기록을 남겨 다시 기준이 되게(개편 검토 F5)
  if (!cancel && last && last.status === 'confirmed' && last.sha256 === m.sha256 && sameReq && (!isStageKind(m.kind) || currentConfirmed(dir, m.kind)?.version === id)) return { ok: true, dup: true, note: `이미 확정된 판입니다(${last.by} · ${String(last.at).slice(0, 10)}).`, rec: last };
  if (cancel && (!last || last.status !== 'confirmed')) return { ok: false, note: `확정되지 않은 판이라 취소할 것이 없습니다: ${id}` };
  const rec = { id: `CF-${now().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex')}`, /* 여러 PC가 동시에 써도 겹치지 않는 번호 */ version: id, kind: m.kind, sha256: m.sha256, status: cancel ? 'cancelled' : 'confirmed', by: who, source, ...(a.account && a.account !== true ? { account: String(a.account) } : {}), ...(a.request && a.request !== true ? { request: String(a.request) } : {}), ...(a.reqAt ? { req_at: String(a.reqAt) } : {}), ...(a.actorGithub ? { actor_github: String(a.actorGithub) } : {}), ...(a.note && a.note !== true ? { note: String(a.note).slice(0, 300) } : {}), at: now() };
  writeYaml(path.join(dir, 'confirmations', `${rec.id}.yaml`), rec, '# 확정 기록 한 건 — paxis version confirm(팀데스크 확정 요청은 동기화가 계정으로 확인해 씀). 한 건 한 파일(여러 PC가 동시에 써도 합칠 때 충돌 없음), 지우지 않는다(취소도 새 기록).');
  if (!quiet) info(`✔ ${rec.id} ${id}(${VERSION_KINDS[m.kind]}) ${cancel ? '확정 취소' : '확정'} — ${who}${source === 'teamdesk' ? '(팀데스크 계정 확인)' : ''}`);
  // 2026-12-03 2차: 개발이 더한 장면(dev/scenes-added.yaml)은 그 개발 버전을 확정할 때 장면표에 합침(새 기준 묶음·새 인계). 합치지 못해도 확정은 그대로 — 안내만
  let fold = '';
  if (!cancel && m.kind === 'stage_dev') { const sa = devScenesAdded(dir, m); if (sa && sa.rows.length) {
    const r = spawnSync(process.execPath, [path.join(LIB, 'tools', 'paxis.mjs'), 'design', 'bundle', 'fold', '--dev', id, '--project', dir, ...(who ? ['--by', who] : [])], { encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const said = `${r.stdout || ''}\n${r.stderr || ''}`.split('\n').map((x) => x.trim()).filter((x) => /^[✔ℹ⚠✖]|합침|인계/.test(x)).pop() || '';
    fold = r.status === 0 ? ` · ${said.replace(/^[✔ℹ⚠]\s*/, '') || '더한 장면을 장면표에 합쳤습니다'}` : ` · 더한 장면을 장면표에 합치지 못했습니다(${(said || r.error?.message || '').slice(0, 160)}) — node PAXIS design bundle fold --dev ${id}`;
    if (!quiet) info(fold.slice(3)); } }
  return { ok: true, rec, note: `${VERSION_KINDS[m.kind]}(${id}) ${cancel ? '확정을 취소했습니다' : '확정했습니다'} — ${who}${fold}` };
}

// ── make-together 1A(2026-11-30): 내 PC 제출 — 지금 제출 조건(cmd/desk.mjs에서 옮김)·제작 프롬프트 검사·묶음 지문·계정 근거·운영자 동기화의 submit 처리.
//  명령(paxis submit)은 cmd/submit.mjs, 공유 선언은 여기(모듈 순환 금지 — 명령 모듈끼리 부르지 않음)
// 작업 PC 대기열(③) 절차 조건(계약 C3·최종안 7절 — queue cand·done): 두 폭 캡처·레퍼런스 세 갈래·lint 결과·자기 비평·자산·실행 조건이 버전 파일에 있어야 끝냄.
//  make-together 3: 내 PC 제출(①)은 제출 필수(SUBMIT_REQUIRED)만, 품질 판정은 기준 시안 지정·확정 때 관문(gateRun)이 ①·③ 모두 같은 함수로 본다 — 대기열 절차 조건은 「P.AXIS에 맡기면 S3-4 전체를 해 온다」는 약속이라 유지
export const DESIGN_SUBMIT = [['shots.yaml', '두 폭 캡처 정보(shots.yaml)'], ['refs.yaml', '레퍼런스 세 장(refs.yaml)'], ['lint.json', '결함 검사 결과(lint.json)'], ['critique.md', '자기 비평(critique.md)'], ['assets.yaml', '쓴 사진·글꼴의 출처·라이선스(assets.yaml)'], ['run.json', '실행 조건(run.json)']];
export function designSubmitCheck(dir, m) {
  const miss = DESIGN_SUBMIT.filter(([b]) => !designVersionFile(dir, m, b)).map(([, l]) => l);
  const rf = designVersionFile(dir, m, 'refs.yaml'); if (rf) { const refs = [].concat(readYaml(rf, []) || []); const have = new Set(refs.map((r) => r && r.branch)); const need = { same: '같은 카테고리', new: '전혀 새로운 카테고리', similar: '레이아웃·컨셉 비슷' }; for (const [k, l] of Object.entries(need)) if (!have.has(k)) miss.push(`레퍼런스 「${l}」`); }
  const sf = designVersionFile(dir, m, 'shots.yaml'); if (sf) { const shots = [].concat(readYaml(sf, []) || []); const ws = new Set(shots.map((x) => Number(x?.viewport?.w))); if (!ws.has(1440) || !ws.has(390)) miss.push('PC(1440)·휴대폰(390) 두 폭 캡처'); for (const x of shots) if (!x || !x.file || !designVersionFile(dir, m, path.basename(String(x.file)))) { miss.push(`캡처 파일 ${x && x.file}`); break; } }
  const lf = designVersionFile(dir, m, 'lint.json'); if (lf) { try { const L = JSON.parse(fs.readFileSync(lf, 'utf8')); if (!['pre', 'post'].includes(L.mode) || !Array.isArray(L.results)) miss.push('lint.json 형식(mode·results)'); } catch { miss.push('lint.json 읽기'); } }
  return miss;
}

export const SUBMIT_CODE_RE = /^PAXIS-SUBMIT:([A-Za-z0-9_\-.~:@+]{1,80}):(SUB-[A-Za-z0-9-]{1,60}):([0-9a-f]{64})(?::([a-z_]+-v\d{1,3}))?(?::([A-Za-z0-9_-]{1,64}~[A-Za-z0-9_-]{1,64}))?$/; // 끝의 선택 칸: 수정 작업 키(make-together 2 — 글의 revise_of)
export const PROMPT_KEYS = ['prompt', 'stage', 'based_on', 'intent', 'keep', 'text', 'look', 'references', 'cards']; // cards(2026-12-07): 이 버전을 만들 때 받은 보드 카드 묶음 [{ id, col_name, title, type, text, by }] — 프롬프트와 산출물을 함께 되짚는 기록
// make-together 5: 도구가 만든 제작 프롬프트 초안의 표시(첫 줄 주석) — 있으면 paxis submit이 받지 않음(만든 사람이 확인하고 지움)
export const PROMPT_DRAFT_MARK = '# paxis: 초안 — 만든 사람이 내용을 확인·고친 뒤 이 줄을 지우면 제출할 수 있습니다(이 줄이 있으면 paxis submit이 막음)';
export const PROMPT_DRAFT_RE = /^\s*#\s*paxis:\s*초안/m;
// 도구가 만드는 묶음 파일 — 작업 폴더에 있어도 가져오지 않고 다시 만든다
export const SUBMIT_TOOL_FILES = ['submission.yaml', 'files.yaml', 'check.json'];
// REV-build-5 F2: 화면이 아닌 HTML — design distinct 산출(시안 폴더 A·B·C 안의 HTML · 비교 자료 compare.html). 「내 작업」 작업 폴더(= 제출 묶음 뿌리)에 남아 묶음·버전에 들어가도
//  화면·lint·화면 원본 판정에서 뺀다(③ 대기열의 시안 3종은 카드로만 고르고 버전 화면이 아님 — 기존 버전을 깨지 않음). 자산 검사는 compare.html만 뺌(시안의 사진도 출처 기록 — 5단계 추천 2번)
export const isCompareHtml = (p) => /(^|\/)compare\.html?$/i.test(String(p || '').replace(/\\/g, '/'));
export const isScreenHtml = (p) => { const s = String(p || '').replace(/\\/g, '/'); return /\.html?$/i.test(s) && !isCompareHtml(s) && !/(^|\/)[ABC]\/(?:[^/]+\/)*[^/]+$/.test(s); };
// 화면 번호(sc)의 원본 HTML — 화면 HTML 중 확장자를 뺀 이름이 같은 것, 얕은 경로(묶음 뿌리) 먼저
export const screenHtmlFor = (files, sc, k = 'path') => [].concat(files || []).filter((f) => f && isScreenHtml(f[k]) && path.basename(String(f[k])).replace(/\.html?$/i, '') === String(sc)).sort((a, b) => String(a[k]).split('/').length - String(b[k]).split('/').length)[0] || null;

export const pluginVersion = () => { try { return JSON.parse(fs.readFileSync(path.join(LIB, '.claude-plugin', 'plugin.json'), 'utf8')).version || null; } catch { return null; } };
export const submissionsDir = (dir) => path.join(dir, 'submissions');
export const bundleHash = (files) => objHash(files.map((f) => [f.path, f.sha256]));

// 묶음 폴더의 파일(상대 경로·지문) — 숨김·심볼릭 링크·submission.yaml은 뺌. 폴더 밖으로 나가는 경로는 없음(readdir만)
export function bundleFiles(root, { skipTool = false } = {}) {
  const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const p = path.join(d, e.name); const st = fs.lstatSync(p); if (st.isSymbolicLink()) continue; if (st.isDirectory()) walk(p); else if (st.isFile()) out.push(p); } };
  walk(root);
  return out.map((p) => ({ path: path.relative(root, p).replace(/\\/g, '/'), abs: p })).filter((f) => f.path !== 'submission.yaml' && !(skipTool && SUBMIT_TOOL_FILES.includes(f.path))).sort((a, b) => a.path.localeCompare(b.path));
}

// 제출 필수(make-together 3 — 설계 7절 표): 두 폭 캡처·자산 출처(AI 생성 이미지 없음)·실행 조건만. 제작 프롬프트(prompt.yaml)·파일 목록(files.yaml)은 paxis submit이 따로 확인·작성.
//  참고 세 갈래·lint 통과·자기 비평·디자인파트장 산출물·distinct/borrow는 기준 시안 지정 때(gate base) — lint 실패도 제출은 됨(「검사 남음 n」)
export const SUBMIT_REQUIRED = [['shots.yaml', '두 폭 캡처 정보(shots.yaml)'], ['assets.yaml', '쓴 사진·글꼴의 출처·라이선스(assets.yaml)'], ['run.json', '실행 조건(run.json)']];
export function submitRequiredCheck(dir, m) {
  const miss = SUBMIT_REQUIRED.filter(([b]) => !designVersionFile(dir, m, b)).map(([, l]) => l);
  const sf = designVersionFile(dir, m, 'shots.yaml'); if (sf) { const shots = [].concat(readYaml(sf, []) || []); const ws = new Set(shots.map((x) => Number(x?.viewport?.w))); if (!ws.has(1440) || !ws.has(390)) miss.push('PC(1440)·휴대폰(390) 두 폭 캡처'); for (const x of shots) if (!x || !x.file || !designVersionFile(dir, m, path.basename(String(x.file)))) { miss.push(`캡처 파일 ${x && x.file}`); break; } }
  const af = designVersionFile(dir, m, 'assets.yaml'); if (af) { let list = null; try { list = readYaml(af, null); } catch { list = null; } const htmls = (m.files || []).filter((f) => /\.html?$/i.test(f.path) && !isCompareHtml(f.path)).map((f) => { try { return fs.readFileSync(m._root ? path.join(m._root, f.path) : path.join(versionsDir(dir), m.id, 'files', f.stored), 'utf8'); } catch { return ''; } }); for (const p of assetsProblems(list == null ? [] : list, htmls)) miss.push(`자산: ${p}`); }
  return miss;
}
// 제출 묶음(버전이 되기 전) 검사 — 제출 필수(submitRequiredCheck) + 화면 원본 HTML. paxis submit과 운영자 동기화의 submit 처리가 같이 씀
export function bundleSubmitCheck(root) {
  const files = bundleFiles(root).map((f) => ({ path: f.path })); const m = { id: '(제출 묶음)', files, _root: root };
  const miss = submitRequiredCheck(root, m);
  // 화면마다 원본 HTML(<화면>.html) — 인계 manifest(C5)가 화면 원본을 이 이름으로 찾는다
  const sf = files.find((f) => f.path === 'design/shots.yaml' || f.path.endsWith('/shots.yaml'));
  if (sf) { const shots = [].concat(readYaml(path.join(root, sf.path), []) || []).filter(Boolean); for (const sc of [...new Set(shots.map((x) => String(x.screen || '')))].filter(Boolean)) if (!screenHtmlFor(files, sc)) miss.push(`화면 원본 ${sc}.html`);
    // 화면 식별자 겹침(Codex REV-build-4 F7): 대소문자만 다른 화면 이름 · 같은 캡처 파일 두 번 — 캡처가 서로 덮여 잘못 이어짐
    const byLow = new Map(); for (const sc of [...new Set(shots.map((x) => String(x.screen || '')))].filter(Boolean)) { const k = sc.toLowerCase(); if (byLow.has(k)) miss.push(`화면 식별자가 겹칩니다(${byLow.get(k)}·${sc})`); else byLow.set(k, sc); }
    const sfs = shots.map((x) => String(x.file || '')).filter(Boolean); const dupF = sfs.find((f, i) => sfs.indexOf(f) !== i); if (dupF) miss.push(`화면 식별자가 겹칩니다(캡처 파일 ${dupF}가 두 번)`); }
  // 묶음 뿌리의 화면 HTML — 확장자를 뺀 이름이 대소문자 무시로 겹치면(SCR-01.html·scr-01.htm) 인계가 어느 파일을 쓸지 모름
  { const seen = new Map(); for (const f of files.filter((y) => !y.path.includes('/') && /\.html?$/i.test(y.path))) { const k = appScreenKey(f.path); if (seen.has(k)) miss.push(`화면 식별자가 겹칩니다(${seen.get(k)}·${f.path})`); else seen.set(k, f.path); } }
  return [...new Set(miss)];
}

// make-together 5(3단계 추천 2번): ③ 대기열 버전의 제작 프롬프트 — queue cand·done이 씀. 있으면 계약 C9 검사(틀리면 error — 끝내지 않음),
//  표시(prompt_required) 뒤 버전에 없으면 warn(막지 않음 — 진행 중인 대기열 작업을 멈추지 않고, 기준 시안 관문이 막음). 기준 묶음 작업은 대상 아님
export function queuePromptState(dir, q, m) {
  if (!q || !m || !String(q.job || '').startsWith('stage_design') || q.job === 'stage_design_base') return {};
  const f = (m.files || []).find((x) => x.path === 'prompt.yaml' || x.path.endsWith('/prompt.yaml'));
  if (!f) return m.prompt_required ? { warn: `${m.id}에 제작 프롬프트(prompt.yaml)가 없습니다 — 기준 시안 관문에서 막힙니다. node PAXIS prompt draft <작업 폴더> --queue ${q.id}로 쓰고 version cut --files에 함께 넣어 주세요(basic-production).` } : {};
  let py = null; try { py = readYaml(path.join(versionsDir(dir), m.id, 'files', f.stored), null); } catch { py = null; }
  const r = promptYamlCheck(dir, py, { atSync: true }); return r.errors.length ? { error: `제작 프롬프트(prompt.yaml) 검사 실패(${m.id}): ${r.errors.slice(0, 3).join(' / ')}` } : {};
}
// make-together 7(리허설 R3): 자리 문구 — 도구 초안이 찾지 못한 칸에 쓴 기본값(「(수정할 때 지킬 것 — … 적어 주세요)」)과 앱 시작 프롬프트 틀의 자리 글(「무엇을 노렸나 — 한 문장」·「누가 보나」·
//  「수정할 때 지킬 것」·「같은 결로 다시 만들 수 있게 정제한 지시문」). 그대로 버전에 들어가면 다음 사람이 이어 고칠 바탕이 없으므로 제출·관문 검사에서 막는다(초안 만들기만 사람이 채울 자리로 둠)
export const PROMPT_PLACEHOLDERS = ['무엇을 노렸나 — 한 문장', '누가 보나', '수정할 때 지킬 것', '같은 결로 다시 만들 수 있게 정제한 지시문'];
// REV-build-7r F9: 도구 초안의 기본값(paxis prompt draft가 비운 칸에 씀) — 괄호·따옴표·공백을 빼고 비교(괄호만 없앤 것도 자리 문구). 일반 「적어 주세요」 문장 전체는 막지 않음(목록 중심)
export const PROMPT_TOOL_DEFAULTS = ['(무엇을 노렸나 — 한 문장으로 적어 주세요)', '(수정할 때 지킬 것 — 강조색·글꼴·사진 비율처럼 구체적인 값·규칙으로 적어 주세요)', '(수정할 때 지킬 것 — 화면 번호·핵심 흐름처럼 구체적으로 적어 주세요)', '(정제된 지시문 — 직접 적어 주세요)'];
const phNorm = (s) => String(s ?? '').normalize('NFC').replace(/[\s"'`“”‘’()（）\[\]「」『』.。]/g, '').replace(/[—–-]+/g, '—');
const PH_NORMS = new Set([...PROMPT_PLACEHOLDERS, ...PROMPT_TOOL_DEFAULTS].map(phNorm));
export function isPromptPlaceholder(s) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim().replace(/^["']|["']$/g, ''); if (!t) return false;
  if (/^[(（][^)）]*(?:적어 주세요|직접 적어)[^)）]*[)）]$/.test(t)) return true;
  return PROMPT_PLACEHOLDERS.includes(t) || PH_NORMS.has(phNorm(t));
}
// 여러 줄 글(text): 줄마다 자리 문구인지(기본 문구 뒤에 다른 줄을 붙여도 잡음)
const hasPlaceholderLine = (s) => isPromptPlaceholder(s) || String(s ?? '').split(/\r?\n/).some((l) => isPromptPlaceholder(l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '')));
export function promptPlaceholders(py) {
  if (!py || typeof py !== 'object') return [];
  const it = py.intent && typeof py.intent === 'object' ? py.intent : {}; const out = [];
  if (hasPlaceholderLine(it.concept)) out.push('intent.concept'); if (hasPlaceholderLine(it.audience)) out.push('intent.audience');
  if ([].concat(it.avoid || []).some(hasPlaceholderLine)) out.push('intent.avoid');
  if ([].concat(py.keep || []).some(hasPlaceholderLine)) out.push('keep');
  if (hasPlaceholderLine(py.text)) out.push('text');
  return out;
}
// 제작 프롬프트(prompt.yaml) 검사 — 계약 C9. atSync:동기화 때(확정 기획이 그 사이 바뀌었어도 확정된 적이 있고 지문이 같으면 받음 — 버전은 「기준 바뀜」으로 보임)
//  draft: 도구가 초안을 쓸 때(paxis prompt draft — 초안 표시가 붙어 제출이 막히므로 자리 문구는 사람이 채울 자리로 둠)
export function promptYamlCheck(dir, py, { atSync = false, draft = false } = {}) {
  const E = []; const W = [];
  if (!py || typeof py !== 'object' || Array.isArray(py)) return { errors: ['prompt.yaml을 읽지 못했습니다(YAML 맵이어야 합니다).'], warnings: [] };
  const extra = Object.keys(py).filter((k) => !PROMPT_KEYS.includes(k)); if (extra.length) E.push(`정해진 칸이 아닙니다: ${extra.join(', ')}`);
  if (Number(py.prompt) !== 1) E.push('prompt(형식 번호)는 1이어야 합니다.');
  // make-together 6(설계 3절·10절): 기획·개발도 같은 틀 — stage와 based_on만 다르다(기획 = 출발점 없음·이전 기획 버전 from, 디자인 = 확정 기획, 개발 = 최종 인계 manifest)
  const kind = PROMPT_STAGES[py.stage] || null;
  if (!kind) E.push('stage는 plan·design·dev 중 하나여야 합니다.');
  const sameKind = kind || 'stage_design'; const kindKo = STAGE_KINDS[sameKind];
  const b = py.based_on && typeof py.based_on === 'object' ? py.based_on : {};
  if (py.stage === 'plan') { if (b.plan) E.push('기획 제출에는 based_on.plan(확정 기획)을 쓰지 않습니다 — 이전 기획 버전에서 고쳤으면 based_on.from에 그 버전을 적습니다.'); if (b.bundle || b.handoff) E.push('기획 제출의 based_on에는 bundle·handoff를 쓰지 않습니다.'); }
  else if (py.stage === 'dev') { if (b.plan || b.bundle) E.push('개발 제출의 출발점은 based_on.handoff(최종 인계 manifest)입니다 — plan·bundle은 쓰지 않습니다(인계가 담고 있음).'); E.push(...devHandoffCheck(dir, b.handoff, W)); }
  else if (!b.plan || !b.plan.version || !b.plan.sha256) E.push('based_on.plan(확정 기획 버전·지문)이 없습니다.');
  else { const pm = readVersion(dir, String(b.plan.version));
    if (!pm || pm.kind !== 'stage_plan') E.push(`based_on.plan ${b.plan.version}: 기획 버전을 찾지 못했습니다.`);
    else if (pm.sha256 !== String(b.plan.sha256)) E.push(`based_on.plan ${pm.id}: 지문이 실제 기획 버전과 다릅니다.`);
    else if (!readConfirmations(dir).some((c) => c.version === pm.id && c.status === 'confirmed')) E.push(`based_on.plan ${pm.id}: 확정된 적이 없는 기획입니다 — 확정 기획을 출발점으로 하세요.`);
    else { const cur = currentConfirmed(dir, 'stage_plan'); if (!cur || cur.version !== pm.id) (atSync ? W : E).push(`지금 확정 기획은 ${cur ? cur.version : '없음'}입니다(이 제출은 ${pm.id} 기준)${atSync ? ' — 버전은 「기준 바뀜」으로 보입니다.' : ' — 지금 확정 기획으로 다시 맞춰 주세요.'}`); } }
  if (b.bundle && py.stage === 'design') { const bb = b.bundle.id ? readBundle(dir, String(b.bundle.id)) : null; if (!bb || bb.status !== 'ready') E.push(`based_on.bundle ${b.bundle.id || '?'}: 준비된 기준 묶음이 아닙니다.`); else if (bb.sha256 !== String(b.bundle.sha256)) E.push(`based_on.bundle ${bb.id}: 지문이 다릅니다.`); }
  if (b.from) {
    if (b.from.submission) E.push('제출 상태의 결과를 이어 고치는 것은 다음 단계에서 엽니다 — 지금은 정식 버전이 된 결과만 수정 대상입니다(based_on.from에 버전).');
    else { const fm = VERSION_ID_RE.test(String(b.from.version || '')) ? readVersion(dir, String(b.from.version)) : null; if (!fm || fm.kind !== sameKind) E.push(`based_on.from ${b.from.version || '?'}: 같은 프로젝트의 ${kindKo} 버전이 아닙니다.`); else if (fm.sha256 !== String(b.from.sha256)) E.push(`based_on.from ${fm.id}: 지문이 다릅니다.`); }
  }
  // 합본(make-together 2, 설계 6절 6번): based_on.merge = 가져올 갈래 [{ version, sha256 }] — 주 계보(from)가 있어야 하고, 같은 프로젝트 디자인 버전·지문 일치, 4개까지
  if (b.merge != null) {
    const ms = Array.isArray(b.merge) ? b.merge : null;
    if (!ms || ms.length > 4) E.push('based_on.merge(합본에 가져올 갈래)는 4개 이하 목록이어야 합니다.');
    else if (ms.length && !(b.from && b.from.version)) E.push('합본은 주 계보(based_on.from)가 있어야 합니다.');
    else for (const x of ms) { const mm = x && VERSION_ID_RE.test(String(x.version || '')) ? readVersion(dir, String(x.version)) : null; if (!mm || mm.kind !== sameKind) E.push(`based_on.merge ${x && x.version || '?'}: 같은 프로젝트의 ${kindKo} 버전이 아닙니다.`); else if (mm.sha256 !== String(x.sha256)) E.push(`based_on.merge ${mm.id}: 지문이 다릅니다.`); else if (b.from && mm.id === b.from.version) E.push(`based_on.merge ${mm.id}: 주 계보와 같은 버전입니다.`); }
  }
  const it = py.intent && typeof py.intent === 'object' ? py.intent : {};
  const str = (x, n) => typeof x === 'string' && x.trim() && x.length <= n;
  if (!str(it.concept, 300)) E.push('intent.concept(무엇을 노렸나, 300자 이내)이 없습니다.');
  if (it.audience != null && !str(it.audience, 200)) E.push('intent.audience는 200자 이내 글이어야 합니다.');
  if (it.avoid != null && (!Array.isArray(it.avoid) || it.avoid.length > 10 || it.avoid.some((x) => !str(x, 300)))) E.push('intent.avoid는 글 목록(10개·각 300자 이내)이어야 합니다.');
  if (!Array.isArray(py.keep) || !py.keep.length || py.keep.length > 20 || py.keep.some((x) => !str(x, 300))) E.push('keep(수정할 때 지킬 것)은 1~20개, 각 300자 이내 글이어야 합니다.');
  if (!str(py.text, 8000)) E.push('text(정제된 지시문, 8000자 이내)가 없습니다.');
  if (py.references != null && !Array.isArray(py.references)) E.push('references는 목록이어야 합니다.');
  if (py.cards != null && (!Array.isArray(py.cards) || py.cards.length > 60 || py.cards.some((c) => !c || typeof c !== 'object' || !str(c.title, 80) || (c.text != null && typeof c.text !== 'string') || String(c.text || '').length > 4000))) E.push('cards(만들 때 받은 카드 묶음)는 60장 이하 목록이고, 카드마다 title(80자 이내)과 text(4000자 이내)여야 합니다.');
  if (!draft) { const ph = promptPlaceholders(py); if (ph.length) E.push(`자리 문구가 그대로 있습니다(${ph.join(', ')}) — 도구·틀이 비워 둔 자리를 실제 의도·지킬 것·지시문으로 채워 주세요.`); }
  const h = []; redactDeep(py, h); if (h.length) E.push(`비밀처럼 보이는 값이 있습니다(${[...new Set(h)].join('·')}) — 지우고 다시 내 주세요.`);
  const S = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.map(String) : []);
  const pc = promptCheck({ change: [...S(it.concept), ...S(it.avoid)], keep: S(py.keep), basis: S(it.audience), text: S(py.text) }); if (!pc.ok) E.push(`받지 않는 지시가 섞여 있습니다(${pc.bad.join(', ')}) — 결과물을 어떻게 만들지만 적어 주세요.`);
  const flat = JSON.stringify(py); const conf = CONFIDENTIAL_NAMES.filter((n) => flat.toLowerCase().includes(n.toLowerCase())); if (conf.length) E.push(`대외비 이름이 들어 있습니다(${conf.length}개) — 빼고 다시 내 주세요.`);
  // 고객 원문 인용: 40자 넘는 문장이 프로젝트 원문(sources/source.txt)에 그대로 있으면 막음 — 원문 대신 「무엇을 노렸나」로
  const srcF = path.join(dir, 'sources', 'source.txt');
  if (fs.existsSync(srcF)) { const norm = (s) => String(s).replace(/\s+/g, ' ').trim(); const src = norm(fs.readFileSync(srcF, 'utf8'));
    const pieces = [...S(py.text), ...S(py.keep), ...S(it.concept)].flatMap((t) => t.split(/[.!?。\n]+/)).map(norm).filter((t) => t.length >= 40);
    const hit = pieces.find((t) => src.includes(t)); if (hit) E.push(`고객 원문을 그대로 옮긴 문장이 있습니다 — 원문 대신 무엇을 노렸는지로 고쳐 주세요: “${hit.slice(0, 60)}…”`); }
  return { errors: E, warnings: W };
}

// ── make-together 6(2026-12-01, 설계 3절·10절·6-1절): 기획·개발로 넓히기 — 같은 틀(prompt.yaml)·같은 제출 함수(submitOne)·같은 계정 근거·한 번만 버전·보류.
//  단계마다 다른 것은 stage·based_on과 「제출 필수」(무엇이 디자인의 화면 HTML·캡처를 대신하나)뿐이다:
//  · 기획(stage: plan → stage_plan): 작업물 plan.json(팀데스크 「만들기」와 같은 형식 — 스토리보드 장면 scenes·화면설계서 화면 screens[].id). 화면 번호는 디자인·인계가 이 파일로 읽는다(planScreensOf)
//  · 개발(stage: dev → stage_dev): 미리보기 HTML(묶음 맨 위) + based_on.handoff = 최종 인계 manifest { id, sha256 } — 지금 인계(latestHandoff)이고 확정 관문 기록이 그대로(handoffChecksOk)여야 함.
//    검사(D3 dev/checks.json)·확인(D4)은 확정 관문(devConfirmCheck) 그대로 — 제출 때는 있으면 같은 인계 기준인지만 본다
export const PROMPT_STAGES = { plan: 'stage_plan', design: 'stage_design', dev: 'stage_dev' };
export const stageOfKind = (kind) => Object.keys(PROMPT_STAGES).find((k) => PROMPT_STAGES[k] === kind) || null;
// 앱 통로(②)는 디자인만 — 격리 변환(1440·390 캡처·design lint)이 디자인 화면용이라(구축 기록 6단계 추천안)
export const APP_STAGE_NOTE = '보류 — Claude 앱 통로는 디자인만 받습니다. 기획은 팀데스크 기획 단계 「만들기」나 내 PC 제출(paxis submit — prompt.yaml stage: plan), 개발은 내 PC 제출(stage: dev)로 내 주세요.';
// 개발 제출의 출발점(based_on.handoff) — 인계 manifest가 있고 지문이 같고, 지금 인계이며(바뀌었으면 보류), 확정 관문 기록이 그대로이고 확정된 디자인의 인계(handoffChecksOk)
export function devHandoffCheck(dir, hb, W = null) {
  if (!hb || typeof hb !== 'object' || !hb.id || !hb.sha256) return ['based_on.handoff(최종 인계 manifest id·지문)이 없습니다 — 개발은 디자인 확정 때 만든 인계를 출발점으로 합니다.'];
  const h = readHandoff(dir, String(hb.id)); if (!h) return [`based_on.handoff ${hb.id}: 인계 manifest를 찾지 못했습니다.`];
  if (String(h.sha256) !== String(hb.sha256)) return [`based_on.handoff ${h.id}: 지문이 실제 인계와 다릅니다.`];
  const lh = latestHandoff(dir); if (lh && lh.id !== h.id) return [`인계가 바뀌었습니다 — 이 개발본은 ${h.id} 기준이고 지금 디자인 인계는 ${lh.id}입니다(지금 인계로 다시 맞춰 주세요).`];
  const hc = handoffChecksOk(dir, h); if (!hc.ok) return [hc.note]; if (hc.warn && Array.isArray(W)) W.push(`디자인 인계 ${h.id} 서명 — ${hc.warn}`);
  return [];
}
// 버전의 기획 작업물 파일 — 팀데스크·작업 PC 버전은 JSON 한 개, 내 PC 제출 버전은 묶음 맨 위의 plan.json(현황 내용·시작 키트·디자인 인계의 화면 목록이 모두 이것을 씀)
//  REV-build-6 F4: 제출 버전은 자기 제출 번호의 submissions/<번호>/plan.json만 · 작업 PC 버전이 파일 여럿이면 JSON이 하나일 때 그것, 여럿이면 이름이 plan.json인 것 하나(아니면 정하지 않음)
export function planContentEntry(m) {
  const fl = (m && m.files) || []; if (fl.length === 1 && /\.json$/i.test(fl[0].path)) return fl[0];
  if (m && m.submission) { const sid = m.submission.id; return fl.find((f) => (sid ? f.path === `submissions/${sid}/plan.json` : /^submissions\/[^/]+\/plan\.json$/.test(f.path))) || null; }
  const js = fl.filter((f) => /\.json$/i.test(f.path)); if (js.length === 1) return js[0];
  const pj = js.filter((f) => path.posix.basename(f.path) === 'plan.json'); return pj.length === 1 ? pj[0] : null;
}
export const PLAN_JSON_MAX = 120 * 1024; // 현황에 싣는 한도(deskWork contentOf)와 같게 — 넘으면 팀데스크가 내용을 못 보임
// ── 기획 보강 A1(2026-12-07 검토안 2차 — docs/paxis-plan-flow-and-diagram-review.md 2절): 사용자 장면 흐름을 화면 번호·분기·실패·복귀에 잇는다.
//  scenes[].flow 항목 = 글(옛 형식 — 그대로 통과) 또는 { step, screen, action, to, kind: normal|branch|error|return, when, note }. scenes[].entry(글·목록)·success(글)는 선택.
//  필수로 만들지 않는다 — 구조화된 항목이 있을 때 그 항목의 screen·to만 화면 목록과 대조. 디자인 장면표(scenes.yaml, 모션 장면)와는 다른 데이터(화면 문구 「사용자 흐름」).
//  만드는 길 셋이 같은 규칙: 내 PC 제출(planBundleCheck) · 팀데스크에서 만든 버전의 동기화(desk.mjs made-version) · 팀데스크 만들기·고치기·합본 저장 직전(teamdesk.html planContentProblems — 같은 규칙을 화면에 옮김)
export const FLOW_KINDS = ['normal', 'branch', 'error', 'return'];
const FLOW_KIND_LABEL = { branch: '분기', error: '오류', return: '복귀' };
const SCREEN_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
export function planContentCheck(c, { label = '' } = {}) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return [`${label || '기획 작업물'}은 { summary, scenes, screens, … } 맵이어야 합니다`];
  const miss = []; const ids = new Map();
  for (const [i, x] of (Array.isArray(c.screens) ? c.screens : []).entries()) {
    const id = x && typeof x === 'object' ? String(x.id || '') : '';
    if (!SCREEN_ID_RE.test(id)) { miss.push(`${label}화면 ${i + 1}번의 id(화면 번호 — 예: SCR-01)가 없거나 형식이 맞지 않습니다`); continue; }
    const k = id.toLowerCase(); if (ids.has(k)) miss.push(`화면 번호가 겹칩니다(${ids.get(k)}·${id})`); else ids.set(k, id);
  }
  const has = (v) => ids.has(String(v).trim().toLowerCase());
  // 2026-12-07 기획 카드(화면별 정보·행동): 상위 화면 parent는 목록에 있는 다른 화면 — IA가 그대로 읽음
  for (const x of Array.isArray(c.screens) ? c.screens : []) if (x && typeof x === 'object' && x.parent !== undefined && x.parent !== null && x.parent !== '' && (!has(x.parent) || String(x.parent).trim().toLowerCase() === String(x.id || '').toLowerCase())) miss.push(`${label}화면 ${String(x.id || '?').slice(0, 40)}의 parent(상위 화면 ${String(x.parent).slice(0, 40)})가 화면 목록에 있는 다른 화면이 아닙니다`);
  for (const s of Array.isArray(c.scenes) ? c.scenes : []) {
    if (!s || typeof s !== 'object') continue;
    const nm = `장면 ${s.no ?? '?'}${s.title ? `(${String(s.title).slice(0, 30)})` : ''}`;
    if (s.entry !== undefined && s.entry !== null && typeof s.entry !== 'string' && !(Array.isArray(s.entry) && s.entry.every((e) => typeof e === 'string'))) miss.push(`${nm}의 entry(진입점)는 글이나 글 목록이어야 합니다`);
    if (s.success !== undefined && s.success !== null && typeof s.success !== 'string') miss.push(`${nm}의 success(성공 상태)는 글이어야 합니다`);
    if (s.flow === undefined || s.flow === null) continue;
    if (!Array.isArray(s.flow)) { miss.push(`${nm}의 flow(흐름)는 목록이어야 합니다`); continue; }
    for (const [j, f] of s.flow.entries()) {
      if (typeof f === 'string') continue;
      if (!f || typeof f !== 'object' || Array.isArray(f)) { miss.push(`${nm} 흐름 ${j + 1}번은 글이나 { step, screen, to, kind } 맵이어야 합니다`); continue; }
      if (f.kind !== undefined && f.kind !== null && !FLOW_KINDS.includes(f.kind)) miss.push(`${nm} 흐름 ${j + 1}번의 kind(${f.kind})는 ${FLOW_KINDS.join('·')} 중 하나여야 합니다`);
      for (const k of ['screen', 'to']) if (f[k] !== undefined && f[k] !== null && f[k] !== '' && !has(f[k])) miss.push(`${nm} 흐름 ${j + 1}번의 ${k === 'screen' ? '화면' : '이동처'} ${String(f[k]).slice(0, 40)}이(가) 화면 목록에 없습니다`);
    }
  }
  return miss;
}
// 장면이 가리키는 화면 번호(장면 screen + 구조화 흐름의 screen·to) — 팀데스크 합본이 빠진 화면을 찾을 때와 같은 규칙
export function sceneScreenRefs(s) {
  const out = new Set(); if (!s || typeof s !== 'object') return [];
  if (s.screen) out.add(String(s.screen).trim());
  for (const f of Array.isArray(s.flow) ? s.flow : []) if (f && typeof f === 'object') for (const k of ['screen', 'to']) if (f[k]) out.add(String(f[k]).trim());
  return [...out].filter(Boolean);
}
// 디자인 시작 자료용 흐름 요약(F3) — 진입·성공·주 경로·분기/오류/복귀를 줄마다 짧게. 구조화 흐름이 없으면 빈 목록(옛 장면은 지금과 같게 보임)
export function scenePathLines(s, max = 6) {
  if (!s || typeof s !== 'object') return [];
  const cut = (v, n = 100) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n); const L = [];
  const entry = Array.isArray(s.entry) ? s.entry.filter((e) => typeof e === 'string' && e.trim()) : typeof s.entry === 'string' && s.entry.trim() ? [s.entry] : [];
  if (entry.length) L.push(cut(`진입: ${entry.join(', ')}`));
  const fl = (Array.isArray(s.flow) ? s.flow : []).filter((f) => f && typeof f === 'object' && !Array.isArray(f));
  const main = []; for (const f of fl.filter((x) => !x.kind || x.kind === 'normal')) { for (const k of ['screen', 'to']) if (f[k] && main[main.length - 1] !== String(f[k])) main.push(String(f[k])); }
  if (main.length > 1) L.push(cut(`경로: ${main.join(' → ')}`));
  for (const f of fl.filter((x) => FLOW_KIND_LABEL[x.kind])) L.push(cut(`${FLOW_KIND_LABEL[f.kind]}: ${f.step || f.action || ''}${f.when ? ` (${f.when})` : ''}${f.screen || f.to ? ` ${f.screen || ''}→${f.to || ''}` : ''}${f.note ? ` — ${f.note}` : ''}`));
  if (typeof s.success === 'string' && s.success.trim()) L.push(cut(`성공: ${s.success}`));
  return L.slice(0, max);
}
export function planBundleCheck(root) {
  const f = path.join(root, 'plan.json');
  if (!fs.existsSync(f)) return ['작업물 plan.json이 없습니다(스토리보드 장면 scenes·화면설계서 화면 screens — 팀데스크 기획 「만들기」와 같은 형식)'];
  let c; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return ['plan.json을 읽지 못했습니다(JSON 형식)']; }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return ['plan.json은 { summary, scenes, screens, … } 맵이어야 합니다'];
  const miss = [];
  if (!Array.isArray(c.scenes)) miss.push('plan.json의 scenes(스토리보드 장면 목록)가 없습니다');
  const sc = Array.isArray(c.screens) ? c.screens : null;
  if (!sc || !sc.length) miss.push('plan.json의 screens(화면설계서 화면 — 1개 이상)가 없습니다');
  miss.push(...planContentCheck(c, { label: 'plan.json ' }));
  if (fs.statSync(f).size > PLAN_JSON_MAX) miss.push('plan.json이 120KB를 넘습니다 — 팀데스크에 내용을 싣지 못합니다(긴 설명은 따로 문서로)');
  return miss;
}
export function devBundleCheck(dir, root, hb) {
  const files = bundleFiles(root).map((f) => f.path); const miss = [];
  const tops = files.filter((p) => !p.includes('/') && /\.html?$/i.test(p));
  if (!tops.length) miss.push('미리보기 HTML이 없습니다(작업 폴더 맨 위의 화면 HTML — 예: index.html·SCR-01.html)');
  { const seen = new Map(); for (const p of tops) { const k = appScreenKey(p); if (seen.has(k)) miss.push(`화면 식별자가 겹칩니다(${seen.get(k)}·${p})`); else seen.set(k, p); } }
  // REV-build-6 F1: 검사 결과는 묶음 뿌리의 dev/checks.json 하나만 — 다른 곳의 checks.json은 확정 관문(devChecksEntry)이 거부하므로 제출 때 미리 막는다
  { const other = files.filter((p) => p !== 'dev/checks.json' && path.posix.basename(p) === 'checks.json'); if (other.length) miss.push(`검사 결과 파일은 묶음 뿌리의 dev/checks.json 하나만 둡니다(다른 곳: ${other.slice(0, 4).join(', ')})`); }
  if (files.includes('dev/checks.json')) { const C = readJsonQ(path.join(root, 'dev', 'checks.json'));
    if (!C || typeof C !== 'object') miss.push('개발 검사 결과(dev/checks.json)를 읽지 못했습니다');
    else if (!C.manifest || !hb || C.manifest.id !== hb.id || C.manifest.sha256 !== hb.sha256) miss.push(`개발 검사 결과(dev/checks.json)가 다른 인계 기준입니다(${(C.manifest && C.manifest.id) || '없음'} — 제출 출발점 ${(hb && hb.id) || '없음'}) — 지금 인계로 다시 검사해 주세요`); }
  // make-together 7(리허설 R7): 자산 출처 — 디자인과 같은 규칙(assetsProblems: 출처·라이선스·AI 생성 없음·화면이 쓰는 로컬 사진은 모두 기록·외부 주소 사진 없음).
  //  인계한 확정 디자인 버전의 assets.yaml에 있는 사진은 인계 기록으로 인정(새로 적지 않아도 됨) — 새로 넣은 사진만 이 묶음의 assets.yaml(어느 폴더든 assets.yaml)에
  { const htmls = files.filter((p) => /\.html?$/i.test(p)).map((p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } });
    const own = []; for (const p of files.filter((x) => path.posix.basename(x) === 'assets.yaml')) { let l = null; try { l = readYaml(path.join(root, p), null); } catch { l = null; } if (!Array.isArray(l)) { miss.push(`자산: ${p}는 목록이어야 합니다`); continue; } own.push(...l); }
    //  REV-build-7r F2: 이름은 인계 자산을 찾는 데만 — 제출 파일의 지문이 인계 버전의 같은 이름 파일 지문과 같을 때만 인계 기록으로 인정(이름만 바꾼 새 사진은 출처 필요)
    const inherited = new Map(); const h = hb && hb.id ? readHandoff(dir, String(hb.id)) : null; const dm = h ? readVersion(dir, h.design_version) : null;
    if (dm) { const af = designVersionFile(dir, dm, 'assets.yaml'); let l = null; try { l = af ? readYaml(af, null) : null; } catch { l = null; }
      for (const x of [].concat(l || [])) if (x && x.file) { const b = path.basename(String(x.file)); const shas = new Set((dm.files || []).filter((f) => f && path.posix.basename(String(f.path)) === b && f.sha256).map((f) => String(f.sha256))); if (shas.size) inherited.set(b, shas); } }
    const sameAsHandoff = (b) => { const shas = inherited.get(b); if (!shas) return false; const mine = files.filter((p) => path.posix.basename(p) === b); return mine.length > 0 && mine.every((p) => shas.has(String(fileHash(path.join(root, p))))); };
    for (const p of assetsProblems(own, htmls)) { const mm = /^출처 기록이 없는 사진\((.+?)\)/.exec(p); if (mm && sameAsHandoff(mm[1])) continue; miss.push(`자산: ${mm ? `${p}(${inherited.has(mm[1]) ? `인계한 디자인 ${dm.id}의 같은 이름 파일과 내용이 다름 — 새 사진이면 출처를 적어 주세요` : `인계한 디자인 ${dm ? dm.id : '버전'}의 기록에도 없음`})` : p}`); } }
  return miss;
}
// 옛 캡처(리허설 R6 — cmd/submit.mjs에서 옮김, REV-build-7r F4: paxis submit과 운영자 동기화 submitOne이 같이 씀): ㉠ shots.yaml에 찍을 때 화면 지문(html_sha256 — paxis capture가 design/shots에 찍으면 씀)이 있으면 지금 <화면>.html과 대조
//  ㉡ (html_sha256이 없는 캡처만 — REV-build-7r F5) 이어 고친 제출(based_on.from = 원래 디자인 버전)이면 원래 버전과 같은 캡처 파일(이름·지문)인데 화면 HTML은 바뀐 것 — 관문 shots 판정(앞 버전 캡처 그대로)과 같은 기준
export function shotsStale(dir, src, py) {
  const out = []; let shots = []; try { shots = [].concat(readYaml(path.join(src, 'design', 'shots.yaml'), []) || []).filter((x) => x && typeof x === 'object'); } catch { shots = []; }
  const htmlOf = (sc) => { for (const e of ['html', 'htm']) { const f = path.join(src, `${sc}.${e}`); if (fs.existsSync(f)) return f; } return null; };
  for (const x of shots) if (x.html_sha256) { const f = htmlOf(String(x.screen || '')); if (f && fileHash(f) !== String(x.html_sha256)) out.push(`${x.shot || x.file}(찍은 뒤 ${path.basename(f)}이 바뀜)`); }
  const fv = py && py.based_on && py.based_on.from && py.based_on.from.version; const fm = fv ? readVersion(dir, String(fv)) : null;
  if (fm && fm.kind === 'stage_design') for (const x of shots) {
    if (x.html_sha256) continue; // REV-build-7r F5: 지금 촬영 근거(html_sha256)가 있으면 그것만으로 판정(㉠) — PNG가 앞 버전과 같아도 받음(픽셀이 안 바뀌는 수정)
    if (!x.file) continue; const cf = path.join(src, String(x.file)); if (!insideDir(src, cf) || !fs.existsSync(cf)) continue; const h = fileHash(cf);
    if (!(fm.files || []).some((r) => path.posix.basename(r.path) === path.posix.basename(String(x.file)) && r.sha256 === h)) continue;
    const f = htmlOf(String(x.screen || '')); const hr = screenHtmlFor(fm.files, String(x.screen || '')); if (f && hr && hr.sha256 !== fileHash(f)) out.push(`${x.shot || x.file}(${fm.id}의 캡처 그대로 — ${path.basename(f)}은 바뀜)`);
  }
  return [...new Set(out)];
}

// 단계별 제출 필수 — paxis submit과 운영자 동기화(submitOne)가 같이 씀(디자인은 1A~3단계 그대로 bundleSubmitCheck)
export function stageBundleCheck(dir, root, kind, py) {
  if (kind === 'stage_plan') return planBundleCheck(root);
  if (kind === 'stage_dev') return devBundleCheck(dir, root, py && py.based_on && py.based_on.handoff);
  return bundleSubmitCheck(root);
}
// 묶음의 화면 목록(files.yaml screens) — 기획은 plan.json 화면, 개발은 맨 위 HTML, 디자인은 캡처 정보(submit.mjs)
export function stageScreens(root, kind) {
  if (kind === 'stage_plan') { const c = readJsonQ(path.join(root, 'plan.json')) || {}; return [].concat(c.screens || []).filter((x) => x && x.id).slice(0, 60).map((x) => ({ screen: String(x.id), source: 'plan.json' })); }
  if (kind === 'stage_dev') return bundleFiles(root).filter((f) => !f.path.includes('/') && /\.html?$/i.test(f.path)).map((f) => ({ screen: f.path.replace(/\.html?$/i, ''), source: f.path }));
  return [];
}

// 6-1절 과정 발표·보고서 연결: 단계 버전의 제작 프롬프트(prompt.yaml — 의도·지킬 것·지시문)·반영 보고(applied)·만든 사람·통로를 단계마다 한 줄로(처음 → 확정).
//  /pt --audience process(lineage.yaml make)·/report(make_prompts)가 같이 씀. client: 고객용 정제 — 이름·계정·지시문 원문·의견 키·반영 메모 없이(의도·지킬 것·반영 수만)
export const CHANNEL_KO = { pc: '내 PC', app: 'Claude 앱', teamdesk: '팀데스크', queue: 'P.AXIS에 맡기기', local: '작업 PC' };
export function versionChannel(m) { if (m.submission) return m.submission.channel === 'app' ? 'app' : 'pc'; if (m.origin && m.origin.post) return 'teamdesk'; if (m.candidate || (m.run && m.run.where === 'queue')) return 'queue'; return 'local'; }
// 고객용 정제(REV-build-6 F3) — 고객용 과정 발표·보고서에 나가는 문장(의도·지킬 것·갈래 이름·실행 기록 대체 경로) 전체를 같은 함수로 본다.
//  팀원 이름·계정(팀 명단 people의 name·github·teamdesk, 버전을 만든 사람·제출자·확정한 사람), 의견 키(u_…~…·s:·m:·o:), 제출 번호(SUB-…),
//  메일 주소·@계정, 대외비 이름(CONFIDENTIAL_NAMES)이 들어 있으면 그 문장은 고객용에서 뺀다(가림 대신 빼기 — 일부만 가리면 앞뒤 문맥으로 누구인지 드러남).
export const CLIENT_HIDDEN = '(내부 정보가 있어 고객용에서 뺌)';
//  (「40~60대」·CSS @media처럼 일반 문장에도 나오는 물결표·@ 낱말은 보지 않음 — 계정은 팀 명단으로 잡는다)
export const INTERNAL_REF_RES = [/(?<![A-Za-z0-9_])u_[A-Za-z0-9_-]{2,}/, /(?<![A-Za-z0-9])[smo]:[A-Za-z0-9][A-Za-z0-9_~-]{2,}/, /\bSUB-[A-Za-z0-9-]{4,}/i, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/];
export function internalNamesOf(dir) {
  const out = new Set(); const add = (x) => { const s0 = String(x ?? '').trim(); if (s0.length >= 2 && s0.length <= 80) out.add(s0); };
  let T = null; try { T = readTeam(dir); } catch { T = null; }
  for (const p of (T && T.data && T.data.people) || []) if (p && typeof p === 'object') { add(p.name); add(p.github); add(p.teamdesk); add(p.account); }
  for (const m of listVersions(dir)) { add(m.by); if (m.submission) { add(m.submission.name); add(m.submission.account); add(m.submission.github); add(m.submission.registered_by); } }
  try { for (const c of readConfirmations(dir)) { add(c.by); add(c.actor_github); } } catch { /* 확정 기록 없음 */ }
  return [...out];
}
export function clientScrubber(names = [], confidential = CONFIDENTIAL_NAMES) {
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const res = [...INTERNAL_REF_RES, ...[...names, ...confidential].filter(Boolean).map((n) => (/^[\x20-\x7e]+$/.test(n) ? new RegExp(`(?<![A-Za-z0-9_])${esc(n)}(?![A-Za-z0-9_])`, 'i') : new RegExp(esc(n), 'i')))];
  const hit = (t) => res.some((re) => re.test(String(t ?? '')));
  return { hit, text: (t) => (hit(t) ? null : t) };
}
// make-together 7(리허설 R12): 고객용 문장의 내부 용어 — 도구 초안 문구(「디자인 인계 H-001(stage_design-v7)의 확정 시안」·「tokens.css 변수」·「data-part 이름」·「D3 검사」)를
//  고객이 읽는 말로 바꾸고, 그래도 남는 내부 번호·파일 이름(버전·인계·묶음·관문 기록 번호, 파일 이름, data- 속성, D1~D9)이 있는 문장은 뺀다(이름·계정 정제와 같은 「빼기」)
// REV-build-7r F8: 파일 이름은 유니코드 글자도(제작지시서.md·시안.html — 한글 이름도 영문 이름과 같은 규칙, 뒤에 붙은 조사는 경계)
export const CLIENT_TERM_RE = /\b(?:stage_)?(?:plan|design|dev|brief)-v\d+\b|\b(?:H|B|GC|CF|SUB)-[A-Za-z0-9-]{2,}\b|[\p{L}\p{N}_./-]+\.(?:css|js|mjs|json|ya?ml|md|html?)\b|\bdata-[a-z][\w-]*|\bD[1-9]\b|--[a-z][\w-]+/iu;
export function clientTerms(s0) {
  let s = String(s0 ?? '');
  s = s.replace(/(확정 기획|기획|디자인|개발|디자인 인계|인계|기준 묶음|묶음)\s*(?:\(?\s*(?:stage_\w+-v\d+|[HB]-\d{3,})\s*\)?\s*)+(?:\((?:디자인\s*)?stage_\w+-v\d+\))?/g, '$1')
    .replace(/\s*\((?:디자인\s*)?stage_\w+-v\d+\)/g, '').replace(/tokens(?:-dark)?\.(?:css|json|ya?ml)\s*변수/gi, '디자인 토큰 변수').replace(/tokens(?:-dark)?\.(?:css|json|ya?ml)/gi, '디자인 토큰')
    .replace(/data-part\s*(?:이름|속성)?/g, '부품 이름').replace(/data-component\s*(?:이름|속성)?/g, '컴포넌트 이름').replace(/\bD3\s*검사(?:\s*\(dev\/checks\.json\))?/g, '구현 검사').replace(/\bD4\s*(?:확인)?/g, '구현 확인')
    .replace(/부품 이름 이름/g, '부품 이름').replace(/\s{2,}/g, ' ').replace(/\s+([,.)·])/g, '$1').trim();
  return CLIENT_TERM_RE.test(s) ? null : s;
}
export function makeTrail(dir, { client = false, confidential = CONFIDENTIAL_NAMES } = {}) {
  const vs = listVersions(dir).filter((m) => isStageKind(m.kind)); const byId = new Map(vs.map((m) => [m.id, m]));
  const SC = client ? clientScrubber(internalNamesOf(dir), confidential) : null;
  // 고객용이면 비밀 격리 뒤 같은 정제(SC) — 걸리면 그 문장을 뺌(null), 그다음 내부 용어(clientTerms — 바꾸거나 뺌). 내부용은 비밀 격리만
  const clean = (t, n) => { const h = []; const s = String(redactDeep(String(t ?? ''), h)).replace(/\s+/g, ' ').trim().slice(0, n); if (!SC) return s; if (SC.hit(s)) return null; return clientTerms(s); };
  const cleanConcept = (t, n) => { const s = clean(t, n); return s === null ? CLIENT_HIDDEN : s; };
  const stages = [];
  for (const kind of STAGE_ORDER) {
    const ks = vs.filter((m) => m.kind === kind).sort((a, b) => a.n - b.n); if (!ks.length) continue;
    const cur = currentConfirmed(dir, kind); const end = (cur && byId.get(cur.version)) || ks[ks.length - 1];
    const line = new Set(); { let c = end; while (c && !line.has(c.id)) { line.add(c.id); c = c.based_on ? byId.get(c.based_on) : null; } }
    const steps = ks.map((m) => {
      const pp = versionPromptOf(dir, m); const own = pp && pp.source === 'prompt' ? pp.py : null; const run = m.run && m.run.prompt ? m.run.prompt : null;
      // make-together 7 나.18(담당자 2026-12-01): 고객용은 「의도만 보임」 — 지킨 기준(keep)은 깨끗한 문장이어도 싣지 않음(내부용은 그대로)
      const keepOf = (xs) => (client ? {} : { keep: [].concat(xs || []).map((k) => clean(k, 300)).filter(Boolean).slice(0, 20) });
      const prompt = own ? { source: 'prompt', concept: cleanConcept(own.intent && own.intent.concept, 300), ...keepOf(own.keep), ...(client ? {} : { audience: own.intent && own.intent.audience ? clean(own.intent.audience, 200) : null, text: clean(own.text, 1500) }) }
        : run && [].concat(run.change || run.target || []).length ? { source: 'run', concept: cleanConcept([].concat(run.change || [])[0] || [].concat(run.target)[0], 300), ...keepOf(run.keep), ...(client || !run.text ? {} : { text: clean(run.text, 1500) }) } : null; // 개발 버전: change 없이 target·text(12-04)
      const ap = [].concat(m.applied || []).filter((x) => x && x.feedback);
      const cnt = { applied: ap.filter((x) => x.status === 'applied').length, kept: ap.filter((x) => x.status === 'kept').length, declined: ap.filter((x) => x.status === 'declined').length };
      return { version: m.id, line: m.line ? (client ? clean(m.line, 40) : m.line) : null, based_on: m.based_on || null, in_line: line.has(m.id), confirmed: !!(cur && cur.version === m.id), channel: versionChannel(m), channel_ko: CHANNEL_KO[versionChannel(m)],
        ...(client ? {} : { by: (m.submission && m.submission.name) || m.by || null, account: (m.submission && m.submission.account) || null }), at: m.created_at || null, prompt,
        applied_count: cnt, ...(client ? {} : { applied: ap.map((x) => ({ feedback: x.feedback, status: x.status, note: x.note ? clean(x.note, 200) : null })) }) };
    });
    const withP = steps.filter((s) => s.prompt && s.in_line); const first = withP[0] || null; const last = withP[withP.length - 1] || null;
    const kf = new Set(first ? first.prompt.keep || [] : []); const kl = new Set(last ? last.prompt.keep || [] : []);
    // 디자인 두 번 확정(계약 C13): 제안 확정(1차·2차…)과 그 고객 컨펌 이력 — 고객용은 차수·결과·화면 수만(이름·메모·번호 없음)
    const proposals = kind === 'stage_design' ? listProposals(dir).map((p) => { const c = readClientRec(dir, p.id); const n = seqOf(p.id); return { n, label: `${n}차 제안`, version: client ? null : p.version, screens: client ? (p.screens || []).length : (p.screens || []), at: p.at || null, ...(client ? {} : { id: p.id, by: p.by || null }), client: c ? { result: c.result, result_ko: CLIENT_RESULT_KO[c.result] || c.result, at: c.at || null, ...(client ? {} : { by: c.by || null, screens: c.screens || [], note: c.note ? clean(c.note, 200) : null, ...(c.review ? { review: c.review.round } : {}) }) } : null }; }) : [];
    stages.push({ stage: kind, label: STAGE_KINDS[kind], confirmed: cur ? cur.version : null, end: end.id, steps, ...(proposals.length ? { proposals } : {}),
      first: first ? { version: first.version, concept: first.prompt.concept, ...(client ? {} : { keep: first.prompt.keep }) } : null, last: last ? { version: last.version, concept: last.prompt.concept, ...(client ? {} : { keep: last.prompt.keep }) } : null,
      keep_added: [...kl].filter((k) => !kf.has(k)), keep_removed: [...kf].filter((k) => !kl.has(k)),
      applied_total: steps.filter((s) => s.in_line).reduce((n, s) => n + s.applied_count.applied, 0), opinions_total: steps.filter((s) => s.in_line).reduce((n, s) => n + s.applied_count.applied + s.applied_count.kept + s.applied_count.declined, 0) });
  }
  // 고객용 최종 확인(F3): 나가는 데이터의 모든 글에 같은 정제를 다시 대어, 남은 것이 있으면 만들지 않음(빠진 칸이 생겨도 새지는 않게)
  if (SC) { const left = []; const walk = (v) => { if (typeof v === 'string') { if (SC.hit(v)) left.push(v.slice(0, 40)); } else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(stages);
    if (left.length) throw new Error(`고객용 제작 흐름에 내부 정보가 남았습니다(${left.length}곳) — 만들지 않습니다.`); }
  return { stages };
}

// 6-1절 시스템 업그레이드 알림: 담당자 PC 플러그인 버전·팀 기준(team.yaml plugin_version)·팀원이 제출 묶음으로 보고한 버전(submission.yaml plugin_version, 계정별 가장 높은 것).
//  팀데스크 홈이 모든 프로젝트의 이 값을 모아 「P.AXIS 새 버전 — 업데이트하세요」를 보인다(5단계의 submit 경고·동기화 결과 꼬리와 같은 비교 함수 pluginBehind)
export function pluginReport(dir) {
  let TM = null; try { TM = readTeam(dir); } catch { TM = null; }
  const desk = pluginVersion(); const team = TM && TM.data && TM.data.plugin_version ? String(TM.data.plugin_version) : null;
  const latest = [desk, team].filter(Boolean).reduce((m0, v) => (!m0 || pluginBehind(m0, v) ? v : m0), null);
  const reported = {}; const root = submissionsDir(dir);
  if (fs.existsSync(root)) for (const x of fs.readdirSync(root).filter((y) => SUB_ID_RE.test(y))) { let s = null; try { s = readYaml(path.join(root, x, 'submission.yaml'), null); } catch { s = null; } const acc = s && s.by && s.by.teamdesk; if (!acc || !s.plugin_version || s.channel === 'app') continue; if (!reported[acc] || pluginBehind(reported[acc], s.plugin_version)) reported[acc] = String(s.plugin_version); }
  return { desk, team, latest, reported };
}

// 제출 파일 이름 규칙(Codex F6) — 쉼표·공백·한글은 받는다(파일 목록은 배열로 넘김). 제어 문자, Windows에서 못 쓰는 문자(< > : " | ? * \),
//  끝이 공백·점인 이름, Windows 예약 이름(CON·NUL 등)은 팀원 PC마다 다르게 깨지므로 받지 않는다. 문제가 없으면 null
export function submitNameProblem(p) {
  for (const seg of String(p).split('/')) {
    if (!seg) return '빈 경로 조각';
    if (/[\u0000-\u001f\u007f]/.test(seg)) return '제어 문자';
    if (/[<>:"|?*\\]/.test(seg)) return 'Windows에서 쓸 수 없는 문자(< > : " | ? * \\)';
    if (/[ .]$/.test(seg)) return '끝이 공백이나 점';
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(seg)) return 'Windows 예약 이름';
  }
  return null;
}

// 저장된 묶음(submissions/<제출 번호>/)의 검증 규칙(Codex F3) — 입력 작업 폴더의 제외 규칙(bundleFiles: 숨김·node_modules·링크를 뺌)과 나눔.
//  모든 항목을 열거해 숨김·node_modules도 그대로 세고(기록에 없으면 「더해짐」), 링크(심볼릭·정션)·파일/폴더가 아닌 항목·묶음 폴더 자체의 링크·
//  실제 경로(realpath)가 제출 폴더나 묶음 밖인 항목은 거부(bad)
export function storedBundleScan(dir, root) {
  const bad = []; let st; try { st = fs.lstatSync(root); } catch { return { files: [], bad: ['묶음 폴더가 없습니다'] }; }
  if (st.isSymbolicLink()) return { files: [], bad: ['묶음 폴더 자체가 링크입니다'] };
  if (!st.isDirectory()) return { files: [], bad: ['묶음 폴더가 폴더가 아닙니다'] };
  let realRoot; try { realRoot = fs.realpathSync(root); const realSubs = fs.realpathSync(submissionsDir(dir)); if (realRoot === realSubs || !insideDir(realSubs, realRoot)) bad.push('묶음 폴더의 실제 위치가 제출 폴더 밖입니다'); } catch { return { files: [], bad: ['묶음 폴더의 실제 위치를 확인하지 못했습니다'] }; }
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); const rel = path.relative(root, p).replace(/\\/g, '/'); const s = fs.lstatSync(p);
    if (s.isSymbolicLink()) { bad.push(`링크 ${rel}`); continue; }
    if (s.isDirectory()) { walk(p); continue; }
    if (!s.isFile()) { bad.push(`파일이 아닌 항목 ${rel}`); continue; }
    let rp = null; try { rp = fs.realpathSync(p); } catch { rp = null; } if (!rp || !insideDir(realRoot, rp)) { bad.push(`묶음 밖을 가리키는 항목 ${rel}`); continue; }
    out.push({ path: rel, abs: p }); } };
  walk(root);
  return { files: out.filter((f) => f.path !== 'submission.yaml').sort((a, b) => a.path.localeCompare(b.path)), bad };
}

// 묶음 지문 다시 계산 — submission.yaml의 파일 목록·지문과 폴더의 실제 파일이 같아야 함(빠진 것·더한 것·바뀐 것 모두 불일치).
//  저장된 묶음 규칙(storedBundleScan)으로 모든 항목을 봄 · 기록이 형식 오류면 예외 대신 ok:false(Codex F4)
export function bundleVerify(dir, id) {
  const root = path.join(submissionsDir(dir), id);
  const sc = storedBundleScan(dir, root); if (sc.bad.length) return { ok: false, why: `묶음에 받을 수 없는 항목이 있습니다(${sc.bad.slice(0, 4).join(', ')}).` };
  let man; try { man = readYaml(path.join(root, 'submission.yaml'), null); } catch (e) { return { ok: false, broken: true, why: `묶음 기록(submission.yaml)을 읽지 못했습니다(형식 오류: ${String(e && e.message || e).split('\n')[0].slice(0, 120)}).` }; }
  if (!man || typeof man !== 'object' || man.id !== id) return { ok: false, why: '묶음 기록(submission.yaml)을 읽지 못했습니다.' };
  const have = sc.files.map((f) => ({ path: f.path, sha256: fileHash(f.abs) }));
  const want = [].concat(man.files || []).filter((w) => w && typeof w === 'object');
  const miss = want.filter((w) => !have.some((x) => x.path === w.path)).map((w) => w.path); const more = have.filter((x) => !want.some((w) => w.path === x.path)).map((x) => x.path);
  const diff = want.filter((w) => { const x = have.find((y) => y.path === w.path); return x && x.sha256 !== w.sha256; }).map((w) => w.path);
  if (miss.length || more.length || diff.length) return { ok: false, why: `묶음 파일이 기록과 다릅니다(${[...miss.map((p) => `빠짐 ${p}`), ...more.map((p) => `더해짐 ${p}`), ...diff.map((p) => `바뀜 ${p}`)].slice(0, 4).join(', ')}).`, man };
  const sha = bundleHash(have); if (sha !== man.sha256) return { ok: false, why: '묶음 지문을 다시 계산한 값이 기록과 다릅니다.', man };
  return { ok: true, man, files: have, sha };
}

// ㉢ 묶음을 올린 커밋의 GitHub 주체 — GitHub 저장소면 GitHub가 그 커밋에 연결한 계정(gh api), 아니면(로컬·시험 저장소) 커밋 끝 표시 Paxis-Submitter-GitHub.
//  묶음 폴더를 건드린 커밋은 처음 올린 그 하나뿐이어야 함(뒤에 다른 사람이 고쳐 넣은 묶음은 받지 않음)
export function submissionCommitActor(dir, id) {
  const rel = `submissions/${id}`; const r = gx(dir, ['log', '--format=%H', '--', rel]); const shas = r.ok ? r.out.split('\n').filter(Boolean) : [];
  if (!shas.length) return { ok: false, why: '묶음을 올린 커밋을 찾지 못했습니다(저장소에 커밋되지 않은 묶음).' };
  if (shas.length > 1) return { ok: false, why: `묶음 폴더를 바꾼 커밋이 ${shas.length}개입니다 — 올린 뒤 바뀐 묶음은 받지 않습니다(새로 제출해 주세요).` };
  const sha = shas[0]; const url = gx(dir, ['remote', 'get-url', 'origin']).out || ''; const m = url.match(/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  if (m) {
    const g = spawnSync('gh', ['api', `repos/${m[1]}/${m[2]}/commits/${sha}`, '--jq', '.author.login // ""'], { encoding: 'utf8', timeout: 20000 });
    const login = g.status === 0 ? String(g.stdout || '').trim() : '';
    return login ? withSigner(dir, { ok: true, login, sha, basis: 'github' }) : { ok: false, why: 'GitHub에서 묶음을 올린 커밋의 계정을 확인하지 못했습니다(gh 로그인·연결 확인 — 다음 동기화에서 다시 봅니다).', retry: true };
  }
  const body = gx(dir, ['log', '-1', '--format=%B', sha]).out || ''; const t = body.match(/^Paxis-Submitter-GitHub:\s*([A-Za-z0-9-]{1,39})\s*$/m);
  return t ? withSigner(dir, { ok: true, login: t[1], sha, basis: 'trailer' }) : { ok: false, why: '묶음을 올린 커밋에 제출자 표시가 없습니다(paxis submit으로 올린 묶음만 받습니다).' };
}
// make-together 7 나.1: 묶음 커밋 주체가 서명 키를 등록한 사람이면 그 키의 서명이 있어야 함(commitSignerCheck — 키·검증 도구가 없으면 지금 규칙 + warn)
function withSigner(dir, res) {
  const T = readTeam(dir); if (!T) return res;
  const sg = commitSignerCheck(dir, res.sha, res.login, T); if (!sg.ok) return { ok: false, why: `묶음 커밋 서명 — ${sg.why}` };
  const sw = signWarnShown(T, sg.warn); return sw ? { ...res, warn: sw } : res;
}

// 팀 설정에서 사람 찾기(관리자 칸 포함) — 회수된 사람은 revoked로 따로 알림
export function teamPersonBy(T, pred) {
  const ad = T?.data?.admin; const all = [...(T?.data?.people || []).filter(Boolean), ...(ad ? [{ ...ad, role: 'admin' }] : [])];
  const live = all.find((p) => p.status !== 'revoked' && pred(p)); if (live) return { person: live };
  const gone = all.find((p) => p.status === 'revoked' && pred(p)); return gone ? { revoked: gone } : {};
}


// ---------- 운영자 동기화: submit 글 처리 ----------
// 글 { kind: submit, project, stage: stage_design, submission, sha256, based_on? } — 작성자(authorId)는 서버가 보증한 팀데스크 계정(㉠)
// 버전이 원격 저장소에 올라갔는가(Codex F1) — 원격이 없으면(혼자 쓰기) PC의 버전이 기준. 받아 둔 원격 기록에 없으면 한 번 받아 다시 봄
export function versionOnRemote(dir, vid) {
  if (!gx(dir, ['remote', 'get-url', 'origin']).ok) return true;
  const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const ref = `origin/${br}:versions/${vid}/manifest.yaml`;
  if (gx(dir, ['cat-file', '-e', ref]).ok) return true;
  gx(dir, ['fetch', '--quiet', 'origin']); return gx(dir, ['cat-file', '-e', ref]).ok;
}
// 올리지 못한 커밋이 있는가(작업 트리가 깨끗해도 — Codex F1). 원격 갈래가 아직 없으면 HEAD가 있을 때 올릴 것으로 봄
export function repoAhead(dir) {
  const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const r = gx(dir, ['rev-list', '--count', `origin/${br}..HEAD`]);
  return r.ok ? Number(r.out) > 0 : gx(dir, ['rev-parse', '--verify', '-q', 'HEAD']).ok;
}
// 커밋된 것만 올림(작업 트리는 건드리지 않음 — 받아 합치기는 동기화 끝의 저장소 올리기가 함)
export function pushHead(dir) {
  const chk = pushCheck(dir, pushRangeFor(dir).range); if (chk.errs.length) return { ok: false, err: chk.errs[0] };
  const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const r = gx(dir, ['push', 'origin', `HEAD:refs/heads/${br}`], { env: { ...process.env, PAXIS_PUSH_CHECKED: '1' } });
  return { ok: r.ok, err: r.err.split('\n').pop() };
}
export function submitProcess({ posts, R, byKey, busyQ, TM0, newResults, work, base = null }) {
  const out = { done: [], previews: [], held: [], app_fetch: [] }; // app_fetch: 앱 통로 원본 받을 목록(make-together 4b — 예약 지시문 5-3이 Artifact read로 받아 save_to에)
  const subs = posts.filter((x) => x.kind === 'submit').sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.submission || '').localeCompare(String(b.submission || '')));
  for (const x of subs) {
    const prev = R(x); const id = String(x.submission || ''); const sha = String(x.sha256 || '').toLowerCase();
    const put = (status, note, extra = {}) => { const r = { status, note, submission: SUB_ID_RE.test(id) ? id : null, ...extra }; if (!prev || prev.status !== r.status || prev.note !== r.note || (prev.version || null) !== (r.version || null) || !!prev.waiting !== !!r.waiting || !!prev.publishing !== !!r.publishing || !!prev.fetching !== !!r.fetching || (prev.channel || null) !== (r.channel || null)) newResults[x.key] = { ...r, at: now() }; if (status === 'held') out.held.push(`${x.project} ${id}: ${note}`); };
    // 묶음마다 격리(Codex F4): 형식 오류(YAML·칸 모양)는 이 제출만 보류하고 나머지는 계속
    // make-together 4b: Claude 앱 통로(channel app — 글에 원본 manifest)는 submitAppOne, 내 PC 통로는 그대로
    try { if (x.channel === 'app') submitAppOne(x, { id, sha, put: (st0, n0, ex = {}) => put(st0, n0, { channel: 'app', ...ex }), byKey, busyQ, TM0, work, out, base, R, posts }); else submitOne(x, { id, sha, put, byKey, busyQ, TM0, work, out }); }
    catch (e) { put('held', `보류 — 제출 묶음을 읽지 못했습니다(형식 오류: ${String((e && e.message) || e).split('\n')[0].slice(0, 160)}) — 새로 제출해 주세요.`); }
  }
  return out;
}
function submitOne(x, { id, sha, put, byKey, busyQ, TM0, work, out }) {
  if (!SUB_ID_RE.test(id) || !/^[0-9a-f]{64}$/.test(sha)) { put('held', '보류 — 제출 번호·지문 형식이 맞지 않습니다. 「내 작업 제출」에서 다시 골라 주세요.'); return; }
  if (APP_SUB_RE.test(id)) { put('held', '보류 — Claude 앱 통로의 제출 번호입니다(앱 통로 글로만 받습니다 — 「Claude 앱에서 만든 것 올리기」).'); return; } // 4b: 통로가 섞이지 않게
  // make-together 6: 기획(stage_plan)·디자인·개발(stage_dev) 모두 같은 처리 — 단계는 글과 묶음이 같아야 함(제출 필수·출발점만 단계별: stageBundleCheck·promptYamlCheck)
  const kind = x.stage || 'stage_design'; if (!stageOfKind(kind)) { put('held', '보류 — 단계를 알아볼 수 없습니다(stage_plan·stage_design·stage_dev).'); return; }
  const pdir = byKey.get(x.project); if (!pdir) { put('received', '이번 동기화에서 이 프로젝트를 받지 못했습니다 — 다음 동기화에서 다시 봅니다.'); return; }
  const busy = !!(busyQ && busyQ.has(path.resolve(pdir))); let signW = ''; // REV-build-7b F4: 묶음 커밋 서명 검증을 생략하고 받았으면 처리 결과에 알림
  // 끝맺음(Codex F1): 버전이 원격 저장소에 올라간 뒤에만 「버전으로 이었습니다」 — PC에만 있으면 커밋된 것을 다시 올려 보고, 안 되면 「올리는 중」(다음 동기화가 다시)
  const finish = (vid, fresh) => {
    let up = versionOnRemote(pdir, vid);
    if (!up && !busy) { const p = pushHead(pdir); if (p.ok) up = versionOnRemote(pdir, vid); else info(`△ 버전 ${vid}을(를) 저장소에 올리지 못했습니다(다음 동기화에서 다시): ${p.err}`); }
    if (!up) { put('received', `버전(${vid})을 만들었고 저장소에 올리는 중입니다 — 올라가면 완료로 바뀝니다.`, { version: vid, waiting: true, publishing: true }); return; }
    // make-together 5(설계 13절): 만든 PC의 플러그인 버전(묶음 submission.yaml)이 담당자 PC와 다르면 결과 문구에 알림(받기는 그대로)
    const madePv = (() => { try { return (readYaml(path.join(submissionsDir(pdir), id, 'submission.yaml'), null) || {}).plugin_version || null; } catch { return null; } })();
    put('recorded', `버전으로 이었습니다 — ${vid}${pluginDiffNote(madePv, pluginVersion())}${signW}`, { version: vid }); if (fresh) out.done.push(`${x.project} ${id} → ${vid}`);
    const vm = readVersion(pdir, vid); if (vm && vm.kind !== 'stage_plan') prevNeed(pdir, vm, out, x.project); // 기획은 작업물 내용을 현황에 실음(미리보기 이미지 없음)
  };
  // ① 이미 버전이 된 제출인가(저장소 버전 manifest가 근거 — 결과 게시 전에 멈췄어도 같은 결과)
  const mapped = listVersions(pdir).find((v) => v.submission && v.submission.id === id);
  if (mapped) {
    if (mapped.kind !== kind) { put('held', `보류 — 이 제출은 이미 다른 단계 버전(${mapped.id})이 됐습니다.`); return; }
    if (mapped.submission.sha256 !== sha) { put('held', `보류 — 같은 제출 번호가 다른 지문으로 이미 버전(${mapped.id})이 됐습니다.`); return; }
    if (mapped.submission.account && String(mapped.submission.account) !== String(x.authorId)) { put('held', '보류 — 이 제출은 다른 계정의 글로 이미 버전이 됐습니다(본인 제출만 받습니다).'); return; }
    if ((x.revise_of ? String(x.revise_of) : null) !== (mapped.revise_of || null)) { put('held', `보류 — 수정 작업 키(revise_of)가 이 제출의 버전(${mapped.id})과 다릅니다.`); return; }
    finish(mapped.id, false); return;
  }
  if (busy) { put('received', '제출됨 — 이 프로젝트에서 만드는 중인 작업이 끝난 뒤 버전으로 잇습니다.'); return; }
  // ② 묶음이 저장소에 왔나(늦은 도착 — 기다림, 버전 없음)
  const root = path.join(submissionsDir(pdir), id);
  if (!fs.existsSync(path.join(root, 'submission.yaml'))) { put('received', '제출됨 — 캡처 묶음이 저장소에 올라오길 기다리는 중입니다(내 PC의 paxis submit이 올렸는지 확인해 주세요).', { waiting: true }); return; }
  // ③ 지문(저장된 묶음 규칙 — 모든 항목)
  const vb = bundleVerify(pdir, id); if (!vb.ok) { put('held', vb.broken ? `보류 — ${vb.why}` : `보류 — 지문이 맞지 않습니다: ${vb.why}`); return; }
  if (vb.man.sha256 !== sha) { put('held', '보류 — 팀데스크 글의 지문이 제출 묶음과 다릅니다(다른 제출이거나 묶음이 바뀌었습니다).'); return; }
  if (vb.man.project && vb.man.project !== x.project) { put('held', '보류 — 제출 묶음의 프로젝트가 글과 다릅니다.'); return; }
  if ((vb.man.stage || 'stage_design') !== kind) { put('held', `보류 — 글의 단계(${STAGE_KINDS[kind]})가 제출 묶음의 단계(${STAGE_KINDS[vb.man.stage] || vb.man.stage})와 다릅니다 — 그 단계 화면의 「내 작업 제출」에서 다시 내 주세요.`); return; }
  if (kind === 'stage_design' && x.based_on && x.based_on.plan && x.based_on.plan.version && vb.man.based_on?.plan?.version !== x.based_on.plan.version) { put('held', '보류 — 글의 출발점(확정 기획)이 제출 묶음과 다릅니다.'); return; }
  // ④ 계정 셋(① 내 PC 통로): ㉠ 글 작성자 = ㉡ 팀 설정이 연결한 사람 = ㉢ 묶음 커밋 주체
  if (!TM0) { put('held', '보류 — 팀 설정이 없어 제출자 계정을 대조할 수 없습니다.'); return; }
  const who = teamPersonBy(TM0, (p) => String(p.teamdesk || '') === String(x.authorId));
  if (who.revoked) { put('held', '보류 — 권한이 회수된 계정의 제출입니다.'); return; }
  if (!who.person || !who.person.github) { put('held', '보류 — 팀 설정에서 이 팀데스크 계정에 연결된 GitHub 계정을 찾지 못했습니다(운영자에게 계정 연결을 요청해 주세요).'); return; }
  const ca = submissionCommitActor(pdir, id);
  if (!ca.ok) { put(ca.retry ? 'received' : 'held', ca.retry ? `제출됨 — ${ca.why}` : `보류 — ${ca.why}`); return; }
  if (normName(ca.login) !== normName(who.person.github)) { put('held', `보류 — 계정이 맞지 않습니다: 제출 글은 ${who.person.name}님(GitHub ${who.person.github}), 묶음을 올린 GitHub 계정은 ${ca.login}입니다. 지금은 본인 제출만 받습니다.`); return; }
  if (vb.man.by && vb.man.by.github && normName(vb.man.by.github) !== normName(who.person.github)) { put('held', '보류 — 제출 묶음에 적힌 제출자가 글의 계정과 다릅니다.'); return; }
  if (ca.warn) signW = ` · △ ${ca.warn}`;
  // ⑤ 내용 검사 다시(운영자 PC가 경계 — 제출 PC의 검사 결과를 믿지 않음)
  const py = readYaml(path.join(root, 'prompt.yaml'), null);
  if (!py || PROMPT_STAGES[py.stage] !== kind) { put('held', `보류 — 제작 프롬프트의 stage(${py && py.stage})가 ${STAGE_KINDS[kind]} 제출과 다릅니다.`); return; }
  // 개발: 인계 기록을 GitHub에서 확인하지 못했으면(일시 오류) 보류가 아니라 다음 동기화에서 다시
  let hand = null; if (kind === 'stage_dev') { hand = py.based_on && py.based_on.handoff ? readHandoff(pdir, String(py.based_on.handoff.id || '')) : null; if (hand) { const hc = handoffChecksOk(pdir, hand); if (!hc.ok && hc.retry) { put('received', `제출됨 — ${hc.note}`); return; } } }
  const pc = promptYamlCheck(pdir, py, { atSync: true });
  if (pc.errors.length) { put('held', `보류 — 제작 프롬프트 검사: ${pc.errors.slice(0, 2).join(' / ')}`); return; }
  const miss = stageBundleCheck(pdir, root, kind, py); if (miss.length) { put('held', `보류 — 지금 제출 조건이 모자랍니다: ${miss.slice(0, 4).join(', ')}`); return; }
  // REV-build-7r F4: 옛 캡처(찍은 뒤 화면이 바뀐 캡처) — 제출 CLI와 같은 함수로 운영자 PC에서 다시(직접 만든 묶음·이전 CLI 묶음도)
  if (kind === 'stage_design') { const st = shotsStale(pdir, root, py); if (st.length) { put('held', `보류 — 화면을 고친 뒤 캡처를 다시 찍지 않았습니다: ${st.slice(0, 4).join(', ')} — paxis capture로 다시 찍어 다시 내 주세요.`); return; } }
  // ⑤-2 수정 고리(make-together 2, 설계 6절 3번 — 3-F6): 원래 수정 작업 키(revise_of)가 글·묶음(submission.yaml·files.yaml)에서 같아야 하고,
  //  그 작업의 소유 계정 = 글 계정 · base 버전·지문 · 합본 갈래 · 고른 의견(picked)마다 반영 보고(applied.yaml)가 있어야 함. 안 맞으면 보류(버전 없음)
  const b = py.based_on || {}; const from = b.from && b.from.version ? readVersion(pdir, String(b.from.version)) : null;
  const fy = readYaml(path.join(root, 'files.yaml'), {}) || {};
  const rvs = [x.revise_of, vb.man.revise_of, fy.revise_of].map((v) => (v ? String(v) : null)); const rev = rvs.find(Boolean) || null;
  if (rev && kind !== 'stage_design') { put('held', '보류 — 「나도 고칠게요」 수정 제출은 디자인만 받습니다(기획·개발은 based_on.from으로 고친 버전을 냅니다).'); return; }
  if (rev && rvs.some((v) => v !== rev)) { put('held', '보류 — 수정 작업 키(revise_of)가 팀데스크 글과 제출 묶음에서 다릅니다(「내 작업 제출」에서 그 작업으로 다시 내 주세요).'); return; }
  let ap = []; if (fs.existsSync(path.join(root, 'applied.yaml'))) { const ac = appliedCheck(readYaml(path.join(root, 'applied.yaml'), null)); if (ac.errors.length) { put('held', `보류 — 반영 보고: ${ac.errors.slice(0, 2).join(' / ')}`); return; } ap = ac.items; }
  let rvW = null;
  if (rev) { const rv = reviseVerify(pdir, rev, { account: x.authorId, py, applied: ap }); if (rv.why) { put('held', `보류 — ${rv.why}`); return; } rvW = rv.work;
    // 한 작업 = 버전 하나(Codex F3 — REV-build-2): 작업 상태(working)는 동기화 앞뒤에서만 맞추므로, 같은 동기화에서 같은 작업 키의 다른 제출이 먼저 버전이 됐는지 매 제출 다시 본다
    const dupV = reviseVersionOf(listVersions(pdir), rvW); if (dupV) { put('held', reviseDupNote(rev, dupV.id)); return; } }
  { const unk = appliedUnknown(pdir, ap); if (unk.length) { put('held', `보류 — 반영 보고에 없는 의견 키가 있습니다(${unk.slice(0, 3).join(', ')}).`); return; } }
  const mergeB = [].concat(b.merge || []).map((m0) => ({ version: String(m0.version), sha256: String(m0.sha256) }));
  { const mv = new Set(mergeB.map((m0) => m0.version)); const badFrom = ap.filter((a0) => a0.from && !mv.has(a0.from)); if (badFrom.length) { put('held', `보류 — 반영 보고의 from(가져온 갈래)이 합본 갈래가 아닙니다(${badFrom[0].feedback}).`); return; } }
  const tdir = path.join(work, 'submit'); fs.mkdirSync(tdir, { recursive: true }); const runF = path.join(tdir, `${id}.run.json`);
  fs.writeFileSync(runF, JSON.stringify({ where: 'pc-submit', model: fy.model || null, by: who.person.name, at: vb.man.created_at || null, plugin_version: vb.man.plugin_version || null,
    prompt: { target: [].concat(fy.screens || []).map((s) => String(s && s.screen)).slice(0, 12), change: [String(py.intent.concept)], keep: [].concat(py.keep).map(String).slice(0, 12), text: [String(py.text).slice(0, 1500)] } }), 'utf8');
  // 파일 목록은 배열 그대로(Codex F6 — 쉼표가 든 파일 이름)
  const files = [...vb.files.map((f) => `submissions/${id}/${f.path}`), `submissions/${id}/submission.yaml`];
  // 같은 스냅샷 재확인(Codex F2): version cut이 최신을 받은 뒤(올리기 충돌로 다시 받은 뒤 포함) 복사 직전에 부름 — 묶음 지문·파일 목록·묶음 폴더를 바꾼 커밋이 검증 때와 같아야 함
  const sig = (fl) => fl.map((f) => `${f.path}\t${f.sha256}`).join('\n');
  const recheck = () => {
    const v2 = bundleVerify(pdir, id); if (!v2.ok) return `지문이 맞지 않습니다(최신을 받은 뒤 다시 확인): ${v2.why}`;
    if (v2.man.sha256 !== sha || v2.sha !== vb.sha || sig(v2.files) !== sig(vb.files)) return '지문이 맞지 않습니다(최신을 받은 뒤 묶음이 검증 때와 다릅니다).';
    const lg = gx(pdir, ['log', '--format=%H', '--', `submissions/${id}`]); const shas = lg.ok ? lg.out.split('\n').filter(Boolean) : [];
    if (shas.length !== 1 || shas[0] !== ca.sha) return `최신을 받은 뒤 묶음 폴더를 바꾼 커밋이 있습니다(${shas.length}개) — 올린 뒤 바뀐 묶음은 받지 않습니다(새로 제출해 주세요).`;
    // 같은 작업 키(Codex F3): 다른 운영자 PC가 그 작업의 다른 제출로 먼저 버전을 올렸으면(최신을 받은 뒤 보임) 이 제출은 버전이 되지 않음
    if (rvW) { const d2 = reviseVersionOf(listVersions(pdir), rvW); if (d2) return reviseDupNote(rev, d2.id).replace(/^보류 — /, ''); }
    // 개발: 최신을 받은 뒤 인계가 바뀌었으면(다른 PC가 디자인을 다시 확정) 버전을 만들지 않음
    if (kind === 'stage_dev') { const e2 = devHandoffCheck(pdir, py.based_on && py.based_on.handoff); if (e2.length) return e2[0]; }
    return null;
  };
  const vo = {};
  let apF = null; if (ap.length) { apF = path.join(tdir, `${id}.applied.json`); fs.writeFileSync(apF, JSON.stringify(ap), 'utf8'); }
  // 갈래 이름: 본인 수정은 언제나 새 갈래 「<이름> 수정」(합본이면 「<이름> 합본」), revise_of 없는 수정 제출은 원래 갈래를 이어받음(1A), 새 제출은 「<이름> 안」
  const line = rev ? `${who.person.name} ${mergeB.length ? '합본' : '수정'}` : from ? (from.line || null) : `${who.person.name} 안`;
  // 앞 단계: 디자인 = 확정 기획, 개발 = 인계한 디자인 버전(인계 manifest의 design_version·지문), 기획 = 없음
  const upstream = kind === 'stage_design' ? `${b.plan.version}@${b.plan.sha256}` : kind === 'stage_dev' && hand ? `${hand.design_version}@${hand.design_sha256}` : null;
  const vid = versionCut(pdir, { kind, files, ...(upstream ? { upstream } : {}), ...(from ? { base: from.id } : {}), ...(kind === 'stage_design' && b.bundle && b.bundle.id ? { bundle: String(b.bundle.id) } : {}),
    ...(apF ? { applied: apF } : {}), ...(rev ? { 'revise-of': rev, branch: true, _revise: REVISE_CUT } : {}), ...(mergeB.length ? { merge: mergeB } : {}),
    line, note: `제출 ${id} — ${String(py.intent.concept).slice(0, 120)}`, by: who.person.name, run: runF,
    submission: { id, sha256: sha, account: String(x.authorId), github: who.person.github, name: who.person.name, channel: 'pc', registered_by: ca.login }, _verify: recheck, _out: vo });
  if (!vid) { put('held', `보류 — ${vo.held || '버전을 만들지 못했습니다.'}`); return; }
  finish(vid, true);
}
// 팀데스크에 캡처를 보이려면 미리보기 이미지(preview pack → 자산 올리기 → preview map)가 필요 — 아직 없으면 할 일 목록으로
function prevNeed(pdir, m, out, project) {
  const pv = readYaml(path.join(pdir, 'versions', m.id, 'preview.yaml'), null); if (pv && pv.sha256 === m.sha256) return;
  out.previews.push({ project, version: m.id, dir: pdir, pack: `preview pack ${m.id} --project "${pdir}"`, map: `preview map ${m.id} --project "${pdir}" --asset-map <받은 자산 지도.json>` });
}

// ---------- 수정 고리(make-together 2, 2026-11-30 — 설계 docs/paxis-make-together.md 6절 3~7번, 계약 C1·C2·C7·C10 보완) ----------
// 「나도 고칠게요」 = 받기 글 make-request(대기열과 같은 칸) + by_self: true. 잠금이 아니라 표시 — 같은 의견을 여럿이 동시에 받을 수 있다.
//  작업 PC 대기열(queue/)과 따로 revise/<글 키>.yaml에 둔다: 대기열 코드(queue take·chain_after·③ 중복 거부)는 queue/만 보므로
//  ⓐ 작업 PC가 집지 않고 ⓑ 이어 적용 선행 후보가 아니며 ⓒ ③의 「이미 다른 요청에 든 의견」 검사 대상이 아니다. 거꾸로 본인 수정도 ③ picked에 막히지 않는다.
//  작업 키·작성자는 글 계정(서버 보증). 본인 수정 결과는 언제나 갈래(branch). 상태 working → submitted · stopped · held · revoked(잠금이 아니라 풀리는 시간 없음)
export const REVISE_STATES = ['working', 'submitted', 'stopped', 'held', 'revoked'];
export const REVISE_KEY_RE = /^[A-Za-z0-9_-]{1,64}~[A-Za-z0-9_-]{1,64}$/;
export const reviseFile = (dir, key) => path.join(dir, 'revise', `${String(key).replace(/[^A-Za-z0-9_~-]/g, '_').slice(0, 140)}.yaml`);
export function reviseAll(dir) { const d = path.join(dir, 'revise'); if (!fs.existsSync(d)) return []; return fs.readdirSync(d).filter((f) => f.endsWith('.yaml')).map((f) => { try { return readYaml(path.join(d, f), null); } catch { return null; } }).filter((w) => w && w.id && w.by_self); }
const REVISE_HEAD = '# 본인 수정 작업 한 건(「나도 고칠게요」 — 잠금이 아닌 표시) — desk sync가 넣고, 상태는 저장소 기록(버전 revise_of·「그만둘게요」 글·팀 설정)에서 매번 다시 맞춤. 작업 PC 대기열이 아님(계약 C1·C2 보완)';
const vNoOf = (id) => { const m = /-v(\d+)$/.exec(String(id || '')); return m ? `v${m[1]}` : String(id || ''); };
// 검증된 제출 처리만 version cut에 revise_of를 붙일 수 있는 표식(Codex F2 — REV-build-2) — 심볼이라 명령줄 인자로는 만들 수 없음
export const REVISE_CUT = Symbol('paxis-revise-cut');
// 이 버전이 이 본인 수정 작업의 결과인가(Codex F2 — 완료 근거): 같은 revise_of만으로는 안 되고 인증된 제출 대응(manifest submission.account = 작업 계정)·
//  디자인 갈래 버전·기반 버전(= 작업이 고정한 base, 지문 그대로)·합본 갈래(버전·지문)·고른 의견(picked)마다 반영 보고가 모두 맞아야 함
export function reviseVersionOk(w, m, byId = null) {
  if (!w || !m || m.kind !== 'stage_design' || String(m.revise_of || '') !== String(w.id) || !m.branch) return false;
  if (!m.submission || !m.submission.id || String(m.submission.account || '') !== String(w.account || '')) return false;
  const base = (w.pin && w.pin.base) || w.base; if (!base || m.based_on !== base) return false;
  if (byId) { const bm = byId.get(base); if (!bm || (w.pin && w.pin.base_sha256 && String(bm.sha256) !== String(w.pin.base_sha256))) return false; }
  const key = (xs) => [].concat(xs || []).map((x) => `${x.version}@${x.sha256}`).sort().join();
  if (key(w.merge) !== key(m.merge && m.merge.branches)) return false;
  const rep = new Set([].concat(m.applied || []).map((x) => x.feedback)); return [].concat(w.picked || []).every((k) => rep.has(k));
}
// 그 작업의 결과 버전(먼저 만든 것 하나) — 없으면 null
export function reviseVersionOf(vs, w) { const byId = new Map(vs.map((m) => [m.id, m])); return vs.filter((m) => reviseVersionOk(w, m, byId)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0] || null; }
const reviseDupNote = (key, vid) => `보류 — 이 수정 작업(${key})은 이미 다른 제출로 버전(${vid})이 됐습니다 — 한 작업은 버전 하나입니다. 더 고치려면 팀데스크에서 「나도 고칠게요」를 새로 눌러 주세요.`;
// 위치 의견 pin의 단위(Codex F6 — REV-build-2): 캡처 이미지에서 찍은 pin은 원본 이미지 픽셀(unit px, w·h = 이미지 크기), 미리보기(HTML)에서 찍은 pin은 백분율(unit %, w = 보던 화면 폭).
//  단위가 없는 옛 pin은 캡처(shot)와 이미지 높이(h)가 있으면 픽셀로 봄. 수정 프롬프트에는 언제나 백분율로 — 픽셀은 x/w·100, y/h·100
export const pinIsPx = (p) => !!p && (p.unit === 'px' || (p.unit !== '%' && !!p.shot && Number(p.h) > 0));
export function pinPct(p) {
  if (!p || p.x == null || p.y == null) return null; const x = Number(p.x); const y = Number(p.y); if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (pinIsPx(p)) { const w = Number(p.w); const h = Number(p.h); if (!(w > 0) || !(h > 0)) return null; return { x: Math.round((x / w) * 100), y: Math.round((y / h) * 100) }; }
  return { x: Math.round(x), y: Math.round(y) };
}

// 버전의 제작 프롬프트(설계 6절 2번 — 수정 프롬프트의 바탕): 버전 파일의 prompt.yaml, 없으면(③로 만든 버전) 실행 기록(run.prompt·design/run.json)·메모에서 만든 초안
export function versionPromptOf(dir, m) {
  if (!m) return null;
  const f = (m.files || []).find((x) => x.path === 'prompt.yaml' || x.path.endsWith('/prompt.yaml'));
  if (f) { try { const py = readYaml(path.join(versionsDir(dir), m.id, 'files', f.stored), null); if (py && typeof py === 'object' && py.intent) return { source: 'prompt', py }; } catch { /* 초안으로 */ } }
  const r = m.run || {}; const pr = r.prompt || {}; const S = (x) => [].concat(x || []).map((s) => String(s).trim()).filter(Boolean);
  let rj = {}; const rf = (m.files || []).find((x) => x.path.endsWith('design/run.json')); if (rf) { try { rj = JSON.parse(fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', rf.stored), 'utf8')) || {}; } catch { rj = {}; } }
  const keep = [...S(pr.keep), ...S(rj.keep)].map((s) => s.slice(0, 300)).slice(0, 20);
  const concept = String(S(pr.change)[0] || m.note || `${vNoOf(m.id)}${m.line ? ` · ${m.line}` : ''}의 방향 그대로`).slice(0, 300);
  const text = [`이 버전(${m.id}${m.line ? ` · ${m.line}` : ''})은 작업 PC 대기열로 만들어 제작 프롬프트가 없다 — 실행 기록에서 만든 초안이다.`, ...S(pr.target).map((t) => `대상: ${t}`), ...S(pr.change).map((t) => `바꾼 것: ${t}`), ...S(pr.basis).map((t) => `근거: ${t}`), ...S(pr.text)].join('\n').slice(0, 6000);
  return { source: 'draft', py: { prompt: 1, stage: 'design', intent: { concept }, keep: keep.length ? keep : ['원래 버전의 색·글꼴·배치의 결을 그대로 지킨다'], text } };
}
// 현황(desk work)에 싣는 요약
export const promptSummary = (pp) => (pp ? { source: pp.source, concept: String(pp.py.intent?.concept || '').slice(0, 300), ...(pp.py.intent?.audience ? { audience: String(pp.py.intent.audience).slice(0, 200) } : {}), ...(Array.isArray(pp.py.intent?.avoid) ? { avoid: pp.py.intent.avoid.map((x) => String(x).slice(0, 200)).slice(0, 10) } : {}), keep: [].concat(pp.py.keep || []).map((x) => String(x).slice(0, 300)).slice(0, 20), text: String(pp.py.text || '').slice(0, 800) } : null); // 현황 문서 크기(팀데스크 문서 한도)를 생각해 지시문은 앞 800자만 — 전체는 revise prompt가 저장소에서 읽음

// 반영 보고(applied.yaml — 계약 C3 applied 형식 + 합본의 from) 형식 검사: 의견 키·status(applied|kept|declined)·note·where·baseline·from(가져온 갈래 버전)
export function appliedCheck(list) {
  if (!Array.isArray(list)) return { errors: ['반영 보고(applied.yaml)는 목록이어야 합니다.'], items: [] };
  const E = []; const items = [];
  for (const [i, x] of list.entries()) {
    if (!x || typeof x !== 'object' || !x.feedback) { E.push(`반영 보고 ${i + 1}번: feedback(의견 키)이 없습니다.`); continue; }
    if (!['applied', 'kept', 'declined'].includes(x.status)) { E.push(`반영 보고 ${x.feedback}: status를 applied(반영함)·kept(살림)·declined(이번에 안 함) 중 하나로 채워 주세요.`); continue; }
    items.push({ feedback: String(x.feedback).slice(0, 200), status: x.status, note: String(x.note || '').slice(0, 300), ...(x.where && typeof x.where === 'object' ? { where: { screen: x.where.screen ? String(x.where.screen).slice(0, 40) : null, part: x.where.part ? String(x.where.part).slice(0, 80) : null, attribute: x.where.attribute ? String(x.where.attribute).slice(0, 80) : null } } : {}), ...(x.baseline ? { baseline: String(x.baseline).slice(0, 200) } : {}), ...(x.from ? { from: String(x.from).slice(0, 40) } : {}) });
  }
  const pc = promptCheck({ change: items.map((x) => x.note) }); if (!pc.ok) E.push(`반영 보고에 받지 않는 지시가 섞여 있습니다(${pc.bad.join(', ')}).`);
  return { errors: E, items };
}
// 본인 수정 작업과 제출의 연결 확인(설계 6절 3번 「고치는 중」 연결 — 3-F6): 소유 계정·base 지문·picked·합본 갈래 — paxis submit과 운영자 동기화가 똑같이 씀
export function reviseVerify(dir, key, { account, py, applied }) {
  const f = reviseFile(dir, key); let w = null; try { w = fs.existsSync(f) ? readYaml(f, null) : null; } catch { w = null; }
  if (!w || !w.by_self) return { why: `수정 작업(${key})을 찾지 못했습니다 — 팀데스크 「나도 고칠게요」 뒤 동기화가 돈 다음 제출합니다.` };
  if (String(w.account) !== String(account)) return { why: '다른 사람의 수정 작업입니다 — 본인이 「나도 고칠게요」로 받은 작업 키로만 제출합니다.' };
  if (w.status === 'stopped') return { why: '그만둔 수정 작업입니다 — 다시 고치려면 팀데스크에서 「나도 고칠게요」를 새로 눌러 주세요.' };
  if (w.status === 'revoked') return { why: '권한이 회수된 계정의 수정 작업입니다.' };
  if (w.status === 'submitted') return { why: `이미 제출해 버전(${w.version || '?'})이 된 수정 작업입니다 — 더 고치려면 「나도 고칠게요」를 새로 눌러 주세요.`, done: true };
  const fr = (py && py.based_on && py.based_on.from) || {};
  if (fr.version !== w.pin?.base || String(fr.sha256 || '') !== String(w.pin?.base_sha256 || '')) return { why: `기반 버전·지문이 수정 작업과 다릅니다(작업 ${w.pin?.base || '?'} · 제출 ${fr.version || '없음'}) — revise prompt가 만든 based_on.from 그대로 제출합니다.` };
  const want = [].concat(w.merge || []).map((x) => `${x.version}@${x.sha256}`).sort().join(); const got = [].concat((py && py.based_on && py.based_on.merge) || []).map((x) => `${x.version}@${x.sha256}`).sort().join();
  if (want !== got) return { why: '합본에 가져올 갈래가 수정 작업과 다릅니다.' };
  const fb = new Set((applied || []).map((x) => x.feedback)); const miss = [].concat(w.picked || []).filter((k) => !fb.has(k));
  if (miss.length) return { why: `반영 보고에 고른 의견 ${miss.length}건이 없습니다(${miss.slice(0, 3).join(', ')}) — 의견마다 반영함·살림·이번에 안 함을 적어 주세요.` };
  // 합본 결정 보고(Codex F4 — REV-build-2): from은 이 작업의 가져올 갈래만, 그리고 가져올 갈래에서 반영·살린 의견(고른 의견 제외)마다
  //  그 갈래 버전을 from으로 한 결정(applied 반영함·kept 살림·declined 이번에 안 함)이 있어야 함 — 빈 보고·누락 줄·잘못된 from은 보류(C7에 합본의 결정이 남게)
  const mv = new Set([].concat(w.merge || []).map((x) => String(x.version)));
  const badFrom = (applied || []).filter((x) => x.from != null && !mv.has(String(x.from)));
  if (badFrom.length) return { why: `합본 결정 보고의 from이 이 작업의 가져올 갈래가 아닙니다(${badFrom.slice(0, 3).map((x) => `${x.feedback} ← ${x.from}`).join(', ')}) — from에는 가져올 갈래 버전(${[...mv].join(', ') || '없음 — 합본이 아닌 작업'})만 적습니다.` };
  if (mv.size) {
    const byId = new Map(listVersions(dir).map((v) => [v.id, v])); const pk = new Set([].concat(w.picked || [])); const need = new Map();
    for (const id of mv) { const bv = byId.get(id); for (const r of (bv && bv.applied) || []) if (['applied', 'kept'].includes(r.status) && !pk.has(r.feedback)) { if (!need.has(r.feedback)) need.set(r.feedback, new Set()); need.get(r.feedback).add(id); } }
    const rep = new Map((applied || []).map((x) => [x.feedback, x])); const lack = []; const wrong = [];
    for (const [k, froms] of need) { const r = rep.get(k); if (!r) lack.push(k); else if (!r.from || !froms.has(String(r.from))) wrong.push(`${k} ← ${r.from || 'from 없음'}(가져올 곳: ${[...froms].join('·')})`); }
    if (lack.length || wrong.length) return { why: `합본 결정 보고가 모자랍니다 — 가져올 갈래에서 반영·살린 의견마다 반영 보고(applied.yaml)에 from(그 갈래 버전)과 결정(반영함·살림·이번에 안 함)을 적어 주세요.${lack.length ? ` 빠짐 ${lack.length}건: ${lack.slice(0, 4).join(', ')}.` : ''}${wrong.length ? ` from이 맞지 않음: ${wrong.slice(0, 3).join(', ')}.` : ''}` };
  }
  return { work: w };
}
// 반영 보고의 의견 키가 실제 의견인가(version cut이 막기 전에 — 동기화가 끊기지 않게)
export function appliedUnknown(dir, items) { const known = new Set(readInbox(dir).map((x) => x.key)); for (const v of listVersions(dir)) for (const x of readYaml(path.join(versionsDir(dir), v.id, 'feedback.yaml'), {})?.items || []) known.add(x.id); return items.map((x) => x.feedback).filter((k) => !known.has(k)); }

// 받기 글(make-request + by_self) → revise/<글 키>.yaml — 운영자 동기화, 제출 처리보다 먼저(같은 동기화의 제출이 이 작업을 찾게)
export function reviseIntake({ posts, R, byKey, members, TM0 = null, newResults }) {
  const out = { added: [] };
  for (const x of posts.filter((y) => y.kind === 'make-request' && y.by_self).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))) {
    const prev = R(x); const pdir = byKey.get(x.project);
    const hold = (note) => { if (!prev || prev.status !== 'held' || prev.note !== note) newResults[x.key] = { status: 'held', note, self: { status: 'held' }, at: now() }; };
    if (!pdir) { hold('올린 프로젝트에서 찾지 못했습니다.'); continue; }
    if (fs.existsSync(reviseFile(pdir, x.key))) continue; // 이미 받은 작업 — 상태는 reviseSync가 맞춤
    if (x.job !== 'stage_design_revise') { hold(String(x.job).startsWith('stage_dev') ? '개발의 「나도 고칠게요」는 다음 단계에서 엽니다.' : '「나도 고칠게요」는 디자인 수정만 받습니다.'); continue; }
    const base = String(x.base || ''); const bm = VERSION_ID_RE.test(base) ? readVersion(pdir, base) : null;
    if (!bm) { hold(/^s:/.test(base) ? '제출 상태의 결과는 버전이 된 뒤에 고칩니다(정식 버전만 수정 대상).' : '고칠 버전을 찾지 못했습니다(정식 버전만 수정 대상).'); continue; }
    if (bm.kind !== 'stage_design') { hold('고칠 버전이 디자인 버전이 아닙니다.'); continue; }
    const pc = promptCheck(x.prompt); if (!pc.ok) { hold(`받지 않는 지시가 섞여 있어 받지 않았습니다(${pc.bad.join(', ')}).`); continue; }
    const picked = Array.isArray(x.picked) ? [...new Set(x.picked.map(String))].filter((k) => REVISE_KEY_RE.test(k)).slice(0, 40) : [];
    const mergeV = [...new Set([].concat(x.merge || []).map(String))].slice(0, 4); const merge = [];
    let bad = null; for (const v of mergeV) { const mm = VERSION_ID_RE.test(v) ? readVersion(pdir, v) : null; if (!mm || mm.kind !== 'stage_design' || mm.id === bm.id) { bad = v; break; } merge.push({ version: mm.id, sha256: mm.sha256 }); }
    if (bad) { hold(`합본에 가져올 갈래 버전이 맞지 않습니다(${bad}).`); continue; }
    // 「내 PC에서 채우기」(make-together 3): 관문에 모자란 항목(GATE_ITEMS 키)을 채우는 본인 작업 — 고른 의견이 없어도 됨
    const fill = [...new Set([].concat(x.fill || []).map(String))].filter((k) => Object.prototype.hasOwnProperty.call(GATE_ITEMS, k)).slice(0, 10);
    if (!picked.length && !merge.length && !fill.length) { hold('고칠 의견을 하나 이상 골라 주세요(합본이면 가져올 갈래).'); continue; }
    const pl = currentConfirmed(pdir, 'stage_plan');
    const w = { id: x.key, job: x.job, stage: 'stage_design', by_self: true, label: merge.length ? '합본 — 내 PC에서' : fill.length && !picked.length ? '기준 시안 관문 채우기 — 내 PC에서' : '디자인 수정 — 내 PC에서', ...(fill.length ? { fill } : {}), by: members[x.authorId]?.name || x.authorLabel || (TM0 ? teamPersonBy(TM0, (pp) => String(pp.teamdesk || '') === String(x.authorId)).person?.name : null) || null, account: String(x.authorId),
      base: bm.id, pin: { plan: pl ? { version: pl.version, sha256: pl.sha256 } : null, base: bm.id, base_sha256: bm.sha256, bundle: bm.bundle_ref || null }, ...(merge.length ? { merge } : {}),
      picked, said: Array.isArray(x.said) ? x.said.slice(0, 40).map((s) => ({ key: s && s.key ? String(s.key) : null, by: s && s.by ? String(s.by).slice(0, 40) : null, text: String((s && s.text) || '').slice(0, 1500), ...(s && s.target ? { target: String(s.target).slice(0, 120) } : {}), ...(s && s.pin && typeof s.pin === 'object' ? { pin: s.pin } : {}) })) : [],
      prompt: x.prompt && typeof x.prompt === 'object' ? Object.fromEntries(['target', 'change', 'keep', 'basis', 'refused'].filter((k) => x.prompt[k] != null).map((k) => [k, [].concat(x.prompt[k]).map((s) => String(s).slice(0, 300)).slice(0, 20)])) : null,
      status: 'working', at: x.createdAt || now(), updated_at: now() };
    fs.mkdirSync(path.join(pdir, 'revise'), { recursive: true }); writeYaml(reviseFile(pdir, x.key), w, REVISE_HEAD); out.added.push(`${x.project} ${x.key}`);
  }
  return out;
}
// 작업 상태를 저장소 기록에서 다시 맞추고 처리 결과를 씀 — 제출 처리 뒤(같은 동기화의 제출 결과를 보고). 표시는 작업 키마다 따로(작업 A의 제출이 B를 지우지 않음)
//  submitted: 버전 manifest의 revise_of가 이 키 · stopped: 작성자 본인의 「그만둘게요」(revise-stop) 글 · revoked: 팀 설정에서 권한 회수 · held: 이 키로 낸 마지막 제출이 보류 · 그 밖은 working
export function reviseSync({ posts, R, byKey, TM0, newResults }) {
  const stops = posts.filter((y) => y.kind === 'revise-stop'); const out = { changed: [] };
  const resOf = (y) => newResults[y.key] || R(y);
  for (const [, pdir] of byKey) {
    const works = reviseAll(pdir); if (!works.length) continue; const vs = listVersions(pdir);
    for (const w of works) {
      const v = reviseVersionOf(vs, w); // 같은 revise_of만이 아니라 인증된 제출 대응·작업 조건이 맞는 버전만 완료 근거(Codex F2)
      const stop = stops.filter((y) => y.request === w.id && String(y.authorId) === String(w.account)).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))[0];
      const gone = TM0 ? teamPersonBy(TM0, (p) => String(p.teamdesk || '') === String(w.account)).revoked : null;
      const lastSub = posts.filter((y) => y.kind === 'submit' && y.revise_of === w.id && String(y.authorId) === String(w.account)).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0];
      const subR = lastSub ? resOf(lastSub) : null;
      const st = v ? 'submitted' : stop ? 'stopped' : gone ? 'revoked' : subR && subR.status === 'held' ? 'held' : 'working';
      const reason = st === 'held' ? String(subR.note || '').slice(0, 300) : st === 'revoked' ? '권한이 회수돼 「고치는 중」 표시를 뺐습니다(제출된 버전은 남습니다).' : null;
      if (w.status !== st || (w.version || null) !== (v ? v.id : null) || (w.reason || null) !== reason) { Object.assign(w, { status: st, version: v ? v.id : null, reason, updated_at: now(), ...(st === 'stopped' ? { stopped_at: stop.createdAt || now() } : {}) }); writeYaml(reviseFile(pdir, w.id), w, REVISE_HEAD); out.changed.push(`${w.id} ${st}`); }
      const x = posts.find((y) => y.key === w.id); if (!x) continue; const prev = R(x);
      const lab = w.merge && w.merge.length ? '합본' : '수정';
      const [status, note] = st === 'submitted' ? ['recorded', `고친 버전이 갈래로 올라왔습니다 — ${v.id}(${w.by || ''} ${lab})`] : st === 'stopped' ? ['cancelled', '그만뒀습니다 — 「고치는 중」 표시를 지웠습니다.'] : st === 'revoked' ? ['cancelled', reason]
        : st === 'held' ? ['held', reason.startsWith('보류') ? reason : `보류 — ${reason}`] : ['received', `고치는 중 · ${w.by || '팀원'} — 내 PC에서 고쳐 제출하면 ${vNoOf(w.base)}에서 갈라진 갈래로 올라옵니다(수정 작업 키 ${w.id}).`];
      if (!prev || prev.status !== status || prev.note !== note) newResults[x.key] = { status, note, self: { status: st, ...(v ? { version: v.id } : {}) }, ...(v ? { version: v.id } : {}), at: now() };
    }
  }
  for (const y of stops) {
    const pdir = byKey.get(y.project); const prev = R(y); const put = (status, note) => { if (!prev || prev.status !== status || prev.note !== note) newResults[y.key] = { status, note, at: now() }; };
    if (!pdir) { put('held', '올린 프로젝트에서 찾지 못했습니다.'); continue; }
    const f = reviseFile(pdir, String(y.request || '')); let w = null; try { w = REVISE_KEY_RE.test(String(y.request || '')) && fs.existsSync(f) ? readYaml(f, null) : null; } catch { w = null; }
    if (!w) { put('held', '그만둘 수정 작업을 찾지 못했습니다.'); continue; }
    if (String(w.account) !== String(y.authorId)) { put('held', '본인 수정 작업만 그만둘 수 있습니다.'); continue; }
    put('recorded', w.status === 'submitted' ? `이미 제출해 버전(${w.version})이 됐습니다 — 표시는 이미 지워졌습니다.` : '그만뒀습니다 — 「고치는 중」 표시를 지웠습니다.');
  }
  return out;
}

// 수정 프롬프트(설계 6절 2번): 원래 버전의 제작 프롬프트(intent·keep·text) + 고른 의견(위치 포함) + 「지킬 것」(원래 keep + 계보의 살림 + 팀데스크 정리본 keep) + 합본이면 가져올 갈래
//  → 새 작업 폴더의 prompt.yaml(based_on.from = 원래 버전·지문)과 빈 반영 보고 applied.yaml(고른 의견·가져올 갈래의 반영마다 status 비움 — 사람이 채움)
export function revisePromptDraft(dir, w) {
  const m = readVersion(dir, w.pin.base); if (!m) return { error: `기반 버전 ${w.pin.base}이(가) 없습니다.` };
  if (m.sha256 !== w.pin.base_sha256) return { error: `기반 버전 ${m.id}의 지문이 받을 때와 다릅니다.` };
  const pp = versionPromptOf(dir, m); const src = pp.py; const inbox = new Map(readInbox(dir).map((x) => [x.key, x]));
  const byId = new Map(listVersions(dir).map((v) => [v.id, v])); const lin = []; { let cur = m.id; const seen = new Set(); while (cur && byId.has(cur) && !seen.has(cur)) { seen.add(cur); lin.push(byId.get(cur)); cur = byId.get(cur).based_on; } }
  const keptRep = new Map(); for (const v of lin) for (const r of v.applied || []) if (!keptRep.has(r.feedback)) keptRep.set(r.feedback, r);
  const kept = [...keptRep.values()].filter((r) => r.status === 'kept').map((r) => `살릴 것: ${String(r.note || (inbox.get(r.feedback) || {}).text || r.feedback).slice(0, 280)}`);
  const keep = [...new Set([...[].concat(src.keep || []).map(String), ...kept, ...[].concat((w.prompt && w.prompt.keep) || []).map(String)])].map((s) => s.slice(0, 300)).filter(Boolean).slice(0, 20);
  // 위치는 언제나 백분율(Codex F6): 캡처 pin(픽셀)은 이미지 크기로 나눠 — 어느 캡처·크기 기준인지 함께, 미리보기 pin은 보던 화면 폭
  const pinTxt = (p) => { if (!p) return ''; const pc = pinPct(p); return `${p.screen || '화면'}${pc ? ` 위치 ${pc.x}%,${pc.y}%` : ''}${pinIsPx(p) ? ` · 캡처 ${p.shot || ''}${p.w && p.h ? ` ${p.w}×${p.h}` : ''}`.trimEnd() : p.w ? ` · ${p.w}폭` : ''}`; };
  const ops = [].concat(w.picked || []).map((k) => { const it = inbox.get(k) || {}; const s = [].concat(w.said || []).find((y) => y.key === k) || {}; return { key: k, by: it.by || s.by || '팀원', text: String(it.text || s.text || '').slice(0, 600), where: pinTxt(it.pin || s.pin) || it.target || s.target || '화면 전체', pin: it.pin || s.pin || null }; });
  const mergeVs = [].concat(w.merge || []).map((x) => byId.get(x.version)).filter(Boolean);
  // make-together 3: 「내 PC에서 채우기」 — 관문에 모자란 항목과 지금 판정 이유(판정은 새 버전 지문 기준: 화면을 바꾸면 되살린 검사·비평·캡처는 다시)
  const fillLines = (() => { const fl = [].concat(w.fill || []); if (!fl.length) return []; const gr = gateRun(dir, m, 'base'); const noCmd = (t) => String(t || '').split(' — ').filter((p) => !/node PAXIS|paxis\.mjs/i.test(p)).join(' — '); // 제작 프롬프트에는 명령 안내를 넣지 않음(제출 검사가 명령으로 봄 — 명령은 REVISE.md 「확인」 줄에만)
    return fl.map((k) => { const it = gr.rec.items.find((i) => i.item === k); return `- 채울 것 — ${GATE_ITEMS[k] || k}${it && it.result !== 'pass' ? `: ${noCmd(it.detail)}` : ''}`; }); })();
  // 기준 바뀜 버전을 고칠 때(3단계 결정 — 「나도 고칠게요」를 숨기지 않음): 수정은 지금 확정 기획 기준으로 올라가므로 바뀐 기획에 맞춘다
  const planStale = !!(m.upstream && w.pin.plan && m.upstream.version !== w.pin.plan.version);
  const lines = [String(src.text || '').trim(), '', `## 이번 수정 — ${w.by || '팀원'}(${w.id}) · ${m.id}${m.line ? ` · ${m.line}` : ''}에서`,
    ...ops.map((o) => `- [${o.where}] ${o.by}: ${o.text} (의견 ${o.key})`), ...[].concat((w.prompt && w.prompt.change) || []).map((c) => `- 바꿀 것: ${c}`),
    ...(fillLines.length ? ['', '## 기준 시안 관문 채우기 — 판정은 새 버전 지문 기준(화면을 바꾸면 lint·자기 비평·캡처를 다시 한다)', ...fillLines] : []),
    ...(planStale ? ['', `## 기획 바뀜 — 원래 ${m.id}은(는) 기획 ${m.upstream.version} 기준이고 이 수정은 지금 확정 기획 ${w.pin.plan.version} 기준으로 올라간다. 바뀐 기획의 화면·내용에 맞춘다.`] : []),
    ...(mergeVs.length ? ['', `## 합본 — 주 계보 ${m.id}${m.line ? `(${m.line})` : ''}에 가져올 갈래: ${mergeVs.map((v) => `${v.id}${v.line ? `(${v.line})` : ''}`).join(', ')}`, '- 가져올 갈래의 반영·살림 중 받아들일 것과 부딪치는 결정을 반영 보고(applied.yaml)에 적는다(from = 가져온 갈래 버전).'] : []),
    '', `지킬 것: ${keep.join(' / ')}`];
  const py = { prompt: 1, stage: 'design', based_on: { plan: w.pin.plan || null, bundle: w.pin.bundle || null, from: { version: m.id, sha256: m.sha256 }, ...(mergeVs.length ? { merge: mergeVs.map((v) => ({ version: v.id, sha256: v.sha256 })) } : {}) },
    intent: { ...(src.intent || {}), concept: String((src.intent && src.intent.concept) || '').slice(0, 300) }, keep, text: lines.join('\n').slice(0, 8000), ...(src.look ? { look: src.look } : {}), ...(src.references ? { references: src.references } : {}) };
  const applied = ops.map((o) => ({ feedback: o.key, status: null, note: '', ...(o.pin && o.pin.screen ? { where: { screen: o.pin.screen, part: null, attribute: null } } : {}) }));
  for (const v of mergeVs) for (const r of (v.applied || []).filter((x) => ['applied', 'kept'].includes(x.status))) if (!applied.some((a) => a.feedback === r.feedback)) applied.push({ feedback: r.feedback, status: null, from: v.id, note: `가져올 갈래 ${vNoOf(v.id)}에서 ${r.status === 'applied' ? '반영함' : '살림'}${r.note ? ` — ${String(r.note).slice(0, 200)}` : ''}` });
  const md = [`# 수정 프롬프트 — ${w.id}`, '', `- 원래 버전: ${m.id}${m.line ? ` · ${m.line}` : ''}(지문 ${m.sha256.slice(0, 12)}) · 제작 프롬프트: ${pp.source === 'prompt' ? '원래 prompt.yaml' : '없음 — 실행 기록에서 만든 초안(확인해 고칠 것)'}`, `- 고친 사람: ${w.by || ''} · 작업 키 ${w.id}`,
    mergeVs.length ? `- 합본: 주 계보 ${m.id} + 가져올 갈래 ${mergeVs.map((v) => v.id).join(', ')}` : '', '', '## 무엇을 노렸나(원래 그대로)', '', String(py.intent.concept || ''), '', '## 지킬 것', '', ...keep.map((k) => `- ${k}`), '', '## 고친 의견', '', ...ops.map((o) => `- [${o.where}] ${o.by}: ${o.text}`), '',
    ...(fillLines.length ? ['## 채울 것(기준 시안 관문)', '', ...fillLines, '', `확인: node PAXIS gate ${m.id} --for base(원래 버전) · 제출해 버전이 되면 그 버전으로 다시 봅니다.`, ''] : []),
    ...(planStale ? [`## 기획 바뀜`, '', `원래 ${m.id}은(는) 기획 ${m.upstream.version} 기준 — 이 수정은 지금 확정 기획 ${w.pin.plan.version} 기준 갈래로 올라갑니다. 바뀐 화면·내용에 맞춰 고칩니다.`, ''] : []),
    '## 다음에 할 것', '', '1. 이 폴더의 시안을 고친다(지킬 것은 그대로) → 캡처(design/shots)·design lint·자기 비평을 다시 한다.', '2. applied.yaml의 의견마다 status를 applied(반영함)·kept(살림)·declined(이번에 안 함)로 채우고 note에 무엇을 어떻게 바꿨는지 적는다.', `3. node PAXIS submit <이 폴더> --revise-of ${w.id} → 팀데스크 「내 작업 제출」.`].filter((x) => x !== '').join('\n');
  return { py, applied, md, source: pp.source };
}
// 원래 버전의 파일을 작업 폴더로 되살림(수정의 출발점) — 화면 묶음의 뿌리(…/design/shots.yaml 앞 경로) 아래만, 도구 파일·옛 반영 보고·제작 프롬프트는 빼고
export function restoreVersionFiles(dir, m, out) {
  const recs = m.files || []; const sh = recs.find((f) => f.path.endsWith('design/shots.yaml'));
  const root = sh ? sh.path.slice(0, sh.path.length - 'design/shots.yaml'.length) : (() => { const ds = recs.map((f) => f.path.split('/').slice(0, -1)); if (!ds.length) return ''; let c = ds[0]; for (const d of ds) { let i = 0; while (i < c.length && c[i] === d[i]) i++; c = c.slice(0, i); } return c.length ? `${c.join('/')}/` : ''; })();
  const skip = new Set([...SUBMIT_TOOL_FILES, 'applied.yaml', 'prompt.yaml']); const done = [];
  for (const f of recs) { if (!f.path.startsWith(root)) continue; const rel = f.path.slice(root.length); if (!rel || skip.has(rel)) continue; const dst = path.join(out, rel); if (!insideDir(out, dst)) continue; fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), dst); done.push(rel); }
  return done;
}
// 갈래 정리(설계 6절 7번 — 3-F5): 디자인 버전을 갈래로 묶고 상태 open → adopted(기준 시안이 든 갈래) · merged(합본에 들어감) · archived(채택 전에 있던 나머지 갈래 — 지우지 않고 접어 둠).
//  갈래 머리 = 기반 없는 버전, 기반이 이 목록에 없는 버전, branch 표시(본인 수정·「다른 갈래로 만들기」) 버전. 채택 뒤에 새로 갈라진 갈래는 open
export function designBranches(dir, vs0 = null) {
  const all = (vs0 || listVersions(dir)).filter((m) => m.kind === 'stage_design').sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const branchQ = new Set(queueAll(dir).filter((q) => q.branch).flatMap((q) => [q.version, ...((q.result && q.result.versions) || [])]).filter(Boolean));
  const headOf = new Map(); const heads = [];
  for (const m of all) { if (!m.based_on || !headOf.has(m.based_on) || m.branch || branchQ.has(m.id)) { heads.push(m.id); headOf.set(m.id, m.id); } else headOf.set(m.id, headOf.get(m.based_on)); }
  const bases = ((readYaml(path.join(dir, 'work', 'design-base.yaml'), null) || {}).bases || []); const lb = bases[bases.length - 1] || null;
  const mergeOut = new Set(all.filter((m) => m.merge).map((m) => m.id)); const mergedIn = new Set(all.flatMap((m) => (m.merge ? [m.merge.main, ...[].concat(m.merge.branches || []).map((b) => b.version)] : [])));
  const out = heads.map((h) => { const chain = all.filter((m) => headOf.get(m.id) === h); const hm = chain[0]; return { head: h, chain: chain.map((m) => m.id), tip: chain[chain.length - 1].id, from: hm.based_on || null, line: hm.line || null, by: (hm.submission && hm.submission.name) || hm.by || null, revise_of: hm.revise_of || null, created_at: hm.created_at }; });
  const adopted = lb ? out.find((b) => b.chain.includes(lb.version)) || null : null;
  for (const b of out) b.state = b === adopted ? 'adopted' : b.chain.some((id) => mergedIn.has(id)) && !b.chain.some((id) => mergeOut.has(id)) ? 'merged' : adopted && String(b.created_at) <= String(lb.at || '9') ? 'archived' : 'open';
  return out.map(({ created_at: _c, ...b }) => b);
}
export const BRANCH_STATE_KO = { open: '진행 중', adopted: '채택', merged: '합본됨', archived: '보관' };

// ── make-together 3(2026-11-30): 품질 관문 — 판정 함수 하나 gate(버전, base|confirm)와 버전 밖 관문 판정 기록 checks/<버전>.yaml(계약 C11, 설계 7절).
//  기준 시안 지정(desk sync design-base·design bundle make)과 디자인 확정(version confirm·design manifest — 최종 인계 manifest)이 이 함수 하나를 쓴다.
//  pass만 통과 · fail·unverified·누락은 막음 · na는 「해당 없음」이 될 수 있는 항목(GATE_NA_OK)이고 근거(na_reason)가 있을 때만.
//  판정은 그 버전 지문 기준 — 앞 버전에서 되살려 그대로 들어온 검사 결과(lint.json·critique.md·캡처)는 화면이 바뀌었으면 이 버전의 검사로 보지 않는다(unverified).
//  같은 버전을 다시 검사만 할 때(design lint <버전> --check, gate accept)는 버전 밖 checks/에 쓰고 버전을 바꾸지 않는다.
export const GATE_RULES = 'gate-1';
export const GATE_ITEMS = { shots: 'PC(1440)·휴대폰(390) 캡처', prompt: '제작 프롬프트(prompt.yaml) 검사', assets: '자산 출처·AI 생성 이미지 없음', refs: '참고 세 갈래(국내 1곳 이상)', lint: 'design lint 통과(미해결은 사람이 받아들인 기록)', critique: '자기 비평(critique.md)', lead: '디자인파트장 산출물(design-criteria.md·order.md·decision.md)', distinct: '시안 3종 자료(distinct.md·distinct.json)', borrow: '차용 근거(borrow.md·skeleton.json)', handoff: '최종 인계 manifest 조건(C5)' };
export const GATE_REQUIRED = ['shots', 'prompt', 'assets', 'refs', 'lint', 'critique', 'lead'];
export const GATE_COND = ['distinct', 'borrow'];
// 「해당 없음」이 될 수 있는 항목 — 조건부 둘 + 제작 프롬프트(③ 작업 PC 대기열로 만든 옛 버전 — 대기열 요청·실행 기록이 제작 지시. make-together 5부터는 표시 prompt_required가 없는 버전만)
export const GATE_NA_OK = new Set(['distinct', 'borrow', 'prompt']);
export const gateNeed = (g) => [...GATE_REQUIRED, ...GATE_COND, ...(g === 'confirm' ? ['handoff'] : [])];
export const LEAD_FILES = [['design-criteria.md', '디자인파트장 디자인 기준(design-criteria.md)'], ['order.md', '디자인파트장 제작 지시서(order.md)'], ['decision.md', '디자인파트장 판단 자료(decision.md)']];
export const checksDir = (dir) => path.join(dir, 'checks');
// ── make-together 3 보완(Codex 검토 REV-build-3, 2026-11-30)
// F3 관문 이전 버전 — --legacy(version confirm·queue done)는 이 버전에만. 판별 기준(셋 모두):
//  ① 관문 표시 gate_rules가 없다(관문 뒤 version cut은 디자인·개발 버전에 gate_rules를 적음) ② 만든 시각(created_at)이 관문 도입 경계 GATE_SINCE보다 앞
//  ③ 그 버전의 관문 판정 기록(checks/<버전>.yaml)이 없다(한 번이라도 관문에 올린 버전은 관문으로만).
//  경계 = make-together 3 커밋 d07a1c2 시각. 근거: 관문이 생기기 전 버전에는 판정 기록·관문 근거 파일(refs region·lint targets·디자인파트장 산출물)이 없어 관문을 못 넘는데,
//  그 버전을 확정할 길(예전 방식)만 남긴다. 관문 뒤 버전과 fill 작업은 --legacy를 받지 않는다(구축 기록 「3단계 Codex 수정에서 추천안으로 진행한 것」).
export const GATE_SINCE = '2026-11-30T21:18:16+09:00';
export function gatePreVersion(dir, m) {
  if (!m || m.gate_rules) return false;
  const t = Date.parse(String(m.created_at || '')); if (!Number.isFinite(t) || t >= Date.parse(GATE_SINCE)) return false;
  return !fs.existsSync(path.join(dir, 'checks', `${m.id}.yaml`));
}
// F1·F2 기록을 넣은 커밋의 주체 — 1A submissionCommitActor와 같은 방식: GitHub 저장소면 GitHub가 그 커밋에 연결한 계정(gh api),
//  아니면(로컬·시험 저장소) 커밋 끝 표시 Paxis-Actor-GitHub(도구 커밋 — core actorTrailer) 또는 Paxis-Submitter-GitHub(paxis submit)
const COMMIT_ACTOR = new Map();
export function commitActorOf(dir, sha) {
  const key = `${path.resolve(dir)}|${sha}`; if (COMMIT_ACTOR.has(key)) return COMMIT_ACTOR.get(key);
  const url = gx(dir, ['remote', 'get-url', 'origin']).out || ''; const gm = url.match(/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i); let r;
  if (gm) {
    const g = spawnSync('gh', ['api', `repos/${gm[1]}/${gm[2]}/commits/${sha}`, '--jq', '.author.login // ""'], { encoding: 'utf8', timeout: 20000 });
    const login = g.status === 0 ? String(g.stdout || '').trim() : '';
    if (!login) return { ok: false, why: 'GitHub에서 기록을 넣은 커밋의 계정을 확인하지 못했습니다(gh 로그인·연결 확인 — 다음에 다시 봅니다).', retry: true };
    r = { ok: true, login, sha, basis: 'github' };
  } else {
    const body = gx(dir, ['log', '-1', '--format=%B', sha]).out || ''; const t = body.match(/^Paxis-(?:Actor|Submitter)-GitHub:\s*([A-Za-z0-9-]{1,39})\s*$/m);
    r = t ? { ok: true, login: t[1], sha, basis: 'trailer' } : { ok: false, why: `기록을 넣은 커밋(${sha.slice(0, 8)})에 주체 표시가 없습니다(P.AXIS 도구가 만든 커밋만 받습니다).` };
  }
  COMMIT_ACTOR.set(key, r); return r;
}
// 관문·인계 기록 파일(프로젝트 폴더 기준 rel)을 믿을 수 있나 — 팀 설정이 없으면(혼자 쓰기) 그대로.
//  팀 작업: 커밋되지 않은(새로 만들었거나 커밋본과 다른) 파일은 지금 PC가 운영자·관리자일 때만(actorRole),
//  커밋된 파일은 그 파일을 넣은/바꾼 커밋 주체가 운영자·관리자여야 함(all: 모든 커밋 — 바뀌지 않는 사본·인계, 아니면 마지막 커밋 — 받아들임 기록)
// REV-build-7b F4: 서명 검증을 생략하고 받은 경고(commitSignerCheck warn)를 결과로 전달할지 — 검증 도구가 없으면 언제나, 서명 키가 없는 사람은 팀이 서명 키를 쓰기 시작했을 때만(아무도 키가 없으면 지금 규칙 그대로라 알림 없음)
export function signWarnShown(TM, w) { if (!w) return null; if (/서명 검증 도구/.test(w)) return w; const ad = TM && TM.data && TM.data.admin; return [...(ad ? [ad] : []), ...teamPeople(TM)].some((p) => p && p.signing_key) ? w : null; }
export function recordTrusted(dir, rel, { all = false } = {}) {
  const TM = readTeam(dir); if (!TM) return { ok: true, solo: true };
  const okGh = (gh) => { if (!gh) return false; if (normName(TM.data.admin?.github || '') === normName(gh)) return true; const p = teamPeople(TM).find((x) => normName(x.github || '') === normName(gh)); return !!p && p.role === 'operator'; };
  const inGit = gx(dir, ['rev-parse', '--is-inside-work-tree']).ok;
  const dirty = !inGit || !!gx(dir, ['status', '--porcelain', '--', rel]).out;
  const lg = inGit ? gx(dir, ['log', '--format=%H', '--', rel]) : null; const shas = lg && lg.ok ? lg.out.split('\n').map((x) => x.trim()).filter(Boolean) : [];
  if (dirty || !shas.length) { const ar = actorRole(TM); return ['admin', 'operator'].includes(ar.role) ? { ok: true, local: true } : { ok: false, why: `${rel}은(는) 저장소에 커밋되지 않은 기록이라 운영자·관리자 PC에서만 인정합니다(지금 GitHub ${ar.gh || '로그인 없음'})` }; }
  // make-together 7 나.1: 커밋 주체가 서명 키를 등록한 사람이면 그 키의 서명이 있어야 함(commitSignerCheck — 키·검증 도구가 없으면 지금 규칙 + warn)
  const warns = [];
  for (const sha of all ? shas : shas.slice(0, 1)) { const ca = commitActorOf(dir, sha); if (!ca.ok) return { ok: false, why: `${rel} — ${ca.why}`, retry: !!ca.retry }; if (!okGh(ca.login)) return { ok: false, why: `${rel}을(를) 넣은 커밋의 주체(GitHub ${ca.login})가 운영자·관리자가 아닙니다` };
    const sg = commitSignerCheck(dir, sha, ca.login, TM); if (!sg.ok) return { ok: false, why: `${rel} — ${sg.why}` }; const sw = signWarnShown(TM, sg.warn); if (sw && !warns.includes(sw)) warns.push(sw); }
  return { ok: true, ...(warns.length ? { warn: warns.join(' / ') } : {}) };
}
const GATE_HEAD = '# 관문 판정 기록(계약 C11) — paxis gate(기준 시안 지정·디자인 확정이 같은 판정 함수). 버전 밖 기록 — 버전이 바뀌면 물려받지 않는다. 손으로 고치지 않는다';
// 버전 파일 기록(경로 끝 이름으로) · 화면 HTML 지문 지도(시제품 제외)
const vrec = (m, base) => (m.files || []).find((x) => x.path === base || x.path.endsWith('/' + base)) || null;
const htmlMapOf = (m) => Object.fromEntries((m.files || []).filter((f) => isScreenHtml(f.path) && !/prototype/i.test(f.path)).sort((a, b) => b.path.split('/').length - a.path.split('/').length).map((f) => [path.basename(f.path), f.sha256])); // REV-build-5 F2: 시안 폴더·비교 자료 제외, 같은 이름이면 얕은 경로(뿌리)가 남음
const sameMap = (a, b) => { const ka = Object.keys(a).sort(); const kb = Object.keys(b).sort(); return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]); };
// 계보(based_on 사슬)와 합본에 가져온 갈래 — 검사 결과를 물려받았는지 볼 대상
export function gateAncestors(dir, m) {
  const byId = new Map(listVersions(dir).filter((v) => v.kind === m.kind).map((v) => [v.id, v])); const out = []; const seen = new Set([m.id]);
  const walk = (id) => { let cur = id; while (cur && byId.has(cur) && !seen.has(cur)) { seen.add(cur); out.push(byId.get(cur)); cur = byId.get(cur).based_on; } };
  walk(m.based_on); for (const b of [].concat((m.merge && m.merge.branches) || [])) walk(b && b.version);
  return out;
}
// 이 버전의 파일(base)이 앞 버전 파일과 지문까지 같은데 화면(HTML)은 바뀌었으면 → 그 앞 버전 id(물려받은 검사)
function inheritedFrom(m, base, anc) {
  const f = vrec(m, base); if (!f) return null; const hm = htmlMapOf(m);
  for (const a of anc) { const af = vrec(a, base); if (af && af.sha256 === f.sha256 && !sameMap(hm, htmlMapOf(a))) return a.id; }
  return null;
}
// 이 버전을 만든 대기열 요청(③) — 후보·결과 버전·version 칸
export const queueProducerOf = (dir, id) => queueAll(dir).find((q) => q.version === id || ((q.result && q.result.versions) || []).includes(id) || (q.candidates || []).some((c) => c && c.version === id)) || null;
// 자산 출처 검사(제출 때와 관문이 같은 규칙): 항목마다 출처·라이선스, AI 생성 표시·이름 없음, 화면이 쓰는 로컬 사진은 모두 목록에, 외부 주소 사진 없음
const AI_RE = /(ai[-_ ]?generated|midjourney|dall[-·. ]?e|stable[- ]?diffusion|firefly|imagen|생성형|AI ?생성)/i;
const IMG_EXT_RE = /\.(?:png|jpe?g|webp|avif|gif)$/i;
export function assetUrlsOf(html) {
  const s = String(html || ''); const out = [];
  for (const mm of s.matchAll(/\b(srcset|src|href|data-src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) { const v = String(mm[2] ?? mm[3] ?? mm[4] ?? '').replace(/&amp;/g, '&').trim(); if (!v) continue;
    if (/srcset/i.test(mm[1])) out.push(...v.split(',').map((c) => c.trim().split(/\s+/)[0]).filter(Boolean)); else out.push(v); }
  for (const mm of s.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)) { const v = String(mm[1] ?? mm[2] ?? mm[3] ?? '').trim(); if (v) out.push(v); }
  return out;
}
export function assetsProblems(list, htmls) {
  const P = []; if (!Array.isArray(list)) return ['assets.yaml은 목록이어야 합니다'];
  for (const [i, x] of list.entries()) { if (!x || typeof x !== 'object') { P.push(`assets.yaml ${i + 1}번 형식`); continue; } const nm = x.file || x.kind || `${i + 1}번`;
    if (x.ai === true || x.ai_generated === true || x.generated === true || AI_RE.test(`${x.source || ''} ${x.license || ''} ${x.note || ''} ${x.file || ''}`)) P.push(`AI 생성 이미지(${nm}) — 쓰지 않습니다`);
    if (!String(x.source || '').trim() || !String(x.license || '').trim()) P.push(`출처·라이선스가 없는 자산(${nm})`); }
  const listed = new Set(list.filter((x) => x && x.file).map((x) => path.basename(String(x.file))));
  // F10 보완: 속성(src·href·srcset·data-src·poster)·url()에서 주소를 먼저 뽑고, query(?…)·fragment(#…)를 뗀 경로로 확장자를 판정. srcset은 후보마다
  for (const u0 of htmls.flatMap((h) => assetUrlsOf(h))) { if (!u0 || /^data:/i.test(u0)) continue; const u = u0.split(/[?#]/)[0]; if (!IMG_EXT_RE.test(u)) continue;
    if (/^(https?:)?\/\//i.test(u)) { P.push(`외부 주소 사진(${u0.slice(0, 80)}) — 로컬 파일로 넣고 출처를 적습니다`); continue; }
    if (!listed.has(path.basename(u))) P.push(`출처 기록이 없는 사진(${path.basename(u)}) — assets.yaml에`); }
  return [...new Set(P)];
}
const isDomestic = (r) => !!r && (/^(국내|kr|korea|domestic)$/i.test(String(r.region || '').trim()) || r.domestic === true || (() => { try { return /\.kr$/i.test(new URL(String(r.url || '')).hostname); } catch { return false; } })());
// 버전 밖 다시 검사한 lint(design lint <버전> --check) · 사람이 받아들인 미해결(gate accept) — 그 버전 지문일 때만
const readJsonQ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
export const gateLintFile = (dir, id) => path.join(checksDir(dir), `${id}.lint.json`);
export const gateAcceptFile = (dir, id) => path.join(checksDir(dir), `${id}.accept.yaml`);
// 받아들인 미해결(F1 보완): 팀 설정이 있으면 그 파일을 넣은/바꾼 커밋 주체가 운영자·관리자(커밋 전이면 지금 PC가 운영자·관리자)이고
//  항목의 by가 디자인 확정 권한자일 때만 — 아니면 인정하지 않음(lint 미해결 그대로 → 「실패」·「확인 못함」). 혼자 쓰기는 이름 규칙 그대로
export function gateAccepts(dir, m) {
  const f = gateAcceptFile(dir, m.id); if (!fs.existsSync(f)) return { items: [], note: null };
  let a = null; try { a = readYaml(f, null); } catch { a = null; }
  if (!(a && a.version === m.id && a.sha256 === m.sha256)) return { items: [], note: null };
  const items = [].concat(a.items || []).filter((x) => x && x.rule && x.by && x.reason);
  const TM = readTeam(dir); if (!TM) return { items, note: null };
  const tr = recordTrusted(dir, `checks/${m.id}.accept.yaml`); if (!tr.ok) return { items: [], note: `받아들임 기록을 인정하지 않음 — ${tr.why}` };
  const P = readYaml(path.join(dir, 'project.yaml'), {}) || {}; const c = confirmerOfTeam(TM, P.id, 'stage_design', null);
  const okI = items.filter((x) => c.names.some((n) => normName(n) === normName(x.by)));
  return { items: okI, note: okI.length < items.length ? `디자인 확정 권한자가 아닌 이름의 받아들임 ${items.length - okI.length}건은 인정하지 않음` : null, ...(tr.warn ? { warn: tr.warn } : {}) };
}
// lint 판정 — { result, detail, left(남은 미해결 수 | 이 버전 검사로 볼 수 없으면 null) }
export function gateLint(dir, m, anc = null) {
  anc = anc || gateAncestors(dir, m);
  const ext = readJsonQ(gateLintFile(dir, m.id)); let L = null; let src = 'version';
  if (ext && ext.version === m.id && ext.sha256 === m.sha256) { L = ext; src = 'checks'; }
  else { const lf = designVersionFile(dir, m, 'lint.json'); if (!lf) return { result: 'fail', detail: `lint.json이 없습니다 — node PAXIS design lint ${m.id} --check`, left: null }; L = readJsonQ(lf); if (!L) return { result: 'fail', detail: 'lint.json을 읽지 못했습니다', left: null }; }
  if (!['pre', 'post'].includes(L.mode) || !Array.isArray(L.results)) return { result: 'fail', detail: 'lint.json 형식(mode·results)', left: null };
  const hm = htmlMapOf(m);
  // F5 보완: 버전 밖 결과(checks/<버전>.lint.json)는 targets 필수 — 앞 버전 결과의 version·sha256만 바꿔 넣은 것을 받지 않음(targets가 이 버전 화면 지문을 덮어야 함)
  if (src === 'checks' && !(Array.isArray(L.targets) && L.targets.length)) return { result: 'unverified', detail: `버전 밖 검사 결과에 검사한 화면 목록(targets)이 없습니다 — node PAXIS design lint ${m.id} --check로 다시 검사`, left: null };
  if (Array.isArray(L.targets) && L.targets.length) { const tm = new Map(L.targets.map((t) => [path.basename(String(t.file || '')), t.sha256])); const bad = Object.keys(hm).filter((b) => tm.get(b) !== hm[b]); if (bad.length) return { result: 'unverified', detail: `검사한 화면이 이 버전 화면과 다릅니다(${bad.slice(0, 4).join(', ')}) — node PAXIS design lint ${m.id} --check로 다시 검사`, left: null }; }
  else if (src === 'version') { const from = inheritedFrom(m, 'lint.json', anc); if (from) return { result: 'unverified', detail: `앞 버전 ${from}의 검사 결과가 그대로 들어 있습니다(화면이 바뀜) — node PAXIS design lint ${m.id} --check로 다시 검사`, left: null }; }
  // F5 보완: targets가 있으면 결과에 이 버전 화면마다 한 줄 이상(누락 화면·무관한 화면 결과만이면 「확인 못함」)
  if (Array.isArray(L.targets) && L.targets.length) { const rf = new Set(L.results.filter((r) => r && r.file).map((r) => path.basename(String(r.file)))); const noRes = Object.keys(hm).filter((b) => !rf.has(b)); if (noRes.length) return { result: 'unverified', detail: `검사 결과에 없는 화면이 있습니다(${noRes.slice(0, 4).join(', ')}) — node PAXIS design lint ${m.id} --check로 다시 검사`, left: null }; }
  if (m.bundle_ref && L.mode !== 'post') return { result: 'fail', detail: '기준 묶음으로 만든 버전은 기준 후(post) 모드로 검사합니다', left: null };
  if (!L.results.length) return { result: 'unverified', detail: '검사 결과가 비었습니다', left: null };
  const key = (r) => `${r.rule}|${r.file ? path.basename(String(r.file)) : ''}`;
  const inAcc = new Set([].concat(L.unresolved || []).filter((x) => x && x.accepted_by).map(key)); const ga = gateAccepts(dir, m); const outAcc = ga.items;
  const accepted = (r) => inAcc.has(key(r)) || outAcc.some((x) => x.rule === r.rule && (!x.file || !r.file || path.basename(String(x.file)) === path.basename(String(r.file))));
  const bad = L.results.filter((r) => r && (r.result === 'fail' || r.result === 'unverified')); const open = bad.filter((r) => !accepted(r));
  if (open.length) return { result: open.some((r) => r.result === 'fail') ? 'fail' : 'unverified', detail: `미해결 ${open.length}건: ${open.slice(0, 4).map((r) => `${r.rule}${r.file ? `@${path.basename(String(r.file))}` : ''}`).join(', ')} — 고쳐서 새 버전으로 내거나, 받아들일 것은 node PAXIS gate accept ${m.id} --rule <규칙>${ga.note ? ` (${ga.note})` : ''}`, left: open.length,
    open: open.slice(0, 20).map((r) => ({ rule: String(r.rule).slice(0, 60), ...(r.file ? { file: path.basename(String(r.file)).slice(0, 120) } : {}), result: r.result })) }; // make-together 7 나.12: 받아들일 수 있는 미해결 목록(팀데스크 「받아들이기」·동기화 확인)
  const accW = ga.warn && bad.some((r) => !inAcc.has(key(r))) ? ` · △ 받아들임 기록 서명 — ${ga.warn}` : ''; // REV-build-7b F4: 버전 밖 받아들임 기록을 서명 확인 없이 인정했으면 관문 상세에
  return { result: 'pass', detail: `통과 ${L.results.length - bad.length}건${bad.length ? ` · 받아들인 미해결 ${bad.length}건` : ''}${src === 'checks' ? ' · 버전 밖 다시 검사' : ''}${accW}`, left: 0 };
}
// 계보에서 시안 3종·무드 보드로 고른 대기열 요청이 만든 버전(그 버전에 출발점 표·차용 근거가 있음)
//  F7 보완: based_on 사슬과 합본(merge.branches) 갈래 전체를 따라가며 갈래마다 처음 만나는 방식 버전을 모두 모음(필요한 근거는 합집합)
export function gateMethodRoots(dir, m) {
  const byId = new Map(listVersions(dir).filter((v) => v.kind === m.kind).map((v) => [v.id, v])); const seen = new Set(); const out = []; const stack = [m];
  while (stack.length) { const cur = stack.pop(); if (!cur || seen.has(cur.id)) continue; seen.add(cur.id);
    const q = queueProducerOf(dir, cur.id); if (q && ((q.distinct && q.distinct.pick) || (q.moodboard && q.moodboard.pick))) { out.push({ v: cur, q }); continue; }
    for (const b of [].concat((cur.merge && cur.merge.branches) || [])) if (b && b.version) stack.push(byId.get(String(b.version)));
    if (cur.based_on) stack.push(byId.get(cur.based_on)); }
  return out;
}
// 최종 인계 manifest를 만들 수 있나(C5 — 만들지 않고 조건만): 기획의 모든 화면 · 기준 묶음 ready · 지금 묶음 기준
//  F6 보완: 같은 버전의 인계가 있어도 C5 조건을 먼저 다시 보고, 그 인계가 지금 묶음 기준이고 관문 기록 확인(handoffChecksOk — 확정 전이라 확정 기록은 보지 않음)을 통과할 때만 재사용(have).
//  관문 이전 인계(checks 없음)·기록이 바뀐 인계는 지우지 않고 두되 재사용하지 않음 → 다시 확정하면 새 판정에 이어진 새 인계를 만든다
export function handoffReady(dir, m) {
  const plan = m.upstream && m.upstream.version; if (!plan) return { ok: false, note: '이 디자인 버전의 기준 기획을 알 수 없습니다.' };
  // 2026-12-02 설계 docs/paxis-flow-first-delivery.md 2차: 디자인 확정은 「이번 회차 범위」(1차 = 메인 + 고른 서브, 2차부터 = 앞 회차 화면 + 추가 화면)가 있으면 됨 — 기획의 모든 화면을 요구하지 않음.
  //  인계에는 범위 화면에 더해 이 버전에 이미 있는 기획 화면도 함께 넣는다(더 만든 화면을 버리지 않음)
  const all = planScreensOf(dir, plan); const R = currentRound(dir); const req = (R.screens.length ? R.screens : all.slice(0, 1)).filter((s0) => all.includes(s0));
  const sf = designVersionFile(dir, m, 'shots.yaml'); const shots = sf ? [].concat(readYaml(sf, []) || []).filter(Boolean) : [];
  if (!shots.length) return { ok: false, note: '이 버전에 화면 캡처(shots.yaml)가 없어 인계할 수 없습니다.' };
  const have2 = new Set(shots.map((x) => String(x.screen))); const lack = req.filter((s0) => !have2.has(s0));
  if (lack.length) return { ok: false, note: `이번 ${R.n}차 범위의 화면이 이 버전에 아직 없습니다(남은 화면: ${lack.join(', ')}) — ${R.n === 1 ? '「서브 만들기」' : '「추가 화면 만들기」'}로 채운 뒤 확정해 주세요.` };
  const need = all.filter((s0) => have2.has(s0));
  // Codex F2(REV-flow-first-delivery): 기준 시안 자체(묶음의 base_version)도 확정 가능 — 묶음으로 만든 버전(bundle_ref)만이 아니라
  const bo = bundleOk(dir, m); if (!bo.ok) return { ok: false, note: bo.note }; const lb = bo.lb; const key = need.join(',');
  // Codex F6: 재사용 키에 회차·범위 — 같은 디자인이라도 회차·범위가 다르면 새 인계
  const have0 = listHandoffs(dir).filter((h) => h.design_version === m.id && h.design_sha256 === m.sha256 && h.bundle && h.bundle.id === lb.id && h.bundle.sha256 === lb.sha256 && Number(h.round || 1) === R.n && (h.screens || []).map((x) => String(x.screen)).join(',') === key).reverse().find((h) => handoffChecksOk(dir, h, { needConfirmed: false }).ok) || null;
  // make-together 7 나.21(정리본 나.21·Codex F7): 재사용은 그 인계가 지금 최신 인계(latestHandoff)일 때만 — 옛 디자인을 다시 확정하면(그 사이 다른 디자인 인계가 생김)
  //  옛 인계를 재사용하지 않고 이 디자인 기준 새 인계(다음 번호)를 만든다. 개발 접수·개발 확정·dev fidelity·개발 제출은 모두 latestHandoff를 쓰므로 새 인계가 기준이 된다. 옛 인계는 지우지 않음
  const lh = latestHandoff(dir); const have = have0 && lh && lh.id === have0.id ? have0 : null;
  return { ok: true, plan, need, shots, lb, R, ...(have ? { have } : {}) };
}
// 판정 — 기록 본문(id·by·at 제외)
export function gateEval(dir, m, gate, { producer = null } = {}) { // producer: 지금 이 버전을 끝내려는 ③ 대기열 항목(queue cand·done — 아직 버전과 이어지기 전)
  const g = gate === 'confirm' ? 'confirm' : 'base'; const anc = gateAncestors(dir, m); const items = [];
  const put = (item, result, detail, naReason) => items.push({ item, result, detail: String(detail || '').slice(0, 300), ...(naReason ? { na_reason: String(naReason).slice(0, 300) } : {}) });
  if (m.kind !== 'stage_design') { for (const k of gateNeed(g)) put(k, 'fail', '디자인 버전만 관문을 봅니다'); return { version: m.id, sha256: m.sha256, gate: g, rules: GATE_RULES, items }; }
  const iv = versionIntact(dir, m); const htmls = (m.files || []).filter((f) => /\.html?$/i.test(f.path) && !/prototype/i.test(f.path) && !isCompareHtml(f.path)).map((f) => { try { return fs.readFileSync(path.join(versionsDir(dir), m.id, 'files', f.stored), 'utf8'); } catch { return ''; } });
  // shots — 화면마다 두 폭 · 파일 있음 · 화면이 바뀌었는데 캡처가 앞 버전 그대로면 다시 찍기
  { const sf = designVersionFile(dir, m, 'shots.yaml'); const shots = sf ? [].concat(readYaml(sf, []) || []).filter(Boolean) : [];
    if (!iv.ok) put('shots', 'fail', `버전 파일이 만든 뒤 바뀌었습니다(${iv.bad.slice(0, 3).join(', ') || '지문'})`);
    else if (!shots.length) put('shots', 'fail', 'shots.yaml이 없습니다');
    else { const by = new Map(); for (const x of shots) { const s0 = String(x.screen || ''); if (!by.has(s0)) by.set(s0, new Set()); by.get(s0).add(Number(x?.viewport?.w)); }
      const lackW = [...by].filter(([, ws]) => !ws.has(1440) || !ws.has(390)).map(([s0]) => s0); const noFile = shots.filter((x) => !x.file || !vrec(m, path.basename(String(x.file)))).map((x) => x.shot || x.file);
      const hm = htmlMapOf(m); const stale = []; const staleSha = [];
      // REV-build-7r F4·F5: 캡처에 찍은 화면 지문(html_sha256)이 있으면 그것을 지금 화면과 대조(조상 버전이 없어도) — 같으면 앞 버전 PNG와 같아도 통과, 없을 때만 앞 버전 캡처 비교
      for (const x of shots) { const fr = x.file && vrec(m, path.basename(String(x.file))); if (!fr) continue; const sc = `${x.screen}.html`; if (x.html_sha256) { if (hm[sc] && String(x.html_sha256) !== hm[sc]) staleSha.push(x.shot || x.file); continue; } for (const a of anc) { const ar = vrec(a, path.basename(String(x.file))); const ah = htmlMapOf(a); if (ar && ar.sha256 === fr.sha256 && ah[sc] && hm[sc] && ah[sc] !== hm[sc]) { stale.push(`${x.shot || x.file}(${a.id})`); break; } } }
      if (lackW.length) put('shots', 'fail', `두 폭 캡처가 모자란 화면: ${lackW.join(', ')}`);
      else if (noFile.length) put('shots', 'fail', `캡처 파일이 없습니다: ${noFile.slice(0, 4).join(', ')}`);
      else if (stale.length) put('shots', 'unverified', `화면이 바뀌었는데 캡처가 앞 버전 그대로입니다: ${stale.slice(0, 4).join(', ')} — 다시 찍어 새 버전으로`);
      else if (staleSha.length) put('shots', 'unverified', `캡처를 찍은 뒤 화면 HTML이 바뀌었습니다(shots.yaml html_sha256): ${staleSha.slice(0, 4).join(', ')} — 다시 찍어 새 버전으로`);
      else put('shots', 'pass', `화면 ${by.size}개 · 캡처 ${shots.length}장`); } }
  // prompt — 제출 버전·직접 만든 버전은 prompt.yaml 검사(계약 C9), ③ 대기열 버전은 「해당 없음」(근거: 대기열 요청)
  { const pf = vrec(m, 'prompt.yaml'); let py = null; if (pf) { try { py = readYaml(path.join(versionsDir(dir), m.id, 'files', pf.stored), null); } catch { py = null; } }
    // F4 보완: 「해당 없음」은 실제 디자인 대기열 요청이 version·result.versions·candidates로 이 버전에 이어졌을 때만(queueProducerOf),
    //  또는 지금 이 버전으로 끝내려는 대기열 항목(producer — queue cand·done이 대기열 파일에서 읽어 넘김). 버전의 candidate 칸만으로는 na가 아님
    const q = queueProducerOf(dir, m.id) || (producer && producer.id && String(producer.job || '').startsWith('stage_design') ? producer : null);
    if (pf) { const r = promptYamlCheck(dir, py, { atSync: true }); if (r.errors.length) put('prompt', 'fail', r.errors.slice(0, 3).join(' / ')); else put('prompt', 'pass', `제작 프롬프트 검사 통과${r.warnings.length ? ` · 알림 ${r.warnings.length}건` : ''}`); }
    // make-together 5(3단계 추천 2번): 「해당 없음」은 표시(prompt_required) 없는 옛 대기열 버전만 — 표시 뒤 대기열 버전은 작업 PC 절차도 prompt.yaml을 냄(basic-production·prompt draft --queue)
    else if (q && String(q.job || '').startsWith('stage_design') && !m.prompt_required) put('prompt', 'na', '③ 작업 PC 대기열로 만든 버전(make-together 5 이전)', `대기열 요청 ${q.id}의 정리본(prompt)·실행 기록(run.json)이 제작 지시입니다 — 작업 PC 절차가 prompt.yaml을 쓰기 전에 만든 버전`);
    else if (q && String(q.job || '').startsWith('stage_design')) put('prompt', 'fail', `③ 대기열 버전도 제작 프롬프트(prompt.yaml)를 냅니다(make-together 5) — 작업 폴더에서 node PAXIS prompt draft <작업 폴더> --queue ${q.id}로 쓰고 새 버전으로 내거나, 「P.AXIS에 맡겨 채우기」로 채웁니다`);
    else put('prompt', 'fail', m.candidate ? `제작 프롬프트(prompt.yaml)가 없고, 후보 칸의 대기열 요청(${String(m.candidate.request || '-').slice(0, 80)})이 없거나 이 버전으로 이어지지 않았습니다` : '제작 프롬프트(prompt.yaml)가 없습니다'); }
  // assets — 출처·라이선스·AI 생성 없음·화면이 쓰는 사진 모두 기록
  { const af = designVersionFile(dir, m, 'assets.yaml'); let list = null; try { list = af ? readYaml(af, null) : null; } catch { list = null; }
    if (!af) put('assets', 'fail', 'assets.yaml이 없습니다');
    else { const P = assetsProblems(list == null ? [] : list, htmls); if (P.length) put('assets', 'fail', P.slice(0, 4).join(' / ')); else put('assets', 'pass', `자산 ${[].concat(list || []).length}건 출처 기록`); } }
  // refs — 세 갈래 · 국내 1곳 이상
  { const rf = designVersionFile(dir, m, 'refs.yaml'); const refs = rf ? [].concat(readYaml(rf, []) || []).filter(Boolean) : null;
    if (!refs) put('refs', 'fail', 'refs.yaml이 없습니다(같은 카테고리·전혀 새로운 카테고리·레이아웃·컨셉 비슷 각 1)');
    else { const need = { same: '같은 카테고리', new: '전혀 새로운 카테고리', similar: '레이아웃·컨셉 비슷' }; const lack = Object.entries(need).filter(([k]) => !refs.some((r) => r.branch === k)).map(([, l]) => l);
      if (lack.length) put('refs', 'fail', `빠진 갈래: ${lack.join(', ')}`); else if (!refs.some(isDomestic)) put('refs', 'fail', '국내 레퍼런스가 없습니다 — 한 곳 이상 국내(refs.yaml region: 국내)'); else put('refs', 'pass', `세 갈래 · 국내 ${refs.filter(isDomestic).length}곳`); } }
  // lint
  { const r = gateLint(dir, m, anc); put('lint', r.result, r.detail); }
  // critique — 있고 비지 않음 · 화면이 바뀌었는데 앞 버전 그대로면 다시
  { const cf = designVersionFile(dir, m, 'critique.md'); let t = ''; try { t = cf ? fs.readFileSync(cf, 'utf8').trim() : ''; } catch { t = ''; }
    if (!cf) put('critique', 'fail', 'critique.md가 없습니다'); else if (!t) put('critique', 'fail', 'critique.md가 비었습니다');
    else { const from = inheritedFrom(m, 'critique.md', anc); if (from) put('critique', 'unverified', `앞 버전 ${from}의 자기 비평이 그대로 들어 있습니다(화면이 바뀜) — 이 버전을 보고 다시 비평`); else put('critique', 'pass', '자기 비평 있음'); } }
  // lead — 디자인파트장 산출물(① 통로·③ 대기열 모두 — ③도 S3-4 산출물이 있으면 통과)
  { const lack = LEAD_FILES.filter(([b]) => !designVersionFile(dir, m, b)).map(([, l]) => l); if (lack.length) put('lead', 'fail', `없음: ${lack.join(', ')}`); else put('lead', 'pass', '디자인 기준·제작 지시서·판단 자료'); }
  // distinct·borrow — 그 방식으로 만든 계보일 때만(근거는 그 방식으로 고른 버전이나 이 버전에)
  //  F7 보완: 주 계보와 합본 갈래 전체의 방식 버전(gateMethodRoots)마다 필요한 근거의 합집합 — 근거는 이 버전이나 그 방식 버전에
  { const roots = gateMethodRoots(dir, m); const has = (b, r) => !!designVersionFile(dir, m, b) || !!(r && designVersionFile(dir, r.v, b));
    const lackOf = (pairs) => [...new Set(pairs.filter(([r, b]) => !has(b, r)).map(([r, b]) => (r && r.v.id !== m.id ? `${b}(${r.v.id} 갈래)` : b)))];
    const whereOf = (rs) => { const ids = [...new Set(rs.filter((r) => r && r.v.id !== m.id).map((r) => r.v.id))]; return ids.length ? ` · ${ids.join(', ')}에 있음` : ''; };
    const dR = roots.filter((r) => r.q.distinct && r.q.distinct.pick);
    if (dR.length || vrec(m, 'distinct.md') || vrec(m, 'distinct.json')) { const rs = dR.length ? dR : [null]; const lack = lackOf(rs.flatMap((r) => ['distinct.md', 'distinct.json'].map((b) => [r, b]))); if (lack.length) put('distinct', 'fail', `시안 3종으로 만든 계보인데 없음: ${lack.join(', ')}`); else put('distinct', 'pass', `출발점 표·비교 자료${whereOf(rs)}`); }
    else put('distinct', 'na', '시안 3종을 쓰지 않음', '이 계보(주 계보·합본 갈래)에 시안 3종 고르기 기록(대기열 distinct.pick)도, distinct 파일도 없습니다');
    const bPairs = roots.flatMap((r) => (r.q.moodboard && r.q.moodboard.pick ? ['borrow.md', 'skeleton.json'] : r.q.distinct && r.q.distinct.origin === 'reference' ? ['borrow.md'] : []).map((b) => [r, b]));
    if (!bPairs.length && (vrec(m, 'borrow.md') || vrec(m, 'skeleton.json'))) bPairs.push([null, 'borrow.md']);
    if (bPairs.length) { const lack = lackOf(bPairs); if (lack.length) put('borrow', 'fail', `참고 질서·무드 보드로 만든 계보인데 없음: ${lack.join(', ')}`); else put('borrow', 'pass', `차용 근거${whereOf(bPairs.map(([r]) => r))}`); }
    else put('borrow', 'na', '참고 질서·무드 보드를 쓰지 않음', '이 계보(주 계보·합본 갈래)에 참고 질서(origin reference)·무드 보드 고르기 기록도, borrow 파일도 없습니다'); }
  if (g === 'confirm') { const h = handoffReady(dir, m); put('handoff', h.ok ? 'pass' : 'fail', h.ok ? (h.have ? `인계 manifest ${h.have.id}` : `기획 화면 ${h.need.length}개 · 기준 묶음 ${h.lb.id}`) : h.note); }
  return { version: m.id, sha256: m.sha256, gate: g, rules: GATE_RULES, items };
}
// 기록 하나의 판정 — 필요한 항목마다 pass, 또는 「해당 없음」 가능 항목의 na + 근거. 누락·fail·unverified·근거 없는 na는 막음
export function gateVerdict(rec, gate = null) {
  const g = gate || (rec && rec.gate) || 'base'; const left = [];
  if (!rec || rec.rules !== GATE_RULES) return { ok: false, left: [{ item: 'rules', label: '규칙 판', result: 'fail', detail: `판정 규칙이 ${rec ? rec.rules || '없음' : '없음'}입니다 — 지금 규칙 ${GATE_RULES}로 다시 판정` }] };
  if (g === 'confirm' && rec.gate !== 'confirm') return { ok: false, left: [{ item: 'gate', label: '관문', result: 'fail', detail: '확정 관문 판정이 아닙니다' }] };
  for (const k of gateNeed(g)) { const it = [].concat(rec.items || []).find((x) => x && x.item === k); const label = GATE_ITEMS[k];
    if (!it) left.push({ item: k, label, result: 'missing', detail: '판정이 없습니다' });
    else if (it.result === 'pass') continue;
    else if (it.result === 'na') { if (!GATE_NA_OK.has(k)) left.push({ item: k, label, result: 'na', detail: '필수 항목은 「해당 없음」이 될 수 없습니다' }); else if (!String(it.na_reason || '').trim()) left.push({ item: k, label, result: 'na', detail: '「해당 없음」 근거가 없습니다' }); }
    else left.push({ item: k, label, result: it.result || 'missing', detail: it.detail || '' }); }
  return { ok: !left.length, left };
}
export const gateNote = (v, gate) => `${gate === 'confirm' ? '디자인 확정' : '기준 시안'}이 되려면 남은 것 ${v.left.length}가지 — ${v.left.slice(0, 5).map((x) => `${x.label || x.item}: ${x.detail}`).join(' / ')}`.slice(0, 900);
// 판정하고(write면) 기록 — checks/<버전>.yaml(마지막 판정) + checks/log/<id>.yaml(바뀌지 않는 사본 — 인계 manifest·기준 시안 기록이 id·지문으로 가리킴).
//  같은 버전·같은 관문·같은 결과면 새 id를 만들지 않음(반복 동기화에도 같은 기록)
export function gateRun(dir, m, gate, { write = false, by = null, producer = null } = {}) {
  const body = gateEval(dir, m, gate, { producer }); const verdict = gateVerdict(body, body.gate);
  if (!write) return { rec: body, verdict, id: null, hash: null };
  const latestF = path.join(checksDir(dir), `${m.id}.yaml`); let prev = null; try { prev = readYaml(latestF, null); } catch { prev = null; }
  const prevLog = prev && prev.id ? path.join(checksDir(dir), 'log', `${prev.id}.yaml`) : null;
  // F9 보완: 마지막 판정과 그 사본(log) 둘 다 지금 계산과 같을 때만 재사용 — 사본이 읽히지 않거나(파싱 실패) 다르면 새 기록(반환 rec = 이 판정)
  const sameAs = (x) => !!x && typeof x === 'object' && x.id === prev.id && x.version === body.version && x.sha256 === body.sha256 && x.gate === body.gate && x.rules === body.rules && objHash(x.items) === objHash(body.items);
  if (prev && prev.id && sameAs(prev) && prevLog && fs.existsSync(prevLog)) { let lg = null; try { lg = readYaml(prevLog, null); } catch { lg = null; } if (sameAs(lg)) return { rec: lg, verdict, id: lg.id, hash: objHash(lg) }; }
  const rec = { id: `GC-${now().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex')}`, ...body, by: by || gx(dir, ['config', 'user.name']).out || os.userInfo().username || null, at: now() };
  fs.mkdirSync(path.join(checksDir(dir), 'log'), { recursive: true });
  writeYaml(path.join(checksDir(dir), 'log', `${rec.id}.yaml`), rec, GATE_HEAD); writeYaml(latestF, rec, GATE_HEAD);
  let back = rec; try { back = readYaml(path.join(checksDir(dir), 'log', `${rec.id}.yaml`), rec); } catch { back = rec; }
  return { rec: back, verdict, id: rec.id, hash: objHash(back) };
}
// 인계 manifest가 가리키는 확정 관문 기록이 그대로이고 통과인가(개발 확정·dev fidelity·개발 접수가 확인)
//  F2 보완: 같은 저장소 파일끼리 지문만 맞추면 위조할 수 있으므로 — 팀 설정이 있으면 판정 사본(checks/log/<id>.yaml)과 인계 manifest를 넣은 커밋 주체가
//  운영자·관리자(커밋 전이면 지금 PC가 운영자·관리자 — recordTrusted, 모든 커밋), 인계한 디자인 버전이 있고 지문·파일이 그대로(versionIntact),
//  그 버전이 실제로 확정(확정 기록의 마지막이 confirmed)됐는지(needConfirmed — 확정 중 인계를 만드는 handoffReady 재사용 판단만 false)
export function handoffChecksOk(dir, h, { needConfirmed = true } = {}) {
  if (!h) return { ok: false, note: '디자인 인계 manifest가 없습니다 — 디자인을 먼저 확정해 인계를 만든 뒤 개발을 요청해 주세요.' };
  if (!h.checks || !h.checks.id) return { ok: false, note: `디자인 인계 ${h.id}에 확정 관문 기록이 없습니다(관문 이전 manifest) — 디자인을 다시 확정해 새 인계를 만들어 주세요.` };
  let rec = null; try { rec = readYaml(path.join(checksDir(dir), 'log', `${h.checks.id}.yaml`), null); } catch { rec = null; }
  if (!rec) return { ok: false, note: `디자인 인계 ${h.id}의 확정 관문 기록(${h.checks.id})을 찾지 못했습니다.` };
  if (objHash(rec) !== h.checks.sha256) return { ok: false, note: `확정 관문 기록 ${h.checks.id}이(가) 인계 뒤 바뀌었습니다(지문 다름).` };
  if (rec.version !== h.design_version || rec.sha256 !== h.design_sha256) return { ok: false, note: `확정 관문 기록 ${h.checks.id}이(가) 인계한 디자인 버전과 다릅니다.` };
  const v = gateVerdict(rec, 'confirm'); if (!v.ok) return { ok: false, note: `확정 관문 기록 ${h.checks.id}이(가) 통과가 아닙니다.` };
  const warns = []; // REV-build-7b F4: 서명 검증 생략 경고를 호출부로(관문·개발 집기·fidelity·개발 제출)
  for (const rel of [`checks/log/${h.checks.id}.yaml`, `handoffs/${h.id}/manifest.yaml`]) { const t = recordTrusted(dir, rel, { all: true }); if (!t.ok) return { ok: false, note: `디자인 인계 ${h.id}을(를) 믿을 수 없습니다 — ${t.why}`, retry: !!t.retry }; if (t.warn && !warns.includes(t.warn)) warns.push(t.warn); }
  const dm = readVersion(dir, h.design_version); if (!dm || dm.sha256 !== h.design_sha256) return { ok: false, note: `디자인 인계 ${h.id}의 디자인 버전 ${h.design_version}이(가) 없거나 지문이 다릅니다.` };
  const iv = versionIntact(dir, dm); if (!iv.ok) return { ok: false, note: `디자인 인계 ${h.id}의 디자인 버전 ${dm.id} 파일이 만든 뒤 바뀌었습니다(${iv.bad.slice(0, 3).join(', ') || '지문'}).` };
  if (needConfirmed) { const last = readConfirmations(dir).filter((x) => x.version === dm.id).pop(); if (!last || last.status !== 'confirmed' || (last.sha256 && last.sha256 !== dm.sha256)) return { ok: false, note: `디자인 인계 ${h.id}의 디자인 버전 ${dm.id}이(가) 확정되지 않았습니다(확정 기록 없음) — 확정한 디자인의 인계만 씁니다.` }; }
  // make-together 7 나.21: 지금 확정 디자인(가장 최근에 확정한 디자인 버전)의 인계만 — 옛 디자인을 다시 확정한 뒤 남은 다른 디자인의 인계(또는 새 인계 없이 재확정된 경우)를 개발이 쓰지 않게
  if (needConfirmed) { const cur = currentConfirmed(dir, 'stage_design'); if (cur && cur.version !== dm.id) return { ok: false, note: `디자인 인계 ${h.id}는 ${dm.id} 기준인데 지금 확정 디자인은 ${cur.version}입니다 — 지금 확정 디자인의 인계로 개발합니다(디자인을 다시 확정하면 새 인계가 생김).` }; }
  // REV-build-7b F2: 같은 디자인을 다시 확정해 새 인계가 생기면 옛 인계는 쓰지 않음 — 개발 소비 경로(접수·집기·fidelity·제출·확정) 공통으로 최신 인계 ID·지문과 같아야 함
  if (needConfirmed) { const lh = latestHandoff(dir); if (lh && (lh.id !== h.id || String(lh.sha256) !== String(h.sha256))) return { ok: false, note: `디자인 인계 ${h.id}는 최신 인계가 아닙니다 — 지금 디자인 인계는 ${lh.id}입니다(같은 디자인을 다시 확정하면 새 인계로 개발합니다).` }; }
  return { ok: true, ...(warns.length ? { warn: warns.join(' / ') } : {}) };
}
// 화면에 싣는 요약(현황 문서 크기 — 남은 것 10개·글 200자)
export function gateSummary(dir, m) {
  if (!m || m.kind !== 'stage_design') return null;
  const b = gateRun(dir, m, 'base'); const c = gateRun(dir, m, 'confirm'); const lint = gateLint(dir, m);
  const sm = (r) => ({ ok: r.verdict.ok, left: r.verdict.left.slice(0, 10).map((x) => ({ item: x.item, label: x.label || GATE_ITEMS[x.item] || x.item, result: x.result, detail: String(x.detail || '').slice(0, 200) })) });
  let last = null; try { last = readYaml(path.join(checksDir(dir), `${m.id}.yaml`), null); } catch { last = null; }
  return { rules: GATE_RULES, base: sm(b), confirm: sm(c), lint_left: lint.left, lint_result: lint.result, ...(lint.open && lint.open.length ? { lint_open: lint.open.slice(0, 10) } : {}), ...(last && last.sha256 === m.sha256 ? { last: { id: last.id, gate: last.gate, at: last.at } } : {}) };
}
// ── make-together 7 나.12(2026-12-01): lint 미해결 「사람이 받아들인 기록」 쓰기 — 명령 paxis gate accept와 팀데스크 「받아들이기」(동기화)가 같은 함수.
//  버전 밖 checks/<버전>.accept.yaml(그 버전 지문일 때만 관문이 읽음). 권한 확인(확정 권한자·운영자)은 부르는 쪽이 한다. 믿을 수 없는 기존 기록은 이어 쓰지 않고 새로.
export function gateAcceptWrite(dir, m, { rule, file = null, by, reason, account = null, request = null }) {
  const f = gateAcceptFile(dir, m.id); let cur = null; try { cur = readYaml(f, null); } catch { cur = null; }
  let dropped = false; if (cur && readTeam(dir) && !recordTrusted(dir, `checks/${m.id}.accept.yaml`).ok) { cur = null; dropped = true; }
  if (!cur || cur.version !== m.id || cur.sha256 !== m.sha256) cur = { version: m.id, sha256: m.sha256, items: [] };
  const fb = file ? path.basename(String(file)) : '';
  cur.items = [].concat(cur.items || []).filter((x) => !(x.rule === rule && String(x.file || '') === fb));
  cur.items.push({ rule, ...(fb ? { file: fb } : {}), by, reason: String(reason).trim().slice(0, 300), ...(account ? { account: String(account) } : {}), ...(request ? { request: String(request) } : {}), at: now() });
  fs.mkdirSync(path.dirname(f), { recursive: true }); writeYaml(f, cur, '# design lint 미해결을 사람이 받아들인 기록(계약 C11) — paxis gate accept·팀데스크 「받아들이기」(동기화가 운영자 계정 확인 뒤). 버전 밖 기록 — 이 버전 지문일 때만 관문이 읽음');
  return { ok: true, file: f, dropped };
}
// 제출 묶음(버전 전)에서 「기준 시안이 되려면 남은 것」 미리 보기 — 파일이 있나와 lint 미해결 수만(판정은 버전이 된 뒤 gate)
export function bundleBaseLeft(root) {
  const files = bundleFiles(root).map((f) => f.path); const has = (b) => files.some((p) => p === b || p.endsWith('/' + b));
  const left = [['refs.yaml', '참고 세 갈래(refs.yaml)'], ['lint.json', '결함 검사(lint.json)'], ['critique.md', '자기 비평(critique.md)'], ...LEAD_FILES].filter(([b]) => !has(b)).map(([, l]) => l);
  let lintLeft = null; const lf = files.find((p) => p === 'design/lint.json' || p.endsWith('/lint.json'));
  if (lf) { const L = readJsonQ(path.join(root, lf)); if (L && Array.isArray(L.results)) lintLeft = L.results.filter((r) => r && (r.result === 'fail' || r.result === 'unverified')).filter((r) => !([].concat(L.unresolved || []).some((u) => u && u.accepted_by && u.rule === r.rule))).length; }
  return { left, lint_left: lintLeft };
}

// ---------- make-together 4b(2026-11-30): Claude 앱 통로 — 설계 docs/paxis-make-together.md 4-1절·4절 3번 ②·12절 4단계, 계약 C10 보완 「4b — 앱 통로」 ----------
// 팀데스크 「Claude 앱에서 만든 것 올리기」 → 본인 글 submit(channel app) { submission(SUB-…-app-…), sha256 = 원본 manifest 지문, original: { files: [{ name, asset, sha256, size, type }] }, based_on.plan, revise_of? }.
//  계정 근거 = ㉠ 글 작성자(서버 보증) + 글에 고정된 원본 manifest·지문 — ㉡ GitHub 연결·㉢ 묶음 커밋 주체는 보지 않는다(묶음은 작업 PC가 올림).
//  운영자 동기화: 원본을 받아(app_fetch → 예약 지시문 5-3) 지문을 다시 계산 → 격리 브라우저 캡처·lint(cmd/app-submit.mjs, 따로 띄운 프로세스) →
//  원본 + 캡처·검사로 파생 묶음 submissions/<제출 번호>/(원본 지문·파생 지문 둘 다, 제작·제출 계정 = ㉠, 묶음 등록 계정 = 작업 PC 운영자) → 1A 흐름으로 한 번만 버전.
//  이미 만든 파생 묶음이 있으면 그대로 씀(다시 시도·동시 변환·저장 직후 중단 → 같은 묶음 하나). 제출 필수·관문은 ①과 같은 함수(bundleSubmitCheck·gateRun)
export const APP_SUB_RE = /^SUB-\d{8}T\d{6}-app-[a-z0-9]{1,10}-[a-z0-9]{4}$/;
export const APP_FILE_MAX = 40; export const APP_FILE_BYTES = 20 * 1024 * 1024; export const APP_TOTAL_BYTES = 30 * 1024 * 1024;
export const APP_YAML_NAMES = ['prompt.yaml', 'assets.yaml', 'applied.yaml'];
export const APP_EXT = { html: 'html', htm: 'html', css: 'style', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image', avif: 'image', svg: 'image', woff: 'font', woff2: 'font', ttf: 'font', otf: 'font' };
// 대화 원문으로 보이는 칸 — 앱 제출 글·묶음에 두지 않는다(설계 1-F1)
export const APP_TALK_KEYS = ['conversation', 'transcript', 'chat', 'messages', 'dialog', 'history'];
// 원본 manifest 지문: 이름 순(코드 단위)으로 「이름<탭>sha256<줄바꿈>」을 이어 sha256 — 팀데스크 화면(appManifestHash)과 같은 규칙
export function appOrigHash(files) { const xs = [].concat(files || []).map((f) => [String(f.name), String(f.sha256)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)); return sha256(Buffer.from(xs.map(([n, s]) => `${n}\t${s}\n`).join(''), 'utf8')); }
export function appFileProblem(name) {
  const n = String(name || ''); if (!n || n.length > 120) return '이름이 비었거나 너무 깁니다';
  if (n.includes('/') || n.includes('\\') || n.startsWith('.')) return '폴더 경로·숨김 이름은 받지 않습니다';
  const p = submitNameProblem(n); if (p) return p;
  const ext = (n.split('.').pop() || '').toLowerCase();
  if (['yaml', 'yml'].includes(ext)) return APP_YAML_NAMES.includes(n) ? null : `YAML은 ${APP_YAML_NAMES.join('·')}만 받습니다`;
  return APP_EXT[ext] ? null : '받지 않는 종류입니다(HTML·CSS·사진·글꼴·prompt.yaml·assets.yaml·applied.yaml)';
}
// 글의 원본 manifest 검사 — 칸 모양·종류·크기·개수·지문(글의 sha256 = 이 목록의 지문)·대화 원문 칸 없음
export function appOriginalCheck(x) {
  const E = []; const o = x && x.original && typeof x.original === 'object' ? x.original : null; const raw = o && Array.isArray(o.files) ? o.files : null;
  if (APP_TALK_KEYS.some((k) => x && x[k] != null) || (o && APP_TALK_KEYS.some((k) => o[k] != null))) E.push('대화 원문은 받지 않습니다 — HTML·prompt.yaml·쓴 파일만 올려 주세요');
  if (!raw || !raw.length) return { files: [], errors: [...E, '원본 파일 목록(원본 manifest)이 없습니다'] };
  if (raw.length > APP_FILE_MAX) E.push(`파일이 ${APP_FILE_MAX}개를 넘습니다`);
  const files = []; const seen = new Set(); let total = 0;
  for (const f of raw) {
    const name = String(f && f.name || ''); const asset = String(f && f.asset || '').replace(/^\/_blob\//, ''); const sh = String(f && f.sha256 || '').toLowerCase(); const size = Number(f && f.size);
    const pr = appFileProblem(name); if (pr) { E.push(`${name || '(이름 없음)'}: ${pr}`); continue; }
    if (seen.has(name.toLowerCase())) { E.push(`${name}: 같은 이름이 두 번 있습니다`); continue; } seen.add(name.toLowerCase());
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(asset)) { E.push(`${name}: 올린 파일(자산) 번호가 없습니다 — 다시 올려 주세요`); continue; }
    if (!/^[0-9a-f]{64}$/.test(sh)) { E.push(`${name}: 파일 지문이 없습니다`); continue; }
    if (!Number.isFinite(size) || size < 0 || size > APP_FILE_BYTES) { E.push(`${name}: 크기가 맞지 않거나 20MB를 넘습니다`); continue; }
    total += size; files.push({ name, asset, sha256: sh, size, type: String(f.type || '').slice(0, 80) });
  }
  if (total > APP_TOTAL_BYTES) E.push('모두 합쳐 30MB를 넘습니다');
  // 화면 식별자(확장자 뺀 이름, 대소문자 무시)가 겹치면 거부 — SCR-01.html·SCR-01.htm은 같은 화면 SCR-01로 캡처가 덮임(Codex REV-build-4 F7)
  { const scr = new Map(); for (const f of files.filter((y) => /\.html?$/i.test(y.name))) { const k = appScreenKey(f.name); if (scr.has(k)) E.push(`${scr.get(k)}·${f.name}: 화면 식별자가 겹칩니다(확장자·대소문자만 다른 화면 — 화면마다 HTML 한 파일)`); else scr.set(k, f.name); } }
  if (files.filter((f) => f.name === 'prompt.yaml').length !== 1) E.push('제작 프롬프트(prompt.yaml)가 한 개 있어야 합니다');
  if (!files.some((f) => /\.html?$/i.test(f.name))) E.push('화면 HTML이 없습니다');
  if (!E.length && appOrigHash(files) !== String(x.sha256 || '').toLowerCase()) E.push('원본 manifest 지문이 글의 지문과 다릅니다(올린 뒤 목록이 바뀜) — 다시 올려 주세요');
  return { files, errors: E };
}
export const appScreenKey = (name) => String(name || '').replace(/\.html?$/i, '').toLowerCase();
// 지문을 1MB씩 나눠 읽어 계산(받은 원본 — 파일 전체를 메모리에 올리지 않음, Codex REV-build-4 F2)
export function appFileHash(p) {
  const h = crypto.createHash('sha256'); const fd = fs.openSync(p, 'r'); const buf = Buffer.allocUnsafe(1 << 20);
  try { let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
}
// 받은 원본의 실제 모양·크기(지문 계산 전 — F2): 보통 파일만, 파일별 20MB·합계 30MB(실제 크기), 실제 크기 = 글의 선언 size. 문제가 없으면 null
export function appFetchedProblem(fdir, files) {
  let total = 0;
  for (const f of [].concat(files || [])) {
    const p = path.join(fdir, String(f.name)); let st; try { st = fs.lstatSync(p); } catch { return `받은 원본 ${f.name}이(가) 없습니다`; }
    if (st.isSymbolicLink() || !st.isFile()) return `받은 원본 ${f.name}이(가) 보통 파일이 아닙니다`;
    if (st.size > APP_FILE_BYTES) return `받은 원본 ${f.name}의 실제 크기(${(st.size / 1048576).toFixed(1)}MB)가 한 파일 20MB를 넘습니다`;
    if (st.size !== Number(f.size)) return `받은 원본 ${f.name}의 실제 크기(${st.size}바이트)가 글의 선언(${f.size}바이트)과 다릅니다`;
    total += st.size;
  }
  if (total > APP_TOTAL_BYTES) return `받은 원본의 실제 크기가 모두 합쳐 30MB를 넘습니다(${(total / 1048576).toFixed(1)}MB)`;
  return null;
}
// 자산 소유권(F1): 아티팩트 자산 id는 올린 사람을 알려 주지 않으므로(자산 계약 — 업로드 결과·목록에 올린 사람 없음) 「먼저 쓴 사람」으로 본다 —
//  같은 자산 id를 다른 계정의 앱 제출 글이 먼저(글 시각 → 글 키 순) 썼거나, 그 프로젝트 저장소의 파생 묶음·앱 통로 버전에 저장된 묶음 기록(다른 계정)이 쓰고 있으면 그 자산 id
export function appAssetTaken(x, files, posts, pdir) {
  const mine = new Set(files.map((f) => f.asset)); const me = String(x.authorId); const ord = (p) => `${p.createdAt || ''}\u0000${p.key || ''}`;
  // 자산마다 주인 = 그 자산 id를 가장 먼저 쓴 앱 제출 글의 계정(복사한 글이 먼저 쓴 글 뒤에 와도 주인이 되지 않음 — 본인 재사용은 그대로 받음)
  const first = new Map();
  for (const y of [].concat(posts || [], [x])) {
    if (!y || y.kind !== 'submit' || y.channel !== 'app') continue;
    for (const a of new Set([].concat((y.original && y.original.files) || []).map((f) => String(f && f.asset || '').replace(/^\/_blob\//, '')))) { if (!mine.has(a)) continue; const cur = first.get(a); if (!cur || ord(y) < ord(cur)) first.set(a, y); }
  }
  for (const [a, y] of first) if (String(y.authorId) !== me) return a;
  if (!pdir) return null;
  const recs = [];
  const root = submissionsDir(pdir); if (fs.existsSync(root)) for (const id of fs.readdirSync(root).filter((d) => SUB_ID_RE.test(d) && d !== String(x.submission || ''))) { try { recs.push(readYaml(path.join(root, id, 'submission.yaml'), null)); } catch { /* 손상 묶음 — 따로 경고 */ } }
  for (const v of listVersions(pdir).filter((m) => m && m.submission && m.submission.channel === 'app' && m.submission.id !== String(x.submission || ''))) {
    const sf = (v.files || []).find((f) => f.path === `submissions/${v.submission.id}/submission.yaml`); if (!sf || !sf.stored) continue;
    try { recs.push(readYaml(path.join(versionsDir(pdir), v.id, 'files', sf.stored), null)); } catch { /* 읽지 못함 */ }
  }
  for (const s of recs) { if (!s || typeof s !== 'object' || s.channel !== 'app' || String((s.by && s.by.teamdesk) || '') === me) continue;
    const hit = [].concat((s.original && s.original.files) || []).map((f) => String(f && f.asset || '')).find((a) => mine.has(a)); if (hit) return hit; }
  return null;
}
export const appFetchDir = (base, work, id) => path.join(base || work, 'app', id);
const appRel = (id) => `submissions/${id}`;
const appRemote = (pdir) => gx(pdir, ['remote', 'get-url', 'origin']).ok;
const appBr = (pdir) => gx(pdir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main';
const appOnRemote = (pdir, id) => gx(pdir, ['cat-file', '-e', `origin/${appBr(pdir)}:${appRel(id)}/submission.yaml`]).ok;
const appTracked = (pdir, id) => gx(pdir, ['ls-files', '--error-unmatch', '--', `${appRel(id)}/submission.yaml`]).ok;
// 최신 받기 — 다른 운영자 PC가 먼저 올린 파생 묶음·버전을 이어받음. 커밋 안 된 내 파생 묶음이 원격 것과 부딪치면 내 것을 치움(원격 것이 같은 제출의 묶음 하나)
function appPullLatest(pdir, id) {
  if (!appRemote(pdir)) return { ok: true };
  gx(pdir, ['fetch', '--quiet', 'origin']);
  const root = path.join(submissionsDir(pdir), id);
  if (appOnRemote(pdir, id) && fs.existsSync(root) && !appTracked(pdir, id)) fs.rmSync(root, { recursive: true, force: true });
  const pl = gx(pdir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', appBr(pdir)]);
  if (!pl.ok && !/couldn't find remote ref/i.test(pl.err)) { gx(pdir, ['rebase', '--abort']); return { ok: false, why: pl.err.split('\n').pop() }; }
  return { ok: true };
}
// 파생 묶음 커밋·올리기(이 묶음 폴더만) — 다른 운영자 PC가 같은 제출의 묶음을 먼저 올렸으면 내 묶음 커밋을 되돌리고 원격 것을 받음(replaced)
function appBundlePublish(pdir, id) {
  const rel = appRel(id); const root = path.join(submissionsDir(pdir), id);
  if (gx(pdir, ['status', '--porcelain', '--', rel]).out) { gx(pdir, ['add', '--', rel]); const cm = gx(pdir, ['commit', '-q', '-m', `앱 제출 파생 묶음 ${id}${actorTrailer()}`, '--', rel]); if (!cm.ok) return { ok: false, why: `파생 묶음을 커밋하지 못했습니다: ${cm.err.split('\n').pop()}` }; }
  if (process.env.PAXIS_APP_STOP === 'after-commit') return { ok: false, stop: true };
  if (!appRemote(pdir) || appOnRemote(pdir, id) && versionOnRemoteRel(pdir, rel)) return { ok: true };
  let p = pushHead(pdir); if (p.ok) return { ok: true };
  gx(pdir, ['fetch', '--quiet', 'origin']);
  if (appOnRemote(pdir, id)) {
    const mine = gx(pdir, ['log', '-1', '--format=%H', '--', rel]).out; const head = gx(pdir, ['rev-parse', 'HEAD']).out;
    const only = (gx(pdir, ['show', '--name-only', '--format=', 'HEAD']).out || '').split('\n').filter(Boolean).every((f) => f.startsWith(`${rel}/`));
    if (mine && mine === head && only) { gx(pdir, ['reset', '-q', '--mixed', 'HEAD~1']); fs.rmSync(root, { recursive: true, force: true }); const pl = gx(pdir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', appBr(pdir)]); if (!pl.ok) gx(pdir, ['rebase', '--abort']); return { ok: pl.ok, replaced: true }; }
    return { ok: false, held: true, why: '다른 운영자 PC가 같은 제출의 파생 묶음을 먼저 올렸는데 이 PC의 묶음 커밋 뒤에 다른 커밋이 있어 정리하지 못했습니다(운영자 확인 — 이 PC의 묶음 커밋을 되돌린 뒤 다시 동기화)' };
  }
  const pl = gx(pdir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', appBr(pdir)]); if (!pl.ok) { gx(pdir, ['rebase', '--abort']); return { ok: false, why: pl.err.split('\n').pop() }; }
  p = pushHead(pdir); return p.ok ? { ok: true } : { ok: false, why: p.err };
}
const versionOnRemoteRel = (pdir, rel) => { const lg = gx(pdir, ['log', '--format=%H', `origin/${appBr(pdir)}..HEAD`, '--', rel]); return lg.ok && !lg.out.trim(); };
// 파생 묶음 확인 — 저장된 묶음 규칙(bundleVerify) + 앱 통로 기록(통로·원본 지문·제작·제출 계정) + 묶음 안 원본이 글의 원본 manifest와 같음 + 묶음을 넣은 커밋 주체가 운영자·관리자(recordTrusted)
export function appDerivedVerify(pdir, id, x, files) {
  const vb = bundleVerify(pdir, id); if (!vb.ok) return { ok: false, why: vb.broken ? vb.why : `파생 묶음 지문이 맞지 않습니다: ${vb.why}` };
  const man = vb.man; const sha = String(x.sha256 || '').toLowerCase();
  if (man.channel !== 'app') return { ok: false, why: '같은 번호의 묶음이 Claude 앱 통로 묶음이 아닙니다' };
  if (!man.original || man.original.sha256 !== sha || appOrigHash(man.original.files || []) !== sha) return { ok: false, why: '파생 묶음의 원본 지문이 글의 원본 manifest와 다릅니다(원본이 바뀜)' };
  if (String(man.by?.teamdesk || '') !== String(x.authorId)) return { ok: false, why: '파생 묶음의 제작·제출 계정이 글의 계정과 다릅니다' };
  if (man.project && man.project !== x.project) return { ok: false, why: '파생 묶음의 프로젝트가 글과 다릅니다' };
  const root = path.join(submissionsDir(pdir), id);
  { const fp = appFetchedProblem(root, files); if (fp) return { ok: false, why: `파생 묶음 안의 원본이 맞지 않습니다 — ${fp}` }; }
  for (const f of files) { if (appFileHash(path.join(root, f.name)) !== f.sha256) return { ok: false, why: `파생 묶음 안의 원본 ${f.name}이(가) 원본 manifest와 다릅니다` }; }
  const tr = recordTrusted(pdir, appRel(id), { all: true }); if (!tr.ok) return { ok: false, retry: !!tr.retry, why: `파생 묶음을 넣은 기록을 믿을 수 없습니다 — ${tr.why}` };
  return { ok: true, vb };
}
// 격리 변환 — cmd/app-submit.mjs를 따로 띄운 node로(원본만 담은 임시 폴더 → 결과 폴더). 같은 원본 지문의 결과는 받은 폴더에 남겨 다시 쓰지 않음
function appConvertRun(fdir, sha, files) {
  const cacheF = path.join(fdir, 'convert.json'); const outD = path.join(fdir, 'out');
  try { const c = JSON.parse(fs.readFileSync(cacheF, 'utf8')); if (c && c.sha256 === sha && c.result && c.result.ok && fs.existsSync(path.join(outD, 'design', 'lint.json'))) return c.result; } catch { /* 처음 */ }
  const tmpSrc = fs.mkdtempSync(path.join(os.tmpdir(), 'paxis-app-src-')); const tmpOut = path.join(fdir, `out-${process.pid}-${Date.now()}`);
  try {
    for (const f of files) { const s0 = path.join(fdir, f.name); const st = fs.lstatSync(s0); if (st.isSymbolicLink() || !st.isFile()) return { ok: false, why: `받은 원본 ${f.name}이(가) 보통 파일이 아닙니다` }; fs.copyFileSync(s0, path.join(tmpSrc, f.name)); }
    const job = path.join(tmpSrc, '..', `${path.basename(tmpSrc)}.job.json`); fs.writeFileSync(job, JSON.stringify({ src: tmpSrc, names: files.map((f) => f.name), out: tmpOut }), 'utf8');
    const r = spawnSync(process.execPath, [path.join(LIB, 'tools', 'cmd', 'app-submit.mjs'), '--convert', job], { encoding: 'utf8', timeout: 240000, windowsHide: true });
    try { fs.rmSync(job, { force: true }); } catch { /* 무시 */ }
    const line = String(r.stdout || '').split('\n').reverse().find((l) => l.startsWith('@@')); let res = null; try { res = line ? JSON.parse(line.slice(2)) : null; } catch { res = null; }
    if (!res) return { ok: false, unverified: true, why: `격리 캡처가 결과 없이 끝났습니다(${r.error ? r.error.message : `종료 코드 ${r.status}`})` };
    if (res.ok) { fs.rmSync(outD, { recursive: true, force: true }); fs.renameSync(tmpOut, outD); fs.writeFileSync(cacheF, JSON.stringify({ sha256: sha, result: res, at: now() }), 'utf8'); }
    return res;
  } finally { fs.rmSync(tmpSrc, { recursive: true, force: true }); fs.rmSync(tmpOut, { recursive: true, force: true }); }
}
// 격리 결과로 보류할 이유(①과 같은 제출 필수 앞에서): 빈 캡처(스크립트로 그리는 화면) · manifest 밖 파일 참조(자산 누락 — 읽지 않았지만 화면이 그 파일을 씀)
export function appIsolationHeld(iso) {
  if (!iso) return '격리 검사 기록(design/isolation.json)이 없습니다';
  if ([].concat(iso.blank || []).length) return `캡처가 비었습니다(${[].concat(iso.blank).join(', ')}) — 스크립트로 그리는 화면은 격리 캡처에서 그려지지 않습니다. 정적 HTML로 다시 내 주세요`;
  const loc = [].concat(iso.blocked || []).filter((b) => b && (b.kind === 'local' || b.kind === 'file'));
  if (loc.length) return `원본 manifest에 없는 파일을 참조합니다(${[...new Set(loc.map((b) => String(b.url).replace(/^http:\/\/paxis-isolated\.invalid\//, '')))].slice(0, 4).join(', ')}) — 쓴 사진·글꼴을 함께 올리거나 참조를 지워 다시 내 주세요(작업 PC는 manifest 밖 파일을 읽지 않습니다)`;
  return null;
}
function submitAppOne(x, ctx, depth = 0) {
  const { id, sha, put, byKey, busyQ, TM0, work, out, base, posts } = ctx;
  if (!APP_SUB_RE.test(id) || !/^[0-9a-f]{64}$/.test(sha)) { put('held', '보류 — Claude 앱 통로의 제출 번호·지문 형식이 맞지 않습니다. 「Claude 앱에서 만든 것 올리기」로 다시 올려 주세요.'); return; }
  if (x.stage && x.stage !== 'stage_design') { put('held', APP_STAGE_NOTE); return; }
  const oc = appOriginalCheck(x); if (oc.errors.length) { put('held', `보류 — ${oc.errors.slice(0, 3).join(' / ')}`); return; }
  const pdir = byKey.get(x.project); if (!pdir) { put('received', '이번 동기화에서 이 프로젝트를 받지 못했습니다 — 다음 동기화에서 다시 봅니다.'); return; }
  const busy = !!(busyQ && busyQ.has(path.resolve(pdir)));
  const finish = (vid, fresh) => {
    let up = versionOnRemote(pdir, vid);
    if (!up && !busy) { const p = pushHead(pdir); if (p.ok) up = versionOnRemote(pdir, vid); else info(`△ 버전 ${vid}을(를) 저장소에 올리지 못했습니다(다음 동기화에서 다시): ${p.err}`); }
    if (!up) { put('received', `버전(${vid})을 만들었고 저장소에 올리는 중입니다 — 올라가면 완료로 바뀝니다.`, { version: vid, waiting: true, publishing: true }); return; }
    put('recorded', `버전으로 이었습니다 — ${vid}(Claude 앱)`, { version: vid }); if (fresh) out.done.push(`${x.project} ${id} → ${vid}(Claude 앱)`);
    const vm = readVersion(pdir, vid); if (vm) prevNeed(pdir, vm, out, x.project);
  };
  const mappedCheck = () => { const mp = listVersions(pdir).find((v) => v.submission && v.submission.id === id); if (!mp) return null;
    if (mp.submission.channel !== 'app' || mp.submission.original_sha256 !== sha) return { held: `보류 — 같은 제출 번호가 다른 원본으로 이미 버전(${mp.id})이 됐습니다.` };
    if (String(mp.submission.account || '') !== String(x.authorId)) return { held: '보류 — 이 제출은 다른 계정의 글로 이미 버전이 됐습니다(본인 제출만 받습니다).' };
    if ((x.revise_of ? String(x.revise_of) : null) !== (mp.revise_of || null)) return { held: `보류 — 수정 작업 키(revise_of)가 이 제출의 버전(${mp.id})과 다릅니다.` };
    return { vid: mp.id }; };
  // ① 이미 버전이 된 제출인가(저장소 manifest가 근거 — 결과 게시 전에 멈췄어도 같은 결과)
  { const mc = mappedCheck(); if (mc) { if (mc.held) put('held', mc.held); else finish(mc.vid, false); return; } }
  // 자산 소유권(Codex REV-build-4 F1) — 다른 사람이 먼저 쓴 자산 id면 원본을 받지 않고 보류
  { const tk = appAssetTaken(x, oc.files, posts, pdir); if (tk) { put('held', `보류 — 다른 사람이 먼저 올린 자산(${tk.slice(0, 12)}…)을 쓴 제출입니다. 본인이 「Claude 앱에서 만든 것 올리기」로 직접 올린 파일로 다시 제출해 주세요(새로 올리면 새 자산 id가 되어 풀립니다).`, { recover: 'reupload' }); return; } } // make-together 7 나.14: 팀데스크가 「새로 올려 다시 제출하기」 안내·버튼(subRecover)
  // ㉠ 글 작성자 계정(팀 설정·권한 회수) — 앱 통로는 ㉡·㉢을 보지 않음
  if (!TM0) { put('held', '보류 — 팀 설정이 없어 제출자 계정을 확인할 수 없습니다.'); return; }
  const who = teamPersonBy(TM0, (p) => String(p.teamdesk || '') === String(x.authorId));
  if (who.revoked) { put('held', '보류 — 권한이 회수된 계정의 제출입니다.'); return; }
  if (!who.person) { put('held', '보류 — 팀 설정에서 이 팀데스크 계정을 찾지 못했습니다(운영자에게 계정 연결을 요청해 주세요).'); return; }
  if (busy) { put('received', '제출됨 — 이 프로젝트에서 만드는 중인 작업이 끝난 뒤 버전으로 잇습니다.'); return; }
  // 최신 받기 → 다른 운영자 PC가 먼저 만든 버전·파생 묶음
  const lt = appPullLatest(pdir, id); if (!lt.ok) { put('received', `제출됨 — 최신 저장소를 받지 못했습니다(${lt.why}) — 다음 동기화에서 다시 봅니다.`, { waiting: true }); return; }
  { const mc = mappedCheck(); if (mc) { if (mc.held) put('held', mc.held); else finish(mc.vid, false); return; } }
  const root = path.join(submissionsDir(pdir), id); const files = oc.files;
  const gh = actorGithub();
  if (!fs.existsSync(path.join(root, 'submission.yaml'))) {
    // ② 원본 받기 — 받은 원본은 <설정 폴더>/app/<제출 번호>/<이름>. 없으면 받을 목록(app_fetch), 지문이 다르면 보류(원본 변경)
    const fdir = appFetchDir(base, work, id);
    const miss = files.filter((f) => !fs.existsSync(path.join(fdir, f.name)));
    if (miss.length) { for (const f of miss) out.app_fetch.push({ project: x.project, submission: id, post: x.key, asset_id: f.asset, url: `/_blob/${f.asset}`, name: f.name, sha256: f.sha256, size: f.size, save_to: path.join(fdir, f.name) });
      put('received', `제출됨 — 담당자 PC가 올린 원본 ${files.length}개 중 ${miss.length}개를 받는 중입니다(받은 뒤 격리 캡처·검사로 묶습니다).`, { waiting: true, fetching: true }); return; }
    // 실제 모양·크기 먼저(F2 — 보통 파일·파일별 20MB·합계 30MB·선언 size와 같음), 지문은 나눠 읽어 계산
    { const fp = appFetchedProblem(fdir, files); if (fp) { put('held', `보류 — ${fp}. 다시 올려 주세요.`); return; } }
    const bad = files.filter((f) => appFileHash(path.join(fdir, f.name)) !== f.sha256);
    if (bad.length) { put('held', `보류 — 원본 지문이 다릅니다(${bad.map((f) => f.name).slice(0, 4).join(', ')}) — 받은 파일이 글의 원본 manifest와 다릅니다(올린 뒤 바뀜). 다시 올려 주세요.`); return; }
    // ③ 제작 프롬프트(싸게 먼저 — ①과 같은 함수)
    let py; try { py = readYaml(path.join(fdir, 'prompt.yaml'), null); } catch (e) { put('held', `보류 — 제작 프롬프트(prompt.yaml)를 읽지 못했습니다(${String(e.message || e).split('\n')[0].slice(0, 100)}).`); return; }
    const pc = promptYamlCheck(pdir, py, { atSync: true }); if (pc.errors.length) { put('held', `보류 — 제작 프롬프트 검사: ${pc.errors.slice(0, 2).join(' / ')}`); return; }
    // ④ 격리 캡처·lint(같은 원본은 다시 하지 않음)
    const res = appConvertRun(fdir, sha, files);
    if (!res.ok) { if (res.unverified) put('received', `제출됨 — 격리 캡처를 하지 못했습니다(${res.why}) — 다음 동기화에서 다시 합니다.`, { waiting: true }); else put('held', `보류 — ${res.why}`); return; }
    const outD = path.join(fdir, 'out'); let iso = null; try { iso = JSON.parse(fs.readFileSync(path.join(outD, 'design', 'isolation.json'), 'utf8')); } catch { iso = null; }
    const ih = appIsolationHeld(iso); if (ih) { put('held', `보류 — ${ih}`); return; }
    // ⑤ 파생 묶음(임시 폴더에 다 만든 뒤 이름 바꾸기 — 끊기면 묶음이 아예 없음)
    const tmp = path.join(submissionsDir(pdir), `.tmp-${id}-${process.pid}`); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(path.join(tmp, 'design', 'shots'), { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(fdir, f.name), path.join(tmp, f.name));
    const shots = [].concat(res.shots || []);
    for (const s0 of shots) fs.copyFileSync(path.join(outD, s0.file), path.join(tmp, s0.file));
    for (const b0 of ['lint.json', 'isolation.json']) fs.copyFileSync(path.join(outD, 'design', b0), path.join(tmp, 'design', b0));
    writeYaml(path.join(tmp, 'design', 'shots.yaml'), shots, '# 두 폭 캡처(격리 브라우저 — Claude 앱 통로, 작업 PC가 찍음)');
    const pv = pluginVersion();
    fs.writeFileSync(path.join(tmp, 'design', 'run.json'), JSON.stringify({ where: 'claude-app', channel: 'app', model: null, by: who.person.name, converted_by: gh || null, at: now(), plugin_version: pv, isolated: { scripts: 'disabled', network: 'blocked', blocked_external: [].concat(iso.blocked || []).filter((b) => b.kind === 'external').length } }, null, 2), 'utf8');
    const content = bundleFiles(tmp).filter((f) => !SUBMIT_TOOL_FILES.includes(f.path)).map((f) => ({ path: f.path, sha256: fileHash(f.abs) }));
    const rev = x.revise_of ? String(x.revise_of) : null;
    const by = { teamdesk: String(x.authorId), name: String(who.person.name).slice(0, 40), ...(who.person.github ? { github: who.person.github } : {}) };
    const original = { sha256: sha, files: files.map((f) => ({ name: f.name, sha256: f.sha256, asset: f.asset })) };
    const scrs = [...new Set(shots.map((s0) => s0.screen))].map((sc) => ({ screen: sc, source: (files.find((f) => /\.html?$/i.test(f.name) && f.name.replace(/\.html?$/i, '') === sc) || {}).name || null, shots: shots.filter((s0) => s0.screen === sc).map((s0) => ({ shot: s0.shot, w: s0.viewport.w, file: s0.file })) }));
    writeYaml(path.join(tmp, 'files.yaml'), { by, channel: 'app', registered_by: { github: gh || null }, model: null, plugin_version: pv, at: now(), ...(rev ? { revise_of: rev } : {}), original, screens: scrs, files: content }, '# 제출 파일 목록(계약 C9 files.yaml · C10 4b 앱 통로) — 작업 PC가 원본 + 격리 캡처·검사로 채움(사람이 쓰지 않음). 원본 지문(original)과 파생 지문(submission.yaml sha256)을 함께');
    const bl = bundleBaseLeft(tmp);
    fs.writeFileSync(path.join(tmp, 'check.json'), JSON.stringify({ at: now(), channel: 'app', prompt: { ok: true, warnings: pc.warnings }, isolation: { blank: iso.blank || [], blocked: [].concat(iso.blocked || []).length }, base_left: bl.left, lint: { left: bl.lint_left }, plugin_version: pv }, null, 2), 'utf8');
    const miss2 = bundleSubmitCheck(tmp); if (miss2.length) { fs.rmSync(tmp, { recursive: true, force: true }); put('held', `보류 — 제출 필수가 모자랍니다(①과 같은 조건): ${miss2.slice(0, 4).join(', ')}${miss2.some((m) => /assets\.yaml/.test(m)) ? ' — 쓴 사진·글꼴의 출처는 assets.yaml로 함께 올려 주세요' : ''}`); return; }
    const all = bundleFiles(tmp).map((f) => ({ path: f.path, sha256: fileHash(f.abs) }));
    writeYaml(path.join(tmp, 'submission.yaml'), { submission: 1, id, project: x.project, stage: 'stage_design', channel: 'app', by, registered_by: { github: gh || null }, created_at: now(), based_on: py.based_on, ...(rev ? { revise_of: rev } : {}), plugin_version: pv, original, files: all, sha256: bundleHash(all) }, '# 제출 묶음 기록(계약 C10 · 4b 앱 통로 파생 묶음) — 원본 지문(original.sha256 = 팀데스크 글)과 파생 지문(sha256)을 함께 고정. 손으로 고치지 않는다');
    if (fs.existsSync(root)) fs.rmSync(tmp, { recursive: true, force: true }); else fs.renameSync(tmp, root);
    if (process.env.PAXIS_APP_STOP === 'after-save') { put('received', '제출됨 — 파생 묶음을 만들었습니다(저장 직후 멈춤 — 다음 동기화가 이 묶음을 그대로 씁니다).', { waiting: true }); return; }
  }
  // ⑥ 파생 묶음 확인(이미 있던 묶음도 같은 확인 — 다시 시도·다른 운영자 PC·저장 직후 중단)
  const dv = appDerivedVerify(pdir, id, x, files); if (!dv.ok) { put(dv.retry ? 'received' : 'held', `${dv.retry ? '제출됨' : '보류'} — ${dv.why}`); return; }
  const pub = appBundlePublish(pdir, id);
  if (pub.replaced) { if (depth < 1) return submitAppOne(x, ctx, depth + 1); put('received', '제출됨 — 다른 운영자 PC의 파생 묶음으로 바꿨습니다. 다음 동기화에서 버전으로 잇습니다.', { waiting: true }); return; }
  if (!pub.ok) { if (pub.held) put('held', `보류 — ${pub.why}`); else put('received', `제출됨 — 파생 묶음을 저장소에 올리는 중입니다${pub.why ? `(${pub.why})` : ''} — 다음 동기화에서 다시.`, { waiting: true, publishing: true }); return; }
  { const mc = mappedCheck(); if (mc) { if (mc.held) put('held', mc.held); else finish(mc.vid, false); return; } }
  // ⑦ 내용 검사 다시(저장된 묶음으로 — ①과 같은 함수)
  const vb = dv.vb; const man = vb.man;
  let iso2 = null; try { iso2 = JSON.parse(fs.readFileSync(path.join(root, 'design', 'isolation.json'), 'utf8')); } catch { iso2 = null; }
  { const ih = appIsolationHeld(iso2); if (ih) { put('held', `보류 — ${ih}`); return; } }
  const py = readYaml(path.join(root, 'prompt.yaml'), null); const pc = promptYamlCheck(pdir, py, { atSync: true });
  if (pc.errors.length) { put('held', `보류 — 제작 프롬프트 검사: ${pc.errors.slice(0, 2).join(' / ')}`); return; }
  const miss = bundleSubmitCheck(root); if (miss.length) { put('held', `보류 — 제출 필수가 모자랍니다(①과 같은 조건): ${miss.slice(0, 4).join(', ')}`); return; }
  // ⑦-2 수정 고리(make-together 2 — 앱 통로도 같은 확인): 글·묶음의 revise_of가 같고 그 작업 소유 계정·base·picked·반영 보고가 맞아야 함
  const b = py.based_on || {}; const from = b.from && b.from.version ? readVersion(pdir, String(b.from.version)) : null;
  const rvs = [x.revise_of, man.revise_of].map((v) => (v ? String(v) : null)); const rev = rvs.find(Boolean) || null;
  if (rev && rvs.some((v) => v !== rev)) { put('held', '보류 — 수정 작업 키(revise_of)가 팀데스크 글과 파생 묶음에서 다릅니다.'); return; }
  let ap = []; if (fs.existsSync(path.join(root, 'applied.yaml'))) { const ac = appliedCheck(readYaml(path.join(root, 'applied.yaml'), null)); if (ac.errors.length) { put('held', `보류 — 반영 보고: ${ac.errors.slice(0, 2).join(' / ')}`); return; } ap = ac.items; }
  let rvW = null;
  if (rev) { const rv = reviseVerify(pdir, rev, { account: x.authorId, py, applied: ap }); if (rv.why) { put('held', `보류 — ${rv.why}`); return; } rvW = rv.work; const dupV = reviseVersionOf(listVersions(pdir), rvW); if (dupV) { put('held', reviseDupNote(rev, dupV.id)); return; } }
  { const unk = appliedUnknown(pdir, ap); if (unk.length) { put('held', `보류 — 반영 보고에 없는 의견 키가 있습니다(${unk.slice(0, 3).join(', ')}).`); return; } }
  const mergeB = [].concat(b.merge || []).map((m0) => ({ version: String(m0.version), sha256: String(m0.sha256) }));
  // ⑧ 한 번만 버전(1A 흐름 — 같은 커밋·results는 저장소에서 다시)
  const tdir = path.join(work, 'submit'); fs.mkdirSync(tdir, { recursive: true }); const runF = path.join(tdir, `${id}.run.json`);
  const scrNames = [].concat((readYaml(path.join(root, 'files.yaml'), {}) || {}).screens || []).map((s0) => String(s0 && s0.screen)).slice(0, 12);
  fs.writeFileSync(runF, JSON.stringify({ where: 'claude-app', model: null, by: who.person.name, at: man.created_at || null, plugin_version: man.plugin_version || null,
    prompt: { target: scrNames, change: [String(py.intent.concept)], keep: [].concat(py.keep).map(String).slice(0, 12), text: [String(py.text).slice(0, 1500)] } }), 'utf8');
  const vfiles = [...vb.files.map((f) => `submissions/${id}/${f.path}`), `submissions/${id}/submission.yaml`];
  const sig = (fl) => fl.map((f) => `${f.path}\t${f.sha256}`).join('\n');
  const recheck = () => {
    const v2 = appDerivedVerify(pdir, id, x, files); if (!v2.ok) return `파생 묶음이 맞지 않습니다(최신을 받은 뒤 다시 확인): ${v2.why}`;
    if (v2.vb.sha !== vb.sha || sig(v2.vb.files) !== sig(vb.files)) return '파생 묶음이 검증 때와 다릅니다(최신을 받은 뒤).';
    const lg = gx(pdir, ['log', '--format=%H', '--', appRel(id)]); const shas = lg.ok ? lg.out.split('\n').filter(Boolean) : [];
    if (shas.length > 1) return `파생 묶음 폴더를 바꾼 커밋이 ${shas.length}개입니다 — 올린 뒤 바뀐 묶음은 받지 않습니다(새로 올려 주세요).`;
    if (rvW) { const d2 = reviseVersionOf(listVersions(pdir), rvW); if (d2) return reviseDupNote(rev, d2.id).replace(/^보류 — /, ''); }
    return null;
  };
  const vo = {};
  let apF = null; if (ap.length) { apF = path.join(tdir, `${id}.applied.json`); fs.writeFileSync(apF, JSON.stringify(ap), 'utf8'); }
  const line = rev ? `${who.person.name} ${mergeB.length ? '합본' : '수정'}` : from ? (from.line || null) : `${who.person.name} 안`;
  const vid = versionCut(pdir, { kind: 'stage_design', files: vfiles, upstream: `${b.plan.version}@${b.plan.sha256}`, ...(from ? { base: from.id } : {}), ...(b.bundle && b.bundle.id ? { bundle: String(b.bundle.id) } : {}),
    ...(apF ? { applied: apF } : {}), ...(rev ? { 'revise-of': rev, branch: true, _revise: REVISE_CUT } : {}), ...(mergeB.length ? { merge: mergeB } : {}),
    line, note: `제출 ${id}(Claude 앱) — ${String(py.intent.concept).slice(0, 120)}`, by: who.person.name, run: runF,
    submission: { id, sha256: vb.sha, account: String(x.authorId), github: who.person.github || null, name: who.person.name, channel: 'app', registered_by: man.registered_by?.github || null, original_sha256: sha }, _verify: recheck, _out: vo });
  if (!vid) { put('held', `보류 — ${vo.held || '버전을 만들지 못했습니다.'}`); return; }
  finish(vid, true);
}

// 글 없는 손상 묶음(1A·1B 넘김 — Codex 6건 4번): submissions/<번호>/의 기록을 읽지 못하거나 번호가 다르고, 버전도 아니고, 그 번호의 submit 글도 없는 묶음 — 동기화 경고 한 줄
export function brokenSubmissions(dir, posts = []) {
  const root = submissionsDir(dir); if (!fs.existsSync(root)) return [];
  const mapped = new Set(listVersions(dir).filter((v) => v.submission).map((v) => v.submission.id)); const posted = new Set(posts.filter((x) => x && x.kind === 'submit').map((x) => String(x.submission || '')));
  const out = [];
  for (const id of fs.readdirSync(root).filter((x) => SUB_ID_RE.test(x))) { if (mapped.has(id) || posted.has(id)) continue;
    let s = null; let why = null; try { s = readYaml(path.join(root, id, 'submission.yaml'), null); } catch (e) { why = `기록 형식 오류(${String(e && e.message || e).split('\n')[0].slice(0, 80)})`; }
    if (!why && (!s || typeof s !== 'object')) why = '기록(submission.yaml)이 없거나 비었습니다'; else if (!why && s.id !== id) why = '기록의 제출 번호가 폴더 이름과 다릅니다';
    if (why) out.push({ id, why }); }
  return out;
}

// 「Claude 앱에서 만들기」 시작 프롬프트 재료(설계 4-1절 「시작」) — 지금 확정 기획의 공개 가능한 요약만(팀데스크 현황에 이미 실리는 기획 버전 내용에서 뽑음 — 고객 원문·내부 자료 없음),
//  비밀처럼 보이는 값은 가리고 대외비 이름이 있으면 요약을 싣지 않음. 크기 8KB 안
export const APP_DECIDE_FIRST = ['첫 화면의 인상(무엇을 가장 먼저 보이게 할지)과 한 문장 콘셉트', '강조색 한 가지와 쓰는 자리', '제목·본문 글꼴(기본 Pretendard)과 위계', '사진·일러스트의 결과 비율(AI 생성 이미지는 쓰지 않음 — 출처 있는 사진만)', '수정할 때 지킬 것(keep) 세 가지'];
export const APP_REFS_WHERE = { domestic: ['GDWEB', '디지털 인사이트', '웹어워드코리아', 'DBCUT', 'RWDB', '레핏'], overseas: ['Awwwards', '해외 수상작·큐레이션 목록'] };
// make-together 7(리허설 R9): 커밋 안 된 기록 — 원격 없는 혼자 쓰기 저장소는 버전·대기열·확정·묶음·인계·관문 기록·본인 수정을 커밋하지 않는다(versionCut 「원격이 없으면 그대로」, 설계).
//  팀 작업(GitHub)으로 옮기기 전에 한 번에 커밋해야 기록 신뢰(recordTrusted — 커밋 주체)가 선다. doctor(tools/doctor.mjs — 같은 폴더 목록)와 현황(records)이 이 수를 알림
export const RECORD_DIRS = ['versions', 'queue', 'confirmations', 'bundles', 'handoffs', 'checks', 'revise', 'submissions', 'work/design-base.yaml', 'work/rounds.yaml'];
export function uncommittedRecords(dir) {
  if (!gx(dir, ['rev-parse', '--git-dir']).ok) return { git: false, remote: false, n: 0, files: [] };
  const st = gx(dir, ['status', '--porcelain', '--untracked-files=all', '--', ...RECORD_DIRS]);
  const files = st.ok ? st.out.split('\n').map((l) => l.slice(3).replace(/^"|"$/g, '').replace(/^.* -> /, '')).filter(Boolean) : [];
  return { git: true, remote: gx(dir, ['remote', 'get-url', 'origin']).ok, n: files.length, files: files.slice(0, 200) };
}
export const uncommittedNote = (n) => `커밋 안 된 기록 ${n}개 — 혼자 쓰기(원격 없음)는 버전·대기열·확정 기록을 커밋하지 않습니다. 팀 작업(GitHub)으로 옮기기 전에 커밋하세요: git add ${RECORD_DIRS.join(' ')} → git commit → paxis repo approve·repo create → 팀 설정 projects에 등록`;
// ── make-together 7 나.2(2026-12-01, 정리본 나.2·Codex F2): 팀원에게 주는 고객 원문 안내 — 이 한 곳에서 관리한다.
//  시작 키트(start_kit.source_rule → 팀데스크 「Claude 앱에서 만들기」·「내 PC에서 만들기」 시작 프롬프트)가 이 줄을 그대로 싣고,
//  「내 작업」 모드(skills/design/references/mine.md)·앱 스킬 입구(app-skill/entry.md)에는 같은 줄을 그대로 둔다(시험324가 글자까지 대조 — 바꾸면 세 곳을 함께).
//  40자 판정(prompt.yaml·초안이 sources/source.txt의 40자 넘는 문장과 같으면 거부)은 보조 기준이고, 주 대책은 이 안내 + GitHub 첫 올리기 전 전송 파일 목록 확인(정리본 가.5).
export const SOURCE_RULE = [
  '고객 자료 쓰는 법 — 원문은 옮기지 않고, 정제본만 씁니다.',
  '- 허용(정제본): 확정 기획 요약, 내가 다시 쓴 의도·지킬 것·지시문, 고객이 이미 공개한 사실(회사 이름·공개 사이트 주소·공개 문구).',
  '- 금지(원문): RFP·과업지시서·요청 메일·회의록·제품소개서 문장을 그대로 옮기기(짧은 문장·표·첨부 그림 포함), 고객 내부 자료 파일을 묶음·앱·저장소에 올리기, 대외비 이름.',
  '- 도구의 40자 판정(받은 원문과 40자 넘게 같은 문장 거부)은 보조 기준입니다 — 짧아도 원문이면 옮기지 않습니다. 헷갈리면 담당자에게 묻습니다.',
];
// ── 클베 B2(2026-12-02 담당자 「클로드앱으로 처리할때 … 기존에 넣었던 조건들과 의견이 같이 나와야」): 이 프로젝트에서 앞서 받은 디자인 답.
//  ③ 대기열 디자인 작업의 answers_log(계약 C1 질문·답)와, 제출로 버전이 된 내 작업·앱 작업의 design/s1-answers.yaml(같은 모양 { at, by, values, questions })을 모은다.
//  같은 뜻의 질문은 같은 ID(S1-ref·want·avoid·brand·check — 가장 최근 답), 프로젝트마다 다른 추가 질문(S1-q…)·카드는 「ID + 질문 문장」으로 따로 둔다.
//  지금 확정 기획과 다른 기획 때 받은 답은 older로 표시. 빈 답·건너뜀은 싣지 않는다(시작 프롬프트에서 「아직 답 없음」으로 묻게). 팀원이 팀데스크에 쓴 글이라 원문 그대로 싣되 비밀 패턴은 가림.
export const PRIOR_FIXED_IDS = ['S1-ref', 'S1-want', 'S1-avoid', 'S1-brand', 'S1-check'];
export function priorAnswers(dir, curPlan = null) {
  const cut = (s0, n) => { const s1 = String(s0 ?? '').replace(/\r/g, '').trim(); return s1.length > n ? `${s1.slice(0, n)}…` : s1; };
  const optLabel = (q, v) => { const o = [].concat((q && q.options) || []).find((x) => x && String(x.id) === String(v)); return o && o.label ? `${v} — ${o.label}` : String(v); };
  const rows = [];
  const take = (ent, plan, from) => {
    if (!ent || typeof ent !== 'object' || !ent.values || typeof ent.values !== 'object') return;
    const qs = new Map([].concat(ent.questions || []).filter((q) => q && q.id).map((q) => [String(q.id), q]));
    for (const [id, v] of Object.entries(ent.values)) {
      if (v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)) continue;
      const q = qs.get(id) || null; const ans = Array.isArray(v) ? v.map((x) => optLabel(q, x)).join(', ') : q && q.kind === 'card' ? optLabel(q, v) : String(v);
      rows.push({ id, q: cut(q && q.text, 160), a: cut(ans, 600), by: ent.by || null, at: ent.at || null, plan: plan || null, from });
    }
  };
  for (const j of queueAll(dir)) { if (!/^stage_design/.test(String(j.job || ''))) continue; for (const ent of [].concat(j.answers_log || [])) take(ent, j.pin && j.pin.plan && j.pin.plan.version, '대기열'); }
  for (const m of listVersions(dir)) {
    if (m.kind !== 'stage_design') continue; const f = [].concat(m.files || []).find((x) => x && x.path === 'design/s1-answers.yaml'); if (!f) continue;
    let y = null; try { y = readYaml(path.join(versionsDir(dir), m.id, 'files', f.stored), null); } catch { y = null; }
    for (const ent of [].concat(y && Array.isArray(y.log) ? y.log : y ? [y] : [])) take({ by: m.by || null, ...ent, at: (ent && ent.at) || m.created_at || null }, (m.based_on && m.based_on.plan && m.based_on.plan.version) || (m.upstream && m.upstream.version) || null, '제출');
  }
  const key = (r) => (PRIOR_FIXED_IDS.includes(r.id) ? r.id : `${r.id}\u0000${r.q}`);
  const last = new Map(); for (const r of rows.sort((x, y) => String(x.at || '').localeCompare(String(y.at || '')))) last.set(key(r), r);
  let out = [...last.values()].map((r) => ({ ...r, older: !!(curPlan && r.plan && r.plan !== curPlan) }))
    .sort((x, y) => { const ix = PRIOR_FIXED_IDS.indexOf(x.id); const iy = PRIOR_FIXED_IDS.indexOf(y.id); return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy) || String(x.at || '').localeCompare(String(y.at || '')); });
  out = redactDeep(out, []); { const flat = JSON.stringify(out).toLowerCase(); if (CONFIDENTIAL_NAMES.some((n) => flat.includes(String(n).toLowerCase()))) return []; }
  while (JSON.stringify(out).length > 6000 && out.length > 5) out = out.slice(0, -1);
  return out;
}
export function appStartKit(dir) {
  const cur = currentConfirmed(dir, 'stage_plan'); if (!cur || cur.stale) return null; const pm = readVersion(dir, cur.version); if (!pm || pm.kind !== 'stage_plan') return null;
  let c = null; try { const pe = planContentEntry(pm); if (pe) { const f = path.join(versionsDir(dir), pm.id, 'files', pe.stored); if (fs.statSync(f).size <= 200 * 1024) c = JSON.parse(fs.readFileSync(f, 'utf8')); } } catch { c = null; }
  const cut = (s0, n) => String(s0 ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  let summary = c && typeof c === 'object' ? { summary: cut(c.summary, 300), screens: [].concat(c.screens || []).filter((s0) => s0 && typeof s0 === 'object').slice(0, 20).map((s0) => ({ id: cut(s0.id, 20), name: cut(s0.name, 60), purpose: cut(s0.purpose, 160) })), scenes: [].concat(c.scenes || []).filter((s0) => s0 && typeof s0 === 'object').slice(0, 12).map((s0) => { const paths = scenePathLines(s0); return { no: Number(s0.no) || null, title: cut(s0.title, 60), goal: cut(s0.goal, 120), screen: cut(s0.screen, 20), ...(paths.length ? { paths } : {}) }; }) } : null;
  if (summary) { summary = redactDeep(summary, []); const flat = JSON.stringify(summary).toLowerCase(); if (CONFIDENTIAL_NAMES.some((n) => flat.includes(String(n).toLowerCase()))) summary = null; }
  if (summary && JSON.stringify(summary).length > 8000) for (const s0 of summary.scenes) if (s0.paths) s0.paths = s0.paths.slice(0, 3); // 흐름 줄을 먼저 줄임(장면을 지우기 전에)
  while (summary && JSON.stringify(summary).length > 8000 && (summary.screens.length > 3 || summary.scenes.length > 3)) { summary.screens = summary.screens.slice(0, Math.max(3, summary.screens.length - 3)); summary.scenes = summary.scenes.slice(0, Math.max(3, summary.scenes.length - 3)); }
  // make-together 7(리허설 R10): 준비된 기준 묶음이 있으면 시작 프롬프트의 prompt.yaml 틀 based_on.bundle과 「나머지 화면은 기준 묶음의 토큰·컴포넌트로」 한 줄의 재료
  const lb = latestBundle(dir); const bundle = lb && lb.status === 'ready' && lb.sha256 ? { id: lb.id, sha256: lb.sha256 } : null;
  // make-together 5: 담당자 PC의 P.AXIS 버전(「내 PC에서 만들기」 버전 확인 줄)·앱 스킬 상태(「Claude 앱에서 만들기」의 앱 스킬 버전 확인 줄·「다시 뽑기」 경고 — 4a 넘김)
  return { plan: { version: pm.id, sha256: pm.sha256 }, bundle, summary, decide_first: APP_DECIDE_FIRST, refs_where: APP_REFS_WHERE, skill: 'P.AXIS 앱', skill_name: 'paxis-app', submit: ['정적 HTML(화면마다 <화면 번호>.html — 스크립트로 그리지 않음)', 'prompt.yaml(제작 프롬프트 — 계약 C9)', 'assets.yaml(쓴 사진·글꼴의 출처·라이선스)', '쓴 로컬 사진·글꼴 파일'],
    plugin_version: pluginVersion(), app_skill: appSkillBrief(), source_rule: SOURCE_RULE, prior_answers: priorAnswers(dir, pm.id) };
}
// 앱 스킬 상태 요약(현황·시작 프롬프트용) — 담당자 PC의 앱 스킬 폴더(PAXIS_APP_SKILL_DIR, 없으면 라이브러리 dist/app-skill — app-skill build 기본 출력)를 본다.
//  담당자가 이 폴더를 뽑아 조직 스킬로 올리므로 「게시한 앱 스킬」의 대리 근거다(실제 조직 스킬 내용은 도구가 볼 수 없음 — 구축 기록 5단계 추천안). 한 번 계산해 같은 실행 안에서 다시 씀
const APP_SKILL_BRIEF = new Map();
export function appSkillBrief() {
  const out = path.resolve(process.env.PAXIS_APP_SKILL_DIR || appSkillDefaultOut());
  if (APP_SKILL_BRIEF.has(out)) return APP_SKILL_BRIEF.get(out);
  let r; try { const s = appSkillStatus({ out }); r = { state: s.state, plugin_version: s.plugin_version || null, current_version: s.current_version || pluginVersion() || null, source_sha12: s.source_sha256 ? String(s.source_sha256).slice(0, 12) : null, built_at: s.built_at || null }; }
  catch (e) { r = { state: 'broken', plugin_version: null, current_version: pluginVersion() || null, source_sha12: null, built_at: null }; }
  APP_SKILL_BRIEF.set(out, r); return r;
}
// ── make-together 5: 제출 링크·플러그인 버전(설계 6-1·13절, 1A 넘김 4번)
// 팀 설정 teamdesk_url(claude.ai https 주소만) → 팀데스크 디자인 단계에서 「내 작업 제출」을 열고 제출 코드를 채우는 링크(#/w/<프로젝트>/design?submit=<코드>)
export function submitDeskLink(url, key, code, slug = 'design') { // make-together 6: 단계 화면 경로(plan·design·dev)
  let u; try { u = new URL(String(url || '')); } catch { return null; }
  if (u.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*claude\.ai$/i.test(u.hostname)) return null;
  return `${u.origin}${u.pathname}#/w/${encodeURIComponent(String(key))}/${['plan', 'design', 'dev'].includes(slug) ? slug : 'design'}?submit=${encodeURIComponent(String(code))}`;
}
// 버전 비교(점으로 나눈 숫자) — a가 b보다 낮으면 true(읽지 못하면 false)
export function pluginBehind(a, b) {
  const p = (v) => (/^\d+(?:\.\d+){0,3}$/.test(String(v || '').trim()) ? String(v).trim().split('.').map(Number) : null); const x = p(a); const y = p(b); if (!x || !y) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0; } return false;
}
// 동기화 결과 문구 꼬리: 만든 PC의 플러그인 버전이 담당자 PC와 다르면(제출은 그대로 받음)
export const pluginDiffNote = (made, desk) => (made && desk && String(made) !== String(desk) ? ` · 만든 PC의 P.AXIS ${made}(담당자 PC ${desk}) — 다르면 결과가 어긋날 수 있어 업데이트를 권합니다` : '');
// 팀 기준 플러그인 버전: 팀 설정 plugin_version(관리자가 적음, 선택)과 이 프로젝트 제출 묶음들에 기록된 버전 중 가장 높은 것
export function teamPluginBaseline(dir, TM) {
  const vs = []; if (TM && TM.data && TM.data.plugin_version) vs.push(String(TM.data.plugin_version));
  const root = submissionsDir(dir); if (fs.existsSync(root)) for (const x of fs.readdirSync(root).filter((y) => SUB_ID_RE.test(y))) { try { const s = readYaml(path.join(root, x, 'submission.yaml'), null); if (s && s.plugin_version) vs.push(String(s.plugin_version)); } catch { /* 손상 묶음은 건너뜀 */ } }
  return vs.reduce((m0, v) => (!m0 || pluginBehind(m0, v) ? v : m0), null);
}

// ── make-together 5(2026-12-01): 「P.AXIS 앱」 상태 — cmd/app-skill.mjs에서 옮김(팀데스크 현황 start_kit·시작 프롬프트·doctor가 함께 쓰게 — 모듈 순환 금지).
//  appSkillStatus({ lib, out }) → { state: fresh|stale|broken|missing, reasons, plugin_version, current_version, sha256 } · 추출(build)은 cmd/app-skill.mjs 그대로
export const APP_SKILL_RULES = 'app-skill-2'; // 추출 규칙 판 — 규칙을 바꾸면 올림(원본 지문에 들어가 이전 앱 스킬이 「다시 뽑기」가 됨)
export const APP_SKILL_LOCK = 'app-skill.lock.yaml';
export const appSkillDefaultOut = (lib = LIB) => path.join(lib, 'dist', 'app-skill');
export const asWalk = (d, rel = '') => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? asWalk(path.join(d, e.name), rel ? `${rel}/${e.name}` : e.name) : [rel ? `${rel}/${e.name}` : e.name])) : []);
export const asFh = (p) => sha256(fs.readFileSync(p));
export const asListHash = (pairs) => sha256(JSON.stringify([...pairs].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))));
function readManifest(lib) {
  const p = path.join(lib, 'app-skill', 'manifest.yaml');
  if (!fs.existsSync(p)) return { errs: [`포함 목록이 없습니다: app-skill/manifest.yaml`] };
  let m; try { m = YAML.parse(fs.readFileSync(p, 'utf8')) || {}; } catch (e) { return { errs: [`포함 목록을 읽지 못했습니다: ${e.message}`] }; }
  const errs = [];
  const docs = Array.isArray(m.docs) ? m.docs : []; if (!docs.length) errs.push('포함 목록 docs가 비었습니다');
  const outs = new Set();
  for (const d of docs) {
    if (!d || !d.src || !d.out || !d.title) { errs.push(`포함 항목에 src·out·title이 모두 있어야 합니다: ${JSON.stringify(d)}`); continue; }
    if (!/^references\/[\w./-]+\.md$/.test(d.out) || d.out.includes('..') || /(^|\/)SKILL\.md$/i.test(d.out)) errs.push(`앱 스킬 경로는 references/…/*.md(SKILL.md 아님)여야 합니다: ${d.out}`);
    if (outs.has(d.out)) errs.push(`앱 스킬 경로가 겹칩니다: ${d.out}`); outs.add(d.out);
    if (!fs.existsSync(path.join(lib, d.src))) errs.push(`원본이 없습니다: ${d.src}`);
  }
  if (!/^[a-z0-9-]{1,64}$/.test(String(m.name || ''))) errs.push(`스킬 이름(name)은 영문 소문자·숫자·하이픈 64자 이내: ${m.name}`);
  return { m, docs, errs, sha: asFh(p) };
}
// 다루는 스킬·에이전트의 문서 전부 — 포함·제외 어느 쪽에도 없는 새 원본이 있으면 정하게 함
function coveredFiles(lib, m) {
  return [...(m.skills || []).flatMap((s) => asWalk(path.join(lib, 'skills', s)).map((f) => `skills/${s}/${f}`)), ...(m.agents || []).map((a) => `agents/${a}.md`).filter((f) => fs.existsSync(path.join(lib, f)))]
    .filter((f) => /\.(md|ya?ml|json|html?)$/i.test(f)).sort();
}
const appPluginVersion = (lib) => { try { return JSON.parse(fs.readFileSync(path.join(lib, '.claude-plugin', 'plugin.json'), 'utf8')).version || null; } catch { return null; } };

// 원본 지문의 재료 — build와 check가 같은 함수로 계산
export function appSourceState(lib) {
  const r = readManifest(lib); if (r.errs.length && !r.m) return { errs: r.errs };
  const entryP = path.join(lib, String(r.m.entry || 'app-skill/entry.md'));
  const covered = coveredFiles(lib, r.m);
  const sources = r.docs.filter((d) => d && d.src && fs.existsSync(path.join(lib, d.src))).map((d) => ({ src: d.src, out: d.out, sha256: asFh(path.join(lib, d.src)) }));
  const st = { rules: APP_SKILL_RULES, plugin_version: appPluginVersion(lib), manifest: { path: 'app-skill/manifest.yaml', sha256: r.sha }, entry: { path: String(r.m.entry || 'app-skill/entry.md'), sha256: fs.existsSync(entryP) ? asFh(entryP) : null }, covered, sources };
  st.source_sha256 = sha256(JSON.stringify({ rules: st.rules, plugin_version: st.plugin_version, manifest: st.manifest.sha256, entry: st.entry.sha256, covered: st.covered, sources: st.sources.map((s) => [s.src, s.out, s.sha256]) }));
  return { ...r, st, entryP };
}
export function appSkillStatus({ lib = LIB, out } = {}) {
  lib = path.resolve(lib); out = path.resolve(out || appSkillDefaultOut(lib));
  const lp = path.join(out, APP_SKILL_LOCK);
  if (!fs.existsSync(lp)) return { state: 'missing', reasons: [`앱 스킬이 없습니다: ${out}`], out };
  let lock; try { lock = YAML.parse(fs.readFileSync(lp, 'utf8')) || {}; } catch (e) { return { state: 'broken', reasons: [`앱 스킬 기록을 읽지 못했습니다: ${e.message}`], out }; }
  const base = { out, plugin_version: lock.plugin_version || null, sha256: lock.sha256 || null, source_sha256: lock.source_sha256 || null, built_at: lock.built_at || null };
  // ① 앱 스킬 파일이 기록과 같은가(손댐·빠짐·더해짐)
  const broken = [];
  const recs = Array.isArray(lock.files) ? lock.files : [];
  const have = new Set(asWalk(out).filter((f) => f !== APP_SKILL_LOCK));
  for (const f of recs) { const p = path.join(out, f.path); if (!fs.existsSync(p)) broken.push(`빠진 파일: ${f.path}`); else if (asFh(p) !== f.sha256) broken.push(`바뀐 파일: ${f.path}`); have.delete(f.path); }
  for (const f of have) broken.push(`기록에 없는 파일: ${f}`);
  if (recs.length && asListHash(recs.map((f) => [f.path, f.sha256])) !== lock.sha256) broken.push('앱 스킬 전체 지문이 기록과 다릅니다');
  // ② 원본이 바뀌었나
  const stale = [];
  const s = appSourceState(lib);
  if (!s.st) stale.push(...s.errs);
  else {
    const st = s.st;
    if (lock.rules !== st.rules) stale.push(`추출 규칙 ${lock.rules} → ${st.rules}`);
    if (lock.plugin_version !== st.plugin_version) stale.push(`플러그인 버전 ${lock.plugin_version} → ${st.plugin_version}`);
    if (lock.manifest?.sha256 !== st.manifest.sha256) stale.push('포함 목록이 바뀜: app-skill/manifest.yaml');
    if (lock.entry?.sha256 !== st.entry.sha256) stale.push(`입구 틀이 바뀜: ${st.entry.path}`);
    const old = new Map((lock.sources || []).map((x) => [x.src, x]));
    for (const x of st.sources) { const o = old.get(x.src); if (!o) stale.push(`새로 넣는 원본: ${x.src}`); else if (o.sha256 !== x.sha256) stale.push(`원본이 바뀜: ${x.src}`); else if (o.out !== x.out) stale.push(`앱 스킬 경로가 바뀜: ${x.src}`); old.delete(x.src); }
    for (const x of old.keys()) stale.push(`빠진 원본: ${x}`);
    const oc = new Set(lock.covered || []);
    for (const f of st.covered) if (!oc.has(f)) stale.push(`새 원본 문서(포함·제외 정하기): ${f}`);
    for (const f of oc) if (!st.covered.includes(f)) stale.push(`없어진 원본 문서: ${f}`);
    if (!stale.length && lock.source_sha256 !== st.source_sha256) stale.push('원본 지문이 다릅니다');
    base.current_version = st.plugin_version; base.current_source_sha256 = st.source_sha256;
  }
  if (broken.length) return { ...base, state: 'broken', reasons: [...broken, ...stale] };
  if (stale.length) return { ...base, state: 'stale', reasons: stale };
  return { ...base, state: 'fresh', reasons: [] };
}

// ---------- 디자인 두 번 확정(2026-12-02 — 설계 docs/paxis-design-two-confirm.md 2차, Codex 검토 REV-design-two-confirm, 계약 C13) ----------
//  기준 시안(메인) + 대표 서브 → ① 제안 확정(proposals/P-…) → ② 고객 컨펌(확정 권한자가 기록 — proposals/P-….client.yaml) → ③ 나머지 화면(일괄 제작) → ④ 최종 확정(기존 디자인 확정 그대로).
//  ①·②는 기존 확정 기록(confirmations/·currentConfirmed)과 따로 둔다 — 개발 열림·기준 바뀜·인계·다운스트림 영향은 ④만 본다(F1).
//  「컨펌 전 나머지 화면 막기」는 판정 함수 하나(nextAllowed)로 — 팀데스크 버튼(현황 two.allowed)·동기화 접수·queue take/list·desk pending(queueReady)이 같은 함수(F4)
export const TWO_CONFIRM_KINDS = ['round-start', 'proposal-confirm', 'proposal-subs', 'client-ok', 'client-more', 'client-fix', 'batch-next', 'batch-pause', 'batch-resume']; // 운영자 동기화만 처리하는 글(desk pending 작업 글·팀원 동기화 제외·의견 아님)
export const CLIENT_RESULTS = { 'client-ok': 'ok', 'client-more': 'more', 'client-fix': 'fix' };
export const CLIENT_RESULT_KO = { ok: '고객 컨펌 받음', more: '고객 추가 요청', fix: '고객 수정 요청' };
export const PROPOSAL_SUBS_HEAVY = 3; // 대표 서브가 이 수를 넘으면 안내만(막지 않음 — 2026-12-02 담당자)
export const PROPOSAL_ID_RE = /^P-\d{3,}$/;
export const proposalsDir = (dir) => path.join(dir, 'proposals');
const PROP_HEAD = '# 제안 확정(①) 한 건 — 디자인 두 번 확정(계약 C13). 운영자 동기화가 확정 권한 계정을 확인해 씀. 손으로 고치지 않는다(상태 status만 다음 제안 확정 때 superseded로 바뀜)';
const CLIENT_HEAD = '# 고객 컨펌 기록(②) — 확정 권한자가 「고객 컨펌 받음·추가 요청·수정 요청」을 기록함(고객 본인 인증 아님, 계약 C13). 운영자 동기화만 씀';
const PREP_HEAD = '# 제안 준비 — 메인·대표 서브 목록(계약 C13). 디렉터(디자인 확정 권한자)의 「대표 서브 추가·빼기」와 고객 추가 요청이 바꿈. 손으로 고치지 않는다';
export function readProposalPrep(dir) { let y = null; try { y = readYaml(path.join(proposalsDir(dir), 'next.yaml'), null); } catch { y = null; } const o = y && typeof y === 'object' ? y : {}; return { main: o.main ? String(o.main) : null, subs: [...new Set([].concat(o.subs || []).map(String))], log: Array.isArray(o.log) ? o.log : [], exists: !!y }; }
export function writeProposalPrep(dir, prep) { fs.mkdirSync(proposalsDir(dir), { recursive: true }); writeYaml(path.join(proposalsDir(dir), 'next.yaml'), { main: prep.main, subs: prep.subs, log: (prep.log || []).slice(-100) }, PREP_HEAD); }
export function readProposal(dir, id) { if (!PROPOSAL_ID_RE.test(String(id || ''))) return null; let p = null; try { p = readYaml(path.join(proposalsDir(dir), `${id}.yaml`), null); } catch { p = null; } return p && p.id === id ? p : null; }
export function listProposals(dir) { const d = proposalsDir(dir); if (!fs.existsSync(d)) return []; return fs.readdirSync(d).map((f) => f.replace(/\.yaml$/, '')).filter((x) => PROPOSAL_ID_RE.test(x)).sort((a, b) => seqOf(a) - seqOf(b)).map((x) => readProposal(dir, x)).filter(Boolean); }
// 제안 지문 — 다음 제안 확정 때 바뀌는 상태 칸(status·superseded_*)은 빼고(고객 컨펌이 묶이는 대상)
export const proposalHash = (p) => { if (!p) return null; const { status: _s, superseded_by: _b, superseded_at: _a, ...core } = p; return objHash(core); };
// 지금 제안 = 취소되지 않은 가장 큰 번호(저장한 status보다 이 계산이 기준 — 칸을 손으로 바꿔도 앞 제안이 되살아나지 않음)
export function activeProposal(dir) { const xs = listProposals(dir).filter((p) => p.status !== 'cancelled'); return xs[xs.length - 1] || null; }
export const clientRecFile = (dir, id) => path.join(proposalsDir(dir), `${id}.client.yaml`);
export function readClientRec(dir, id) { if (!PROPOSAL_ID_RE.test(String(id || ''))) return null; let c = null; try { c = readYaml(clientRecFile(dir, id), null); } catch { c = null; } return c && c.proposal === id ? c : null; }
// 두 번 확정을 쓰는 프로젝트인가 — 대표 서브를 한 번이라도 골랐거나 제안이 있으면. 아니면 옛 「다음 화면」(purpose 없는 요청)·최종 확정이 예전 그대로(기존 동작 유지)
export const proposalsEngaged = (dir) => fs.existsSync(path.join(proposalsDir(dir), 'next.yaml')) || listProposals(dir).length > 0;
export function versionScreens(dir, m) { if (!m) return new Set(); const sf = designVersionFile(dir, m, 'shots.yaml'); let xs = []; try { xs = sf ? [].concat(readYaml(sf, []) || []).filter(Boolean) : []; } catch { xs = []; } return new Set(xs.map((x) => String(x.screen || '')).filter(Boolean)); }
export function designLineage(dir, id, vs0 = null) { const byId = new Map((vs0 || listVersions(dir)).filter((v) => v.kind === 'stage_design').map((v) => [v.id, v])); const out = []; const seen = new Set(); let cur = id; while (cur && byId.has(cur) && !seen.has(cur)) { seen.add(cur); out.push(cur); cur = byId.get(cur).based_on; } return out; }
// 지금 기획의 화면·메인·대표 서브(메인 = 제안 준비의 main, 없으면 기획 첫 화면)
export function twoPlan(dir) {
  const pl = currentConfirmed(dir, 'stage_plan'); const screens = pl ? planScreensOf(dir, pl.version) : []; const prep = readProposalPrep(dir);
  const main = prep.main && screens.includes(prep.main) ? prep.main : screens[0] || null; const subs = prep.subs.filter((s) => screens.includes(s) && s !== main);
  return { plan: pl ? { version: pl.version, sha256: pl.sha256 } : null, screens, main, subs, set: main ? [main, ...subs] : [...subs], prep };
}
// ── 회차(2026-12-02 설계 docs/paxis-flow-first-delivery.md 2차 — 고객 컨펌 단계 없음. 고객 컨펌은 P.AXIS 밖에서 받는다)
//  1차: 메인 + 고른 서브 → 디자인 확정(그 화면만) → 개발 → 서지 게시. 2차부터: 「N차 작업 시작」(붙여 넣은 수정 사항 원문 + 추가 화면) → 앞 회차 화면 + 추가 화면으로 다시 확정 → 개발 → 서지 다음 버전
//  누가: 프로젝트 팀원 누구나(담당자 승인·담당자 PC 단계 없음). 기록 work/rounds.yaml(2차부터 한 줄씩)
export const roundsFile = (dir) => path.join(dir, 'work', 'rounds.yaml');
const ROUNDS_HEAD = '# 작업 회차(2차부터) — 팀데스크 「N차 작업 시작」을 동기화가 씁니다. 수정 사항은 붙여 넣은 원문 그대로. 손으로 고치지 않습니다.';
export function readRounds(dir) { let y = null; try { y = readYaml(roundsFile(dir), null); } catch { y = null; } return [].concat((y && y.rounds) || []).filter((r) => r && Number(r.n) >= 2).sort((a, b) => Number(a.n) - Number(b.n)); }
export const ROUND_PURPOSES = { revise: '제안 수정', site: '전체 사이트 구축' };
// 회차 n의 GEO 적용 — 1차는 언제나 끔. 그 회차까지 「전체 사이트 구축」이 한 번이라도 있었으면 켬(이어받음). 목적이 없는 예전 기록은 제안 수정
export function roundGeo(dir, n, RS0 = null) { if (Number(n) < 2) return false; return (RS0 || readRounds(dir)).some((r) => Number(r.n) <= Number(n) && r.purpose === 'site'); }
export function currentRound(dir) {
  const T = twoPlan(dir); const RS = readRounds(dir); const last = RS[RS.length - 1];
  if (!last) return { n: 1, screens: T.set, add: [], base: [], notes: null, by: null, at: null, from: null, purpose: null, geo: false };
  const inPlan = (s) => T.screens.includes(s); const base = [].concat(last.base || []).map(String); const add = [].concat(last.add || []).map(String).filter(inPlan);
  return { n: Number(last.n), screens: [...new Set([...base.filter(inPlan), ...add])], add, base, notes: last.notes || null, by: last.by || null, at: last.at || null, from: last.from || null, purpose: last.purpose === 'site' ? 'site' : 'revise', geo: roundGeo(dir, last.n, RS) };
}
export function deploysOf(dir) { let y = null; try { y = readYaml(path.join(dir, 'deployments.yaml'), null); } catch { y = null; } return [].concat((y && y.deployments) || []).filter(Boolean); }
export const publishForbidden = (dir) => (((readYaml(path.join(dir, 'project.yaml'), {}) || {}).publish) || {}).public === 'forbidden';
// 지금 회차의 진행: 디자인 확정(이 회차 인계) → 개발 확정(그 뒤) → 서지 게시(그 개발 확정본). 공개 금지 프로젝트는 서지 게시 없이 개발 확정까지
export function roundState(dir, R0 = null) {
  const R = R0 || currentRound(dir); const lh = latestHandoff(dir); const dc = currentConfirmed(dir, 'stage_design'); const vc = currentConfirmed(dir, 'stage_dev');
  const design = !!(lh && Number(lh.round || 1) === R.n && dc && !dc.stale && dc.version === lh.design_version);
  const dev = !!(design && vc && !vc.stale && String(vc.at || '') >= String(dc.at || ''));
  const dep = dev ? deploysOf(dir).filter((x) => x.stage_version === vc.version && ['published', 'dry-run', 'approved'].includes(x.status)).pop() || null : null;
  const forbidden = publishForbidden(dir);
  return { n: R.n, design, dev, deploy: dep ? { id: dep.id, url: dep.url, at: dep.at, by: dep.by || null, version: dep.version, dry: dep.status === 'dry-run' } : null, forbidden, handoff: lh ? lh.id : null, dev_version: dev ? vc.version : null, can_next: !!(dev && (dep || forbidden)) };
}
// 「N차 작업 시작」 — 지금 회차를 서지 게시까지(공개 금지 프로젝트는 개발 확정까지) 마쳤을 때만. 수정 사항은 원문 그대로, 추가 화면은 기획에 있고 앞 회차 인계에 없는 것만. 같은 글(req)은 한 번만
//  목적(purpose): revise 제안 수정 | site 전체 사이트 구축 — 이미 GEO가 켜진 뒤면 전체 사이트 구축으로 이어받음. 목적 없이 온 글(예전 팀데스크)은 제안 수정
export function roundStart(dir, { text = '', screens = [], by = null, account = null, req = null, at = null, purpose = null }) {
  const T = twoPlan(dir); if (!T.plan) return { ok: false, note: '기획이 아직 확정되지 않았습니다.' };
  const all = readRounds(dir); const dupR = req ? all.find((r) => r.req === req) : null; if (dupR) return { ok: true, dup: true, rec: dupR, note: `이미 ${dupR.n}차 작업을 시작했습니다.` };
  const R = currentRound(dir); const S = roundState(dir, R);
  if (!S.can_next) return { ok: false, note: S.forbidden ? `${R.n}차 개발을 확정한 뒤에 ${R.n + 1}차 작업을 시작합니다.` : `${R.n}차를 서지 게시까지 마친 뒤에 ${R.n + 1}차 작업을 시작합니다(지금: ${!S.design ? '디자인 확정 전' : !S.dev ? '개발 확정 전' : '서지 게시 전'}).` };
  const notes = String(text || '').trim().slice(0, 8000); const lh = latestHandoff(dir); const base = lh ? (lh.screens || []).map((x) => String(x.screen)) : R.screens;
  const add = [...new Set([].concat(screens || []).map(String))].filter((s) => T.screens.includes(s) && !base.includes(s));
  if (!notes && !add.length) return { ok: false, note: '수정 사항을 붙여 넣거나 추가할 화면을 하나 이상 골라 주세요.' };
  const pp = R.geo ? 'site' : purpose === 'site' ? 'site' : 'revise';
  const rec = { n: R.n + 1, purpose: pp, notes: notes || null, add, base, from: { round: R.n, handoff: lh ? { id: lh.id, sha256: lh.sha256 || null } : null, dev: S.dev_version, deploy: S.deploy ? S.deploy.id : null }, by, account, at: at || now(), ...(req ? { req } : {}) };
  fs.mkdirSync(path.dirname(roundsFile(dir)), { recursive: true }); writeYaml(roundsFile(dir), { rounds: [...all, rec] }, ROUNDS_HEAD);
  return { ok: true, rec, note: `${rec.n}차 작업을 시작했습니다(${ROUND_PURPOSES[pp]}${pp === 'site' ? ' — GEO 기본 적용' : ''}) — 수정 사항 ${notes ? '있음' : '없음'} · 추가 화면 ${add.length}개${add.length ? `(${add.join(', ')})` : ''}` };
}
// 지금 디자인의 앞머리 — 마지막 기준 시안과 그 계보에서 가장 최근 버전(나머지 화면·대표 서브가 붙는 곳)
export function designHead(dir, vs0 = null) {
  const vs = (vs0 || listVersions(dir)).filter((v) => v.kind === 'stage_design').sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const bases = (readYaml(path.join(dir, 'work', 'design-base.yaml'), null) || {}).bases || []; const b = bases[bases.length - 1]; if (!b) return null;
  const tips = vs.filter((v) => designLineage(dir, v.id, vs).includes(b.version)); return tips[tips.length - 1] || vs.find((v) => v.id === b.version) || null;
}
// 그 버전이 지금 기준 묶음 기준인가(기준 시안 자체이거나 묶음으로 만든 버전)
export function bundleOk(dir, m) { const lb = latestBundle(dir); if (!lb || lb.status !== 'ready') return { ok: false, note: '기준 묶음이 아직 없습니다 — 기준 시안을 정하고 묶음이 만들어진 뒤 확정합니다.' }; const self = lb.base_version === m.id && (!lb.base_sha256 || lb.base_sha256 === m.sha256); const ref = m.bundle_ref && m.bundle_ref.id === lb.id && m.bundle_ref.sha256 === lb.sha256; return self || ref ? { ok: true, lb } : { ok: false, lb, note: `기준 바뀜 — 이 버전은 ${m.bundle_ref ? m.bundle_ref.id : '기준 묶음 없음'} 기준이고 지금 기준 묶음은 ${lb.id}입니다.` }; }
// ① 제안 확정을 할 수 있나(기록하지 않고 조건만 — write면 관문 판정 기록을 남김): 메인 + 대표 서브가 모두 있음 · 관문(C11 — 확정 관문 중 인계 조건 뺀 같은 판정 = gate base) · 기준 묶음 ready · 지금 기획 기준
export function proposalCheck(dir, m, { write = false, by = null } = {}) {
  if (!m || m.kind !== 'stage_design') return { ok: false, note: '디자인 버전만 제안 확정합니다.' };
  const iv = versionIntact(dir, m); if (!iv.ok) return { ok: false, note: `버전 ${m.id}의 파일이 만든 뒤 바뀌었습니다(${iv.bad.slice(0, 3).join(', ') || '지문'}) — 제안 확정하지 않습니다.` };
  const T = twoPlan(dir); if (!T.plan) return { ok: false, note: '기획이 아직 확정되지 않았습니다.' };
  if (!m.upstream || m.upstream.version !== T.plan.version) return { ok: false, note: `기준 바뀜 — 이 버전은 기획 ${m.upstream ? m.upstream.version : '확정 전'} 기준이고 지금 확정 기획은 ${T.plan.version}입니다.` };
  const have = versionScreens(dir, m); const lack = T.set.filter((s) => !have.has(s)); if (lack.length) return { ok: false, note: `제안할 화면이 이 버전에 아직 없습니다(${lack.join(', ')}) — 대표 서브를 만든 버전으로 제안 확정해 주세요.` };
  const bo = bundleOk(dir, m); if (!bo.ok) return { ok: false, note: bo.note };
  const g = gateRun(dir, m, 'base', { write, by }); if (!g.verdict.ok) return { ok: false, gate: g, note: gateNote(g.verdict, 'base').replace(/^기준 시안이 되려면/, '제안 확정이 되려면') };
  return { ok: true, screens: T.set, plan: T.plan, bundle: { id: bo.lb.id, sha256: bo.lb.sha256 }, gate: g.id ? { id: g.id, sha256: g.hash } : null };
}
// 고객 컨펌 효력(F3): 지금 제안에 대한 result ok이고, 그 제안의 버전 지문·기획·기준 묶음이 지금과 같고, 기록이 운영자 기록(recordTrusted)일 때만 valid
export function clientState(dir) {
  const P = activeProposal(dir); const all = listProposals(dir);
  if (!P) return { valid: false, stage: all.length ? 'cancelled' : 'prep', why: '제안 확정 전입니다' };
  const base = { proposal: { id: P.id, version: P.version, screens: P.screens || [], sha256: proposalHash(P) } };
  const tp = recordTrusted(dir, `proposals/${P.id}.yaml`); if (!tp.ok) return { ...base, valid: false, stage: 'untrusted', why: `제안 기록을 믿을 수 없습니다 — ${tp.why}`, retry: !!tp.retry };
  const c = readClientRec(dir, P.id); if (!c) return { ...base, valid: false, stage: 'wait_client', why: `고객 컨펌 전입니다(${P.id})` };
  const tc = recordTrusted(dir, `proposals/${P.id}.client.yaml`); if (!tc.ok) return { ...base, client: { result: c.result }, valid: false, stage: 'untrusted', why: `고객 컨펌 기록을 믿을 수 없습니다 — ${tc.why}`, retry: !!tc.retry };
  const cl = { result: c.result, by: c.by || null, at: c.at || null, screens: c.screens || [], note: c.note || null };
  if (c.result !== 'ok') return { ...base, client: cl, valid: false, stage: c.result === 'more' ? 'client_more' : 'client_fix', why: `${CLIENT_RESULT_KO[c.result] || c.result}을(를) 받았습니다${(c.screens || []).length ? `(${c.screens.join(', ')})` : ''} — 반영한 뒤 다시 제안 확정합니다` };
  if (c.proposal_sha256 !== base.proposal.sha256) return { ...base, client: cl, valid: false, stage: 'changed', why: `고객 컨펌이 묶인 제안(${P.id}) 기록이 바뀌었습니다 — 다시 기록해 주세요` };
  const pl = currentConfirmed(dir, 'stage_plan'); if (!pl || !P.plan || pl.version !== P.plan.version || (P.plan.sha256 && pl.sha256 && pl.sha256 !== P.plan.sha256)) return { ...base, client: cl, valid: false, stage: 'changed', why: `기획 확정이 바뀌었습니다(${P.plan ? P.plan.version : '-'} → ${pl ? pl.version : '없음'}) — 다시 제안 확정합니다` };
  const lb = latestBundle(dir); if (!lb || lb.status !== 'ready' || !P.bundle || lb.id !== P.bundle.id || lb.sha256 !== P.bundle.sha256) return { ...base, client: cl, valid: false, stage: 'changed', why: `기준 묶음이 바뀌었습니다(${P.bundle ? P.bundle.id : '-'} → ${lb ? lb.id : '없음'}) — 다시 제안 확정합니다` };
  const m = readVersion(dir, P.version); if (!m || m.sha256 !== P.sha256) return { ...base, client: cl, valid: false, stage: 'changed', why: `제안 버전 ${P.version}이(가) 없거나 지문이 다릅니다` };
  return { ...base, client: cl, valid: true, stage: 'confirmed', why: null };
}
// ── 화면 만들기 허용 — 판정 함수 하나. 회차 범위(2026-12-02 설계 docs/paxis-flow-first-delivery.md 2차 — 고객 컨펌 없음):
//  1차는 메인 + 고른 서브만, 2차부터는 그 회차에 추가하기로 한 화면만. base가 있으면 그 버전에 이미 있는 화면은 거부
//  purpose가 없는 옛 요청은 서브·회차를 쓰지 않는 프로젝트에서만 예전 그대로(legacy)
export function nextAllowed(dir, screen, purpose, { base = null } = {}) {
  const T = twoPlan(dir); const engaged = proposalsEngaged(dir) || readRounds(dir).length > 0;
  if (!purpose && !engaged) return { ok: true, legacy: true };
  if (!T.plan) return { ok: false, why: '기획이 아직 확정되지 않았습니다' };
  const bm = base ? (typeof base === 'string' ? readVersion(dir, base) : base) : null; const have = bm ? versionScreens(dir, bm) : new Set();
  const sc = screen ? String(screen) : T.screens.find((s) => !have.has(s)) || null;
  if (!sc) return { ok: false, why: '만들 화면을 정하지 못했습니다(기획의 화면이 모두 있음)' };
  if (!T.screens.includes(sc)) return { ok: false, screen: sc, why: `기획에 없는 화면입니다(${sc})` };
  if (have.has(sc)) return { ok: false, screen: sc, why: `${sc}은(는) 이 버전에 이미 있습니다` };
  const R = currentRound(dir);
  if (R.n >= 2) return R.add.includes(sc) ? { ok: true, purpose: 'rest', screen: sc, round: R.n } : { ok: false, purpose: 'rest', screen: sc, why: `${sc}은(는) ${R.n}차에 추가하기로 한 화면이 아닙니다 — 다음 회차 「작업 시작」에서 추가 화면으로 고릅니다` };
  if (T.subs.includes(sc)) return { ok: true, purpose: 'proposal', screen: sc, round: 1 };
  return { ok: false, purpose: 'rest', screen: sc, why: `${sc}은(는) 1차 범위가 아닙니다 — 「서브 추가」로 고르거나, 서지 게시 뒤 「2차 작업 시작」에서 추가합니다` };
}
// ── 남은 화면 일괄 제작(F5·F6) — 일괄 요청 하나(batch-next 글 키)가 화면마다 하위 대기열 항목(<글 키>~<화면>)으로 펼쳐짐. 기록 queue/batch/<글 키>.yaml(대기열 목록에는 안 나옴)
export const batchFile = (dir, id) => path.join(dir, 'queue', 'batch', `${String(id).replace(/[^A-Za-z0-9_~-]/g, '_').slice(0, 140)}.yaml`);
export function readBatch(dir, id) { let b = null; try { b = readYaml(batchFile(dir, id), null); } catch { b = null; } return b && b.id === id ? b : null; }
export function listBatches(dir) { const d = path.join(dir, 'queue', 'batch'); if (!fs.existsSync(d)) return []; return fs.readdirSync(d).filter((f) => f.endsWith('.yaml')).map((f) => { try { return readYaml(path.join(d, f), null); } catch { return null; } }).filter((b) => b && b.id).sort((a, b) => String(a.at).localeCompare(String(b.at))); }
const BATCH_HEAD = '# 남은 화면 일괄 제작 한 건 — 「남은 화면 모두 만들기」(batch-next 글)를 동기화가 화면마다 하위 대기열(<글 키>~<화면>)로 펼친 기록(계약 C13). 손으로 고치지 않는다';
const CHILD_HEAD = '# 작업 PC 대기열 한 건 — 남은 화면 일괄 제작의 하위(계약 C13). queue take·step·wait·done·fail·held가 바꿈';
export const batchChildId = (key, sc) => `${key}~${sc}`;
const queueFileOf = (dir, id) => path.join(dir, 'queue', `${String(id).replace(/[^A-Za-z0-9_~-]/g, '_').slice(0, 140)}.yaml`);
export const batchChildren = (dir, id) => queueAll(dir).filter((q) => q.batch === id).sort((a, b) => Number(a.batch_seq || 0) - Number(b.batch_seq || 0));
const Q_KO = { failed: '실패', held: '보류', cancelled: '취소' };
const lastResultOf = (q) => [].concat((q && q.result && q.result.versions) || (q && q.version ? [q.version] : [])).filter(Boolean).pop() || null;
// 대기열 항목을 지금 집을 수 있나(준비 판정 — queue take·queue list·desk pending·동기화의 멈춤 정리·팀데스크 현황이 같은 함수). wait = 기다림(풀리면 집음), hold = 멈춤(이유와 함께 held — 사람이 「이어서 만들기」)
export function queueReady(dir, q) {
  if (!queueBundleReady(dir, q)) return { ok: false, wait: '기준 묶음 만드는 중' };
  if (q.job !== 'stage_design_next') return { ok: true };
  let base = q.pin && q.pin.base ? q.pin.base : q.base || null;
  if (q.batch) {
    const B = readBatch(dir, q.batch); if (!B) return { ok: false, hold: '일괄 요청 기록을 찾지 못했습니다' };
    if (B.status === 'paused') return { ok: false, wait: `「멈추고 반영」으로 멈췄습니다${B.pause && B.pause.by ? `(${B.pause.by})` : ''} — 의견을 반영한 버전으로 「이어서 만들기」를 누르면 잇습니다` };
    if (q.after) { const prev = queueAll(dir).find((x) => x.id === q.after); const ps = prev ? prev.target_screen || '앞 화면' : '앞 화면';
      if (!prev) return { ok: false, hold: `앞 화면 작업(${q.after})을 찾지 못해 멈췄습니다 — 「이어서 만들기」를 눌러 주세요` };
      if (['queued', 'running', 'waiting_answer', 'needs_ok'].includes(prev.status)) return { ok: false, wait: `앞 화면(${ps}) 작업이 끝나면 이어서 만듭니다` };
      if (Q_KO[prev.status]) return { ok: false, hold: `앞 화면(${ps}) 작업이 ${Q_KO[prev.status]}되어 멈췄습니다${prev.reason ? ` — ${String(prev.reason).slice(0, 120)}` : ''} · 「이어서 만들기」를 누르면 성공한 결과로 이어 만듭니다` };
      const lr = lastResultOf(prev); if (prev.status !== 'done' || !lr || !readVersion(dir, lr)) return { ok: false, hold: `앞 화면(${ps}) 작업의 결과 버전이 없어 멈췄습니다 — 「이어서 만들기」를 눌러 주세요` };
      if (prev.check && prev.check.ok === false) return { ok: false, hold: `앞 화면(${ps}) 결과가 검사를 통과하지 못해 멈췄습니다` };
      base = lr; }
  }
  const na = nextAllowed(dir, q.target_screen || null, q.purpose || null, { base });
  if (!na.ok) return na.retry ? { ok: false, wait: na.why } : { ok: false, hold: na.why };
  if (na.purpose === 'rest' && q.pin && q.pin.proposal && na.proposal && q.pin.proposal.id !== na.proposal.id) return { ok: false, hold: `제안이 바뀌었습니다(${q.pin.proposal.id} → ${na.proposal.id}) — 새 제안 기준으로 「이어서 만들기」를 눌러 주세요` };
  return { ok: true, base, ...(na.legacy ? { legacy: true } : {}) };
}
// 다음 화면 결과 검사(F5 — queue done): 대상 화면이 실제로 추가됨 · 앞 화면 HTML이 그대로 · 기획·기준 묶음이 고정한 것과 같음. 대상 화면이 없는 옛 요청은 보지 않음
export function nextDoneCheck(dir, q, m) {
  if (!q || q.job !== 'stage_design_next' || !q.target_screen || !m) return [];
  const errs = []; const sc = String(q.target_screen); const have = versionScreens(dir, m);
  if (!have.has(sc)) errs.push(`만들 화면 ${sc}이(가) 결과 버전 ${m.id}의 캡처(shots.yaml)에 없습니다`);
  if (!screenHtmlFor(m.files, sc)) errs.push(`만들 화면 ${sc}의 원본 HTML이 결과 버전에 없습니다`);
  const bm = q.pin && q.pin.base ? readVersion(dir, q.pin.base) : null;
  if (bm) { if (!designLineage(dir, m.id).includes(bm.id)) errs.push(`결과 버전 ${m.id}이(가) 기반 ${bm.id}에서 이어지지 않았습니다`);
    for (const s of versionScreens(dir, bm)) { const a = screenHtmlFor(bm.files, s); const b = screenHtmlFor(m.files, s); if (!b) errs.push(`앞 화면 ${s}이(가) 결과 버전에서 빠졌습니다`); else if (a && a.sha256 !== b.sha256) errs.push(`앞 화면 ${s}이(가) 바뀌었습니다 — 다음 화면 작업은 앞 화면을 그대로 둡니다(고칠 것은 의견으로)`); } }
  if (q.pin && q.pin.plan && q.pin.plan.version && (!m.upstream || m.upstream.version !== q.pin.plan.version)) errs.push(`결과 버전의 기획(${m.upstream ? m.upstream.version : '없음'})이 고정한 기획 ${q.pin.plan.version}과 다릅니다`);
  if (q.pin && q.pin.bundle && q.pin.bundle.id && (!m.bundle_ref || m.bundle_ref.id !== q.pin.bundle.id || m.bundle_ref.sha256 !== q.pin.bundle.sha256)) errs.push(`결과 버전의 기준 묶음(${m.bundle_ref ? m.bundle_ref.id : '없음'})이 고정한 묶음 ${q.pin.bundle.id}과 다릅니다`);
  return errs;
}
// 일괄 요청 펼치기 — 같은 글을 다시 처리해도(반복 동기화·중간 중단) 빠진 하위만 만든다(하위 키는 결정적)
export function batchExpand(dir, { key, base, by = null, account = null, at = null }) {
  let B = readBatch(dir, key);
  if (!B) {
    const bm = readVersion(dir, String(base || '')); if (!bm || bm.kind !== 'stage_design') return { ok: false, note: '기반 디자인 버전을 찾지 못했습니다.' };
    const R = currentRound(dir); if (R.n < 2) return { ok: false, note: '추가 화면은 서지 게시 뒤 「2차 작업 시작」에서 고른 화면만 만듭니다(1차는 메인 + 고른 서브).' };
    const other = listBatches(dir).find((x) => x.id !== key && ['active', 'paused'].includes(x.status) && batchChildren(dir, x.id).some((q) => !['done', 'cancelled'].includes(q.status)));
    if (other) return { ok: false, note: `이미 남은 화면을 만드는 중입니다(${other.id}) — 그 일괄 요청이 끝나거나 멈춘 뒤 「이어서 만들기」로 잇습니다.` };
    const T = twoPlan(dir); const have = versionScreens(dir, bm); const screens = R.add.filter((s) => T.screens.includes(s) && !have.has(s));
    if (!screens.length) return { ok: true, empty: true, note: '추가할 화면이 모두 나왔습니다 — 디자인을 확정합니다.' };
    const lb = latestBundle(dir);
    B = { id: key, base: bm.id, base_sha256: bm.sha256, screens, round: R.n, proposal: null, plan: T.plan, bundle: lb && lb.status === 'ready' ? { id: lb.id, sha256: lb.sha256 } : null, by, account, at: at || now(), status: 'active', resume: [] };
    fs.mkdirSync(path.dirname(batchFile(dir, key)), { recursive: true }); writeYaml(batchFile(dir, key), B, BATCH_HEAD);
  }
  let made = 0; const n = B.screens.length;
  B.screens.forEach((sc, i) => { const id = batchChildId(key, sc); const f = queueFileOf(dir, id); if (fs.existsSync(f)) return; made++;
    writeYaml(f, { id, job: 'stage_design_next', stage: 'stage_design', label: `추가 화면 ${i + 1}/${n} — ${sc}`, purpose: 'rest', target_screen: sc, batch: key, batch_seq: i + 1, batch_total: n, after: i ? batchChildId(key, B.screens[i - 1]) : null,
      base: i ? null : B.base, pin: { plan: B.plan, base: i ? null : B.base, bundle: B.bundle, manifest: null, proposal: B.proposal }, picked: [], said: [], prompt: null, branch: false, chain_after: null, by: B.by, account: B.account, status: 'queued', step: null, run_ms: 0, at: now() }, CHILD_HEAD); });
  return { ok: true, batch: B, made };
}
// 일괄 진행 요약 — 「추가 화면 3/7 — SCR-04 만드는 중」(만든 수/전체 — 지금 화면)
export function batchProgress(dir, B) {
  const ch = batchChildren(dir, B.id); const done = ch.filter((q) => q.status === 'done').length; const cur = ch.find((q) => ['running', 'waiting_answer'].includes(q.status)) || ch.find((q) => q.status === 'queued') || null;
  const stop = ch.find((q) => ['held', 'failed'].includes(q.status)) || null; const total = B.screens.length; const live = ch.filter((q) => q.status !== 'cancelled').length;
  const state = ch.length && done >= live ? 'done' : B.status === 'paused' ? 'paused' : stop ? 'stopped' : cur && cur.status === 'running' ? 'running' : cur && cur.status === 'waiting_answer' ? 'waiting_answer' : 'queued';
  const line = state === 'done' ? `추가 화면 ${done}/${total} — 모두 만들었습니다` : state === 'paused' ? `추가 화면 ${done}/${total} — ${cur && cur.status === 'running' ? `${cur.target_screen} 만드는 중 · 다음 화면부터 멈춤(멈추고 반영)` : '멈춤(멈추고 반영)'}` : state === 'stopped' ? `추가 화면 ${done}/${total} — ${stop.target_screen} 멈춤: ${String(stop.reason || '').slice(0, 160)}` : cur ? `추가 화면 ${done}/${total} — ${cur.target_screen} ${cur.status === 'running' ? '만드는 중' : cur.status === 'waiting_answer' ? '답을 기다림' : '차례 기다림'}` : `추가 화면 ${done}/${total}`;
  return { id: B.id, total, done, state, line, current: cur ? { screen: cur.target_screen, status: cur.status, step: cur.step || null, id: cur.id } : null, stopped: stop ? { screen: stop.target_screen, status: stop.status, reason: stop.reason || null, id: stop.id } : null, pause: B.pause || null, base: B.base };
}
// 멈춤 정리(동기화가 매번): 시작 전인 다음 화면 작업 중 멈춰야 하는 것(컨펌 효력 해제·선행 실패 등)을 이유와 함께 held, 시간 넘긴 일괄 하위는 실패, 일괄이 다 끝나면 done
export function twoConfirmSweep(dir, { timeoutMs = 0 } = {}) {
  const out = { held: [], failed: [] };
  for (const q of queueAll(dir).filter((x) => x.job === 'stage_design_next')) { const f = queueFileOf(dir, q.id);
    if (q.status === 'queued') { const r = queueReady(dir, q); if (!r.ok && r.hold) { const cur = readYaml(f, null); if (!cur) continue; Object.assign(cur, { status: 'held', reason: r.hold.slice(0, 300), held_at: now(), stopped_by: 'two-confirm' }); writeYaml(f, cur); out.held.push({ id: q.id, why: r.hold }); } }
    else if (q.batch && q.status === 'running' && timeoutMs && queueRunMs(q) > timeoutMs) { const cur = readYaml(f, null); if (!cur) continue; cur.run_ms = queueRunMs(cur); Object.assign(cur, { status: 'failed', reason: `${Math.round(timeoutMs / 60000)}분 넘게 끝나지 않아 실패로 표시했습니다 — 「이어서 만들기」를 눌러 주세요.`, failed_at: now(), taker: null }); writeYaml(f, cur); out.failed.push(q.id); } }
  for (const B of listBatches(dir).filter((x) => ['active', 'paused'].includes(x.status))) { const pg = batchProgress(dir, B); if (pg.state === 'done') { B.status = 'done'; B.done_at = now(); writeYaml(batchFile(dir, B.id), B, BATCH_HEAD); } }
  return out;
}
// 「멈추고 반영」(F8) — 지금 만드는 화면은 끝까지, 다음 화면부터 멈춤
export function batchPause(dir, id, { by, account = null, note = null, req = null, at = null }) {
  const B = readBatch(dir, id); if (!B) return { ok: false, note: '일괄 요청을 찾지 못했습니다.' };
  if (B.status === 'paused') return { ok: true, dup: true, note: '이미 멈췄습니다.' }; if (B.status !== 'active') return { ok: false, note: `멈출 수 있는 상태가 아닙니다(${B.status}).` };
  B.status = 'paused'; B.pause = { by, account, at: at || now(), note: note ? String(note).slice(0, 300) : null, req }; writeYaml(batchFile(dir, id), B, BATCH_HEAD);
  const run = batchChildren(dir, id).find((q) => q.status === 'running');
  return { ok: true, note: run ? `멈췄습니다 — 지금 만드는 ${run.target_screen}까지 끝내고 다음 화면부터 멈춥니다. 의견을 반영한 버전을 고른 뒤 「이어서 만들기」를 누릅니다.` : '멈췄습니다 — 의견을 반영한 버전을 고른 뒤 「이어서 만들기」를 누릅니다.' };
}
// 「이어서 만들기」(F6·F8) — 멈춘(실패·보류·취소·멈추고 반영) 일괄을 잇는다. base(사람이 채택한 버전)가 있으면 거기서, 없으면 마지막으로 성공한 결과에서.
//  남은 화면을 다시 계산(그 버전에 이미 있는 화면은 취소) → 남은 하위를 차례로 다시 대기(첫 하위의 기반 = 이을 버전)
export function batchResume(dir, id, { base = null, by = null, req = null } = {}) {
  const B = readBatch(dir, id); if (!B) return { ok: false, note: '일괄 요청을 찾지 못했습니다.' };
  if (!['active', 'paused'].includes(B.status)) return { ok: false, note: `이을 수 있는 상태가 아닙니다(${B.status}).` };
  const ch = batchChildren(dir, id); if (ch.some((q) => ['running', 'waiting_answer'].includes(q.status))) return { ok: false, note: '만드는 중인 화면이 끝난 뒤 「이어서 만들기」를 눌러 주세요.' };
  if (B.round && currentRound(dir).n !== Number(B.round)) return { ok: false, note: `${B.round}차 일괄 요청입니다 — 지금은 ${currentRound(dir).n}차라 잇지 않습니다.` };
  const doneRes = ch.filter((q) => q.status === 'done').map(lastResultOf).filter(Boolean); const lastGood = doneRes[doneRes.length - 1] || B.base;
  const from = base ? String(base) : lastGood; const fm = readVersion(dir, from); if (!fm || fm.kind !== 'stage_design') return { ok: false, note: `이을 버전을 찾지 못했습니다(${from}).` };
  const lin = designLineage(dir, fm.id);
  if (!lin.includes(B.base)) return { ok: false, note: `이을 버전 ${fm.id}이(가) 일괄 요청의 기반(${B.base})에서 이어지지 않았습니다 — 그 기반에서 이어진 버전을 골라 주세요.` };
  if (base && !lin.includes(lastGood)) return { ok: false, note: `이을 버전 ${fm.id}이(가) 마지막으로 만든 결과(${lastGood})에서 이어지지 않았습니다 — 그 결과에 의견을 반영한 버전을 골라 주세요.` };
  const have = versionScreens(dir, fm); const left = B.screens.filter((s) => !have.has(s)); const lb = latestBundle(dir); const T = twoPlan(dir);
  let prev = null; let reset = 0; let cancelled = 0;
  for (const q of ch) { if (q.status === 'done') continue; const f = queueFileOf(dir, q.id); const cur = readYaml(f, null); if (!cur) continue;
    if (!left.includes(q.target_screen)) { Object.assign(cur, { status: 'cancelled', reason: `이을 버전 ${fm.id}에 이미 있는 화면이라 만들지 않습니다`, cancelled_at: now() }); writeYaml(f, cur); cancelled++; continue; }
    Object.assign(cur, { status: 'queued', reason: null, held_at: null, failed_at: null, taker: null, started_at: null, after: prev, base: prev ? null : fm.id, pin: { ...(cur.pin || {}), plan: T.plan, base: prev ? null : fm.id, bundle: lb && lb.status === 'ready' ? { id: lb.id, sha256: lb.sha256 } : (cur.pin || {}).bundle || null, proposal: null }, resumed: Number(cur.resumed || 0) + 1, progress: { at: now(), note: `이어서 만들기${by ? ` — ${by}` : ''}` } });
    delete cur.stopped_by; delete cur.check; writeYaml(f, cur); prev = q.id; reset++; }
  B.status = 'active'; B.pause = null; B.resume = [...(B.resume || []), { by, at: now(), from: fm.id, req }].slice(-20); writeYaml(batchFile(dir, id), B, BATCH_HEAD);
  return { ok: true, note: `이어서 만듭니다 — ${fm.id}에서 남은 화면 ${reset}개${cancelled ? ` · 이미 있는 화면 ${cancelled}개는 뺌` : ''}`, reset, cancelled, from: fm.id };
}
// ① 제안 확정 기록 — 권한 확인은 부르는 쪽(동기화: 확정 권한 계정 / 명령: 운영자 PC의 이름)
export function proposalConfirm(dir, id, { by, account = null, req = null, reqAt = null, sha = null, source = 'teamdesk' }) {
  const m = readVersion(dir, String(id || '')); if (!m) return { ok: false, note: `버전이 없습니다: ${id}` };
  if (sha && !String(m.sha256).startsWith(String(sha))) return { ok: false, note: `제안 확정 요청의 지문이 지금 버전(${m.id})과 다릅니다 — 화면에서 본 버전과 달라 확정하지 않습니다.` };
  const pre = proposalCheck(dir, m); if (!pre.ok) return pre;
  const A = activeProposal(dir); const ac = A ? readClientRec(dir, A.id) : null;
  const same = !!A && A.version === m.id && A.sha256 === m.sha256 && JSON.stringify(A.screens || []) === JSON.stringify(pre.screens) && !!A.plan && A.plan.version === pre.plan.version && !!A.bundle && A.bundle.id === pre.bundle.id && A.bundle.sha256 === pre.bundle.sha256;
  if (same && !(ac && ac.result !== 'ok')) return { ok: true, dup: true, rec: A, note: `이미 제안 확정한 버전입니다(${A.id} · ${A.by || ''}).` };
  if (same && ac && ac.result === 'fix') return { ok: false, note: `${A.id}에 고객 수정 요청이 있어 같은 버전으로 다시 제안 확정하지 않습니다 — 요청한 화면을 고친 버전으로 제안 확정해 주세요.` };
  const g = proposalCheck(dir, m, { write: true, by }); if (!g.ok) return g;
  const n = listProposals(dir).reduce((mx, p) => Math.max(mx, seqOf(p.id)), 0) + 1; const pid = `P-${String(n).padStart(3, '0')}`;
  const rec = { id: pid, version: m.id, sha256: m.sha256, plan: g.plan, bundle: g.bundle, screens: g.screens, ...(g.gate ? { checks: g.gate } : {}), prev: A ? A.id : null, by, ...(account ? { account: String(account) } : {}), source, ...(req ? { req: String(req) } : {}), ...(reqAt ? { req_at: String(reqAt) } : {}), at: now(), status: 'active' };
  fs.mkdirSync(proposalsDir(dir), { recursive: true }); writeYaml(path.join(proposalsDir(dir), `${pid}.yaml`), rec, PROP_HEAD);
  if (A) { const f = path.join(proposalsDir(dir), `${A.id}.yaml`); const cur = readYaml(f, null); if (cur) { cur.status = 'superseded'; cur.superseded_by = pid; cur.superseded_at = now(); writeYaml(f, cur, PROP_HEAD); } }
  const sw = twoConfirmSweep(dir);
  return { ok: true, rec, note: `제안 확정했습니다 — ${pid}(${m.id} · 화면 ${g.screens.join(', ')})${A ? ` · 앞 제안 ${A.id}은(는) 「${seqOf(A.id)}차 제안」으로 남습니다` : ''} · 고객에게 보여 준 뒤 고객 컨펌을 기록합니다${sw.held.length ? ` · 시작 전 나머지 화면 작업 ${sw.held.length}건 멈춤` : ''}` };
}
// ② 고객 컨펌 기록 — result ok | more(추가 화면) | fix(수정). 지금 제안에만, 추가·수정 요청 뒤에는 새 제안 확정 전까지 다시 기록하지 않음
export function clientRecord(dir, { proposal, sha = null, result, screens = [], note = null, channel = null, evidence = null, by, account = null, req = null, at = null }) {
  if (!['ok', 'more', 'fix'].includes(result)) return { ok: false, note: '고객 컨펌 결과(받음·추가 요청·수정 요청)를 알아볼 수 없습니다.' };
  const A = activeProposal(dir); if (!A) return { ok: false, note: '제안 확정이 없어 고객 컨펌을 기록할 수 없습니다 — 먼저 제안 확정해 주세요.' };
  if (String(proposal || '') !== A.id) return { ok: false, note: `지금 제안(${A.id})이 아닌 ${proposal || '-'}에 대한 기록입니다 — 지금 제안에 다시 기록해 주세요.` };
  const ph = proposalHash(A); if (sha && !String(ph).startsWith(String(sha))) return { ok: false, note: `제안 ${A.id}이(가) 화면에서 본 것과 다릅니다(지문) — 다시 열어 기록해 주세요.` };
  const T = twoPlan(dir); const scs = [...new Set([].concat(screens || []).map(String))].slice(0, 20);
  if (result === 'more') { const bad = scs.filter((s) => !T.screens.includes(s) || s === T.main); if (!scs.length || bad.length) return { ok: false, note: bad.length ? `기획에 없는 화면이거나 메인입니다(${bad.join(', ')}).` : '고객이 더 보고 싶어 하는 화면을 골라 주세요.' }; }
  if (result === 'fix' && scs.some((s) => !(A.screens || []).includes(s))) return { ok: false, note: `수정 요청 화면은 제안한 화면(${(A.screens || []).join(', ')}) 중에서 고릅니다.` };
  const prev0 = readClientRec(dir, A.id); const untrusted = !!prev0 && !recordTrusted(dir, `proposals/${A.id}.client.yaml`).ok; const prev = untrusted ? null : prev0; // 위조(운영자 기록이 아님)된 앞 기록은 근거로 삼지 않고 덮어씀(표시 replaced_untrusted)
  if (prev && prev.result !== 'ok') return { ok: false, note: `${A.id}에는 이미 ${CLIENT_RESULT_KO[prev.result]}을(를) 기록했습니다 — 반영해 새로 제안 확정한 뒤 기록해 주세요.` };
  if (prev && result === 'ok') return { ok: true, dup: true, note: `이미 고객 컨펌을 기록했습니다(${A.id} · ${prev.by || ''}).` };
  const rv = latestReviewFor(dir, A.id); const { log: prevLog, ...prevCore } = prev || {};
  const rec = { proposal: A.id, proposal_sha256: ph, result, screens: scs, note: note ? String(note).slice(0, 1000) : null, received_at: at || now(), channel: channel ? String(channel).slice(0, 60) : null,
    evidence: [].concat(evidence || []).map((x) => String(x).slice(0, 300)).filter((x) => /^https:\/\/\S+$/.test(x) || /^[\w가-힣 ._()-]{1,120}$/.test(x)).slice(0, 5), ...(rv ? { review: rv } : {}), by, ...(account ? { account: String(account) } : {}), ...(req ? { req: String(req) } : {}), at: now(),
    ...(prev ? { log: [...(Array.isArray(prevLog) ? prevLog : []), prevCore].slice(-10) } : {}), ...(untrusted ? { replaced_untrusted: true } : {}) };
  fs.mkdirSync(proposalsDir(dir), { recursive: true }); writeYaml(clientRecFile(dir, A.id), rec, CLIENT_HEAD);
  if (result === 'more') { const prep = readProposalPrep(dir); const add = scs.filter((s) => !prep.subs.includes(s)); writeProposalPrep(dir, { main: prep.main || T.main, subs: [...prep.subs, ...add], log: [...prep.log, ...add.map((s) => ({ op: 'add', screen: s, by, from: `client ${A.id}`, at: now(), ...(req ? { req } : {}) }))] }); }
  const sw = twoConfirmSweep(dir);
  return { ok: true, rec, note: `${CLIENT_RESULT_KO[result]}을(를) 기록했습니다 — ${A.id}${scs.length ? `(${scs.join(', ')})` : ''}${result === 'ok' ? ' · 나머지 화면을 만들 수 있습니다' : ' · 반영한 뒤 다시 제안 확정합니다'}${sw.held.length ? ` · 시작 전 나머지 화면 작업 ${sw.held.length}건 멈춤` : ''}` };
}
// 대표 서브 고르기 — 추가는 유효한 고객 컨펌 전까지(뒤에는 고객 추가 요청으로), 빼기는 제안한 적 없는 화면만(제안 확정 전)
export function proposalSubs(dir, { op, screen, by, req = null }) {
  const T = twoPlan(dir); const sc = String(screen || ''); if (!T.plan) return { ok: false, note: '기획이 아직 확정되지 않았습니다.' };
  if (!T.screens.includes(sc)) return { ok: false, note: `기획에 없는 화면입니다(${sc || '-'}).` }; if (sc === T.main) return { ok: false, note: `${sc}은(는) 메인입니다.` };
  const prep = readProposalPrep(dir); if (currentRound(dir).n >= 2) return { ok: false, note: '2차부터는 서브를 따로 고르지 않습니다 — 「N차 작업 시작」에서 추가할 화면을 고릅니다.' };
  if (op === 'add') { if (prep.subs.includes(sc)) return { ok: true, dup: true, note: `이미 서브입니다(${sc}).` };
    const subs = [...prep.subs, sc]; writeProposalPrep(dir, { main: prep.main || T.main, subs, log: [...prep.log, { op: 'add', screen: sc, by, at: now(), ...(req ? { req } : {}) }] });
    return { ok: true, note: `서브에 ${sc}을(를) 더했습니다(${subs.length}종)${subs.length > PROPOSAL_SUBS_HEAVY ? ' — 제안이 무거워질 수 있습니다' : ''}` }; }
  if (op === 'remove') { if (!prep.subs.includes(sc)) return { ok: true, dup: true, note: `서브가 아닙니다(${sc}).` };
    const subs = prep.subs.filter((s) => s !== sc); writeProposalPrep(dir, { main: prep.main || T.main, subs, log: [...prep.log, { op: 'remove', screen: sc, by, at: now(), ...(req ? { req } : {}) }] }); twoConfirmSweep(dir);
    return { ok: true, note: `서브에서 ${sc}을(를) 뺐습니다(${subs.length}종)` }; }
  return { ok: false, note: '할 일(op: add|remove)을 알아볼 수 없습니다.' };
}
// (예전) 최종 확정의 계보 확인 — 고객 컨펌 단계를 없애며(2026-12-02) 항상 통과. 부르는 곳(versionConfirm)은 그대로 둠
export function finalLineageCheck(dir, m) { return { ok: true, legacy: true }; } // 2026-12-02 설계 2차: 고객 컨펌 단계 없음 — 예전 제안 기록(proposals/P-…)은 이력으로만 두고 디자인 확정을 막지 않음(Codex F1)
// 고객 리뷰 묶음(review pack --proposal)이 이 제안을 보였는지 — 04-proposal/review-NN/manifest.yaml의 proposal.id(마지막 회차)
export function latestReviewFor(dir, pid) { const b = path.join(dir, '04-proposal'); if (!fs.existsSync(b)) return null; const rs = fs.readdirSync(b).filter((x) => /^review-\d+$/.test(x)).sort(); for (let i = rs.length - 1; i >= 0; i--) { const f = path.join(b, rs[i], 'manifest.yaml'); let m = null; try { m = readYaml(f, null); } catch { m = null; } if (m && m.proposal && m.proposal.id === pid) return { round: m.round, path: `04-proposal/${rs[i]}`, sha256: fileHash(f) }; } return null; }
// 팀데스크 현황(desk work.two) — 회차(2026-12-02 설계 docs/paxis-flow-first-delivery.md 2차): 범위·만들 수 있는 화면(nextAllowed)·추가 화면 일괄 진행·디자인 확정 → 개발 확정 → 서지 게시 → 다음 회차
export function twoConfirmSummary(dir) {
  const T = twoPlan(dir); if (!T.plan || !T.screens.length) return null;
  const vs = listVersions(dir).filter((v) => v.kind === 'stage_design'); const head = designHead(dir, vs); const have = head ? versionScreens(dir, head) : new Set();
  const R = currentRound(dir); const S = roundState(dir, R); const engaged = proposalsEngaged(dir) || R.n >= 2;
  const allowed = {}; for (const s of T.screens.filter((x) => x !== T.main && !have.has(x))) { const r = nextAllowed(dir, s, R.n >= 2 ? 'rest' : 'proposal', { base: head }); allowed[s] = { ok: !!r.ok, purpose: r.purpose || null, ...(r.ok ? {} : { why: String(r.why || '').slice(0, 200) }) }; }
  const batches = listBatches(dir); const live = [...batches].reverse().find((b) => ['active', 'paused'].includes(b.status)) || null; const lastB = batches[batches.length - 1] || null;
  const bp = live ? batchProgress(dir, live) : lastB ? batchProgress(dir, lastB) : null;
  const subsHave = T.subs.filter((s) => have.has(s)).length; const addHave = R.add.filter((s) => have.has(s)).length; const made = R.screens.every((s) => have.has(s));
  const stage = S.can_next ? 'done' : S.dev ? 'deploy' : S.design ? 'dev' : made ? 'confirm' : 'make';
  const tail = ` → 디자인 확정${S.design ? ' ✓' : ''} → 개발${S.dev ? ' ✓' : ''} → ${S.forbidden ? '서지 게시 안 함(공개 금지)' : `서지 게시${S.deploy ? ' ✓' : ''}`}`;
  const what = R.n === 1 ? `메인 ${T.main && have.has(T.main) ? '✓' : '…'}${T.subs.length ? ` · 서브 ${subsHave}/${T.subs.length}` : ' · 서브 없음(선택)'}` : [R.notes ? '수정 사항' : '', R.add.length ? `추가 화면 ${addHave}/${R.add.length}` : ''].filter(Boolean).join(' · ');
  const props = listProposals(dir);
  return { engaged, flow: 'delivery', stage, line: `${R.n}차: ${what}${tail}`, round: { n: R.n, screens: R.screens, add: R.add, base: R.base, notes: R.notes ? String(R.notes).slice(0, 2000) : null, by: R.by, at: R.at, purpose: R.purpose || null, geo: !!R.geo }, state: S,
    plan: T.plan.version, screens: T.screens, names: planScreenNames(dir, T.plan.version), main: T.main, subs: T.subs, heavy: T.subs.length > PROPOSAL_SUBS_HEAVY, head: head ? head.id : null, have: [...have], scope: R.screens, rest: T.screens.filter((s) => !R.screens.includes(s)), allowed,
    batch: bp, final: { ok: true }, ...(props.length ? { history: { proposals: props.map((p) => p.id) } } : {}) };
}
