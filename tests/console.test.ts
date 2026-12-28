import { test } from 'node:test';
import { deepEqual, ok } from 'node:assert/strict';
import { clearFace, lay, type Layer } from '../src/ui/console/parts';
import { INK, LIT } from '../src/ui/side/paint';

const layer = (width: number, height: number, left: number, top: number, fill = 0): Layer => ({ width, height, left, top, dots: new Uint8Array(width * height).fill(fill) });

test('콘솔 — 밀려 들어오는 그림은 화면에 걸친 부분만, 화면 좌표에 맞게 놓인다', () => {
  const at = (dy: number, left = 1) => {
    const to = layer(4, 4, 0, 0);
    lay(to, layer(2, 2, left, 1, 5), dy);
    return [...to.dots].flatMap((d, i) => (d ? [[i % 4, Math.floor(i / 4)]] : []));
  };
  deepEqual(at(0), [[1, 1], [2, 1], [1, 2], [2, 2]]);
  deepEqual(at(-2), [[1, 0], [2, 0]]);
  deepEqual(at(2), [[1, 3], [2, 3]]);
  deepEqual(at(9), []);
  deepEqual(at(-9), []);
  deepEqual(at(0, -1), [[0, 1], [0, 2]]);
});

test('콘솔 — 밝아진 단추는 글자가 놓일 자리에 검은 점이 없고, 양 끝으로 가며 점이 돌아온다', () => {
  const wide = 172, dots = new Uint8Array(wide * 30).fill(INK), b = { x0: 0, y0: 0, x1: wide, y1: 30 };
  clearFace({ get: (x, y) => dots[y * wide + x], set: (x, y, kind) => { dots[y * wide + x] = kind; } }, b, 86, 20);
  const inks = (from: number, to: number) => { let n = 0; for (let y = 3; y < 27; y++) for (let x = from; x < to; x++) if (dots[y * wide + x] === INK) n++; return n / 24 / (to - from); };
  ok(inks(66, 106) === 0);
  ok(inks(110, 125) < inks(130, 145) && inks(130, 145) < inks(150, 165));
  ok(dots[86] === INK && dots[29 * wide + 86] === INK && dots.includes(LIT), '닳은 가장자리는 그대로다');
});
