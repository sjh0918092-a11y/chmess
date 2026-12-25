import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { inkBone, type BoneLook } from '../src/ui/boneDots';

const LIGHT = [216, 230, 173] as const, DIM = [96, 123, 62] as const, INK = [17, 25, 14] as const;
const W = 24;
/** 왼쪽은 밝고 오른쪽은 그늘진 20×20 뼈. 둘레 2칸은 투명 */
function bone(look: BoneLook, fill: readonly [number, number, number]) {
  const data = new Uint8ClampedArray(W * W * 4);
  for (let y = 2; y < 22; y++) for (let x = 2; x < 22; x++) data.set(x < 12 ? [250, 250, 250, 255] : [4, 4, 4, 255], (y * W + x) * 4);
  inkBone(data, W, look, fill, INK);
  return (x: number, y: number) => [...data.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
}

test('뼈 점무늬 — 두 색 뼈는 그림자가 같고 밝은 면의 색만 다르다', () => {
  const a = bone('solid', LIGHT), b = bone('solid', DIM);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (a(x, y)[0] === LIGHT[0]) deepEqual(b(x, y), [...DIM, 255]);
    else deepEqual(b(x, y), a(x, y));
  }
  deepEqual(a(6, 10), [...LIGHT, 255]);
  deepEqual(a(18, 10), [...INK, 255]); // 그늘
  deepEqual(a(2, 10), [...LIGHT, 255]); // 밝은 쪽 가장자리에 테두리가 없다
  equal(a(0, 0)[3], 0);
});

test('뼈 점무늬 — 떨어질 뼈는 속을 비우고 윤곽을 점선으로 남긴다', () => {
  const g = bone('ghost', LIGHT);
  equal(g(10, 10)[3], 0);
  const side = Array.from({ length: 20 }, (_, i) => g(2, i + 2)[3]);
  ok(side.includes(0) && side.includes(255));
});
