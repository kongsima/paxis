---
name: deploy
description: P.AXIS 고객 공유 링크 공용 명령. 점검을 통과한 웹 시안·시제품·가이드 웹 버전을 Surge(무료)에 `고객사-단계-v번호.surge.sh` 주소로 올리고, 이전 버전은 남기며 고객이 승인한 버전은 따로 보관한다. 공개 링크라 게시할 때마다 실행자(사람)의 확인을 받는다. P.AXIS 프로젝트 폴더에서 "고객 링크", "공유 링크", "시안 올려", "Surge", "배포", "/deploy"를 요청받으면 사용한다. 실제 운영 사이트 배포(고객 서버·호스팅)에는 쓰지 않는다 — 그것은 5단계 /dev의 배포 환경 결정을 따른다.
version: 0.2.0
---

# /deploy — 고객 공유 링크 (기획안 13장 「웹 결과물 공유」)

기준: **점검을 통과해야 고객 링크가 생긴다.** 주소는 `고객사-단계-v번호`, 이전 시안도 유지, 승인한 버전은 따로 보관. 고객에게는 공유 링크만 전달한다.

`PAXIS` = `<라이브러리>/tools/paxis.mjs`.

## 기본 모드 — 개발 확정본을 서지에(2026-12-02, 설계 `C:/P.AXIS/docs/paxis-flow-first-delivery.md` 2차)

`node PAXIS mode --project <폴더>`가 `basic`이면 아래 1~3절의 `--dir`·`--run` 대신 **개발 확정본**으로 올린다. 프로젝트 팀원 누구나 자기 PC에서 한다(담당자 승인 단계 없음 — 막는 것은 도구).

1. 점검·계획: `node PAXIS deploy plan --project <폴더> --stage-version <개발 확정본 stage_dev-vN>` — 지금 개발 확정본이 아니거나 기준이 바뀌었으면 막힌다. 올릴 폴더는 버전에서 화면 HTML이 든 가장 얕은 폴더(작업용 prompt·assets·yaml·checks.json·문서는 뺌), `index.html`이 없으면 메인 화면으로 넘기는 페이지를 만든다. 계획은 `deploys/plans/<주소>.yaml`에 저장(지문·회차·인계 번호).
2. 실행자에게 주소와 공개 범위를 보이고 “올려도 된다”는 답을 받은 뒤: `node PAXIS deploy publish --project <폴더> --stage-version <같은 버전> --yes [--public-ok] --by <이름>` — 계획과 지금 내용이 다르면 막히고(plan부터 다시), 동시에 둘이 올리지 못하게 잠근다(`deploys/.publish.lock`). 중간에 끊기면 같은 명령으로 이어 쓴다(같은 주소·같은 번호). 같은 개발본·같은 내용을 다시 올리려면 `--again`.
3. 주소는 `<슬러그>-dev-v<번호>.surge.sh`, 기록은 `deployments.yaml`. 팀데스크 개발 단계 「서지 게시」에 다음 동기화 때 주소가 보인다. 고객 컨펌은 이 주소로 P.AXIS 밖에서 받고, 고칠 것은 팀데스크 「N차 작업 시작」에 붙여 넣는다.
4. 공개 금지 프로젝트(`publish.public: forbidden`)는 올리지 않는다 — 개발 확정 뒤 결과 묶음(zip)으로 전달하고, 다음 회차는 개발 확정만으로 시작할 수 있다.

## 하지 않는 것

