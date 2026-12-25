import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { hopFrames, leapFrames } from '../src/views/leap';

test('뛰어넘기 — 발이 땅에서 떨어지며 솟고, 상대 위에서는 배가 머리보다 높고, 앞으로만 간다', () => {
  for (const reach of [46.3, 39.6]) {
    const frames = leapFrames(reach);
    equal(frames[0].pose, 'high');
    equal(frames.at(-1)!.pose, 'low');
    ok(Math.abs(frames[0].y - reach) < 1e-9);
    frames.forEach((f, i) => {
      if (i) ok(f.x > frames[i - 1].x);
      if (f.pose === 'high') ok(f.y >= reach - 1e-9); // 뻗은 발이 땅 밑으로 내려가지 않는다
      if (f.pose === 'low' && f.x < -34) ok(f.y - 15.2 > 31); // 뻗은 앞발도 상대 머리 위
    });
  }
});

test('한 칸 가기 — 낮게 뻗은 자세로 떠난 칸과 도착 칸 사이를 지난다', () => {
  const frames = hopFrames();
  ok(frames.every((f) => f.pose === 'low' && f.x > -40 && f.x < 0 && f.y >= 16));
});
