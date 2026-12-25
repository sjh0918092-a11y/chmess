import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { hopFrames, leapFrames } from '../src/views/leap';

test('뛰어넘기 — 같은 자세로 앞으로만 가고, 발은 상대를 머리 위로 넘는다', () => {
  for (const reach of [46.3, 39.6]) {
    const frames = leapFrames(reach);
    equal(frames.at(-1)!.x - frames[0].x, 80);
    frames.forEach((f, i) => {
      equal(f.pose, 'high');
      if (i) ok(f.x > frames[i - 1].x);
      if (i === 0 || i === frames.length - 1) ok(Math.abs(f.y - reach) < 1e-9);
      else ok(f.y > reach);
      const foot = f.x - 18; // 뒷발은 몸 중심보다 18 뒤에 있다
      if (foot > -56 && foot < -28) ok(f.y - reach > 31);
    });
  }
});

test('한 칸 가기 — 낮게 뻗은 자세로 떠난 칸과 도착 칸 사이를 지난다', () => {
  const frames = hopFrames();
  ok(frames.every((f) => f.pose === 'low' && f.x > -40 && f.x < 0 && f.y >= 16));
});