- 점검 기록이 없거나 실패한 실행의 결과물은 올리지 않는다(도구가 막음).
- 사람의 확인 없이 올리지 않는다. 게시 직전에 **주소와 공개 범위**를 실행자에게 보여 주고 “올려도 된다”는 답을 받은 뒤 `--yes`를 붙인다. 앞서 한 번 확인받았어도 새 버전은 다시 묻는다.
- 공개 금지 프로젝트(`project.yaml` `publish.public: forbidden`)는 Surge에 올리지 않는다 — 비공개 Claude 아티팩트(팀원·고객 계정 초대)나 화면 녹화·PDF로 대신 보여 준다.
- 대외비·영업비밀·개인정보·비밀 값(비밀번호, API 키, 토큰)·설정 파일(.env, .git)이 든 폴더는 올리지 않는다(도구가 찾아 막음 — 막히면 지우고 다시 점검).
- 같은 주소에 덮어쓰지 않는다. 고친 시안은 새 버전(v+1)으로 올린다.
- Surge 외 유료 호스팅을 쓰지 않는다(무료 원칙). 운영 사이트 배포는 이 명령의 일이 아니다.

## 1. 준비

1. 올릴 폴더: `index.html`이 있는 정적 폴더(웹 시안, 클릭 시제품, 스타일 가이드 웹 버전). 빌드가 필요한 코드는 먼저 빌드한 결과 폴더.
2. 근거 실행: 이 폴더를 만든 실행(`RUN-…`)에 검사가 있어야 한다. 최소 — PC·모바일 화면 확인, 기능 흐름, 토큰 이탈(`tokens check`). 없으면 그 단계 명령(/design, /proposal, /dev)으로 먼저 검사해 `run check`로 남긴다.
3. 공개 범위: `project.yaml`의 `publish`를 확인한다.
   - `public: allowed` — 공개 링크 허용(담당자가 미리 정함)
   - `public: ask`(또는 없음) — 게시 때마다 담당자 확인 → `--public-ok`
   - `public: forbidden` — 올리지 않음
   - `slug` — 주소에 쓸 고객사 영문 이름(없으면 `--slug`)
4. Surge 계정: 처음 한 번 `npx surge login`(무료, 이메일·비밀번호는 실행자가 직접 입력 — Claude가 받아 적지 않는다). 자동 실행은 `SURGE_TOKEN` 환경 변수.

## 2. 점검과 계획

```bash
node PAXIS deploy plan --dir <폴더> --run <RUN> --stage 04-proposal [--slug <고객사>]
```

- 주소(`https://<고객사>-proposal-v<N>.surge.sh`), 파일 수·크기·지문, 경고를 보여 준다.
- 막히면(검사 없음·실패, 비밀 내용, 금지 파일, 공개 금지) 원인을 고치고 다시 점검한다.

## 3. 실행자 확인 → 게시

실행자에게 그대로 묻는다: “`https://…surge.sh`로 올립니다. 주소를 아는 누구나 열 수 있고 이전 버전 주소도 남습니다. 올릴까요?”
답이 “예”일 때만:

```bash
node PAXIS deploy publish --dir <폴더> --run <RUN> --stage 04-proposal --slug <고객사> --yes [--public-ok] --by <실행자>
node PAXIS run output <RUN> --kind deploy --locator https://<주소>
```

- 게시본은 `deploys/<주소>/`에 그대로 보관된다(나중에 폴더가 바뀌어도 고객이 본 것을 다시 볼 수 있음).
- 기록은 `deployments.yaml`(한 줄 한 항목, 지우지 않음).

## 4. 고객 확인 뒤

- 고객이 이 버전으로 승인하면: `node PAXIS deploy approve <DEP-번호> --by <승인자>` → `deploys/approved/<주소>/`에 따로 보관. 4단계라면 승인 묶음의 고객 근거(`--client-evidence`)에 이 주소를 적는다.
- 고객 의견은 `/change-request`로 받고, 고친 뒤 새 버전으로 다시 게시한다.
- 더 보여 주면 안 되는 링크는 실행자 확인 후 `deploy retire <DEP-번호> --yes`(기록·보관본은 남음). 승인 버전은 `--force`가 있어야 내린다.
- 목록: `deploy list`.

## 보고

주소, 단계·버전, 근거 실행과 검사 결과(조건부면 조건), 공개 범위, 보관 위치, 이전 버전 주소, 다음 할 일(고객 전달·승인 표시).
