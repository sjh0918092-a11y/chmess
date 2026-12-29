# 해골 조각

발치(기존 두 무더기) 두 레벨에서 사용하는 1비트 해골이다. `src/views/skullView.ts`에서 위턱·아래턱을 두 무더기로 표시하고, 선택한 이빨을 뿌리까지 뽑은 자리에서 흐리게 없앤다. 세 무더기는 기존 돌 화면을 유지한다. 중독의 독 조각에는 아래턱을 뗀 머리를 줄여서 쓴다(`src/views/chompView.ts`). 다른 화면에서는 아래처럼 불러온다.

```ts
import { loadSkull } from './skullParts'; // src/ui 기준

const skull = await loadSkull();
skull.draw(ctx, 0, 0, 2);                        // 온전한 해골을 2배로
skull.draw(ctx, 0, 0, 2, { jaw: { y: 8 } });     // 턱 벌리기
skull.draw(ctx, 0, 0, 2, {
  parts: { tooth_upper_07: { y: 30 } },          // 앞니 하나 떨어뜨리기
  hidden: ['tooth_lower_08'],                    // 이빨 하나 빼기
});
skull.draw(ctx, 0, 0, 2, { outlineTeeth: true }); // 이마다 둘레 1픽셀 비우기
```

`draw()`는 캔버스를 지우지 않으므로 매번 `clearRect`를 먼저 부른다. 이동량은 확대하기 전의 원본 픽셀 단위다. 배율은 정수로만 쓴다.

## 배열 방식

- `skull.png`(248×145)는 조각 32개를 모은 시트, `skull.json`은 Aseprite가 내보낸 좌표다.
- `frame`은 시트에서 자를 칸, `spriteSourceSize`의 `x`·`y`는 200×200 원본 캔버스에서 놓을 자리다. 왼쪽 위가 (0, 0)이다.
- `meta.layers`의 순서대로 그린다(뒤 → 앞). `Lower teeth`와 `Upper teeth`는 그룹 이름이라 건너뛴다.

| 순서 | 조각 | 내용 |
|---|---|---|
| 1 | `Layer 1` | 아래턱 뼈 |
| 2 | `tooth_lower_01`~`14` | 아랫니 |
| 3 | `Lower gum cover` | 아랫니 뿌리를 가리는 잇몸뼈 |
| 4 | `Layer` | 두개골과 위턱 뼈 |
| 5 | `tooth_upper_01`~`14` | 윗니 |
| 6 | `Upper gum cover` | 윗니 뿌리를 가리는 잇몸뼈 |

- 이빨 번호는 화면 왼쪽 어금니가 01, 가운데 앞니가 07과 08, 오른쪽 어금니가 14다. 겹치는 곳은 앞니가 어금니보다 앞에 온다.
- 이빨에는 잇몸에 가려진 뿌리까지 그려져 있어, 옮기면 뿌리가 드러난다.
- 턱을 움직일 때는 1~3번이 함께 움직여야 한다. `jaw`가 이 일을 한다.
- 흰색은 기본적으로 게임의 `--bg`, 검은색은 `--ink`로 바꾼다. 발치 화면은 `loadSkull('--light')`의 조각을 `createSkullStencil`(`ui/skullStencil.ts`)로 합친 뒤 검은 부분을 비우고 `#a8b293`의 스프레이 도색으로 찍는다. 검은 잇몸 덮개가 뿌리를 가린 뒤 투명하게 바꾸므로 치아 조립은 유지된다. 원본 PNG와 중독의 작은 해골은 그대로 쓴다.

Aseprite에서 다시 내보낼 때는 Sprite Sheet에서 Split Layers와 Trim Cels를 켜고, Item Filename은 `{layer}`, Meta의 Layers를 켠다. 레이어 이름을 바꾸면 `src/ui/skullPartsLayout.ts`의 이름도 고친다.

모델 출처와 배포 시 표기는 [CREDITS](../../../docs/CREDITS.md)를 참고한다.
