<!-- 자동 생성 — 03-design/direction.yaml·tokens/*.tokens.json·03-design/components.yaml에서 paxis styleguide로 만듦. 직접 고치지 않음. 원본 지문 b74b6aabdb53 -->
# DESIGN.md — 프로젝트

- 기준 기획: - · 선택 방향: DIR-A 처리할 일 먼저 · 디자인 프로필: -

## 기준 적용 순서

1. 접근성·사실(실제 데이터만 보이고 예시는 표시)
2. 승인된 P.AXIS 디자인 방향(이 문서)
3. P.AXIS UI 토큰·컴포넌트
4. 화면별 구성 규칙
5. 외부 참고(Kleon 등)

외부 참고는 이 순서의 마지막이며, 앞 기준을 덮어쓰지 않는다. 화면별 예외는 tokens/exceptions.yaml에 이유와 함께 적고 승인받는다.

## 디자인 방향

P.AXIS 팀데스크는 사람과 AI가 함께 일하는 제작 현황을 확인하고 검토·승인하는 업무 화면이다. 밝고 정돈된 업무 화면, 부드러운 카드, 보라색 강조, 명확한 정보 위계로 지금 확인하고 처리할 일을 먼저 보이게 한다. 사용자 제공 지침(Kleon 관리자 UI의 구조·색 역할·여백 참고)을 따르며, 상품 소개 이미지의 겹침·부유 연출은 쓰지 않는다. 2026-11-19 재설계: 색·라운드만이 아니라 Kleon 공개 미리보기에서 관찰되는 화면 구성·컴포넌트 조합·비례(그림자 카드, 숫자·아이콘 받침·진행 표시 조합, 넓은 작업 패널과 목록 모듈)를 적용한다. 원본 Figma 토큰값이 아니라 관찰 기반 적용값이다.

- 먼저 보여 주는 것: 내 검토·승인 대기와 막힌 작업
- 구조: 왼쪽 내비게이션 + 요약 카드 + 대기 목록 표 + 진행 프로젝트 표
- 잘 해결하는 것: 지금 확인·처리할 일을 먼저, 검토·승인 의사결정
- 양보한 것: 프로젝트 전체 지도는 한 단계 아래(프로젝트 화면)

## 정보 위계

- 페이지 제목과 주요 행동(새 프로젝트)
- 요약 카드: 진행 프로젝트·내 작업·검토 대기·주의
- 진행 프로젝트: 업무명·상태 → 현재 단계와 진행 → 담당·다음 검토 → 주의·보기
- 검토·승인 대기: 산출물·프로젝트·요청자·시간·상태·검토 행동
- 최근 활동: 누가·무엇을·언제(최근 일부, 전체 기록으로 연결)

## 레이아웃

- 데스크톱: 왼쪽 내비게이션 256px(“주 메뉴” 머리말·숫자 배지·선택 막대) + 상단 72px(알약형 검색·알림·아바타와 이름) + 본문
- 대시보드 순서: 제목·주요 행동 → 요약 카드 4장(진행 프로젝트·내 작업·검토 대기·주의) → 진행 프로젝트(넓은 카드 격자, 좁히지 않음) → 검토·승인 대기 + 최근 활동(1280px 미만이면 아래로)
- 본문 폭: 최대 폭·가운데 정렬 없이 사이드바를 뺀 나머지 폭을 모두 쓴다. 상단 막대와 본문 시작선을 맞춘다(데스크톱 본문 여백 24px 32px, 640px 이상 24px, 모바일 16px)
- 요약 카드 높이 약 110~130px: 세부 정보는 한 줄 보조 문구(점+숫자)로, 줄이 모자라면 두 줄까지만
- 프로젝트 카드 열 수는 화면 폭 구간이 아니라 실제 가용 폭으로 정한다(auto-fill, 최소 size.project-card-min). 한 줄 안 카드들은 높이를 맞추고 보기 버튼은 아래쪽에 정렬
- 패널과 카드 역할 구분: 진행 프로젝트는 흰 패널 없이 바탕 위에 흰 카드만 놓는다(상자 안 상자 금지). 검토·최근 활동은 목록 패널
- 포커스: 본문(main) 영역 자체에는 테두리를 그리지 않고, 버튼·링크·입력에만 키보드 포커스 표시. 검색 칸은 마우스 클릭이면 은은한 그림자, 키보드(Tab)면 2px 보라 테두리
- 모든 화면 같은 틀(2026-11-19 대시보드 확정 뒤 적용): 요약 카드 4장 → 본문 패널. 프로젝트 목록=카드 격자(표 보기 전환), 프로젝트 상세·검토 상세=아이콘 받침+제목+상태 머리, 단계 진행은 6칸 막대와 같은 색, 검토·실행 목록은 대시보드 목록 항목 그대로
- 좁은 칸(패널 폭 520px 이하)에서는 목록 항목을 두 줄로: 업무명 줄, 상태·담당·행동 줄(container query)
- 모든 P.AXIS 화면(팀데스크·보고서·스타일 가이드 틀·고객 리뷰 묶음·조절 패널·아티팩트)은 팀데스크와 같은 토큰 원본(tokens.css + tokens-dark.css, paxis uiTokensCss)을 쓴다 — 화면에 색 값을 따로 적지 않는다(2026-11-20 사용자 지시). 보고서는 문서라 본문 최대 1100px. 스타일 가이드는 틀만 P.AXIS 스타일이고 고객 디자인은 미리보기 칸에서만 보인다(변수는 --px- 접두어로 분리)
- 큰 카드·패널은 테두리 대신 부드러운 그림자(shadow.card)와 여백으로 분리, 패널 안 항목은 옅은 바탕 면으로 묶음
- 여백 구분: 패널 사이 24px, 패널 안 20~24px, 목록 행 12px
- 모바일: 접는 메뉴, 요약 카드 1열, 프로젝트 카드 1열(상태 배지는 제목 아래 줄)
- 목록·기록은 업무 성격에 맞게 카드·목록·표를 고름 — 기술 식별자(실행 번호·지문·모델)는 상세 화면으로

## 타이포그래피

- Pretendard 우선
- 위계: 큰 숫자 28/800 → 업무명 15/700 → 섹션 제목 18/700 → 본문 14~15 → 메타 12~13(보조색)
- 사용자가 판단할 정보(업무명·담당·다음 행동)를 기술 정보보다 먼저·크게
- 긴 한국어 이름은 두 줄까지(line-clamp), 숫자는 tabular-nums
- Kleon의 아주 작은 글자·옅은 문구는 따르지 않음(대비 4.5:1 유지)

## 색·간격·형태 (승인 토큰에서 자동)

| 토큰 | 유형 | 값 |
| --- | --- | --- |
| color.background | color | #f7f8fa |
| color.surface | color | #ffffff |
| color.surface-subtle | color | #f2f4f7 |
| color.border | color | #e5e7ef |
| color.border-strong | color | #80879a |
| color.text-primary | color | #202331 |
| color.text-secondary | color | #5f6678 |
| color.primary | color | #6d28d9 |
| color.primary-hover | color | #5b21b6 |
| color.primary-subtle | color | #f3edff |
| color.info | color | #0369a1 |
| color.info-subtle | color | #e0f2fe |
| color.success | color | #15803d |
| color.success-subtle | color | #dcfce7 |
| color.warning | color | #b45309 |
| color.warning-subtle | color | #fef3c7 |
| color.danger | color | #b91c1c |
| color.danger-subtle | color | #fee2e2 |
| color.ai | color | #0f766e |
| color.ai-subtle | color | #ccfbf1 |
| color.accent-cyan | color | #1fb6e0 |
| color.accent-cyan-subtle | color | #e2f6fc |
| color.accent-pink | color | #e0409c |
| color.accent-pink-subtle | color | #fce8f3 |
| color.accent-violet-subtle | color | #eee7fd |
| color.track | color | #eceaf4 |
| font.family.base | fontFamily | Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif |
| font.page-title | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 28px · fontWeight 700 · lineHeight 1.3 |
| font.section-title | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 18px · fontWeight 600 · lineHeight 1.4 |
| font.body | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 15px · fontWeight 400 · lineHeight 1.6 |
| font.body-strong | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 15px · fontWeight 600 · lineHeight 1.6 |
| font.supporting | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 13px · fontWeight 400 · lineHeight 1.5 |
| font.caption | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 12px · fontWeight 500 · lineHeight 1.4 |
| font.stat | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 28px · fontWeight 800 · lineHeight 1.1 |
| font.item-title | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 15px · fontWeight 700 · lineHeight 1.4 |
| font.overline | typography | fontFamily Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif · fontSize 11px · fontWeight 700 · lineHeight 1.4 |
| radius.card | dimension | 16px |
| radius.control | dimension | 10px |
| radius.pill | dimension | 999px |
| space.1 | dimension | 4px |
| space.2 | dimension | 8px |
| space.3 | dimension | 12px |
| space.4 | dimension | 16px |
| space.5 | dimension | 24px |
| space.6 | dimension | 32px |
| space.7 | dimension | 48px |
| space.card | dimension | 20px |
| size.sidebar | dimension | 256px |
| size.topbar | dimension | 72px |
| size.avatar | dimension | 32px |
| size.avatar-sm | dimension | 24px |
| size.icon-tile | dimension | 48px |
| size.icon-tile-sm | dimension | 40px |
| size.ring | dimension | 56px |
| size.project-card-min | dimension | 380px |
| size.touch | dimension | 44px |
| shadow.card | shadow | 0px 8px 28px 0px #4F2AA314 |
| motion.fast | duration | 120ms |
| motion.base | duration | 200ms |

## 이미지·아이콘

- 채움형 아이콘 + 연한 색 받침(48px·40px 타일): 보라=핵심, 하늘색=진행·기획·개발, 분홍=주의·디자인, 주황=검토 대기, 초록=승인·납품
- 진행 표시는 실제 데이터로 계산할 때만(단계 승인 비율 링, 6칸 단계 막대). 장식용 차트 금지
- 담당자는 아바타 묶음 + 이름 하나(외 N), AI는 ✦ 청록 아바타로 사람과 구분
- 보조색(하늘색·분홍)은 그래픽에만 — 글자색으로 쓰지 않음

## 컴포넌트·상태 (components.yaml에서 자동)

- **버튼**(CMP-001, 프로젝트 전용) — 상태: 기본·호버·포커스·비활성 — 쓰는 법: 주요 버튼은 보라색 채움, 한 작업 영역에 하나; 보조 버튼은 흰 바탕·테두리
- **상태 배지**(CMP-002, 프로젝트 전용) — 쓰는 법: 진행 중=정보; 검토 대기·조건부=주의; 승인 완료=성공; 수정 요청·실패·재검토 필요=위험
- **요약 카드**(CMP-003, 프로젝트 전용) — 쓰는 법: 짧은 제목·핵심 숫자·필요한 보조 설명
- **단계 진행 표시**(CMP-004, 프로젝트 전용) — 상태: 완료·현재·대기·재검토 필요·조건부
- **담당자 아바타**(CMP-005, 프로젝트 전용)
- **아이콘 받침**(CMP-006, 프로젝트 전용) — 쓰는 법: 48px(요약 카드·프로젝트 카드), 40px(목록); 색은 의미에 따라: 보라 핵심, 하늘색 진행, 분홍 주의, 주황 검토 대기, 초록 승인
- **요약 카드(변형)**(CMP-007, 프로젝트 전용) — 쓰는 법: 진행 링은 실제 비율일 때만; 큰 숫자 28/800, 항목명 14/600, 보조 12
- **프로젝트 카드**(CMP-008, 프로젝트 전용)
- **작업 목록 항목**(CMP-009, 프로젝트 전용)
- **상세 화면 머리**(CMP-010, 프로젝트 전용)
- **보기 전환 필터**(CMP-011, 프로젝트 전용)

## 상태 표현

- 단계 상태(완료·현재·대기·재검토 필요)와 실행 상태(작업 중·검토 대기·실패)를 섞지 않는다
- 상태는 글자+색+모양(점·아이콘)
- 빈 화면·로딩·실패 안내
- 아직 연결하지 않은 기능은 예시로 표시

## 용어

- 단계: 요청 분석·기획·디자인·고객 시안·개발·납품·운영
- 상태: 진행 중·검토 대기·승인 완료·수정 요청·실행 실패·재검토 필요·조건부
- 승인은 지정 검토자의 승인만 승인이라 부른다

## 모션

- 메뉴·패널·상태 변화만 120~200ms
- 움직임 줄이기 설정이면 전환 없음

## 피할 것

- 보라색을 넓은 면 바탕으로 쓰지 않는다(행동·선택·브랜드에만)
- 모든 영역을 테두리 상자로 감싸지 않는다
- 입력·표·배지에 그림자를 쓰지 않는다
- 진행 중·검토 대기·승인·수정 요청·실패를 같은 색으로 쓰지 않는다
- 예시 데이터를 실제처럼 보이지 않는다
- 실제 데이터가 없는 진행률·차트를 장식으로 넣지 않는다
- Kleon 미리보기의 사진·로고·일러스트 자산을 가져오지 않는다

## 예외·검수

- 예외 없음
- 검수: profiles/common/checks.yaml(기본 품질·일관성·완성도), 결과는 qa.yaml·03-design/qa-report.md
