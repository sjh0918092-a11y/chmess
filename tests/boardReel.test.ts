import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reelAt } from '../src/ui/boardReel';

test('앞 수순은 줄기만 하고, 다 걷힌 뒤에야 새 수순이 늘기만 한다', () => {
  const times = { gone: 300, coming: 200 }, seen = Array.from({ length: 101 }, (_, i) => reelAt(i * 5, 7, 4, times));
  assert.deepEqual(seen[0], { next: false, moves: 7 });
  assert.deepEqual(seen[100], { next: true, moves: 4 });
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1], b = seen[i];
    assert.ok(!a.next || b.next);
    if (a.next === b.next) assert.ok(b.next ? b.moves >= a.moves : b.moves <= a.moves);
    else assert.deepEqual([a.moves, b.moves], [0, 0]);
  }
});

test('놓인 수가 없거나 새 테이프가 비었으면 기다리지 않는다', () => {
  assert.deepEqual(reelAt(0, 3, 0, { gone: 0, coming: 0 }), { next: true, moves: 0 });
  assert.deepEqual(reelAt(100, 3, 2, { gone: 0, coming: 100 }), { next: true, moves: 2 });
});
