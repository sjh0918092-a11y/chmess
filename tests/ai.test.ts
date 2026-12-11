import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import type { GameFamily, Outcome, Player } from '../src/core/types';
import { takeaway } from '../src/families/takeaway';
import { solve } from '../src/solver/retrograde';

interface Node {
  turn: Player;
  next?: string[];
  outcome?: Outcome;
}

// 작은 게임 그래프를 실제 솔버로 풀어 정책을 검사한다.
function game(nodes: Record<string, Node>) {
  const family: GameFamily<string, string, void> = {
    id: 'ai-test',
    init: () => 'start',
    key: (s) => s,
    toMove: (s) => nodes[s].turn,
    moves: (s) => nodes[s].next ?? [],
    play: (_s, m) => m,
    outcome: (s) => nodes[s].outcome ?? null,
    label: (_s, m) => m,
  };
  const sol = solve(family, 'start');
  const choose = (rng: number, state = 'start') => chooseMove(family, sol, state, () => rng);
  return { sol, choose };
}

// RNG 구간의 중점을 같은 간격으로 찍어 각 후보의 선택 비중을 결정적으로 검증한다.
function sample(choose: (rng: number) => unknown, count = 12): unknown[] {
  return Array.from({ length: count }, (_, i) => choose((i + 0.5) / count));
}

test('필승이면 가장 빠른 승리만 고르고 동률인 수는 균등 무작위로 고른다', () => {
  const { sol, choose } = game({
    start: { turn: 1, next: ['fast-a', 'slow', 'fast-b', 'draw', 'loss'] },
    'fast-a': { turn: 0, outcome: { winner: 1 } },
    'fast-b': { turn: 0, outcome: { winner: 1 } },
    slow: { turn: 0, next: ['finish'] },
    finish: { turn: 1, next: ['fast-a'] },
    draw: { turn: 0, outcome: { draw: true } },
    loss: { turn: 0, outcome: { winner: 0 } },
  });
  assert.equal(sol.value('start').winner, 1);
  assert.ok(sol.value('slow').depth > sol.value('fast-a').depth);
  assert.deepEqual(sample(choose), [...Array(6).fill('fast-a'), ...Array(6).fill('fast-b')]);
});

test('무승부에서는 상대의 실수 비율과 무관하게 계속되는 무승부 수를 균등 선택한다', () => {
  const { sol, choose } = game({
    start: { turn: 0, next: ['draw', 'calm', 'tricky', 'loss', 'no-moves'] },
    draw: { turn: 1, outcome: { draw: true } },
    calm: { turn: 1, next: ['draw-end'] },
    tricky: { turn: 1, next: ['draw-end', 'mistake'] },
    'draw-end': { turn: 0, outcome: { draw: true } },
    mistake: { turn: 0, next: ['win'] },
    win: { turn: 1, outcome: { winner: 0 } },
    loss: { turn: 1, outcome: { winner: 1 } },
    'no-moves': { turn: 1 },
  });
  assert.equal(sol.value('start').winner, -1);
  assert.deepEqual(sample(choose), [...Array(6).fill('calm'), ...Array(6).fill('tricky')]);
  // 상대가 무승부 응수 대신 실수하면, 높은 RNG 값이어도 즉시 필승 수를 둔다.
  assert.equal(choose(0.999, 'mistake'), 'win');
});

test('필패에서는 상대가 바로 이기는 수를 빼고, 남은 수는 필승 응수 개수와 버티는 길이에 관계없이 균등 선택한다', () => {
  const { sol, choose } = game({
    start: { turn: 0, next: ['loss-a', 'narrow', 'wide', 'blunder'] },
    narrow: { turn: 1, next: ['delay-a'] },
    'delay-a': { turn: 0, next: ['delay-b'] },
    'delay-b': { turn: 1, next: ['delay-c'] },
    'delay-c': { turn: 0, next: ['loss-a'] },
    wide: { turn: 1, next: ['mid-a', 'mid-b', 'win'] },
    'mid-a': { turn: 0, next: ['loss-a'] },
    'mid-b': { turn: 0, next: ['loss-b'] },
    blunder: { turn: 1, next: ['loss-a', 'win'] },
    'loss-a': { turn: 0, outcome: { winner: 1 } },
    'loss-b': { turn: 0, outcome: { winner: 1 } },
    win: { turn: 0, outcome: { winner: 0 } },
  });
  assert.equal(sol.value('start').winner, 1);
  assert.equal(sol.value('blunder').depth, 1);
  assert.ok(sol.value('narrow').depth > sol.value('wide').depth);
  assert.deepEqual(sample(choose), [...Array(6).fill('narrow'), ...Array(6).fill('wide')]);
});

