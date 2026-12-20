import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hackenbush, type HackenbushParams } from '../src/families/hackenbush';
import { twopiles, type TwoPilesParams } from '../src/families/twopiles';
import { levelById } from '../src/levels/levels';
import { keyMoves } from '../src/solver/analysis';
import { solve } from '../src/solver/retrograde';

const xor = (xs: number[]) => xs.reduce((a, b) => a ^ b, 0);

test('세 무더기: 크기를 이진수로 겹쳐 0이면 후공, 아니면 선공 필승이다', () => {
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) for (let c = 1; c <= 4; c++) {
    const s = twopiles.init({ piles: [a, b, c] });
    assert.equal(solve(twopiles, s).verdict(s), xor([a, b, c]) ? 'FIRST' : 'SECOND');
  }
  assert.throws(() => twopiles.init({ piles: [1, 2, 3, 4] }), RangeError);
});

test('세 무더기 2의 이기는 첫수는 왼쪽 2개뿐이고, 그 뒤는 곧은 나무와 같은 1·4·5다', () => {
  const s = twopiles.init(levelById('three-piles-345')!.params as TwoPilesParams);
  const { moves } = keyMoves(twopiles, solve(twopiles, s), s);
  assert.deepEqual(moves, [{ pile: 0, take: 2 }]);
  assert.deepEqual(twopiles.play(s, moves[0] as { pile: number; take: number }).piles, [1, 4, 5]);
  assert.equal(twopiles.label(s, { pile: 1, take: 3 }), '가운데 3개');

  const p = levelById('hackenbush-stalks')!.params as HackenbushParams;
  const heights = p.nodes.filter(([, y]) => y === 0).map(([x]) => Math.max(...p.nodes.filter(([nx]) => nx === x).map(([, y]) => y)));
  assert.deepEqual(heights, [1, 4, 5]);
  assert.equal(p.edges.length, 10);
  const trees = hackenbush.init(p);
  assert.equal(solve(hackenbush, trees).verdict(trees), 'SECOND');
});

test('갈라진 나무 세 그루는 1·5·2 무더기와 같고, 이기는 첫수는 7번 가지뿐이다', () => {
  const p = levelById('hackenbush-1')!.params as HackenbushParams;
  const s = hackenbush.init(p);
  const { moves } = keyMoves(hackenbush, solve(hackenbush, s), s);
  assert.deepEqual(moves.map((m) => hackenbush.label(s, m as number)), ['7']);
  // 나무 한 그루와 곧은 줄기 하나를 나란히 두고, 후공 필승이 되는 줄기 높이를 찾으면 그 나무의 크기다
  const sizes = [[0, 1, 2], [3, 4, 5, 6, 7], [8, 9]].map((ids) => {
    for (let n = 1; n <= 6; n++) {
      const base = p.nodes.length;
      const nodes = [...p.nodes, ...Array.from({ length: n + 1 }, (_, y): [number, number] => [20, y])];
      const edges = [...ids.map((i) => p.edges[i]), ...Array.from({ length: n }, (_, y): [number, number] => [base + y, base + y + 1])];
      const t = hackenbush.init({ nodes, edges });
      if (solve(hackenbush, t).verdict(t) === 'SECOND') return n;
    }
    return -1;
  });
  assert.deepEqual(sizes, [1, 5, 2]);
});
