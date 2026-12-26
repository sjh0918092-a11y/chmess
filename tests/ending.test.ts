import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { finishedAll } from '../src/levels/ending';
import { areaOf, DARK, ditherGlare, ditherMorning, ditherStill } from '../src/ui/endingDither';

const fill = (...rgb: number[]) => {
  const data = new Uint8ClampedArray(16 * 16 * 4);
  for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : rgb[i % 4];
  return data;
};
const mean = (data: Uint8ClampedArray, c: number) => data.reduce((sum, v, i) => i % 4 === c ? sum + v : sum, 0) / 256;

test('엔딩 — 마지막 진리를 얻은 판에서만 나온다', () => {
  ok(finishedAll(21, 22, 22));
  ok(!finishedAll(20, 21, 22));
  ok(!finishedAll(22, 22, 22), '다 깬 뒤 다시 이겨도 나오지 않는다');
});

test('엔딩 점무늬 — 방은 두 색만 쓰고, 밝을수록 촘촘하다', () => {
  let before = 0;
  for (let v = 0; v <= 255; v += 5) {
    const data = fill(v, v, v);
    ditherStill(data, 16, 0xa8);
    ok(data.every((x, i) => i % 4 === 3 ? x === 255 : x === 0xa8 || x === DARK));
    ok(mean(data, 0) >= before);
    before = mean(data, 0);
  }
  equal(before, 0xa8);
});

test('엔딩 점무늬 — 색이 들어오면 평균색이 섞은 색을 따라가고, 하늘은 처음부터 파랗다', () => {
  deepEqual([0, 128, 255].map(areaOf), ['room', 'sky', 'city']);
  const gray = fill(100, 100, 100), color = fill(58, 132, 214);
  const city = gray.slice(), sky = gray.slice(), white = gray.slice();
  ditherMorning(city, color, fill(255, 255, 255), 16, 0.5, 0.4);
  ditherMorning(sky, color, fill(128, 128, 128), 16, 0, 0.4);
  [58, 132, 214].forEach((full, c) => {
    const lifted = (v: number) => v + (255 - v) * 0.4;
    ok(Math.abs(mean(city, c) - lifted((100 + full) / 2)) < 10);
    ok(Math.abs(mean(sky, c) - lifted(full)) < 10);
  });
  ditherGlare(white, fill(255, 255, 255), 16);
  equal(mean(white, 0), 252);
});
