import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { BEHIND, eyeDelays, isBehind, isOutside, mirrorEyes, ON_FACE, onFace, RADIUS } from '../src/ui/mirrorEyes';

/** 같은 씨앗이면 같은 수열 */
const seeded = (seed: number) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

test('거울 속 눈 — 진리 수만큼 나고, 얼굴이 차면 등 뒤로, 그다음은 거울 밖으로 번진다', () => {
  for (let seed = 1; seed <= 40; seed++) for (const n of [0, 1, 2, 7, 12, 22, 100]) {
    const eyes = mirrorEyes(n, seeded(seed * 7919));
    equal(eyes.length, n);
    eyes.forEach((a, i) => {
      const area = i < ON_FACE ? onFace : i < ON_FACE + BEHIND ? isBehind : isOutside;
      const r = a.big ? RADIUS.big : RADIUS.small;
      ok(area(a.x, a.y) && area(a.x - r, a.y) && area(a.x + r, a.y) && area(a.x, a.y - r) && area(a.x, a.y + r), `${n}개 중 ${i}번째`);
      for (const b of eyes.slice(0, i)) ok(Math.hypot(a.x - b.x, a.y - b.y) >= r + (b.big ? RADIUS.big : RADIUS.small) - 4, `${n}개 중 ${i}번째가 겹침`);
    });
  }
});

test('거울 속 눈 — 볼 때마다 자리가 다르다', () => {
  const [a, b] = [mirrorEyes(7, seeded(11)), mirrorEyes(7, seeded(12))];
  ok(a.some((eye, i) => eye.x !== b[i].x || eye.y !== b[i].y));
});

test('거울 속 눈 — 갈수록 잦아지고, 100개라도 모두 뜨는 데 4초를 넘지 않는다', () => {
  for (const n of [0, 1, 2, 22, 100]) {
    const delays = eyeDelays(n);
    equal(delays.length, Math.max(0, n - 1));
    delays.forEach((d, i) => ok(d > 0 && (!i || d <= delays[i - 1])));
    ok(delays.reduce((sum, d) => sum + d, 0) <= 4000.001);
  }
});
