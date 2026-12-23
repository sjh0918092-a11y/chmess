import { test } from 'node:test';
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import { wingedHeartFrame, TICK_MS, LOOP_TICKS } from '../src/ui/wingedHeartFrames';

test('날개 달린 심장 — 14.4초 반복, 부유 8단계, 고정된 기어 주기', () => {
  equal(TICK_MS * LOOP_TICKS, 14400);
  for (let i = 0; i < LOOP_TICKS; i++) {
    const f = wingedHeartFrame(i * TICK_MS);
    deepStrictEqual(f, wingedHeartFrame(i * TICK_MS + 14400));
    equal(f.gear, Math.floor(i / 4) % 3);
    equal(f.halo, Math.floor(i / 2) % 6);
    equal(f.y, [6, 7, 4, -1, -6, -7, -4, 1][Math.floor(i / 3) % 8]);
    ok(f.heart >= 0 && f.heart <= 3 && f.wing >= 0 && f.wing <= 2);
  }
});

test('각 눈은 한 번 시선을 옮기고 정면에서만 한 번 깜빡인다', () => {
  for (let i = 0; i < 3; i++) {
    const frames = Array.from({ length: LOOP_TICKS }, (_, t) => wingedHeartFrame(t * TICK_MS).eyes[i]);
    equal(frames.filter((v, t) => v > 4 && frames[t - 1] === 4).length, 1);
    equal(frames.filter(v => v < 4).length, 7);
    const t = frames.indexOf(0);
    deepStrictEqual(frames.slice(t - 4, t + 5), [4, 3, 2, 1, 0, 1, 2, 3, 4]);
  }
});
