# library/principles — 참고 원리

Siteinspire·Lapa Ninja·Codrops처럼 **라이선스가 없는 참고 사이트**는 화면·코드·이미지를 그대로 쓰지 않습니다. 보고 뽑아낸 **원리만 우리 말로** 한 항목씩 적어 두고, 프로젝트에서는 그 번호(PRN-001)를 가리켜 씁니다(2026-11-20 사용자 결정).

- 한 항목 = **원리 하나**(역할 하나). 스타일 묶음·디자인 방향 카드가 아닙니다 — 색 값·글꼴 이름 같은 구체 값은 넣지 않고(도구가 막음) 프로젝트 토큰에서 정합니다.
- 화면 캡처·이미지·코드·파일 경로는 넣지 않습니다(도구가 막음). 본 곳은 `seen`에 링크와 확인일만.
- 항목: 짧은 이름(`title`), 역할(`role`: typography·layout·rhythm·color·imagery·motion·interaction·tone·content), 원리(`principle` — 왜 효과가 있는지까지), 쓰는 상황(`situation`), 가져올 것(`take`), 가져오지 않을 것(`leave` — 본 사이트의 색·사진·문구·브랜드), 맞지 않는 상황(`avoid_when`), 본 곳(`seen`).

## 쓰는 법

```bash
# 추가(라이브러리 변경 → PR)
node tools/paxis.mjs principle add --title "큰 제목은 장면 구분에만" --role typography \
  --principle "화면을 가득 채우는 큰 제목은 장면이 바뀌는 곳에만 써야 힘이 생긴다. 설명 장면까지 크게 쓰면 위계가 평평해진다" \
  --situation "발표·랜딩의 표지와 구분 장면" --take "표지·구분 장면만 큰 제목;설명 장면은 제목을 줄이고 읽는 순서를 분명히" \
  --leave "본 사이트의 색·사진·문구" --seen-url https://example.com/… --seen-name "사이트 이름" --by 이름
node tools/paxis.mjs principle list --role typography
node tools/paxis.mjs principle check

# 프로젝트 브리프에서 쓰기(가져올 것·안 가져올 것이 출발점으로 들어옴 — 프로젝트에 맞게 고침)
node <라이브러리>/tools/paxis.mjs design ref PRN-001
```

- 원리를 쓴 참고는 `design check`가 번호가 있는지 확인하고, 제작 요청 묶음(`design handoff`)에 원리 문장이 함께 실립니다.
- 사이트 화면을 팀이 함께 봐야 하면 그 사이트 주소를 따로 `design ref <주소> --capture …`로 넣습니다(캡처는 내부 검토용, 공개 저장소·고객 공유에 넣지 않음).
