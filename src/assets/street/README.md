길에서 찍은 콘과 화분이다. 점무늬는 찍지 않은 회색 원본이고, 점은 게임이 찍는다.

- `cones.webp`, `pots.webp`: 사진에서 오려 명도와 대비를 맞췄다. `art-source/street/street.py`로 만든다. 찍은 사진은 저장소에 없다.
- `fallen.webp`: 쓰러진 콘을 여덟 각도로 렌더했다. `art-source/street/fallen.py`가 `cones.webp`를 읽어 만든다.
- 자리는 `src/views/coneView.ts`의 `CONES`와 `FALLEN`, `src/views/boneView.ts`의 `POTS`에 적는다.
