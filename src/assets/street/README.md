길에서 찍은 콘과 화분, 골절과 콘의 배경이다. 점무늬는 찍지 않은 회색 원본이고, 점은 게임이 찍는다.

- `cones.webp`, `pots.webp`: 사진에서 오려 명도와 대비를 맞췄다. `art-source/street/street.py`로 만든다. 주황 콘 받침의 옆면은 사진에서 가려지거나 깨져 있어, 성한 데의 질감으로 이었다. 찍은 사진은 저장소에 없다.
- `fallen.webp`: 쓰러진 콘을 여덟 각도로 렌더했다. `art-source/street/fallen.py`가 `cones.webp`를 읽어 만든다.
- `scene-*.webp`: 골절의 배경. `scene-bed.webp`만 콘의 배경이다. `bikes`, `cross`, `parked`는 밤에 찍은 것이고, 어두운 뼈가 있는 판에는 그중 `cross`만 쓴다. `lift`, `passage`, `corner`는 화분이 하나인 판에만 쓴다. `art-source/street/scene.py`로 만든다. 상표, 전화번호, 사람은 여기서 지운다.
- 자리는 `src/views/coneView.ts`의 `CONES`와 `FALLEN`, `src/views/boneView.ts`의 `POTS`에 적는다.
