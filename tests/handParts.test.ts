import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { FINGER_COUNT, HANDS_HEIGHT, HANDS_WIDTH, PULL, fingerDirection, fingerPiece, handsLayout, nextFingers, shuffledFingers } from '../src/ui/handPartsLayout';
import { levelById } from '../src/levels/levels';
import { INK, NONE, composeHands, pieceOfHand, readHandPlate } from '../src/ui/handPlate';
import { inflateSync } from 'node:zlib';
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

/** 8비트 RGB PNG를 캔버스처럼 RGBA로 푼다 */
function decode(png: Buffer) {
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20), parts: Buffer[] = [];
  assert.deepEqual([...png.subarray(24, 29)], [8, 2, 0, 0, 0]);
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  const raw = inflateSync(Buffer.concat(parts)), row = width * 3, rgb = new Uint8Array(row * height), data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) for (let x = 0; x < row; x++) {
    const a = x < 3 ? 0 : rgb[y * row + x - 3], b = y ? rgb[(y - 1) * row + x] : 0, c = x < 3 || !y ? 0 : rgb[(y - 1) * row + x - 3], p = a + b - c;
    const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
    rgb[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][raw[y * (row + 1)]];
  }
  for (let i = 0; i < width * height; i++) for (let k = 0; k < 3; k++) data[i * 4 + k] = rgb[i * 3 + k];
  return { width, height, data };
}

test('해부도의 손가락은 배치와 같은 자리에 있고, 자르면 그 손가락만 점선으로 바뀐다', () => {
  const plate = readHandPlate(decode(readFileSync(new URL('../src/assets/hand-parts/plate.png', import.meta.url))));
  assert.deepEqual([plate.width, plate.height], [HANDS_WIDTH, HANDS_HEIGHT]);
  const whole = composeHands(plate, () => true), ink = (dots: Uint8Array) => dots.reduce((n, d) => n + (d === INK ? 1 : 0), 0);
  for (let f = 0; f < FINGER_COUNT; f++) {
    const boxes = [fingerPiece(f), handsLayout(() => false)[2 + f]], cut = composeHands(plate, (i) => i !== f), piece = pieceOfHand(plate, f);
    let changed = 0;
    for (let i = 0; i < whole.length; i++) {
      const x = i % plate.width, y = Math.floor(i / plate.width), near = boxes.some((p) => x >= p.x - 3 && x < p.x + p.w + 3 && y >= p.y - 3 && y < p.y + p.h + 3);
      if (whole[i] !== cut[i]) { changed++; assert.ok(near, `손가락 ${f + 1} 밖이 바뀐다`); }
      if (piece[i] !== NONE) assert.ok(near);
    }
    assert.ok(changed > 100 && ink(piece) > 50 && ink(cut) < ink(whole));
  }
});
