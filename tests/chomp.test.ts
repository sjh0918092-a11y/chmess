import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { chomp, chompBites, chompHas, chompPoison } from '../src/families/chomp';
import { solve } from '../src/solver/retrograde';

const p = { rows: 4, cols: 6 };

test('독이 든 초콜릿: 고른 조각을 왼쪽 아래 모서리로 하는 직사각형을 먹는다', () => {
  const start = chomp.init(p);
  assert.equal(chompPoison(p), 18);
  assert.equal(chomp.moves(start).length, 24);
  // c3(칸 8)을 먹으면 c~f열의 3·4행이 사라진다
  const a = chomp.play(start, 8);
  assert.deepEqual(a.heights, [4, 4, 2, 2, 2, 2]);
  assert.equal(a.turn, 1);
  for (let i = 0; i < 24; i++) assert.equal(chompHas(a, i), !chompBites(p, 8, i));
  assert.throws(() => chomp.play(a, 2));
  assert.equal(chomp.label(start, 18), 'a1');
  // 위쪽으로만, 오른쪽으로만 있는 조각도 먹힌다
  const b = chomp.play(a, 19); // b1
  assert.deepEqual(b.heights, [4, 0, 0, 0, 0, 0]);
});

test('독이 든 초콜릿: 독을 먹은 쪽이 진다', () => {
  const start = chomp.init(p);
  for (const turn of [0, 1] as const) {
    const after = chomp.play({ ...start, turn }, chompPoison(p));
    assert.deepEqual(chomp.outcome(after), { winner: 1 - turn });
    assert.deepEqual(chomp.moves(after), []);
  }
});

test('독이 든 초콜릿: 모든 도달 국면에서 규칙·계산·봇이 일치한다', () => {
  const start = chomp.init(p);
  const solution = solve(chomp, start);
  assert.notEqual(solution.verdict(start), 'DRAW');
  const seen = new Set<string>();
  const pending = [start];
  while (pending.length) {
    const state = pending.pop()!;
    const key = chomp.key(state);
    if (seen.has(key)) continue;
    seen.add(key);
    const moves = chomp.moves(state);
    if (chomp.outcome(state)) { assert.deepEqual(moves, []); continue; }
    assert.ok(moves.length > 0);
    assert.ok(moves.includes(chooseMove(chomp, solution, state, () => 0.37) as number));
    for (const m of moves) pending.push(chomp.play(state, m));
  }
  assert.equal(seen.size, solution.stateCount);
});
