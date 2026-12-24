import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { FINGER_COUNT, HANDS_HEIGHT, HANDS_WIDTH, PULL, fingerDirection, fingerPiece, handsLayout, nextFingers } from '../src/ui/handPartsLayout';
import { levelById } from '../src/levels/levels';
import type { TakeawayParams } from '../src/families/takeaway';

test('손가락 자르기 두 레벨의 개수가 두 손의 손가락 수와 같다', () => {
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

test('손가락은 왼쪽부터 빠짐없이 한 번씩 잘린다', () => {
  assert.deepEqual([...nextFingers(12, 3), ...nextFingers(9, 1), ...nextFingers(8, 3)], [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(nextFingers(2, 3), [10, 11]);
  const lefts = Array.from({ length: FINGER_COUNT }, (_, i) => fingerPiece(i).x + fingerPiece(i).w / 2);
  // 맨 왼쪽 두 손가락은 거의 같은 자리라 손 단위로만 순서를 본다.
  assert.ok(Math.max(...lefts.slice(0, 6)) < Math.min(...lefts.slice(6)));
});
