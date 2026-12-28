// 상단의 숫자와 판 밑의 차례 표시는 같은 원통과 점무늬를 쓴다.
import { CALM } from '../machine/shade';
import { INK, PAPER, type Box, type Painter } from './paint';

const clamp = (v: number) => Math.min(1, Math.max(0, v));
function bayer(x: number, y: number): number {
  let sum = 0;
  for (let i = 0, k = .25; i < 2; i++, k *= .25, x >>= 1, y >>= 1) sum += k * ((x & 1 ^ y & 1) * 2 + (y & 1));
  return sum;
}

/** 원통 한 개. straightFace면 글자가 놓이는 중앙의 픽셀 행을 보존하고 양 끝에서만 곡면으로 누른다. */
export function paintDrum(p: Pick<Painter, 'set'>, b: Box, value: number, mark: (n: number) => Uint8Array, straightFace = false) {
  const w = b.x1 - b.x0, high = b.y1 - b.y0, curve = high < 21 ? 6 : 2.4;
  for (let j = 0; j < high; j++) {
    const t = (j + .5) / high * 2 - 1, arc = Math.asin(t * .93) / Math.asin(.93) * .56, bend = straightFace ? clamp((Math.abs(t) - .65) / .35) : 1;
    const row = value + t * .5 * (1 - bend) + arc * bend, n = Math.round(row), v = Math.min(high - 1, Math.max(0, Math.floor((row - n + .5) * high + (straightFace ? 1e-9 : 0))));
    const glyph = mark(n), lit = (1.12 - Math.abs(t) ** curve + Math.min(0, t) * .12) * (Math.abs(row - n) > .47 ? .5 : 1);
    for (let i = 0; i < w; i++) {
      const ink = glyph[v * w + i], x = b.x0 + i, y = b.y0 + j;
      const face = clamp(lit * (i === 0 ? .3 : i === w - 1 ? .12 : 1)), dot = face > bayer(x, y) + 1 / 32 ? 1 - CALM : 0;
      p.set(x, y, ink ? INK : PAPER, ink ? 0 : Math.max(.01, .9 * (dot + CALM * face)));
    }
  }
}

/** 픽셀 글꼴을 드럼 한 칸 가운데에 새긴다. */
export function drumMark(text: string, width: number, height: number): Uint8Array {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  pen.canvas.width = width; pen.canvas.height = height;
  pen.font = height >= 21 ? '15px Galmuri14' : '12px Galmuri11';
  const bounds = pen.measureText(text);
  // 양옆 여백이 홀수여도 반 픽셀에 놓지 않아 원래 한 획을 한 열로 유지한다.
  pen.fillText(text, Math.round((width - bounds.width) / 2), Math.round((height + bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2));
  const { data } = pen.getImageData(0, 0, width, height);
  return Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3] > 127 ? 1 : 0);
}
