import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { eyeDelay, mirrorEyes } from '../src/ui/mirrorEyes';
import { levels } from '../src/levels/levels';

test('거울 속 눈 — 진리 수만큼 나고, 자리가 바뀌지 않으며, 얼굴 안에서 겹치지 않는다', () => {
  for (let n = 0; n <= levels.length; n++) equal(mirrorEyes(n).length, n);
  const all = mirrorEyes(levels.length);
  for (let n = 2; n < levels.length; n++) deepEqual(mirrorEyes(n), all.slice(0, n));
  const [left, right] = mirrorEyes(2);
  equal(left.y, right.y);
  equal(left.x + right.x, 1280);
  const half = (big: boolean) => (big ? 32 : 21);
  all.forEach((a, i) => {
    ok(((a.x - 640) / 137) ** 2 + ((a.y - 310) / 226) ** 2 < 1);
    for (const b of all.slice(0, i)) ok(Math.hypot(a.x - b.x, a.y - b.y) >= half(a.big) + half(b.big) - 9, `${a.x},${a.y} - ${b.x},${b.y}`);
  });
});

test('거울 속 눈 — 모두 뜨는 데 4초를 넘지 않는다', () => {
  let total = 0;
  for (let i = 0; i < levels.length; i++) total += eyeDelay(i);
  ok(total < 4000);
});
