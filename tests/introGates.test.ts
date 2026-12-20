import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { HistoryTree } from '../src/core/historyTree';
import { domineering } from '../src/families/domineering';
import { hackenbush, type HackenbushParams } from '../src/families/hackenbush';
import { solve } from '../src/solver/retrograde';

test('가로 세로 도미노: 선공은 가로, 후공은 세로로만 놓고, 놓을 자리가 없으면 진다', () => {
  const p = { rows: 2, cols: 3 };
  const s = domineering.init(p);
  assert.deepEqual(domineering.moves(s), [0, 1, 3, 4]); // 가로: 오른쪽 끝 열은 못 놓음
  assert.equal(domineering.label(s, 0), 'a2-b2');
  const a = domineering.play(s, 0);
  assert.deepEqual(domineering.moves(a), [2]); // 세로: a·b열은 위가 덮였고 c열만
  assert.equal(domineering.label(a, 2), 'c1-c2');
  const b = domineering.play(a, 2);
  assert.deepEqual(domineering.moves(b), [3]);
  const c = domineering.play(b, 3);
  assert.deepEqual(domineering.outcome(c), { winner: 0 });
  assert.throws(() => domineering.play(a, 0));
});

const tree: HackenbushParams = {
  // 땅 ─ 1 ─ (2, 3), 3 ─ 4 / 땅 ─ 5
  nodes: [[0, 0], [0, 1], [-1, 2], [1, 2], [1, 3], [3, 0], [3, 1]],
  edges: [[0, 1], [1, 2], [1, 3], [3, 4], [5, 6]],
};

test('나무 베기: 가지를 자르면 땅과 끊긴 가지가 함께 떨어진다', () => {
  const s = hackenbush.init(tree);
  assert.equal(hackenbush.moves(s).length, 5);
  assert.equal(hackenbush.play(s, 0).alive, 0b10000);
  assert.equal(hackenbush.play(s, 2).alive, 0b10011);
  assert.equal(hackenbush.label(s, 3), '4');
  assert.throws(() => hackenbush.init({ nodes: [[0, 0], [0, 1], [0, 2], [0, 3]], edges: [[0, 1], [2, 3]] }));
  // 고리가 있어도 땅과 이어진 쪽은 남는다
  const loop: HackenbushParams = { nodes: [[0, 0], [0, 1], [1, 1], [1, 0]], edges: [[0, 1], [1, 2], [2, 3]] };
  assert.equal(hackenbush.play(hackenbush.init(loop), 1).alive, 0b101);
  let t = hackenbush.play(s, 0);
  t = hackenbush.play(t, 4);
  assert.deepEqual(hackenbush.outcome(t), { winner: 1 }); // 후공이 마지막 가지를 잘랐다
});

test('도미노와 나무 베기: 무승부가 없고, 봇이 합법 수를 두며, 기보를 다시 불러올 수 있다', () => {
  for (const [fam, p] of [[domineering, { rows: 4, cols: 4 }], [hackenbush, tree]] as const) {
    const start = (fam as typeof domineering).init(p as never);
    const sol = solve(fam, start);
    assert.notEqual(sol.verdict(start), 'DRAW');
    const tr = new HistoryTree(fam, start);
    let s: unknown = start;
    for (let i = 0; i < 3 && !fam.outcome(s as never); i++) {
      const m = chooseMove(fam, sol, s, () => 0.3);
      assert.ok((fam.moves(s as never) as unknown[]).includes(m));
      tr.play(m);
      s = fam.play(s as never, m as never);
    }
    const back = HistoryTree.fromRecord(fam, start, tr.toRecord(p));
    assert.ok(back);
    assert.equal(back.dropped, 0);
  }
});
