import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { FINGER_COUNT, HANDS_HEIGHT, HANDS_WIDTH, PULL, fingerDirection, fingerPiece, handsLayout, nextFingers, shuffledFingers } from '../src/ui/handPartsLayout';
import { levelById } from '../src/levels/levels';
import type { TakeawayParams } from '../src/families/takeaway';

test('절단 두 레벨의 개수가 두 손의 손가락 수와 같다', () => {
  for (const id of ['take-12', 'take-12-misere'])
    assert.equal((levelById(id)!.params as TakeawayParams).n, FINGER_COUNT);
});

test('모든 조각이 시트와 판 안에 있고, 잘려 나가는 손가락도 판을 벗어나지 않는다', () => {
  const png = readFileSync(new URL('../src/assets/hand-parts/hand.png', import.meta.url));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  for (const p of [...handsLayout(() => true), ...handsLayout(() => false)]) {
    assert.ok(p.sx + p.w <= width && p.sy + p.h <= height);
    assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= HANDS_WIDTH && p.y + p.h <= HANDS_HEIGHT);
  }
  for (let i = 0; i < FINGER_COUNT; i++) {
    const p = fingerPiece(i), [dx, dy] = fingerDirection(i);
    const x = p.x + Math.round(dx * PULL), y = p.y + Math.round(dy * PULL);
    assert.ok(x >= 0 && y >= 0 && x + p.w <= HANDS_WIDTH && y + p.h <= HANDS_HEIGHT);
  }
});

test('두 엄지가 함께 잘려 나가도 겹치지 않는다', () => {
  const left = fingerPiece(5), right = fingerPiece(6);
  const end = left.x + left.w + Math.round(fingerDirection(5)[0] * PULL);
  assert.ok(end < right.x + Math.round(fingerDirection(6)[0] * PULL));
});

test('섞은 순서대로 손가락이 빠짐없이 한 번씩 잘리고, 되돌리면 같은 손가락이 남는다', () => {
  let seed = 7;
  const order = shuffledFingers(() => (seed = seed * 16807 % 2147483647) / 2147483647);
  assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: FINGER_COUNT }, (_, i) => i));
  assert.notDeepEqual(order, [...order].sort((a, b) => a - b));
  assert.deepEqual([...nextFingers(order, 12, 3), ...nextFingers(order, 9, 1), ...nextFingers(order, 8, 3), ...nextFingers(order, 5)], order);
  assert.deepEqual(nextFingers(order, 2, 3), order.slice(10));
  // 미리 깜빡인 손가락이 그대로 잘리고, 남은 손가락과 겹치지 않는다.
  const cut = nextFingers(order, 9, 2), left = nextFingers(order, 7);
  assert.deepEqual([...cut, ...left], nextFingers(order, 9));
  assert.deepEqual(nextFingers(order, 0), []);
});
