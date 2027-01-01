// 차례 넘기기(동전과 클러치): 어느 게임이든 차례만 바뀌고, 그 자리에서 다시 풀어 기계가 둘 수 있어야 한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { HistoryTree } from '../src/core/historyTree';
import { PASS, moveLabel, playMove } from '../src/core/pass';
import { getFamily } from '../src/families/registry';
import { boards, bonusBoards, kindOf, type Board } from '../src/run/boards';
import { solve } from '../src/solver/retrograde';

/** 게임마다 쉬운 판과 어려운 판 */
const picked = new Map<string, Board>();
for (const b of [...boards].sort((a, z) => a.difficulty - z.difficulty)) { const k = kindOf(b); if (!picked.has(`${k}-`)) picked.set(`${k}-`, b); picked.set(k, b); }
for (const b of bonusBoards) picked.set(`bonus-${b.family}`, b);

test('차례를 넘긴 국면에서도 끝까지 둘 수 있고, 이기는 쪽이 수마다 어긋나지 않는다', () => {
  let slow = 0;
  for (const [name, board] of picked) {
    const family = getFamily(board.family);
    let s: unknown = family.init(board.params);
    const sol = solve(family, s);
    for (let i = 0; i < 2 && !family.outcome(s); i++) s = chooseMove(family, sol, s, () => .5) && playMove(family, s, chooseMove(family, sol, s, () => .5));
    if (family.outcome(s)) continue;
    const mover = family.toMove(s);
    s = playMove(family, s, PASS);
    assert.equal(family.toMove(s), 1 - mover, name);
    const from = performance.now(), fresh = sol.knows(s) ? sol : solve(family, s);
    slow = Math.max(slow, performance.now() - from);
    const winner = fresh.value(s).winner;
    for (let i = 0; !family.outcome(s) && i < 400; i++) { s = playMove(family, s, chooseMove(family, fresh, s)); assert.equal(fresh.value(s).winner, winner, name); }
    assert.deepEqual(family.outcome(s), { winner }, name);
  }
  console.log(`# 다시 푸는 데 가장 오래 걸린 시간 ${Math.round(slow)}ms`);
});

test('차례를 넘긴 수순도 연구로 가져가고, 저장했다가 다시 연다', () => {
  const family = getFamily('twopiles'), params = { piles: [3, 4] }, start = family.init(params), tree = new HistoryTree(family, start);
  tree.importLine([family.moves(start)[0], PASS, family.moves(start)[0]]);
  assert.equal(moveLabel(family, start, PASS), '--');
  const back = HistoryTree.fromRecord(family, start, JSON.parse(JSON.stringify(tree.toRecord(params))))!;
  assert.equal(back.dropped, 0); assert.equal(back.tree.size(), 3); assert.deepEqual(back.tree.cursor.state, tree.cursor.state);
});
