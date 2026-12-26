// 엔딩 그림의 점무늬. 방은 게임 오버의 천장처럼 두 색으로 찍고, 창밖이 드러나면 색마다 세 단계로 찍어 색이 들어오게 한다.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const at = (p: number, width: number) => { const x = p % width; return BAYER[((p - x) / width & 3) * 4 + (x & 3)]; };

export const DARK = 0x0c;

/** 회색 그림을 제자리에서 light·DARK 두 색으로 찍는다. 밝기 조절은 그림에 이미 되어 있다. */
export function ditherStill(data: Uint8ClampedArray, width: number, light: number) {
  for (let p = 0, i = 0; i < data.length; p++, i += 4) {
    data[i] = data[i + 1] = data[i + 2] = data[i] / 255 > at(p, width) ? light : DARK;
    data[i + 3] = 255;
  }
}

/** 창밖 그림의 어느 곳인가. mask 그림의 밝기로 나눈다: 검정은 방, 회색은 하늘, 흰색은 도시 */
export const areaOf = (mask: number): 'room' | 'sky' | 'city' => mask < 64 ? 'room' : mask < 192 ? 'sky' : 'city';

/** 눈이 부셔 창밖이 하얗게 날아간 모습. 도시는 윤곽만 비친다. 결과는 gray에 쓴다. */
export function ditherGlare(gray: Uint8ClampedArray, mask: Uint8ClampedArray, width: number) {
  for (let p = 0, i = 0; i < gray.length; p++, i += 4) {
    const area = areaOf(mask[i]);
    if (area === 'room') {
      // 그림에는 어두운 방의 밝기(0x8a가 가장 밝음)로 들어 있다
      gray[i] = gray[i + 1] = gray[i + 2] = gray[i] / 0x8a * 1.8 > at(p, width) ? 0xda : DARK;
    } else if (area === 'sky') { gray[i] = 240; gray[i + 1] = 248; gray[i + 2] = 255; }
    else gray[i] = gray[i + 1] = gray[i + 2] = 252;
    gray[i + 3] = 255;
  }
}

/** 색이 들어온 정도(color)와 눈부심(glare), 둘 다 0~1. 색마다 0·127.5·255 세 단계로 찍는다. 결과는 gray에 쓴다. */
export function ditherMorning(
  gray: Uint8ClampedArray, full: Uint8ClampedArray, mask: Uint8ClampedArray, width: number, color: number, glare: number,
) {
  for (let p = 0, i = 0; i < gray.length; p++, i += 4) {
    const area = areaOf(mask[i]), base = gray[i], threshold = at(p, width) * 0.999;
    for (let c = 0; c < 3; c++) {
      const mixed = area === 'sky' ? full[i + c] : base + (full[i + c] - base) * color;
      const value = (area === 'room' ? mixed * (1 + glare * 0.6) : mixed + (255 - mixed) * glare) / 255;
      gray[i + c] = Math.floor(Math.min(1, value) * 2 + threshold) * 127.5;
    }
    gray[i + 3] = 255;
  }
}
