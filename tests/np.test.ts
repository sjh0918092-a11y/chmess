import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/ai/tenacious';
import { HistoryTree } from '../src/core/historyTree';
import { keyhole } from '../src/families/keyhole';
import { takeaway } from '../src/families/takeaway';
import { chapters, chapterLevels, levelById, levelCode, nextLevel } from '../src/levels/levels';
import { isChapterComplete, isChapterUnlocked, isUnlocked } from '../src/levels/progression';
import { solve, solveRetrograde } from '../src/solver/retrograde';
import { solveTakeaway } from '../src/solver/takeaway';
import { progress } from '../src/store/progress';

test('N/P 국면 장은 입문을 모두 깨면 열리고 각 문제는 순서대로 열린다', () => {
  progress.reset();
  const chapter = chapters.find((ch) => ch.id === 'np')!;
  const list = chapterLevels(chapter.id);
  assert.equal(list.length, 5);
  assert.deepEqual(list.map(levelCode), ['3-1', '3-2', '3-3', '3-4', '3-5']);
  assert.equal(isChapterUnlocked(chapter), false);
  progress.clear('two-piles-gate');
  progress.clear('take-12');
  assert.equal(isUnlocked(list[0]), false);
  progress.clear('domineering-4x4');
  assert.equal(isChapterUnlocked(chapter), true);
  assert.equal(isUnlocked(list[0]), true);
  assert.equal(isUnlocked(list[1]), false);
  // 돌 주워서 던지기는 중반으로 옮기려고 숨겨 두었다.
  assert.equal(levelById('stone-throw'), undefined);
  progress.fail(list[0].id);
  progress.clear(list[0].id);
  const saved = { ...progress.level('take-12-misere') };
  assert.equal(isUnlocked(list[1]), true);
  assert.equal(isUnlocked(list[2]), false);
  progress.clear(list[1].id);
  assert.equal(isUnlocked(list[2]), true);
  assert.equal(isChapterComplete(chapter), false);
  progress.clear(list[2].id);
  assert.equal(isUnlocked(list[3]), true);
  assert.equal(isChapterComplete(chapter), false);
  progress.clear(list[3].id);
  assert.equal(isUnlocked(list[4]), true);
  assert.equal(isChapterComplete(chapter), false);
  progress.clear(list[4].id);
  assert.equal(isChapterComplete(chapter), true);
  assert.deepEqual(progress.level('take-12-misere'), saved);
  assert.equal(nextLevel(list[0].id), list[1]);
  assert.equal(nextLevel(list[2].id), list[3]);
  assert.equal(nextLevel(list[3].id), list[4]);
  assert.equal(nextLevel(list[4].id), undefined);
  assert.equal(chapterLevels('intro').some((lv) => lv.id === list[0].id), false);
  progress.reset();
});

test('이동한 문제의 기존 클리어 기록이 유지된다', () => {
  progress.reset();
  progress.fail('take-12-misere');
  progress.clear('take-12-misere');
  assert.equal(isUnlocked(levelById('take-12-misere')!), true);
  assert.equal(progress.level('take-12-misere').cleared, true);
  for (const lv of chapterLevels('intro')) progress.clear(lv.id);
  assert.equal(isUnlocked(levelById('take-30000')!), true);
  progress.reset();
});

test('큰 무더기 계산은 작은 판의 범용 계산과 모든 국면에서 일치한다', () => {
  for (const misere of [false, true]) {
    for (const maxTake of [1, 2, 3, 7, 20]) {
      for (const turn of [0, 1] as const) {
        const start = { ...takeaway.init({ n: 40, maxTake, misere }), turn };
        const fast = solveTakeaway(start);
        const reference = solveRetrograde(takeaway, start);
        const seen = new Set<string>();
        const pending = [start];
        while (pending.length) {
          const state = pending.pop()!;
          const key = takeaway.key(state);
          if (seen.has(key)) continue;
          seen.add(key);
          assert.deepEqual(fast.value(state), reference.value(state));
          if (!takeaway.outcome(state))
            for (const move of takeaway.moves(state)) pending.push(takeaway.play(state, move));
        }
      }
    }
  }
});

test('실제 큰 무더기에서 계산과 봇 착수, 연구 기록이 동작한다', () => {
  const start = takeaway.init({ n: 30000, maxTake: 5000 });
  const solution = solve(takeaway, start);
  const tree = new HistoryTree(takeaway, start);
  for (let i = 0; i < 50 && !tree.outcome(); i++) {
    const state = tree.cursor.state as typeof start;
    const move = chooseMove(takeaway, solution, state, () => 0.37) as number;
    assert.ok(takeaway.moves(state).includes(move));
    tree.play(move);
  }
  assert.ok(tree.outcome());
  tree.toStart();
  assert.equal((tree.cursor.state as typeof start).left, start.left);
  tree.redo();
  assert.notEqual(tree.cursor, tree.root);
});

