# design lint 시험 데이터 (lint-1)

규칙마다 정상·실패 짝. `expect.json`의 files에 파일별로 그 규칙의 기대 결과(pass·fail·unverified)를 적었다. 다른 규칙은 보지 않는다(파일 하나 = 규칙 하나 시험).
- 글꼴 규칙은 `fonts`의 첫 글꼴을 기대 글꼴로 본다: 기대 글꼴이 없고 대체(generic 포함)도 없이 그려지면 fail, 기대 글꼴이 없어도 목록에 대체 글꼴을 적었으면 pass(대체 사용은 detail에 남김).
- 컴포넌트 규칙은 기준 후 모드에서만: `components`에 없는 data-component, data-component 없는 조작 요소는 fail.
- 선택 근거: 최종안 7-3·9절 F5, 계약 C3·C8.
