// P.AXIS 도구 모듈 「cmd/revise」 — 「각자 만들고 함께 다듬기」 구축 2단계 수정 고리(2026-11-30, 설계 C:/P.AXIS/docs/paxis-make-together.md 6절, 계약 C1·C2·C7·C10 보완).
//  · paxis revise prompt <수정 작업 키> [--out 폴더]: 팀데스크 「이 의견으로 수정」 → 「나도 고칠게요」로 받은 본인 수정 작업(revise/<글 키>.yaml)의
//    원래 버전 파일을 작업 폴더로 되살리고, 수정 프롬프트(prompt.yaml — 원래 제작 프롬프트 + 고른 의견·위치 + 지킬 것, based_on.from = 원래 버전·지문, 합본이면 based_on.merge)와
//    빈 반영 보고(applied.yaml)·사람이 읽는 수정 프롬프트(REVISE.md)를 쓴다. 고친 뒤 paxis submit <폴더> --revise-of <작업 키>.
//  · paxis revise list [--all] [--json]: 이 프로젝트의 본인 수정 작업(고치는 중·제출됨·그만둠·보류·회수)
//  「그만둘게요」는 팀데스크 글(revise-stop — 본인 계정)로만 한다(서버가 보증한 계정이 근거 — 이 PC 명령으로는 하지 않음).
import fs from 'node:fs';
import path from 'node:path';
import { EXIT, actorGithub, fail, gx, info, insideDir, normName, readTeam, readVersion, writeYaml } from '../lib/core.mjs';
import { REVISE_KEY_RE, restoreVersionFiles, reviseAll, reviseFile, revisePromptDraft, teamPersonBy } from '../lib/shared.mjs';
import YAML from 'yaml';

const ST_KO = { working: '고치는 중', submitted: '제출됨(갈래 버전)', stopped: '그만둠', held: '보류', revoked: '권한 회수' };

