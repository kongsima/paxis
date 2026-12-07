# {프로젝트 이름} — P.AXIS 프로젝트

- 원본: `project.yaml` · `requirements.yaml` · `screens.yaml` · `decisions.yaml`
- 자동 기록: `runs/` · `outputs.yaml` · `approvals/` · `BRAIN.md`
- 단계별 결과물: `01-rfp/` … `06-ops/`

## 처음 한 번

```bash
git init && git add . && git commit -m "프로젝트 시작"
```

## 검사

```bash
node <라이브러리>/tools/paxis.mjs pr-check
```
