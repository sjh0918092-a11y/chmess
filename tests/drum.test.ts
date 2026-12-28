import { test } from 'node:test';
import { deepEqual } from 'node:assert/strict';
import { paintDrum } from '../src/ui/side/drum';
import { INK } from '../src/ui/side/paint';

test('차례 드럼 — 멈춰 있는 글자의 가로·세로 한 점 획을 빠뜨리거나 늘리지 않는다', () => {
  const width = 36, height = 26, glyph = new Uint8Array(width * height);
  // 한 점 굵기의 사각 테두리와 대각선. 행이 빠지거나 중복되면 모양이 달라진다.
  for (let y = 6; y < 20; y++) for (let x = 4; x < 32; x++) {
    if (y === 6 || y === 19 || x === 4 || x === 31 || x === y) glyph[y * width + x] = 1;
  }
  const drawn = new Uint8Array(glyph.length), b = { x0: 11, y0: 13, x1: 11 + width, y1: 13 + height };
  paintDrum({ set: (x, y, kind) => { drawn[(y - b.y0) * width + x - b.x0] = kind === INK ? 1 : 0; } }, b, 0, () => glyph, true);
  deepEqual(drawn, glyph);
});
