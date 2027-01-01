import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { CONTACT, MIDDLE, RING } from '../src/ui/machine/layout';
import { crank, farEase, FRAME, M, PITCH, PITCH_LINE, RACK_X, rackOutline, ringAngle, TAB_MS, tabEase, TICK_MS, tickEase, TRAVEL } from '../src/ui/machine/shapes';
import { LONG_TRAIN, cogAngle } from '../src/ui/machine/train';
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

test('탭의 톱니 — 이웃끼리, 그리고 막대와 이가 맞물리고 중간 톱니는 막대에 닿지 않는다', () => {
  const wrap = (v: number) => Math.abs(v - Math.round(v));
  for (const tab of [0, .13, .5, .87, 1, 1.4, 2]) {
    LONG_TRAIN.forEach((a, i) => {
      const angle = cogAngle(a, tab), radius = M * a.teeth / 2;
      if (a.way === 1) {
        // 막대의 이는 RACK_X에서 온 칸씩 떨어져 있고, 톱니의 이는 그 사이의 골에 들어간다
        const lowest = a.x + (angle + Math.PI / 2) * radius;
        ok(wrap((lowest - RACK_X - TRAVEL * tab) / PITCH + .5) < .01, `막대와 ${i}`);
      } else ok(a.y - radius - M > PITCH_LINE + M, `중간 톱니 ${i}가 막대에 닿는다`);
      const b = LONG_TRAIN[i + 1];
      if (!b) return;
      const far = M * b.teeth / 2, toward = Math.atan2(b.y - a.y, b.x - a.x);
      ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - radius - far) < 1e-6);
      equal(a.way, -b.way);
      ok(wrap((angle - toward) * radius / PITCH + (cogAngle(b, tab) - toward - Math.PI) * far / PITCH + .5) < .01, `${i}와 ${i + 1}`);
    });
  }
});

test('탭의 막대 — 한 칸이든 두 칸이든 한 장면(1/30초)에 이가 한 칸 가까이 밀려 멈춘 것처럼 보이지 않는다', () => {
  const fastest = (ease: (ms: number) => number, tabs: number) => { let most = 0; for (let t = 0; t <= TAB_MS; t += 2) most = Math.max(most, Math.abs(ease(t + 1000 / 30) - ease(t)) * tabs * TRAVEL / PITCH); return most; };
  ok(fastest(tabEase, 1) < .6); ok(fastest(farEase, 2) < .8, String(fastest(farEase, 2)));
  ok(fastest(tabEase, 2) > .9);
  // 첫 타격음(0.36초)이 나기 전에 혼자 앞서 나가지 않는다
  for (let t = 0; t <= 350; t += 10) ok(Math.abs(farEase(t) * 2 - tabEase(t)) * TRAVEL / PITCH < .7, `${t}ms`);
  equal(farEase(0), 0); equal(farEase(TAB_MS), 1);
  // 물러나는 거리는 한 탭 때와 같고, 끝에서는 지나쳤다 돌아온다
  const all = (ease: (ms: number) => number) => Array.from({ length: Math.ceil(TAB_MS) }, (_, t) => ease(t));
  ok(Math.abs(Math.min(...all(farEase)) * 2 - Math.min(...all(tabEase))) < .001);
  ok(Math.abs((Math.max(...all(farEase)) - 1) * 2 - (Math.max(...all(tabEase)) - 1)) < .001);
});
