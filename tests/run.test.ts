import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardText } from '../src/content/ko/run';
import { getFamily } from '../src/families/registry';
import { drawBoard, drawFloor, floors } from '../src/run/floors';
import { boardKey, run } from '../src/run/run';
import { solve } from '../src/solver/retrograde';
import { SOUL_MAX, SOUL_START } from '../src/store/progress';

const winner = (b: { family: string; params: unknown }) => {
  const family = getFamily(b.family), start = family.init(b.params);
  return solve(family, start).value(start).winner;
};

test('런의 판: 모두 승부가 나고, 묶음마다 선공이 이기는 판과 후공이 이기는 판이 다 있다', () => {
  for (const pool of floors.flat()) {
    assert.deepEqual([...new Set(pool.map(winner))].sort(), [0, 1]);
    assert.equal(new Set(pool.map((b) => b.family)).size, 1);
    assert.equal(new Set(pool.map(boardKey)).size, pool.length);
    for (const b of pool) assert.ok(boardText(b).rules.length > 0);
  }
});

test('런의 판: 이기는 쪽을 먼저 정하고 뽑으며, 층마다 모든 묶음에서 하나씩 나온다', () => {
  for (const pool of floors.flat()) {
    assert.equal(winner(drawBoard(pool, () => 0)), 0);
    assert.equal(winner(drawBoard(pool, () => 0.99)), 1);
  }
  floors.forEach((pools, i) => {
    const drawn = drawFloor(i);
    assert.deepEqual(drawn.map((b) => b.family).sort(), pools.map(([b]) => b.family).sort());
  });
});

test('런: 지면 같은 판에 남고, 영혼이 다하면 새 런이 첫 층에서 시작한다', () => {
  run.reset();
  assert.equal(run.active(), false);
  run.current();
  const board = run.board();
  run.fail();
  assert.equal(run.soul(), SOUL_START - 2);
  assert.equal(run.board(), board);
  while (!run.failEnds()) run.fail();
  assert.equal(run.active(), true);
  run.fail();
  assert.equal(run.soul(), 0);
  assert.equal(run.active(), false);
  assert.deepEqual([run.current().floor, run.current().room, run.soul()], [0, 0, SOUL_START]);
});

test('런: 마지막 영혼은 연습에 낼 수 없다', () => {
  run.reset(); run.current();
  while (run.canSpar()) run.paySpar();
  assert.equal(run.soul(), 1);
  assert.equal(run.paySpar(), false);
  assert.equal(run.active(), true);
});

test('런: 이기면 아래로 내려가고, 바닥까지 이기면 끝난다. 이겨 본 판은 다음 런에도 남는다', () => {
  run.reset(); run.current();
  const seen: number[][] = [], keys = new Set<string>();
  while (run.active()) {
    seen.push([run.current().floor, run.current().room]);
    keys.add(boardKey(run.board()));
    run.win();
  }
  assert.deepEqual(seen, floors.flatMap((pools, f) => pools.map((_, r) => [f, r])));
  assert.equal(run.soul(), SOUL_MAX);
  assert.equal(run.truth(), 1 + keys.size);
  run.current();
  assert.equal(run.soul(), SOUL_START);
  assert.equal(run.truth(), 1 + keys.size);
});
