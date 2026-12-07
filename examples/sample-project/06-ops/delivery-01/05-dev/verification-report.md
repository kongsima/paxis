<!-- 자동 생성 — verification.yaml·requirements.yaml에서 paxis verify report로 만듦. 직접 고치지 않음 -->
# 검증 리포트 — 누리베이커리 신제품 페이지(통합 시험)

- 2026-11-19 11:03 기준 · 요구사항 8건 중 검증 완료 2건 · 미완료 6건 (REQ-002, REQ-003, REQ-004, REQ-005, REQ-007, REQ-008)
- 기준: 요구사항 유형별 검증 근거(설계안) — 화면·기능 → 화면·테스트 / 성능 → 측정 / 보안 → 정책·설정·테스트 / 접근성 → 자동 검사 + 수동 검수 / 운영·납품 → 가이드·교육·인수·문서

| 요구사항 | 유형 | 합격 조건 | 근거 | 결과 |
| --- | --- | --- | --- | --- |
| REQ-001 겨울 신제품 소개 페이지 신규 제작 | feature | 브랜드 사이트에 겨울 신제품 소개 페이지가 새로 만들어져 열린다(브랜드 사이트의 기술 환경은 질의서 Q-003 답변 기준). | EV-001 screen: 05-dev/evidence/screen-desktop-1280.png — 05-dev/site/index.html 로컬 파일을 크롬 헤드리스로 열어 캡처. 브랜드 사이트에 게시된 상태는 확인하지 못함(서버·CMS Q-003)<br>EV-002 test: 05-dev/evidence/auto-check.txt — node 05-dev/tests/check-site.mjs — 페이지 구조 검사 통과(원고 항목 제외) | ✅ 완료 |
| REQ-002 신제품 6종의 사진·가격·알레르기 정보 표시 | content | 신제품 페이지에 6종의 제품이 모두 실리고, 제품마다 사진·가격·알레르기 정보가 보인다(제품 정보 원고는 질의서 Q-004 답변 기준). | EV-003 screen: 05-dev/evidence/screen-desktop-1280.png (fail) — 제품 6종 칸과 사진·가격·알레르기 정보 자리는 있으나 실제 제품명·가격·알레르기 원고와 사진을 받지 못해 자리 표시만 있음(Q-004·Q-002). 원고 반영 후 다시 확인<br>EV-004 document: 05-dev/evidence/auto-check.txt (fail) — 자동 검사 '실제 제품 원고 반영' 실패 — 자리 표시 12곳 | ❌ 필요: screen / document · 실패 EV-003,EV-004 |
| REQ-003 메인 상단 배너에서 신제품 페이지로 이동 | feature | 메인 화면 상단 배너를 누르면 신제품 페이지로 바로 이동한다(배너 이미지·문구 제작 주체는 질의서 Q-005 답변 기준). | EV-005 screen: screens.yaml (na) — 메인(SCR-001)은 고객사 기존 사이트이고 이번 구현은 신제품 페이지 하나만(INS-010). 배너 연결은 기존 사이트 반영·공개 시 확인 — 6단계 예정 | ❌ 필요: screen / test |
| REQ-004 매장 위치 안내 페이지 디자인 개선 | design | 매장 위치 안내 페이지의 개선 디자인을 요청자가 승인한다(개선 범위는 질의서 Q-006 답변 기준). | EV-006 screen: screens.yaml (na) — 매장 위치 안내(SCR-003) 개선 범위 미정(Q-006 미답변)이라 시안·구현하지 않음 | ❌ 필요: screen / approval / manual-check |
| REQ-005 인스타그램 게시물 표시 검토 | feature | 검토해 반영 여부를 요청자에게 알리고, 반영하면 페이지에 인스타그램 게시물이 보인다(표시할 계정·방식은 질의서 Q-007 답변 기준). | EV-007 screen: screens.yaml (na) — 인스타그램 표시는 검토 요청(could). 검토 결과를 요청자에게 아직 알리지 않음(Q-007 미답변) — 반영하지 않음 | ❌ 필요: screen / test |
| REQ-006 모바일 우선 반응형 | design | 신제품 페이지가 모바일 화면에서 깨지지 않고 읽기 좋게 보이며 데스크톱에서도 무너지지 않는다(기준 기기·브라우저는 질의서 Q-008 답변 기준). | EV-008 manual-check: 05-dev/evidence/screen-mobile-375.png — 크롬 헤드리스, 375px 폭(iframe 틀 05-dev/tests/mobile-frame.html)에서 한 칸 배치·글자 잘림 없음, 1280px에서 두 칸·최대 폭 유지(screen-desktop-1280.png). 실행자가 캡처를 눈으로 확인 — 실기기·기준 브라우저 확인은 Q-008 답변 후<br>EV-009 screen: 05-dev/evidence/screen-desktop-1280.png — 넓은 화면 2칸 배치(CR-001 반영 시안과 같음) | ✅ 완료 |
| REQ-007 관리자 화면에서 제품 정보 수정 | feature | 요청자 담당자가 관리자 화면에서 제품 정보를 고치면 신제품 페이지에 반영된다(관리자 화면 방식·CMS는 질의서 Q-003 답변 기준). | EV-010 screen: 02-planning/architecture.md (na) — 개발 리드 결정(INS-011)이 정적 HTML이라 관리자 화면(SCR-004)을 만들지 않음. 요구사항(must)과 어긋남 — 관리자 수정 방식은 Q-003 답변과 개발 리드·PM 결정 필요 | ❌ 필요: screen / test |
| REQ-008 신제품 페이지 12월 3일 공개 | delivery | 신제품 페이지를 12월 3일에 공개한다(공개 전 검수 완료 기준은 질의서 Q-001 답변 기준). | EV-011 document: requirements.yaml (na) — 12월 3일 공개는 아직 오지 않은 일 — 6단계 예정(공개·검수 확인서로 확인) | ❌ 필요: document / handover / approval |
