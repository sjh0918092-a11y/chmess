import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { CONTACT, MIDDLE, RING } from '../src/ui/machine/layout';
import { FRAME, M, PITCH, TAB_MS, TICK_MS, TRAVEL, crank, rackOutline, ringAngle, tabEase, tickEase } from '../src/ui/machine/shapes';
import { ring, shadeAt } from '../src/ui/machine/shade';

const turn = 2 * Math.PI, wrap = (a: number) => Math.abs(a - turn * Math.round(a / turn));

test('기계 — 앞 고리는 짝수 개이고, 이웃 톱니는 어느 탭 값에서든 이와 골이 맞는다', () => {
  equal(RING.length % 2, 0);
  RING.forEach(([z, x, y], i) => {
    const j = (i + 1) % RING.length, [zj, xj, yj] = RING[j];
    ok(Math.abs(Math.hypot(xj - x, yj - y) - M * (z + zj) / 2) < .002, `${i}-${j} 거리`);
    const dir = Math.atan2(yj - y, xj - x);
    for (const tab of [-.03, 0, .4, 1, 1.03, 7.35]) {
      const phase = z * (dir - ringAngle(i, tab)) + zj * (dir + Math.PI - ringAngle(j, tab));
      ok(wrap(phase - Math.PI) < .03, `${i}-${j} 탭 ${tab}: ${wrap(phase - Math.PI)}`);
    }
  });
});

test('기계 — 막대는 움직이는 내내 두 톱니에 물려 있다', () => {
  // 양 끝 이의 한가운데에서 이 간격의 절반까지는 톱니와 닿는다. 막대 끝은 이보다 .05만큼 더 나와 있다
  const xs = rackOutline()[0].map((p) => p[0]), slack = PITCH * (.72 / 2 - .5) + .05;
  const left = Math.min(...xs) + slack, right = Math.max(...xs) - slack;
  for (const i of [CONTACT, CONTACT + 2]) for (const tab of [-.03, 0, .5, 1, 1.03]) {
    ok(left + TRAVEL * tab < RING[i][1] && right + TRAVEL * tab > RING[i][1], `톱니 ${i}, 탭 ${tab}`);
  }
  ok(FRAME[0] < FRAME[2] && FRAME[1] < FRAME[3]);
});

test('기계 — 뒤 톱니는 서로 겹치지 않고, 맞닿은 톱니는 반대로 돈다', () => {
  for (let i = 0; i < MIDDLE.length; i++) for (let j = 0; j < i; j++) {
    const [zi, xi, yi, , wi] = MIDDLE[i], [zj, xj, yj, , wj] = MIDDLE[j];
    const gap = Math.hypot(xi - xj, yi - yj) - M * (zi + zj) / 2;
    if (Math.abs(gap) < .001) ok(Math.abs(wi * zi + wj * zj) < .001, `${i}-${j} 회전`);
    else ok(gap > .15, `${i}-${j} 간격 ${gap}`);
  }
});

test('기계 — 탭과 시계의 움직임은 제자리에서 끝난다', () => {
  equal(tabEase(0), 0); equal(tabEase(TAB_MS), 1); equal(tabEase(9999), 1);
  equal(tickEase(0), 0); equal(tickEase(TICK_MS), 1);
  const a = crank(0), b = crank(turn);
  ok(Math.abs(a.piston - b.piston) < 1e-9);
});

test('어둠 — 가운데 판은 밝고 화면 끝은 검으며, 도전에서는 화면 밖으로 물러난다', () => {
  equal(shadeAt(ring(0, 0), 1), 1);
  ok(shadeAt(ring(3.6, 0), 1) === 1 && shadeAt(ring(3.6, 3.6), 1) > .5, '판의 구석도 절반 넘게 밝다');
  ok(shadeAt(ring(9.6, 0), 1) < .01 && shadeAt(ring(9.6, 5.4), 1) === 0);
  equal(shadeAt(ring(8.6, 5.4), 3), 1);
});
