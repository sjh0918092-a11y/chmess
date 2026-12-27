// 바로 위에서 찍은 체스판 사진에 물체를 올려 점무늬로 찍는다. 색 대신 점의 종류만 정하고, 색은 칠할 때 고른다.
import type { Gray } from './grayImage';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const threshold = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;

export const EMPTY = 0, INK = 1, LIGHT = 2;
/** share는 판 사진의 점을 칠할 때 바탕색을 섞는 양(1~255가 0~1). 물체와 표시를 얹은 자리는 0이고, 점의 종류대로 또렷하게 칠한다 */
export interface Dots { width: number; height: number; dots: Uint8Array; share: Uint8Array }

/** 테두리 한쪽의 폭(칸 단위). board-4·board-5.webp를 만들 때 정한 값 */
export const RIM = .65;
/** 칸 (col, row)의 왼쪽 위 모서리가 판 그림에서 놓이는 비율(0~1) */
export const edge = (n: number, cells: number) => (RIM + n) / (cells + 2 * RIM);

/** 판 사진. 어두운 점만 찍고 밝은 곳은 바탕을 비운다. 대비를 낮게 잡아 빛을 받은 나무도 하얗게 날아가지 않는다.
 * 점과 바탕 사이는 사진의 원래 밝기로 calm만큼 메운다. 어두운 칸과 테두리는 중간 밝기라 점이 가장 빽빽해서, 그대로 두면 물체보다 눈에 띈다 */
export function ditherBoard(photo: Gray, calm: number): Dots {
  const { width, height, value } = photo, dots = new Uint8Array(width * height), share = new Uint8Array(width * height);
  for (let i = 0; i < dots.length; i++) {
    const tone = Math.min(1, Math.max(0, (value[i] - .06) / .72)), dark = tone < threshold(i % width, Math.floor(i / width));
    if (dark) dots[i] = INK;
    share[i] = 1 + 254 * ((dark ? 0 : 1 - calm) + calm * tone);
  }
  return { width, height, dots, share };
}

const put = (to: Dots, x: number, y: number, kind: number) => { if (x >= 0 && y >= 0 && x < to.width && y < to.height) { to.dots[y * to.width + x] = kind; to.share[y * to.width + x] = 0; } };

/** 물체를 (cx, cy)가 한가운데에 오게 올린다. 밝은색과 먹색으로 찍고, 둘레에 선을 두르는 대신 빛을 등진 왼쪽 아래로 그림자를 드리운다 */
export function stampPiece(to: Dots, piece: Gray, cx: number, cy: number) {
  const { width, height, value, alpha } = piece, x0 = Math.round(cx - width / 2), y0 = Math.round(cy - height / 2), fall = Math.max(3, Math.round(Math.max(width, height) / 16));
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && alpha[y * width + x] > .42;
  for (let y = 0; y < height + fall; y++) for (let x = -fall; x < width; x++) {
    if (solid(x, y)) { put(to, x0 + x, y0 + y, (value[y * width + x] - .18) / .62 > threshold(x, y) ? LIGHT : INK); continue; }
    let k = 1;
    while (k <= fall && !solid(x + k, y - k)) k++;
    if (k <= fall && 1.05 - k / (fall + 1) > threshold(x0 + x, y0 + y)) put(to, x0 + x, y0 + y, INK);
  }
}

/** 갈 수 있는 칸의 점. 테두리 없이 한 가지 색으로만 찍는다 */
export function stampDot(to: Dots, cx: number, cy: number, kind: number) {
  const x0 = Math.round(cx), y0 = Math.round(cy);
  for (let y = -2; y < 2; y++) for (let x = -2; x < 2; x++) put(to, x0 + x, y0 + y, kind);
}
/** 지나온 칸의 ×. 밝은 칸에는 먹색으로, 어두운 칸에는 밝은색으로 긋는다 */
export function stampCross(to: Dots, cx: number, cy: number, radius: number) {
  const x0 = Math.round(cx), y0 = Math.round(cy);
  let sum = 0, n = 0;
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) { sum += to.share[(y0 + y) * to.width + x0 + x] ?? 0; n++; }
  const kind = sum / n > 128 ? INK : LIGHT;
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius + 1; x++) if (x === y || x === -y || x - 1 === y || x - 1 === -y) put(to, x0 + x, y0 + y, kind);
}
