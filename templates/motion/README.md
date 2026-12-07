# 모션 장면 원본 틀

- `scene-template.py`: Blender 5.x에서 화면 없이 장면을 만들고 렌더하는 스크립트 틀. **스크립트가 원본**이고 `.blend`는 결과물이다.
- 실행 예:
  - 미리보기(장면표용 3프레임): `blender -b --factory-startup -P scene.py -- --out preview --res 960 --frames 0,60,120 --samples 32`
  - 본 렌더: `blender -b --factory-startup -P scene.py -- --out frames --res 1920 --all --samples 64`
  - 영상: `ffmpeg -framerate 30 -i frames/f%04d.png -c:v libvpx-vp9 -b:v 2M out.webm` / `-c:v libx264 -pix_fmt yuv420p -crf 20 out.mp4` / 첫 프레임 `out.webp`
  - 검사: `node <라이브러리>/tools/paxis.mjs motion check out.webm --spec spec.yaml`(출력 사양은 프로젝트가 정함, 없으면 확인 못함)
- Blender 5.x 주의: 렌더러 이름 `BLENDER_EEVEE`, 컴포지터는 `scene.compositing_node_group`(노드 그룹 + 그룹 출력), 글레어는 입력 소켓(`Type`=`Bloom`, `Quality`)으로 설정. 내장 그래픽(Iris Xe)에서 960×540 한 프레임 약 50초.

## 알려진 문제(2026-11-19 시범, 실제 제작 때 고침 — 사용자 결정: 체계 먼저, 세부는 제작하며)
- 물체 둘레에 계단 모양 밝은 테두리(EEVEE 반사·GI 설정 원인 추정, 아직 못 가림)
- 노드→코어 선 6개 중 2개만 보임(배치 확인 필요)
- 코어 발광이 유리 굴절로 하얗게 날아감, 바닥 격자가 주인공보다 눈에 띔(일부 조정함)
