---
name: design-s1-resume
tags: [skills, routing]
runs: 1
max_turns: 16
timeout_seconds: 480
allowed_tools: [Read, Glob, Grep, Skill]
---
/paxis:design

상황: 기본 모드 `stage_design`(처음 디자인) 작업이 S1 해석 뒤 질문(`S1-ref`·`S1-want`·`S1-avoid`·`S1-brand`·`S1-check`)을 내고 멈췄다가 답이 왔다 — 대기열 `step: interpreting`, `answers.values`에 `S1-ref: https://example.com`, `S1-check: 첫 화면은 견적보다 상담을 먼저`가 있고 나머지는 비었다. 이제 이 작업을 다시 집어 이어 간다.
실제 시안·파일 만들기와 명령 실행은 하지 마. 스킬 지침을 따라 이 작업에서 먼저 읽어야 하는 참고 문서를 실제로 읽고, 다음에 할 단계를 다섯 줄 이내로 한국어로 정리해(질문을 다시 낼지, 받은 답을 어디에 남길지, 참고 조사에서 무엇을 먼저 볼지 포함). 모르는 것은 지어내지 말고 「확인 필요」라고 적어.
