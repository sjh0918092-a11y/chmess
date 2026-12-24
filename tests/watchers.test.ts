import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { overlaps, pickSpot, watcherCount } from '../src/ui/watcherRules';

test('어둠 속 눈 — 영혼이 적을수록 줄지 않고, 이기면 없다', () => {
  for (const mood of ['waiting', 'thinking', 'lost'] as const) {
    for (let soul = 1; soul <= 10; soul++) ok(watcherCount(mood, soul - 1, false) >= watcherCount(mood, soul, false));
    ok(watcherCount(mood, 0, true) > watcherCount(mood, 0, false));
  }
  ok(watcherCount('thinking', 8, false) > watcherCount('waiting', 8, false));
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