export function reviseCmd(dir, sub, arg, a) {
  if (!fs.existsSync(path.join(dir, 'project.yaml'))) fail(`P.AXIS 프로젝트 폴더가 아닙니다(project.yaml 없음): ${dir} — --project로 프로젝트 폴더를 주세요.`, EXIT.usage);
  // 최신 저장소(팀데스크 「나도 고칠게요」는 운영자 동기화가 revise/에 넣어 올림)
  if (gx(dir, ['remote', 'get-url', 'origin']).ok && !a['no-pull']) { const br = gx(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main'; const pl = gx(dir, ['pull', '--rebase', '--autostash', '--quiet', 'origin', br]); if (!pl.ok) { gx(dir, ['rebase', '--abort']); info('△ 최신을 받지 못했습니다 — PC에 있는 기록으로 봅니다.'); } }
  if (sub === 'list' || !sub) {
    const ws = reviseAll(dir).filter((w) => a.all || ['working', 'held'].includes(w.status)).sort((x, y) => String(x.at).localeCompare(String(y.at)));
    if (a.json) { console.log(JSON.stringify(ws, null, 2)); return ws; }
    if (!ws.length) { info(a.all ? '본인 수정 작업이 없습니다.' : '고치는 중인 본인 수정 작업이 없습니다(--all로 지난 것까지).'); return ws; }
    for (const w of ws) info(`${ST_KO[w.status] || w.status}  ${w.id}  ${w.by || '-'}  ${w.base}${w.merge && w.merge.length ? ` + 합본 ${w.merge.map((m) => m.version).join(', ')}` : ''}  의견 ${[].concat(w.picked || []).length}건${w.version ? `  → ${w.version}` : ''}${w.reason ? `  — ${w.reason}` : ''}`);
    return ws;
  }
  if (sub !== 'prompt') fail('사용법: revise prompt <수정 작업 키> [--out 작업 폴더] | revise list [--all] [--json]  (--project 프로젝트 폴더)', EXIT.usage);
  const key = String(arg || ''); if (!REVISE_KEY_RE.test(key)) fail('수정 작업 키는 <계정>~<글 번호> 형식입니다(팀데스크 「고치는 중」 칸·revise list에 보임).', EXIT.usage);
  const f = reviseFile(dir, key); if (!fs.existsSync(f)) fail(`수정 작업 ${key}이(가) 저장소에 아직 없습니다 — 팀데스크에서 「나도 고칠게요」를 누른 뒤 운영자 동기화가 돌았는지 확인하세요(revise list).`);
  let w; try { w = YAML.parse(fs.readFileSync(f, 'utf8')); } catch (e) { fail(`수정 작업 기록을 읽지 못했습니다: ${e.message}`); }
  // 본인 작업만(작업 키·작성자는 팀데스크 글 계정) — 이 PC의 GitHub 로그인 → 팀 설정의 팀데스크 계정
  const gh = actorGithub(); const T = readTeam(dir); const who = T && gh ? teamPersonBy(T, (p) => normName(p.github || '') === normName(gh)) : {};
  if (!who.person) fail('팀 설정에서 이 PC의 GitHub 계정을 찾지 못했습니다 — 본인 수정 작업은 팀 설정의 계정 연결로 확인합니다(paxis join --team).');
  if (String(who.person.teamdesk || '') !== String(w.account)) fail(`다른 사람(${w.by || w.account})의 수정 작업입니다 — 같은 의견을 고치려면 팀데스크에서 「나도 고칠게요」를 눌러 본인 작업으로 받으세요(잠금이 아니라 여럿이 함께 받을 수 있습니다).`);
  if (!['working', 'held'].includes(w.status)) fail(`${ST_KO[w.status] || w.status} 상태의 작업입니다 — 다시 고치려면 팀데스크에서 「나도 고칠게요」를 새로 눌러 주세요.`);
  const m = readVersion(dir, w.pin && w.pin.base); if (!m) fail(`원래 버전 ${w.pin && w.pin.base}을(를) 찾지 못했습니다.`);
  const d = revisePromptDraft(dir, w); if (d.error) fail(d.error);
  const out = path.resolve(dir, String(a.out && a.out !== true ? a.out : path.join('work', `revise-${key.split('~')[1].slice(0, 8)}`)));
  if (insideDir(path.join(dir, 'versions'), out) || insideDir(path.join(dir, 'submissions'), out) || insideDir(path.join(dir, 'revise'), out)) fail('버전·제출·작업 기록 폴더 안에는 만들지 않습니다 — 작업 폴더를 주세요.');
  if (fs.existsSync(out) && fs.readdirSync(out).length) fail(`작업 폴더가 비어 있지 않습니다(덮어쓰지 않음): ${out}`);
  fs.mkdirSync(out, { recursive: true });
  const files = restoreVersionFiles(dir, m, out);
  writeYaml(path.join(out, 'prompt.yaml'), d.py, `# 수정 프롬프트(계약 C9 prompt.yaml) — ${key}: 원래 ${m.id}의 제작 프롬프트 + 고른 의견 + 지킬 것. based_on은 도구가 채움(고치지 않음). concept·keep·text는 확인해 고쳐도 됨`);
  writeYaml(path.join(out, 'applied.yaml'), d.applied, '# 반영 보고(계약 C3 applied) — 의견마다 status를 applied(반영함)·kept(살림)·declined(이번에 안 함)로 채우고 note에 무엇을 어떻게 바꿨는지. 합본이면 from = 가져온 갈래 버전');
  fs.writeFileSync(path.join(out, 'REVISE.md'), `${d.md}\n`, 'utf8');
  info(`✔ 수정 작업 폴더 ${path.relative(dir, out).replace(/\\/g, '/') || out} — 원래 ${m.id} 파일 ${files.length}개 · 수정 프롬프트(prompt.yaml${d.source === 'draft' ? ' — 원래 제작 프롬프트가 없어 실행 기록에서 만든 초안, 확인해 고칠 것' : ''}) · 반영 보고 초안(applied.yaml ${d.applied.length}건) · REVISE.md`);
  info(`  다음: 시안을 고친 뒤 캡처·design lint·자기 비평을 다시 하고 applied.yaml을 채움 → node PAXIS submit "${out}" --revise-of ${key} → 팀데스크 「내 작업 제출」`);
  console.log(JSON.stringify({ out, key, base: m.id, files: files.length, applied: d.applied.length, source: d.source }));
  return { out };
}