test('필패에서 모든 계속되는 수가 상대에게 바로 이기는 수를 주면 그 수들 중 균등 선택한다', () => {
  const { choose } = game({
    start: { turn: 0, next: ['a', 'b'] },
    a: { turn: 1, next: ['loss', 'win'] },
    b: { turn: 1, next: ['loss'] },
    loss: { turn: 0, outcome: { winner: 1 } },
    win: { turn: 0, outcome: { winner: 0 } },
  });
  assert.deepEqual(sample(choose), [...Array(6).fill('a'), ...Array(6).fill('b')]);
});

for (const outcome of [{ draw: true }, { winner: 1 }] as Outcome[]) {
  test(`${'draw' in outcome ? '무승부' : '필패'}에서 모든 수가 즉시 끝나면 그 수들 중 균등 선택한다`, () => {
    const { choose } = game({
      start: { turn: 0, next: ['end-a', 'end-b'] },
      'end-a': { turn: 1, outcome },
      'end-b': { turn: 1, outcome },
    });
    assert.deepEqual(sample(choose), [...Array(6).fill('end-a'), ...Array(6).fill('end-b')]);
  });
}

test('계속되는 수가 패배뿐이면 즉시 끝나더라도 무승부를 유지한다', () => {
  const { choose } = game({
    start: { turn: 0, next: ['draw', 'loss'] },
    draw: { turn: 1, outcome: { draw: true } },
    loss: { turn: 1, next: ['end'] },
    end: { turn: 0, outcome: { winner: 1 } },
  });
  assert.deepEqual(sample(choose), Array(12).fill('draw'));
});

for (const turn of [0, 1] as const) {
  test(`${turn === 0 ? '선공' : '후공'} 봇은 필패에서 상대 실수로 필승이 되면 즉시 승리한다`, () => {
    const start = { ...takeaway.init({ n: 4, maxTake: 3 }), turn };
    const sol = solve(takeaway, start);
    const choose = (rng: number) => chooseMove(takeaway, sol, start, () => rng);
    assert.equal(sol.value(start).winner, 1 - turn);
    assert.deepEqual(sample(choose), [...Array(4).fill(1), ...Array(4).fill(2), ...Array(4).fill(3)]);
    const afterBot = takeaway.play(start, choose(0) as number);
    const afterMistake = takeaway.play(afterBot, 1);
    assert.equal(sol.value(afterMistake).winner, turn);
    const move = chooseMove(takeaway, sol, afterMistake, () => 0.999) as number;
    assert.deepEqual(takeaway.outcome(takeaway.play(afterMistake, move)), { winner: turn });
    // 다른 선택을 한 뒤에도 같은 국면과 RNG에는 같은 수를 반환한다.
    assert.equal(choose(0), 1);
  });
}

test('미제르에서는 마지막 돌을 주우면 지는 규칙까지 반영한다', () => {
  const start = takeaway.init({ n: 4, maxTake: 3, misere: true });
  const sol = solve(takeaway, start);
  const winning = takeaway.play(start, 2);
  assert.equal(sol.value(winning).winner, 1);
  assert.deepEqual(sample((rng) => chooseMove(takeaway, sol, winning, () => rng)), Array(12).fill(1));
  const forced = takeaway.play(start, 3);
  assert.equal(chooseMove(takeaway, sol, forced), 1);
});
