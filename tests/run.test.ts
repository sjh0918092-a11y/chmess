import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardText } from '../src/content/ko/run';
import { getFamily } from '../src/families/registry';
import { boards, groupOf, kindOf } from '../src/run/boards';
import { drawBoard, drawFloors } from '../src/run/floors';
import { RUN_FAIL_COST, RUN_KINDS, RUN_SOUL_MAX, RUN_SOUL_START, RUN_WIN_REWARD, floorPlans } from '../src/run/rules';
import { boardKey, run, type Place } from '../src/run/run';
import { parsePlace, placeHash, placeNumber, runLevel } from '../src/run/session';
import { solve } from '../src/solver/retrograde';

const winner = (b: { family: string; params: unknown }) => {
  const family = getFamily(b.family), start = family.init(b.params);
  return solve(family, start).value(start).winner;
};
const winSet = (set: number) => { for (let room = 0; room < 3; room++) run.win({ set, room }); };

test('런의 판: 모두 승부가 나고 규칙 글이 있으며, 겹치는 판이 없다', () => {
  assert.equal(new Set(boards.map(boardKey)).size, boards.length);
  for (const b of boards) {
    assert.ok([0, 1].includes(winner(b) as number), boardKey(b));
    assert.ok(boardText(b).rules.length > 0);
    assert.ok(b.difficulty >= 1 && b.difficulty <= 10);
  }
});

test('런의 판: 이기는 쪽을 먼저 정하고, 난이도가 가까운 것 가운데서 뽑는다', () => {
  assert.equal(winner(drawBoard(boards, 5, undefined, () => 0)!), 0);
  assert.equal(winner(drawBoard(boards, 5, undefined, () => 0.99)!), 1);
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(drawBoard(boards, 5)!.difficulty - 5) <= 1);
});

test('런의 판: 층마다 정한 수만큼 나오고, 한 런에 같은 판이 없고, 한 세트에 같은 게임이 없고, 관문이 가장 어렵다', () => {
  const rating = new Map(boards.map((b) => [boardKey(b), b.difficulty]));
  for (let i = 0; i < 200; i++) {
    const floors = drawFloors();
    assert.deepEqual(floors.map((f) => f.sets.length), floorPlans.map((p) => p.setCount));
    const all = floors.flatMap((f) => [...f.sets.flat(), f.gate]);
    assert.equal(new Set(all.map(boardKey)).size, 25);
    for (const f of floors) for (const b of f.sets.flat()) assert.ok(rating.get(boardKey(b))! <= rating.get(boardKey(f.gate))!);
    for (const set of floors.flatMap((f) => f.sets)) {
      assert.equal(set.length, 3);
      assert.equal(new Set(set.map(kindOf)).size, 3);
      const d = set.map((b) => rating.get(boardKey(b))!);
      assert.ok(d[0] <= d[1] && d[1] <= d[2]);
    }
  }
});

test('런의 판: 열 가지 게임만 나오고, 모두 2층까지 쉬운 판으로 처음 나오며, 아래층에서는 더 어려운 판으로만 나온다', () => {
  assert.equal(floorPlans.slice(0, 2).reduce((n, p) => n + p.setCount * p.set.length, 1), RUN_KINDS);
  const rating = new Map(boards.map((b) => [boardKey(b), b.difficulty])), ever = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const floors = drawFloors(), seen = new Map<string, number>(), times = new Map<string, number>();
    floors.forEach((f, n) => {
      const here = [...f.sets.flat(), f.gate].map((b) => ({ kind: kindOf(b), d: rating.get(boardKey(b))! }));
      for (const { kind, d } of here) {
        assert.ok(n < 2 || seen.has(kind), `${kind}: ${n + 1}층에서 처음 나왔다`);
        if (seen.has(kind)) assert.ok(d > seen.get(kind)!);
        else assert.ok(d <= 5.5, `${kind}: 처음부터 ${d}`);
      }
      for (const { kind, d } of here) { seen.set(kind, Math.max(seen.get(kind) ?? 0, d)); times.set(kind, (times.get(kind) ?? 0) + 1); }
    });
    assert.equal(times.size, RUN_KINDS);
    assert.equal(new Set([...times.keys()].map(groupOf)).size, RUN_KINDS);
    assert.ok(Math.max(...times.values()) <= 6, JSON.stringify([...times]));
    for (const kind of times.keys()) ever.add(kind);
  }
  assert.deepEqual(ever, new Set(boards.map(kindOf)));
});

