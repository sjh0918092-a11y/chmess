// 회색 그림(뼈, 개구리·두꺼비. 이미 돌리고 줄인 것)을 두 색 점무늬로 찍는다. 점무늬를 찍은 뒤에 돌리면 무늬가 깨지므로 순서를 지킨다.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Rgb = readonly [number, number, number];
/** ghost: 부러지거나 떨어질 뼈의 점선 윤곽. ants: 사진 위에서도 보이게 두 점 두께로, fill과 ink를 번갈아 긋는 점선 */
export type BoneLook = 'solid' | 'ghost' | 'ants';

/** RGBA 픽셀을 제자리에서 바꾼다. fill은 밝은 면의 색이고 그림자는 늘 ink다. band를 주면 아주 밝은 자리(콘의 흰 띠)만 그 색으로 칠한다 */
export function inkBone(data: Uint8ClampedArray, width: number, look: BoneLook, fill: Rgb, ink: Rgb, band?: Rgb) {
  const height = data.length / 4 / width;
  const solid = new Uint8Array(width * height);
  for (let p = 0; p < solid.length; p++) solid[p] = data[p * 4 + 3] >= 128 ? 1 : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : solid[y * width + x]);
  for (let p = 0; p < solid.length; p++) {
    const x = p % width, y = (p - x) / width, i = p * 4;
    if (!solid[p]) { data[i + 3] = 0; continue; }
    if (look === 'ants') {
      let edge = false;
      for (let d = 1; d <= 2; d++) edge ||= !(at(x - d, y) && at(x + d, y) && at(x, y - d) && at(x, y + d));
      const along = at(x - 2, y) && at(x + 2, y) ? x : y;
      data.set(along % 8 < 5 ? fill : ink, i);
      data[i + 3] = edge ? 255 : 0;
      continue;
    }
    if (look === 'ghost') {
      const edge = !(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1));
      data.set(ink, i);
      // 옆선은 세로로, 끝은 가로로 끊는다. 비스듬히 끊으면 기운 뼈에서 실선이 된다
      const along = at(x - 1, y) && at(x + 1, y) ? x : y;
      data[i + 3] = edge && along % 6 < 3 ? 255 : 0;
      continue;
    }
    if (band && data[i] >= 190) { data.set(band, i); data[i + 3] = 255; continue; }
    const lit = data[i] / 255 > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    data.set(lit ? fill : ink, i);
    data[i + 3] = 255;
  }
}

/** 회색 그림을 두 색 점무늬로 찍는다. dark 이하는 ink, bright 이상은 fill로 비우고 그 사이만 점으로 섞는다. */
export function inkTone(data: Uint8ClampedArray, width: number, dark: number, bright: number, fill: Rgb, ink: Rgb) {
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    if (data[i + 3] < 128) { data[i + 3] = 0; continue; }
    const x = p % width, y = (p - x) / width;
    const tone = (data[i] / 255 - dark) / (bright - dark);
    data.set(tone > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? fill : ink, i);
    data[i + 3] = 255;
  }
}
