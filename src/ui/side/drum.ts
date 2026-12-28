// 상단의 숫자와 판 밑의 차례 표시는 같은 원통과 점무늬를 쓴다.
import { CALM } from '../machine/shade';
import { INK, PAPER, type Box, type Painter } from './paint';

const clamp = (v: number) => Math.min(1, Math.max(0, v));
function bayer(x: number, y: number): number {
  let sum = 0;
  for (let i = 0, k = .25; i < 2; i++, k *= .25, x >>= 1, y >>= 1) sum += k * ((x & 1 ^ y & 1) * 2 + (y & 1));
  return sum;
}

/** 원통 한 개. mark는 각 칸에 새긴 글자이며, value가 소수일 때 두 칸 사이를 돈다. */
export function paintDrum(p: Painter, b: Box, value: number, mark: (n: number) => Uint8Array) {
  const w = b.x1 - b.x0, high = b.y1 - b.y0, curve = high < 21 ? 6 : 2.4;
  for (let j = 0; j < high; j++) {
    const t = (j + .5) / high * 2 - 1, row = value + Math.asin(t * .93) / Math.asin(.93) * .56, n = Math.round(row), v = Math.min(high - 1, Math.max(0, Math.floor((row - n + .5) * high)));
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
  pen.textAlign = 'center';
  const bounds = pen.measureText(text);
  pen.fillText(text, width / 2, Math.round((height + bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2));
  const { data } = pen.getImageData(0, 0, width, height);
  return Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3] > 127 ? 1 : 0);
}
