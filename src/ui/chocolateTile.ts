// 초콜릿 한 칸의 모양. 빛은 해골·뼈와 같이 왼쪽 위에서 온다.
// 면이 단순해서 그림을 줄이지 않고 칸 크기에 맞춰 바로 그린다. 비율은 사용자 제작 그림을 따랐다.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export type Face = 'face' | 'top' | 'left' | 'dark' | 'shadow' | 'rim' | 'groove';
type Rgb = readonly [number, number, number];
export interface ChocolateColors { bg: Rgb; rule: Rgb; ink: Rgb }

/** 칸 크기(px)에 맞는 [바깥 둘레, 빗면] 폭 */
export const chocolateEdges = (size: number): [number, number] =>
  [Math.max(1, Math.round(size * 0.06)), Math.max(2, Math.round(size * 0.12))];

/** w×h 칸에서 (x, y)가 속한 면 */
export function chocolateFace(x: number, y: number, w: number, h: number, margin: number, bevel: number): Face {
  const l = x - margin, t = y - margin, r = w - margin - 1 - x, b = h - margin - 1 - y;
  // 오른쪽·아래 둘레는 그림자. 두 끝은 비스듬히 잘린다
  if (r < 0 || b < 0) return (r < 0 ? t >= -r : true) && (b < 0 ? l >= -b : true) ? 'shadow' : 'rim';
  if (l < 0 || t < 0) return margin >= 4 && Math.min(l, t) >= -Math.ceil(margin / 3) ? 'groove' : 'rim';
  const light = Math.min(l, t), dark = Math.min(r, b);
  if (Math.min(light, dark) >= bevel) return 'face';
  if (dark < light) return 'dark';
  return t <= l ? 'top' : 'left';
}

/** 면마다 [바탕이 되는 색, 섞는 색, 섞는 비율] */
const TONES: Record<Face, [keyof ChocolateColors, keyof ChocolateColors, number]> = {
  face: ['rule', 'rule', 0], rim: ['rule', 'rule', 0],
  top: ['rule', 'bg', 0.75], left: ['rule', 'bg', 0.5],
  dark: ['ink', 'ink', 0], shadow: ['rule', 'ink', 0.5], groove: ['rule', 'ink', 0.25],
};

/** 큰 RGBA 그림의 (left, top)에 w×h 칸 하나를 찍는다. 점무늬는 그림 전체의 좌표를 따라 칸끼리 이어진다. */
export function stampChocolate(data: Uint8ClampedArray, width: number, left: number, top: number, w: number, h: number,
  [margin, bevel]: [number, number], colors: ChocolateColors) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [base, mix, ratio] = TONES[chocolateFace(x, y, w, h, margin, bevel)];
    const px = left + x, py = top + y;
    const color = colors[ratio > (BAYER[(py & 3) * 4 + (px & 3)] + 0.5) / 16 ? mix : base];
    const i = (py * width + px) * 4;
    data[i] = color[0]; data[i + 1] = color[1]; data[i + 2] = color[2]; data[i + 3] = 255;
  }
}
