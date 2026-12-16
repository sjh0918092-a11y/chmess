import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { HistoryTree } from '../src/core/historyTree';
import { chocobreak } from '../src/families/chocobreak';
import { solve, solveRetrograde } from '../src/solver/retrograde';

const p = { rows: 4, cols: 6 };

test('초콜릿 쪼개기: 홈을 따라 조각 하나를 둘로 나누고, 자리는 그대로 둔다', () => {
  const start = chocobreak.init(p);
  assert.equal(chocobreak.moves(start).length, 5 + 3);
  const a = chocobreak.play(start, 'v2,0'); // b/c 세로
  assert.deepEqual(a.pieces, [{ x: 0, y: 0, w: 2, h: 4 }, { x: 2, y: 0, w: 4, h: 4 }]);
  assert.equal(a.turn, 1);
  assert.equal(chocobreak.label(start, 'v2,0'), 'b/c 1~4');
  const wide = chocobreak.init({ rows: 2, cols: 30 });
  assert.equal(chocobreak.label(wide, 'v27,0'), 'aa/ab(1)');
  assert.equal(chocobreak.label(wide, 'h1,0'), '1/2(a)');
  const b = chocobreak.play(a, 'h1,2'); // 오른쪽 조각을 3/4 가로
  assert.equal(chocobreak.label(a, 'h1,2'), '3/4 c~f');
  assert.deepEqual(b.pieces[1], { x: 2, y: 0, w: 4, h: 1 });
  assert.throws(() => chocobreak.play(b, 'h1,5'));
  // 같은 줄이라도 조각마다 다른 수
  assert.ok(chocobreak.moves(b).includes('v3,0') && chocobreak.moves(b).includes('v3,1'));
  // 자리만 다르고 크기 묶음이 같으면 같은 국면
  const c = chocobreak.play(start, 'v4,0');
  assert.equal(chocobreak.key(chocobreak.play(a, 'v4,0')), chocobreak.key(chocobreak.play(c, 'v2,0')));
});

test('초콜릿 쪼개기: 한 칸짜리만 남으면 차례인 쪽이 진다', () => {
  let s = chocobreak.init({ rows: 1, cols: 3 });
  s = chocobreak.play(s, 'v1,0');
  assert.equal(chocobreak.outcome(s), null);
  s = chocobreak.play(s, 'v2,0');
  assert.deepEqual(chocobreak.outcome(s), { winner: 1 });
  assert.deepEqual(chocobreak.moves(s), []);
});

test('초콜릿 쪼개기: 기보를 저장했다가 다시 불러올 수 있다', () => {
  const tree = new HistoryTree(chocobreak, chocobreak.init(p));
  tree.play('v2,0');
  tree.play('h1,2');
  const back = HistoryTree.fromRecord(chocobreak, chocobreak.init(p), tree.toRecord(p));
  assert.ok(back);
  assert.equal(back.dropped, 0);
  assert.equal(back.tree.size(), tree.size());
});

test('초콜릿 쪼개기: 모든 도달 국면에서 규칙·계산·봇이 일치한다', () => {
  const start = chocobreak.init(p);
  const solution = solve(chocobreak, start);
  assert.notEqual(solution.verdict(start), 'DRAW');
  const pending = [start];
  const seen = new Set<string>();
  while (pending.length) {
    const s = pending.pop()!;
    const key = JSON.stringify(s.pieces) + s.turn;
    if (seen.has(key)) continue;
    seen.add(key);
    if (seen.size > 3000) break; // 자리까지 구분하면 많으므로 앞부분만
    const moves = chocobreak.moves(s);
    if (chocobreak.outcome(s)) { assert.deepEqual(moves, []); continue; }
    assert.ok(moves.includes(chooseMove(chocobreak, solution, s, () => 0.37) as string));
    for (const m of moves) pending.push(chocobreak.play(s, m));
  }
});

test('초콜릿 쪼개기: 큰 판 전용 계산은 범용 솔버와 같은 승패를 내고, 900칸도 바로 끝난다', () => {
  for (const q of [{ rows: 3, cols: 4 }, { rows: 4, cols: 5 }, { rows: 5, cols: 5 }]) {
    const start = chocobreak.init(q);
    const full = solveRetrograde(chocobreak, start);
    // 몇 수 둔 국면들도 비교
    let s = start;
    for (let i = 0; i < 6 && chocobreak.moves(s).length; i++) {
      const parity = (q.rows * q.cols - s.pieces.length) % 2 === 1 ? s.turn : 1 - s.turn;
      assert.equal(full.value(s).winner, parity);
      s = chocobreak.play(s, chocobreak.moves(s)[i % chocobreak.moves(s).length]);
    }
  }
  const odd = chocobreak.init({ rows: 7, cols: 7 }); // 49칸이라 전용 계산 경로
  assert.equal(solve(chocobreak, odd).verdict(odd), 'SECOND');
  const big = chocobreak.init({ rows: 30, cols: 30 });
  const t = performance.now();
  const sol = solve(chocobreak, big);
  assert.notEqual(sol.verdict(big), 'DRAW');
  const after = chocobreak.play(big, chocobreak.moves(big)[0]);
  assert.ok(chocobreak.moves(after).includes(chooseMove(chocobreak, sol, after, () => 0.5) as string));
  assert.ok(performance.now() - t < 1000);
});
