// 회색 뼈 그림 한 장(이미 돌리고 줄인 것)을 두 색 점무늬로 찍는다. 점무늬를 찍은 뒤에 돌리면 무늬가 깨지므로 순서를 지킨다.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Rgb = readonly [number, number, number];
/** ghost: 부러지거나 떨어질 뼈의 점선 윤곽 */
export type BoneLook = 'solid' | 'ghost';

/** RGBA 픽셀을 제자리에서 바꾼다. fill은 밝은 면의 색이고 그림자는 늘 ink다. 윤곽 한 점도 ink라 바탕과 섞이지 않는다. */
export function inkBone(data: Uint8ClampedArray, width: number, look: BoneLook, fill: Rgb, ink: Rgb) {
  const height = data.length / 4 / width;
  const solid = new Uint8Array(width * height);
  for (let p = 0; p < solid.length; p++) solid[p] = data[p * 4 + 3] >= 128 ? 1 : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : solid[y * width + x]);
  for (let p = 0; p < solid.length; p++) {
    const x = p % width, y = (p - x) / width, i = p * 4;
    if (!solid[p]) { data[i + 3] = 0; continue; }
    const edge = !(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1));
    if (look === 'ghost') {
      data.set(ink, i);
      // 옆선은 세로로, 끝은 가로로 끊는다. 비스듬히 끊으면 기운 뼈에서 실선이 된다
      const along = at(x - 1, y) && at(x + 1, y) ? x : y;
      data[i + 3] = edge && along % 6 < 3 ? 255 : 0;
      continue;
    }
    const lit = !edge && data[i] / 255 > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    data.set(lit ? fill : ink, i);
    data[i + 3] = 255;
  }
}
