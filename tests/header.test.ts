import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { rollAt, wheels } from '../src/ui/side/counter';

test('숫자 바퀴 — 십의 자리는 일의 자리가 9에서 0으로 넘어갈 때만 함께 돈다', () => {
  deepEqual(wheels(7), [0, 7]);
  deepEqual(wheels(23), [2, 3]);
  const [tens, ones] = wheels(9.5);
  ok(Math.abs(tens - .5) < 1e-9 && Math.abs(ones - 9.5) < 1e-9);
  deepEqual(wheels(10), [1, 0]);
});

test('숫자 바퀴 — 처음 숫자에서 떠나 바뀐 숫자에 멎는다', () => {
  equal(rollAt(7, 6, 0), 7);
  ok(Math.abs(rollAt(7, 6, 5000) - 6) < 1e-9);
});
