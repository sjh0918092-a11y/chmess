import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HistoryTree } from '../src/core/historyTree';
import { branches } from '../src/families/branches';
import { chocobar } from '../src/families/chocobar';
import { flips } from '../src/families/flips';
import { heaps } from '../src/families/heaps';
import { photons } from '../src/families/photons';
import { getFamily } from '../src/families/registry';
import { welter } from '../src/families/welter';
import { chapterLevels } from '../src/levels/levels';

test('나누기: 덜거나 나누고, unequal이면 다르게 나누기만 된다', () => {
  const s = heaps.init({ heaps: [4, 1] });
  assert.equal(heaps.moves(s).length, 4 + 3 + 1);
  assert.deepEqual(heaps.play(s, { heap: 0, at: 2, take: false }).heaps, [2, 2, 1]);
  assert.deepEqual(heaps.play(s, { heap: 0, at: 3, take: true }).heaps, [3, 1]);
  assert.deepEqual(heaps.play(s, { heap: 1, at: 0, take: true }).heaps, [4]);
  const u = heaps.init({ heaps: [4, 2, 1], unequal: true });
  assert.deepEqual(heaps.moves(u).map((m) => heaps.label(u, m)), ['4:1/3', '4:3/1']);
  assert.deepEqual(heaps.outcome(heaps.init({ heaps: [2, 1], unequal: true })), { winner: 1 });
});

test('추월: 지나칠 수 있지만 말이 있는 칸에는 못 놓는다', () => {
  const s = welter.init({ length: 5, pieces: [1, 4] });
  assert.deepEqual(welter.moves(s).map((m) => `${m.from}-${m.to}`), ['1-0', '4-3', '4-2', '4-0']);
  assert.deepEqual(welter.play(s, { from: 4, to: 0 }).at, [0, 1]);
  assert.throws(() => welter.play(s, { from: 4, to: 1 }));
  assert.deepEqual(welter.outcome(welter.init({ length: 5, pieces: [0, 1] })), { winner: 1 });
});

test('뒤집기: 규칙마다 함께 뒤집는 칸이 다르고, 고른 칸은 켜져 있어야 한다', () => {
  const count = (rule: 'run' | 'pair' | 'triple') => flips.moves(flips.init({ rule, rows: 1, cols: 5, on: [3] })).length;
  assert.deepEqual([count('run'), count('pair'), count('triple')], [4, 3, 1 + 3 + 3]);
  const run = flips.init({ rule: 'run', rows: 1, cols: 5, on: [1, 3] });
  assert.equal(flips.play(run, [1, 2, 3]).lit, 0b00100);
  assert.throws(() => flips.play(run, [1, 2]));
  assert.throws(() => flips.play(run, [1, 3]));
  assert.deepEqual(flips.outcome(flips.init({ rule: 'pair', rows: 1, cols: 5, on: [0] })), { winner: 1 });
  const box = flips.init({ rule: 'corners', rows: 3, cols: 3, on: [8, 2, 6] });
  assert.equal(flips.moves(box).length, 4); // 맨 윗줄과 맨 왼쪽 줄은 오른쪽 아래가 될 수 없다
  assert.equal(flips.play(box, [0, 2, 6, 8]).lit, 1);
});

test('나뭇가지: 바로 아래 자리로만 내려간다', () => {
  const s = branches.init({ nodes: [[0, 0], [0, 1], [0, 2]], parent: [-1, 0, 1], gems: [0, 1, 2] });
  assert.deepEqual(branches.play(s, { from: 2, count: 2 }).gems, [0, 3, 0]);
  assert.throws(() => branches.play(s, { from: 0, count: 1 }));
  assert.throws(() => branches.play(s, { from: 1, count: 2 }));
});

test('영혼의 이동: 겹쳐도 사라지지 않고, 끝에 닿은 것만 사라진다', () => {
  let s = photons.init({ nodes: [[0, 0], [1, 1], [2, 0]], edges: [[0, 1], [0, 2], [1, 2]], photons: [0, 1], overlap: true });
  s = photons.play(s, { from: 0, to: 1 });
  assert.deepEqual(s.at, [1, 1]);
  assert.equal(photons.moves(s).length, 1);
  assert.deepEqual(photons.play(s, { from: 1, to: 2 }).at, [1]);
});

test('초콜릿 자르기: 표시한 조각이 있는 쪽이 남는다', () => {
  const s = chocobar.init({ rows: 3, cols: 4, mark: [1, 2] });
  assert.equal(chocobar.moves(s).length, 5);
  const a = chocobar.play(s, { axis: 'col', at: 1 });
  assert.deepEqual([a.left, a.right], [2, 3]);
  assert.throws(() => chocobar.play(a, { axis: 'col', at: 1 }));
  const b = chocobar.play(a, { axis: 'row', at: 1 });
  assert.deepEqual([b.top, b.bottom], [0, 1]);
  assert.deepEqual(chocobar.outcome(chocobar.init({ rows: 1, cols: 1, mark: [0, 0] })), { winner: 1 });
});

test('시험 장: 아무렇게나 두어도 끝나고, 기보를 다시 불러올 수 있다', () => {
  let seed = 11;
  const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const lv of chapterLevels('trial')) {
    const f = getFamily(lv.family);
    for (let game = 0; game < 10; game++) {
      let s = f.init(lv.params), n = 0;
      const tree = new HistoryTree(f, s);
      while (!f.outcome(s)) {
        const moves = f.moves(s);
        assert.ok(moves.length > 0 && n++ < 200, lv.id);
        const m = moves[Math.floor(rng() * moves.length)];
        assert.ok(f.label(s, m));
        tree.play(m);
        s = f.play(s, m);
      }
      assert.equal(f.moves(s).length, 0, lv.id);
      const back = HistoryTree.fromRecord(f, f.init(lv.params), JSON.parse(JSON.stringify(tree.toRecord(lv.params))));
      assert.equal(back?.dropped, 0, lv.id);
      assert.equal(back?.tree.toRecord(lv.params).nodes.length, n, lv.id);
    }
  }
});

test('나누기 — 이웃한 조각은 늘 높이가 다르고, 끊은 자리의 오른쪽 말고는 움직이지 않는다', () => {
  for (const params of [{ heaps: [10], unequal: true }, { heaps: [7, 8], unequal: true }, { heaps: [2, 4, 6] }]) for (let seed = 1; seed < 60; seed++) {
    let s = heaps.init(params), dice = seed;
    for (;;) {
      const moves = heaps.moves(s);
      if (!moves.length) break;
      dice = dice * 48271 % 2147483647;
      const next = heaps.play(s, moves[dice % moves.length]);
      assert.equal(next.lay.length, next.heaps.length);
      next.lay.forEach((l, i) => {
        const before = next.lay[i - 1];
        if (before?.row === l.row) { assert.notEqual(l.level, before.level); assert.ok(l.from >= before.from + next.heaps[i - 1]); }
        else assert.ok(!before || before.row < l.row);
      });
      const moved = next.lay.filter((l) => { const old = s.lay.find((o) => o.row === l.row && o.from === l.from); return !old || old.level !== l.level; });
      assert.ok(moved.length <= 1);
      s = next;
    }
  }
});