test('런: 세트의 판은 차례로 열리고, 세트 하나를 끝내면 관문이 열리며, 관문을 이기면 아래층으로 간다', () => {
  run.reset(); run.current();
  const at = (set: number, room: number): Place => ({ set, room });
  assert.deepEqual([0, 1, 2].map((r) => run.state(at(0, r))), ['open', 'locked', 'locked']);
  assert.equal(run.state('gate'), 'locked');
  assert.equal(run.win('gate'), 0);
  assert.equal(run.current().floor, 0);
  run.win(at(0, 0));
  assert.deepEqual([0, 1, 2].map((r) => run.state(at(0, r))), ['won', 'open', 'locked']);
  run.win(at(0, 0)); // 이긴 판은 다시 세지 않는다
  assert.equal(run.wins(), 1);
  run.win(at(0, 1)); run.win(at(0, 2));
  assert.equal(run.state('gate'), 'open');
  run.win('gate');
  assert.equal(run.current().floor, 1);
  assert.deepEqual(run.current().done, [0, 0]);
  assert.equal(run.state('gate'), 'locked');
  winSet(1); // 어느 세트든 하나면 된다
  assert.equal(run.state('gate'), 'open');
  assert.equal(run.state(at(0, 0)), 'open'); // 남은 세트도 계속 풀 수 있다
});

test('런: 층마다 세트 하나와 관문만 이기면 16판에 끝난다', () => {
  run.reset(); run.current();
  while (run.active()) { winSet(0); run.win('gate'); }
  assert.equal(run.wins(), 16);
  assert.equal(run.current().floor, 0);
  assert.equal(run.wins(), 0);
});

test('런: 영혼은 10에서 시작해 지면 3을 잃고, 네 번 지면 새 런이 첫 층에서 시작한다', () => {
  run.reset();
  assert.equal(run.active(), false);
  run.current();
  assert.equal(run.soul(), 10);
  const board = run.board({ set: 0, room: 0 });
  for (const left of [7, 4, 1]) {
    assert.equal(run.failEnds(), false);
    assert.equal(run.fail(), RUN_FAIL_COST);
    assert.equal(run.soul(), left);
  }
  assert.equal(run.board({ set: 0, room: 0 }), board);
  assert.equal(run.failEnds(), true);
  assert.equal(run.fail(), 1);
  assert.equal(run.active(), false);
  assert.deepEqual([run.current().floor, run.soul()], [0, RUN_SOUL_START]);
});

test('런: 세트든 관문이든 이기면 같은 보상을 받고 10을 넘지 않는다. 마지막 영혼은 연습에 낼 수 없다', () => {
  run.reset(); run.current();
  assert.equal(run.win({ set: 0, room: 0 }), 0);
  assert.equal(run.soul(), RUN_SOUL_MAX);
  while (run.canSpar()) run.paySpar();
  assert.equal(run.soul(), 1);
  assert.equal(run.paySpar(), false);
  for (const at of [{ set: 0, room: 1 }, { set: 0, room: 2 }, 'gate', { set: 1, room: 0 }] as Place[]) assert.equal(run.win(at), RUN_WIN_REWARD);
  assert.equal(run.soul(), 1 + 4 * RUN_WIN_REWARD);
});

test('런의 주소와 번호: 열린 판만 열리고, 세트 순서대로 이어 세어 관문이 마지막이다', () => {
  run.reset(); run.current();
  for (const at of ['gate', { set: 1, room: 2 }] as Place[]) assert.deepEqual(parsePlace(placeHash(at)), at);
  assert.equal(parsePlace('run'), null);
  assert.ok(runLevel({ set: 0, room: 0 }));
  for (const at of [{ set: 0, room: 1 }, { set: 5, room: 0 }, 'gate'] as Place[]) assert.equal(runLevel(at), null);
  winSet(0); run.win('gate');
  assert.deepEqual(placeNumber({ set: 1, room: 0 }), { index: 4, count: 7 });
  assert.equal(runLevel({ set: 1, room: 0 })!.session.number, '2-4');
  assert.deepEqual(placeNumber('gate'), { index: 7, count: 7 });
});
