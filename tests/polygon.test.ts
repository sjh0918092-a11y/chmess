import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { HistoryTree } from '../src/core/historyTree';
import { polygon } from '../src/families/polygon';
import { solve, solveRetrograde } from '../src/solver/retrograde';

test('다각형 자르기: 변·같은 대각선·엇갈리는 대각선은 못 긋고, 꼭짓점을 공유하는 것은 된다', () => {
  const s = polygon.init({ n: 6 });
  assert.equal(polygon.moves(s).length, 9); // 6 × 3 / 2
  assert.equal(polygon.isLegal!(s, '1-2'), false);
  assert.equal(polygon.isLegal!(s, '1-6'), false);
  assert.equal(polygon.isLegal!(s, '1-1'), false);
  assert.equal(polygon.isLegal!(s, '0-3'), false);
  assert.equal(polygon.isLegal!(s, '1-7'), false);
  assert.equal(polygon.isLegal!(s, 'x'), false);
  const a = polygon.play(s, '1-4');
  assert.equal(a.turn, 1);
  assert.equal(polygon.label(s, '1-4'), '1-4');
  assert.equal(polygon.isLegal!(a, '1-4'), false);
  assert.equal(polygon.isLegal!(a, '2-5'), false); // 1-4와 엇갈림
  assert.equal(polygon.isLegal!(a, '1-3'), true); // 1번 꼭짓점 공유
  assert.equal(polygon.isLegal!(a, '4-6'), true); // 4번 꼭짓점 공유
  assert.throws(() => polygon.play(a, '3-6'));
});

test('다각형 자르기: 어떻게 그어도 n − 3개를 그으면 끝나고, 그 차례인 쪽이 진다', () => {
  for (const n of [4, 5, 9, 20]) {
    for (let seed = 1; seed <= 5; seed++) {
      let s = polygon.init({ n });
      let r = seed;
      while (!polygon.outcome(s)) {
        const ms = polygon.moves(s);
        r = (r * 1103515245 + 12345) % 2147483648;
        s = polygon.play(s, ms[r % ms.length]);
      }
      assert.equal(s.diags.length, n - 3);
      assert.deepEqual(polygon.outcome(s), { winner: 1 - s.turn });
    }
  }
});

test('다각형 자르기: 전용 계산은 범용 솔버와 같은 승패를 내고, 정이십각형은 선공 필승이다', () => {
  for (const n of [4, 5, 6, 7, 8]) {
    const start = polygon.init({ n });
    const full = solveRetrograde(polygon, start);
    const quick = solve(polygon, start);
    let s = start;
    for (let i = 0; !polygon.outcome(s); i++) {
      assert.equal(quick.value(s).winner, full.value(s).winner);
      const ms = polygon.moves(s);
      s = polygon.play(s, ms[(i * 7) % ms.length]);
    }
  }
  const big = polygon.init({ n: 20 });
  const sol = solve(polygon, big);
  assert.equal(sol.verdict(big), 'FIRST');
  assert.ok(polygon.moves(big).includes(chooseMove(polygon, sol, big, () => 0.5) as string));
});

test('다각형 자르기: 기보를 저장했다가 다시 불러올 수 있다', () => {
  const p = { n: 20 };
  const tree = new HistoryTree(polygon, polygon.init(p));
  tree.play('1-11');
  tree.play('3-9');
  const back = HistoryTree.fromRecord(polygon, polygon.init(p), tree.toRecord(p));
  assert.ok(back);
  assert.equal(back.dropped, 0);
  assert.equal(back.tree.size(), tree.size());
});
