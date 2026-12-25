import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { CAP, ditherPhoto, GAIN } from '../src/ui/ditherPhoto';

const LIGHT = [138, 138, 138] as const, DARK = [12, 12, 12] as const;
/** 한 가지 밝기로 채운 16×16 판에서 밝은 점의 비율 */
function density(value: number): number {
  const data = new Uint8ClampedArray(16 * 16 * 4).fill(value);
  ditherPhoto(data, 16, LIGHT, DARK);
  let lit = 0;
  for (let i = 0; i < data.length; i += 4) {
    const color = [...data.slice(i, i + 3)];
    deepEqual(color, color[0] === LIGHT[0] ? [...LIGHT] : [...DARK]);
    equal(data[i + 3], 255);
    if (color[0] === LIGHT[0]) lit++;
  }
  return lit / 256;
}

test('천장 점무늬 — 두 색만 쓰고, 밝을수록 촘촘하되 상한을 넘지 않는다', () => {
  equal(density(0), 0);
  let before = 0;
  for (let v = 0; v <= 255; v++) {
    const now = density(v);
    ok(now >= before);
    ok(Math.abs(now - Math.min(CAP, v / 255 * GAIN)) <= 1 / 16);
    before = now;
  }
  equal(density(255), density(200));
});
