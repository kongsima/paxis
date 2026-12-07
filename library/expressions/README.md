# library/expressions — 다시 쓸 표현 모음 (선택)

히어로·섹션·배경·3D·전환·모션처럼 **다시 쓸 가치가 있는 표현만** 모으는 곳입니다. GetLayers의 “미리보기 + 재현 지시문 + 소스 + 조절값 + 적용 조건” 방식을 빌려 왔지만, **아무것도 의무가 아닙니다.**

- 있는 자료 하나면 됩니다: 실행되는 미리보기(HTML), 소스, 영상·이미지, 재현 지시문 중 하나 이상.
- 조절값(속도·밀도·색), 토큰 연결, 적용 조건은 있으면 적습니다.
- 모든 결과물을 여기에 남기지 않습니다. 새 표현을 자유롭게 만드는 길은 그대로입니다.

## 남기는 순서

1. 프로젝트에서 `03-design/expressions.yaml`에 적습니다(스키마 `schemas/expressions.schema.json`). 경로는 프로젝트 폴더 기준.
   ```yaml
   expressions:
     - id: EXP-hero-wave
       name: 물결 히어로
       kind: hero            # hero | section | background | 3d | transition | motion | illustration | interaction | other
       summary: 느린 물결 배경 위에 제품 이름 — 신제품 소개에 다시 쓸 만함
       assets: { media: [03-design/expr/wave.mp4] }   # preview / source / media / prompt 중 있는 것만
       origin: { project: nuri-2026, run: RUN-…, decision: DEC-… }
       rights: { owner: pulip, reuse: free, basis: 자체 제작 }
   ```
2. 검사: `node <라이브러리>/tools/paxis.mjs expression check` (`design check`도 이 파일이 있으면 함께 검사). 적은 파일이 없거나 비어 있으면 막힙니다.
3. 공용으로 옮기기: `expression promote EXP-hero-wave --checked` → `library/expressions/<ID>/`에 기록과 자료가 복사됩니다. PR로 올리고 PM·AD가 확인합니다.
4. 찾아 쓰기: `expression list --library [--kind hero] [--tag 태그]`.

## 권리 (rights)

| reuse | 뜻 | 공용 라이브러리 |
| --- | --- | --- |
| `free` | 자유 재사용(자체 제작, 재사용 허용 계약·라이선스) | 옮김 |
| `ask` | 쓸 때마다 확인 | 옮김(쓸 때 경고) |
| `same-client` | 같은 고객사에만 | 옮기지 않음 — 프로젝트에만 |
| `no` | 재사용 안 함 | 옮기지 않음 |

- `basis`에 근거(계약 조항, 라이선스 이름, 자체 제작)를 적습니다. 외부 자료(`third-party`)는 라이선스가 보여야 합니다.
- 공용 라이브러리는 팀 전체가 봅니다. 고객사 이름·대외비·개인정보를 지웠거나 없음을 확인한 뒤에만 `--checked`로 옮깁니다(learning 폴더와 같은 원칙).
