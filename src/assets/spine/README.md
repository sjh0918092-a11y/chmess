# 척추

나누기 두 게임에서 쓰는 등뼈 10개(T3~T12)다. 옆에서 렌더링한 뼈를 `art-source/spine/spine.py`로 눕혀 곧게 펴고, 몸통의 너비를 96으로 맞춰 한 줄로 모았다. 점무늬는 찍지 않은 원본이다.

- 자리는 `src/views/spineView.ts`의 `BONES`에 `[왼쪽, 너비, 높이, 몸통의 왼쪽]`으로 적는다. 왼쪽부터 T3이다.
- 줄인 다음 `src/ui/boneDots.ts`가 점무늬를 찍는다.

모델 출처와 배포 시 표기는 [CREDITS](../../../docs/CREDITS.md)를 참고한다.
