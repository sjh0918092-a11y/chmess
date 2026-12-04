import assert from 'node:assert/strict';
import { test } from 'node:test';
import { twopiles } from '../src/families/twopiles';
import { spacing, type SpacingParams, type SpacingState } from '../src/families/spacing';
import { levelById } from '../src/levels/levels';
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

test('따로따로는 32칸까지 키를 구분하고 33칸 이상의 판을 거부한다', () => {
  const p = { rows: 4, cols: 8 };
  const start = spacing.init(p);
  const keys = new Set<string>();
  for (let i = 0; i < 32; i++) {
    keys.add(spacing.key(spacing.play(start, i)));
    const preset = spacing.init({ ...p, preset: [i] });
    assert.equal(preset.occupied, spacing.play(start, i).occupied);
  }
  assert.equal(keys.size, 32);
  assert.equal(spacing.play(start, 31).occupied, -2147483648);
  for (const params of [{ rows: 3, cols: 11 }, { rows: 6, cols: 6 }])
    assert.throws(() => spacing.init(params), {
      name: 'RangeError',
      message: /32비트.*32칸.*국면 키가 충돌/,
    });
});

test('큰 판은 후공 필승이고, 비대칭 출발에서는 중앙 대신 대칭 복원으로 이긴다', () => {
  const even = spacing.init(levelById('spacing-4x4')!.params as SpacingParams);
  assert.deepEqual([even.p.rows, even.p.cols], [4, 6]);
  assert.equal(solve(spacing, even).verdict(even), 'SECOND');
  const preset = spacing.init(levelById('spacing-3x3')!.params as SpacingParams);
  const sol = solve(spacing, preset);
  assert.equal(sol.verdict(preset), 'FIRST');
  assert.equal(preset.cells[7], 0);
  assert.equal(preset.turn, 0);
  assert.equal(preset.occupied, 1 << 7);
  assert.ok(!spacing.moves(preset).includes(7));
  const winning = keyMoves(spacing, sol, preset).moves;
  assert.ok(winning.includes(16), 'b3와 짝인 e2가 이기는 첫수다');
  for (const center of [8, 9, 14, 15]) assert.ok(!winning.includes(center), '중앙 네 칸은 이기는 첫수가 아니다');
});

test('두 변형에서 점대칭 응수는 모든 상대 수에 끝까지 합법적이다', () => {
  function verify(start: SpacingState, responder: 0 | 1) {
    const seen = new Set<string>();
    function visit(s: SpacingState) {
      if (seen.has(spacing.key(s))) return;
      seen.add(spacing.key(s));
      for (const m of spacing.moves(s)) {
        const next = spacing.play(s, m);
        const reply = s.p.rows * s.p.cols - 1 - m;
        assert.ok(spacing.moves(next).includes(reply), '반대편 응수가 항상 남아 있어야 한다');
        const paired = spacing.play(next, reply);
        const end = spacing.outcome(paired);
        if (end) assert.deepEqual(end, { winner: responder });
        else visit(paired);
      }
    }
    visit(start);
  }
  const empty = spacing.init(levelById('spacing-4x4')!.params as SpacingParams);
  verify(empty, 1);
  const preset = spacing.init(levelById('spacing-3x3')!.params as SpacingParams);
  verify(spacing.play(preset, 16), 0);
});
