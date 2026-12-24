import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { overlaps, pickSpot, scaleDeck, watcherCount } from '../src/ui/watcherRules';

test('어둠 속 눈 — 악마 차례와 졌을 때만 뜨고, 영혼이 적을수록 줄지 않는다', () => {
  for (const mood of ['thinking', 'lost'] as const) {
    for (let soul = 1; soul <= 10; soul++) ok(watcherCount(mood, soul - 1, false) >= watcherCount(mood, soul, false));
    ok(watcherCount(mood, 0, true) > watcherCount(mood, 0, false));
  }
  equal(watcherCount('waiting', 0, true), 0);
  equal(watcherCount('won', 0, true), 0);
});

test('어둠 속 눈 — 막힌 곳과 겹치지 않고 화면 안에 뜬다', () => {
  const blocked = [{ left: 60, top: 0, right: 200, bottom: 100 }];
  for (let k = 0; k < 500; k++) {
    const spot = pickSpot(200, 100, 32, blocked);
    if (!spot) continue;
    ok(spot.x >= 0 && spot.x + 32 <= 60 && spot.y >= 0 && spot.y + 32 <= 100);
    equal(overlaps(spot.x, spot.y, 32, blocked), false);
  }
  equal(pickSpot(200, 100, 32, [{ left: 0, top: 0, right: 200, bottom: 100 }]), null);
  equal(pickSpot(20, 100, 32, []), null);
});

test('어둠 속 눈 — 크기는 여섯 개마다 작은 눈 셋, 중간 눈 둘, 큰 눈 하나다', () => {
  const next = scaleDeck();
  for (let k = 0; k < 20; k++) {
    deepEqual(Array.from({ length: 6 }, next).sort(), [1, 1, 1, 2, 2, 3]);
  }
});

test('어둠 속 눈 — 한쪽으로 몰리지 않고, 가장자리만 고르지도 않는다', () => {
  let seed = 1;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const W = 1366, H = 768, board = { left: 430, top: 200, right: 930, bottom: 620 };
  let lopsided = 0, inner = 0;
  const rounds = 300, count = 6;
  for (let r = 0; r < rounds; r++) {
    const eyes: { x: number; y: number }[] = [];
    for (let k = 0; k < count; k++) {
      const spot = pickSpot(W, H, 32, [board], eyes, random)!;
      eyes.push({ x: spot.x + 16, y: spot.y + 16 });
    }
    const left = eyes.filter((e) => e.x < W / 2).length;
    if (left <= 1 || left >= count - 1) lopsided++;
    inner += eyes.filter((e) => e.x > 100 && e.x < W - 100 && e.y > 100 && e.y < H - 100).length;
  }
  ok(lopsided / rounds < .08, `한쪽으로 몰린 비율 ${lopsided / rounds}`); // 그냥 무작위면 약 22%
  ok(inner / (rounds * count) > .3, `안쪽 비율 ${inner / (rounds * count)}`);
});
