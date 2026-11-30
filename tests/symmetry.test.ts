import assert from 'node:assert/strict';
import { test } from 'node:test';
import { twopiles } from '../src/families/twopiles';
import { spacing } from '../src/families/spacing';
import { solve } from '../src/solver/retrograde';
import { keyMoves } from '../src/solver/analysis';

test('같은 두 무더기에서는 모든 선공의 수에 합법적인 짝이 있다', () => {
  for (let n = 1; n <= 5; n++) {
    const start = twopiles.init({ piles: [n, n] });
    assert.equal(solve(twopiles, start).verdict(start), 'SECOND');
    for (const m of twopiles.moves(start)) {
      const after = twopiles.play(start, m);
      const response = { pile: (1 - m.pile) as 0 | 1, take: m.take };
      assert.ok(twopiles.moves(after).some((x) => x.pile === response.pile && x.take === response.take));
      const equal = twopiles.play(after, response);
      assert.equal(equal.piles[0], equal.piles[1]);
      if (equal.piles[0] === 0) assert.deepEqual(twopiles.outcome(equal), { winner: 1 });
    }
    assert.deepEqual(start.piles, [n, n]);
  }
});

test('다른 두 무더기는 큰 쪽을 같은 크기로 맞추는 첫수가 이긴다', () => {
  const start = twopiles.init({ piles: [3, 5] });
  const sol = solve(twopiles, start);
  assert.equal(sol.verdict(start), 'FIRST');
  assert.deepEqual(keyMoves(twopiles, sol, start).moves, [{ pile: 1, take: 2 }]);
  const end = twopiles.play(twopiles.init({ piles: [0, 1] }), { pile: 1, take: 1 });
  assert.deepEqual(twopiles.outcome(end), { winner: 0 });
  assert.deepEqual(twopiles.moves(end), []);
});

test('따로따로는 인접 칸과 판 경계를 구분하고 원래 국면을 보존한다', () => {
  const start = spacing.init({ rows: 3, cols: 3 });
  const corner = spacing.play(start, 0);
  assert.deepEqual(spacing.moves(corner), [2, 4, 5, 6, 7, 8]);
  const edge = spacing.play(start, 2);
  assert.ok(spacing.moves(edge).includes(3), '행의 마지막 칸과 다음 행의 첫 칸은 맞닿지 않는다');
  assert.equal(start.cells[0], -1);
  assert.equal(start.occupied, 0);
  assert.equal(corner.cells[0], 0);
  assert.equal(corner.turn, 1);
});

test('4×4 후공 필승과 3×3 중앙에서의 선공 필승을 솔버로 확인한다', () => {
  const even = spacing.init({ rows: 4, cols: 4 });
  assert.equal(solve(spacing, even).verdict(even), 'SECOND');
  const odd = spacing.init({ rows: 3, cols: 3 });
  const sol = solve(spacing, odd);
  assert.equal(sol.verdict(odd), 'FIRST');
  assert.ok(keyMoves(spacing, sol, odd).moves.includes(4));
  let state = spacing.play(odd, 4);
  assert.deepEqual(spacing.moves(state), [0, 2, 6, 8]);
  for (const m of [0, 8, 2, 6]) state = spacing.play(state, m);
  assert.deepEqual(spacing.moves(state), []);
  assert.deepEqual(spacing.outcome(state), { winner: 0 });
});
