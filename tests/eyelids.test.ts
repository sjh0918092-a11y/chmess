import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { CLOSE_KEYS, OPEN_KEYS, QUICK_CLOSE_KEYS, QUICK_OPEN_KEYS, QUICK_WAKE_KEYS, WAKE_KEYS, openness } from '../src/ui/eyelids';

test('눈꺼풀 — 감기는 뜬 채로 시작해 감은 채로, 뜨기는 그 반대로 끝난다', () => {
  for (const [keys, from, to] of [
    [CLOSE_KEYS, 1, 0], [OPEN_KEYS, 0, 1], [QUICK_CLOSE_KEYS, 1, 0], [QUICK_OPEN_KEYS, 0, 1],
    [WAKE_KEYS, 0, 1], [QUICK_WAKE_KEYS, 0, 1],
  ] as const) {
    const total = keys[keys.length - 1][0];
    equal(openness(keys, 0), from);
    equal(openness(keys, total), to);
    equal(openness(keys, total + 1000), to);
    for (let ms = 0; ms <= total; ms += 10) {
      const v = openness(keys, ms);
      ok(v >= 0 && v <= 1);
    }
    for (const [at, value] of keys) equal(openness(keys, at), value);
  }
});
