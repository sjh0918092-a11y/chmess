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
  paintDrum({ set: (x, y, kind) => { drawn[(y - b.y0) * width + x - b.x0] = kind === INK ? 1 : 0; } }, b, 0, () => glyph);
  deepEqual(drawn, glyph);
});

test('숫자 바퀴 — 화면이 작아 바퀴가 낮아져도 숫자의 맨 위와 맨 아래 가로획이 남는다', () => {
  // [바퀴의 높이, 숫자의 높이]. 숫자는 header.ts처럼 가운데에 놓는다
  for (const [height, digit] of [[16, 11], [18, 11], [21, 11], [24, 14], [26, 14], [31, 14]]) {
    const width = 7, top = Math.round((height - digit) / 2), glyph = new Uint8Array(width * height), drawn = new Uint8Array(glyph.length);
    glyph.fill(1, top * width, (top + 1) * width); glyph.fill(1, (top + digit - 1) * width, (top + digit) * width);
    paintDrum({ set: (x, y, kind) => { drawn[y * width + x] = kind === INK ? 1 : 0; } }, { x0: 0, y0: 0, x1: width, y1: height }, 0, () => glyph);
    deepEqual(drawn, glyph, `높이 ${height}`);
  }
});
