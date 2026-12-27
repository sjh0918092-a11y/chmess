import { test } from 'node:test';
import { deepEqual } from 'node:assert/strict';
import { lay, type Layer } from '../src/ui/console/parts';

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
