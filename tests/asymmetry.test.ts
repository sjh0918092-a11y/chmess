// 비대칭 장. 어느 쪽이 이기는지는 일부러 적지 않는다 (풀 사람을 위해. 만드는 사람은 답을 모르는 채로 다 풀었다).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { HistoryTree } from '../src/core/historyTree';
import { domineering } from '../src/families/domineering';
import { foxCell, foxhounds } from '../src/families/foxhounds';
import { hackenbush } from '../src/families/hackenbush';
import { getFamily } from '../src/families/registry';
import { territory } from '../src/families/territory';
import { toads } from '../src/families/toads';
import { chapterLevels, chapters } from '../src/levels/levels';
import { isChapterUnlocked, truth } from '../src/levels/progression';
import { solve } from '../src/solver/retrograde';
import { progress } from '../src/store/progress';

test('도미노: 세로가 먼저 두는 판은 판을 돌려 가로가 먼저 두는 것과 같다', () => {
  const s = domineering.init({ rows: 2, cols: 3, verticalFirst: true });
  assert.deepEqual(domineering.moves(s), [0, 1, 2]);
  assert.equal(domineering.label(s, 0), 'a1-a2');
  const a = domineering.play(s, 0);
  assert.deepEqual(domineering.moves(a), [1, 4]);
  assert.equal(domineering.label(a, 1), 'b2-c2');
  for (const [rows, cols] of [[2, 3], [3, 4], [2, 5], [4, 4]]) {
    const v = domineering.init({ rows, cols, verticalFirst: true });
    const turned = domineering.init({ rows: cols, cols: rows });
    assert.equal(solve(domineering, v).verdict(v), solve(domineering, turned).verdict(turned));
  }
});

test('편 가르기: 상대 돌 옆에는 못 놓고 자기 돌 옆에는 놓을 수 있다', () => {
  let s = territory.init({ rows: 3, cols: 3 });
  s = territory.play(s, 4); // 선공이 가운데
  assert.deepEqual(territory.moves(s), [0, 2, 6, 8]);
  s = territory.play(s, 0); // 후공이 왼쪽 위
  assert.deepEqual(territory.moves(s), [2, 5, 6, 7, 8]);
  assert.throws(() => territory.play(s, 1));
  // 돌 주인이 다르면 다른 국면이다
  const one = territory.play(territory.play(territory.init({ rows: 1, cols: 4 }), 0), 3);
  const two = territory.play(territory.play(territory.init({ rows: 1, cols: 4 }), 3), 0);
  assert.notEqual(territory.key(one), territory.key(two));
});

test('개구리와 두꺼비: 앞으로만 가고, 상대 하나만 뛰어넘는다', () => {
  let s = toads.init({ board: 'TT.FF' });
  assert.deepEqual(toads.moves(s), [1]);
  assert.equal(toads.label(s, 1), 'b-c');
  s = toads.play(s, 1);                 // T.TFF
  assert.equal(s.cells, 'T.TFF');
  assert.deepEqual(toads.moves(s), [3]); // 두꺼비가 개구리를 넘어 b로
  s = toads.play(s, 3);
  assert.equal(s.cells, 'TFT.F');
  assert.deepEqual(toads.moves(s), [2]); // a의 개구리 앞은 두꺼비, 그 너머는 개구리라 막힘
  assert.throws(() => toads.play(s, 0));
  const stuck = toads.init({ board: 'TFF.' });
  assert.deepEqual(toads.outcome(stuck), { winner: 1 });
});

test('두 색 나무 베기: 자기 가지만 자르고, 끊긴 가지는 주인과 상관없이 떨어진다', () => {
  const p = { nodes: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1]] as [number, number][],
    edges: [[0, 1], [1, 2], [3, 4]] as [number, number][], owners: [0, 1, 1] as (0 | 1)[] };
  const s = hackenbush.init(p);
  assert.deepEqual(hackenbush.moves(s), [0]);
  assert.throws(() => hackenbush.play(s, 2));
  const a = hackenbush.play(s, 0);
  assert.equal(a.alive, 0b100);
  const b = hackenbush.play(a, 2);
  assert.deepEqual(hackenbush.outcome(b), { winner: 1 });
  // 가지가 남아 있어도 자기 것이 없으면 진다
  assert.deepEqual(hackenbush.outcome({ p, alive: 0b100, turn: 0 }), { winner: 1 });
});

test('여우와 사냥개: 여우는 네 방향, 사냥개는 아래로만. 윗줄에 닿거나 상대가 막히면 끝난다', () => {
  const s = foxhounds.init({ size: 5 });
  assert.equal(s.fox, 22);
  assert.deepEqual(s.hounds, [0, 2, 4]);
  for (const i of [s.fox, ...s.hounds]) assert.ok(foxCell(5, i));
  assert.deepEqual(foxhounds.moves(s).map((m) => m.to), [16, 18]);
  const a = foxhounds.play(s, { from: 22, to: 16 });
  assert.deepEqual(foxhounds.moves(a).map((m) => `${m.from}-${m.to}`), ['0-6', '2-6', '2-8', '4-8']);
  assert.equal(foxhounds.label(a, { from: 2, to: 6 }), 'c5-b4');
  assert.throws(() => foxhounds.play(a, { from: 0, to: 8 }));
  assert.deepEqual(foxhounds.outcome({ ...s, fox: 2, hounds: [10, 12, 14], turn: 1 }), { winner: 0 });
  assert.deepEqual(foxhounds.outcome({ ...s, fox: 20, hounds: [4, 14, 16], turn: 0 }), { winner: 1 });
  assert.deepEqual(foxhounds.outcome({ ...s, fox: 12, hounds: [20, 22, 24], turn: 1 }), { winner: 0 });
});

test('비대칭 장은 진리 15에 열리고, 모든 문제에서 봇이 합법 수만 두며 기보를 다시 불러올 수 있다', () => {
  progress.reset();
  const ch = chapters.find((c) => c.id === 'asymmetry')!;
  for (const id of ['intro', 'symmetry', 'np', 'invariant']) for (const lv of chapterLevels(id)) progress.clear(lv.id);
  assert.equal(truth(), 15);
  assert.equal(isChapterUnlocked(ch), true);
  progress.reset();
  for (const lv of chapterLevels('asymmetry')) {
    const fam = getFamily(lv.family);
    const start = fam.init(lv.params);
    const sol = solve(fam, start);
    const tr = new HistoryTree(fam, start);
    let s = start;
    for (let i = 0; !fam.outcome(s); i++) {
      assert.ok(i < 200, `${lv.id}: 판이 끝나지 않음`);
      const m = chooseMove(fam, sol, s, () => 0.3);
      assert.ok(fam.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m)));
      tr.play(m);
      s = fam.play(s, m);
    }
    // 완벽한 두 봇의 대국은 이론대로 끝난다
    assert.deepEqual(fam.outcome(s), { winner: sol.value(start).winner });
    const back = HistoryTree.fromRecord(fam, start, tr.toRecord(lv.params));
    assert.ok(back);
    assert.equal(back.dropped, 0);
  }
});