test('열쇠는 세 방향으로 한 칸씩 이동하고 판 밖이나 역방향으로 갈 수 없다', () => {
  const start = keyhole.init({ rows: 5, cols: 5 });
  assert.equal(start.at, 20);
  assert.deepEqual(keyhole.moves(start), [21, 15, 16]);
  const next = keyhole.play(start, 16);
  assert.equal(start.at, 20);
  assert.equal(next.at, 16);
  assert.equal(next.turn, 1);
  assert.throws(() => keyhole.play(next, 20));
  assert.throws(() => keyhole.play(start, 22));
  assert.deepEqual(keyhole.moves({ ...start, at: 0 }), [1]);
  assert.deepEqual(keyhole.moves({ ...start, at: 24 }), [19]);
});

test('열쇠의 종점 판정과 기보 되돌리기가 동작한다', () => {
  const start = keyhole.init({ rows: 5, cols: 5 });
  for (const turn of [0, 1] as const) {
    const before = { ...start, at: 3, turn };
    const after = keyhole.play(before, 4);
    assert.deepEqual(keyhole.outcome(after), { winner: turn });
    assert.deepEqual(keyhole.moves(after), []);
  }
  const tree = new HistoryTree(keyhole, start);
  tree.play(16);
  tree.play(12);
  tree.undo();
  assert.equal((tree.cursor.state as typeof start).at, 16);
  tree.redo();
  assert.equal((tree.cursor.state as typeof start).at, 12);
  assert.equal(keyhole.label(start, 16), 'b2');
});

test('열쇠의 모든 도달 국면에서 규칙·계산·봇이 일치한다', () => {
  const start = keyhole.init({ rows: 5, cols: 5 });
  const solution = solve(keyhole, start);
  const seen = new Set<string>();
  const pending = [start];
  while (pending.length) {
    const state = pending.pop()!;
    const key = keyhole.key(state);
    if (seen.has(key)) continue;
    seen.add(key);
    solution.value(state);
    const moves = keyhole.moves(state);
    if (!moves.length) { assert.ok(keyhole.outcome(state)); continue; }
    assert.ok(moves.includes(chooseMove(keyhole, solution, state, () => 0.37) as number));
    for (const move of moves) {
      const next = keyhole.play(state, move);
      assert.ok(Math.floor(next.at / 5) <= Math.floor(state.at / 5));
      assert.ok(next.at % 5 >= state.at % 5);
      pending.push(next);
    }
  }
});

const omni = { rows: 4, cols: 4, omni: true };

test('열쇠와 구멍 2: 여덟 방향으로 옮기고 지나온 칸으로는 못 간다', () => {
  const start = keyhole.init(omni);
  assert.equal(start.at, 12);
  assert.deepEqual([...keyhole.moves(start)].sort((a, b) => a - b), [8, 9, 13]);
  const a = keyhole.play(start, 9);
  assert.deepEqual([...keyhole.moves(a)].sort((x, y) => x - y), [4, 5, 6, 8, 10, 13, 14]);
  const b = keyhole.play(a, 13);
  assert.equal(keyhole.moves(b).includes(12), false);
  assert.equal(keyhole.moves(b).includes(9), false);
  assert.throws(() => keyhole.play(b, 9));
  assert.notEqual(keyhole.key(a), keyhole.key({ ...a, visited: a.visited + 2 ** 0 }));
});

test('열쇠와 구멍 2: 열쇠구멍까지 가는 길을 모두 막는 칸으로는 옮길 수 없다', () => {
  // 지나온 칸 b4·b3·b2·a1(1·5·9·12)과 지금 칸 a2(8). a3(4)으로 가면 a3·a4만 남은 막다른 곳이 된다.
  const s = { ...keyhole.init(omni), at: 8, turn: 0 as const,
    visited: [1, 5, 8, 9, 12].reduce((m, i) => m + 2 ** i, 0) };
  assert.deepEqual(keyhole.moves(s), [13]);
  assert.throws(() => keyhole.play(s, 4));
});

test('열쇠와 구멍 2: 모든 도달 국면에서 갇히지 않고, 규칙·계산·봇이 일치한다', () => {
  const start = keyhole.init(omni);
  const solution = solve(keyhole, start);
  assert.notEqual(solution.verdict(start), 'DRAW');
  const seen = new Set<string>();
  const pending = [start];
  while (pending.length) {
    const state = pending.pop()!;
    const key = keyhole.key(state);
    if (seen.has(key)) continue;
    seen.add(key);
    const moves = keyhole.moves(state);
    if (keyhole.outcome(state)) { assert.deepEqual(moves, []); continue; }
    assert.ok(moves.length > 0, `갇힌 국면: ${key}`);
    assert.ok(moves.includes(chooseMove(keyhole, solution, state, () => 0.37) as number));
    for (const move of moves) pending.push(keyhole.play(state, move));
  }
  assert.equal(seen.size, solution.stateCount);
});
