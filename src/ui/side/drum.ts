// 상단의 숫자와 판 밑의 차례 표시는 같은 원통과 점무늬를 쓴다.
import { CALM } from '../machine/shade';
import { INK, PAPER, type Box, type Painter } from './paint';

export const DRUM_FONTS = { large: '15px Galmuri14', small: '700 12px Galmuri11' } as const;

/** 드럼에 찍는 자국의 값: 0은 바탕, 1은 먹, 그 위는 사진의 밝기다 */
export const toneMark = (tone: number) => 2 + Math.round(tone * 253);
const markTone = (mark: number) => (mark - 2) / 253;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
function bayer(x: number, y: number): number {
  let sum = 0;
  for (let i = 0, k = .25; i < 2; i++, k *= .25, x >>= 1, y >>= 1) sum += k * ((x & 1 ^ y & 1) * 2 + (y & 1));
  return sum;
}

/** 원통 한 개. 글자가 놓이는 중앙의 픽셀 행을 보존해 얇은 가로획이 빠지지 않게 하고, 양 끝에서만 곡면으로 누른다.
 *  큰 그림은 그렇게 누르면 지나가는 동안 늘었다 줄었다 하므로, rigid면 모양 그대로 밀고 둥근 것은 밝기로만 나타낸다.
 *  dusk만큼 가운데에서부터 위아래로 천천히 어두워진다. 어두운 구석의 유물 칸이 혼자 튀지 않게 한다. glow는 가장 밝은 곳의 밝기다. */
export function paintDrum(p: Pick<Painter, 'set'>, b: Box, value: number, mark: (n: number) => Uint8Array, rigid = false, dusk = 0, glow = .9) {
  const w = b.x1 - b.x0, high = b.y1 - b.y0, curve = high < 21 ? 6 : 2.4;
  for (let j = 0; j < high; j++) {
    const t = (j + .5) / high * 2 - 1, arc = Math.asin(t * .93) / Math.asin(.93) * .56, bend = rigid ? 0 : clamp((Math.abs(t) - .65) / .35);
    const row = value + t * .5 * (1 - bend) + arc * bend, n = Math.round(row), v = Math.min(high - 1, Math.max(0, Math.floor((row - n + .5) * high + 1e-9)));
    const glyph = mark(n), lit = (1.12 - Math.abs(t) ** curve + Math.min(0, t) * .12) * (Math.abs(row - n) > .47 ? .5 : 1);
    const g = dusk ? 1.04 - dusk * clamp((Math.abs(t) - .12) / .95) ** 1.35 : 1;
    for (let i = 0; i < w; i++) {
      const ink = glyph[v * w + i], x = b.x0 + i, y = b.y0 + j;
      const face = clamp(lit * g * (i === 0 ? .3 : i === w - 1 ? .12 : 1)), dot = face > bayer(x, y) + 1 / 32 ? 1 - CALM : 0;
      if (ink > 1) { // 사진에서 딴 그림. 드럼의 바탕처럼 중간톤을 섞고, 드럼이 굽은 만큼 함께 어두워진다
        const tone = markTone(ink) * Math.min(1, g), on = tone > bayer(x, y) + 1 / 32 ? 1 - CALM : 0;
        p.set(x, y, PAPER, Math.max(.01, glow * clamp(lit) * (on + CALM * tone)));
        continue;
      }
      p.set(x, y, ink ? INK : PAPER, ink ? 0 : Math.max(.01, glow * (dot + CALM * face)));
    }
  }
}

/** 픽셀 글꼴을 드럼 한 칸 가운데에 굵게 새긴다. 갈무리14에는 굵은 글꼴이 없어 한 점 옆에 한 번 더 찍는다. */
export function drumMark(text: string, width: number, height: number): Uint8Array {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  pen.canvas.width = width; pen.canvas.height = height;
  const large = height >= 21, heavy = large ? 1 : 0;
  pen.font = DRUM_FONTS[large ? 'large' : 'small'];
  const bounds = pen.measureText(text);
  // 양옆 여백이 홀수여도 반 픽셀에 놓지 않아 원래 한 획을 한 열로 유지한다.
  const x = Math.round((width - bounds.width - heavy) / 2), y = Math.round((height + bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2);
  for (let i = 0; i <= heavy; i++) pen.fillText(text, x + i, y);
  const { data } = pen.getImageData(0, 0, width, height);
  return Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3] > 127 ? 1 : 0);
}
