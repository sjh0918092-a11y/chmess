import { test } from 'node:test';
import { ok } from 'node:assert/strict';
import { DRIVE, PINION, SHAFT_Y, mounts, pinionAngle, wheelAngle } from '../src/ui/machine/drive';
import { RING } from '../src/ui/machine/layout';
import { M, PITCH, ringAngle } from '../src/ui/machine/shapes';

const full = 2 * Math.PI, wrap = (a: number, n = full) => Math.abs(a - n * Math.round(a / n));

test('철판 장치 — 큰 톱니는 어느 탭 값에서든 고리의 톱니와 이와 골이 맞는다', () => {
  for (const w of DRIVE) {
    const [z, x, y] = RING[w.ring], dir = Math.atan2(SHAFT_Y - y, w.x - x);
    ok(Math.abs(Math.hypot(w.x - x, SHAFT_Y - y) - M * (z + w.teeth) / 2) < .002, `${w.ring} 거리`);
    for (const turn of [-.03, 0, .4, 1, 1.02, 7.35]) ok(wrap(z * (dir - ringAngle(w.ring, turn)) + w.teeth * (dir + Math.PI - wheelAngle(w, turn)) - Math.PI) < .03);
  }
});

test('철판 장치 — 큰 톱니의 이는 늘 피니언의 이 사이에 있고, 탭 한 번에 굴대가 양쪽 모두 같은 쪽으로 반 바퀴 돈다', () => {
  for (const w of DRIVE) {
    for (const turn of [-.03, 0, .4, 1, 1.02, 7.35]) {
      const a = wheelAngle(w, turn), height = (w.side < 0 ? a : Math.PI - a) * M * w.teeth / 2;
      ok(Math.abs(wrap(pinionAngle(w, turn) * PINION - height, PITCH) - PITCH / 2) < .002, `${w.side} ${turn}`);
    }
    ok(Math.abs(pinionAngle(w, 1) - pinionAngle(w, 0) - Math.PI) < 1e-9);
  }
});

test('철판 장치 — 받침과 피니언은 철판과 큰 톱니 사이에 들어간다', () => {
  const edge = 3.76; // 화면 가운데에서 보통 철판의 끝까지
  for (const w of DRIVE) ok(Math.abs(mounts(w).bearing - 5.37) - .06 > edge, `${mounts(w).bearing}`);
});
