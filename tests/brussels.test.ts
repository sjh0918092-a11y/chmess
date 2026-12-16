import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brussels, brusselsCheck, armTip } from '../src/families/brussels';
import { HistoryTree } from '../src/core/historyTree';
import { solve } from '../src/solver/retrograde';
import { chooseMove } from '../src/ai/tenacious';

const start = () => brussels.init({ crosses: 2 });

test('브뤼셀 새싹: 처음엔 십자 2개, 빈 팔 8개', () => {
  const s = start();
  assert.equal(s.crosses.length, 2);
  assert.equal(s.arms.filter((a) => !a.used).length, 8);
  assert.equal(brussels.outcome(s), null);
});

test('선을 그으면 두 팔이 쓰이고 선 위에 빈 팔 두 개짜리 십자가 생긴다', () => {
  const s = start();
  // 1번 십자의 위 팔(0)과 2번 십자의 위 팔(4)을 위로 돌아 잇는다
  const m = { a: 0, b: 4, path: [160, 150, 320, 150] };
  assert.ok(brusselsCheck(s, m));
  const t = brussels.play(s, m);
  assert.equal(t.turn, 1);
  assert.equal(t.crosses.length, 3);
  assert.equal(t.arms[0].used && t.arms[4].used, true);
  assert.equal(t.arms.filter((a) => !a.used).length, 8);
  assert.equal(brussels.label(s, m), '1↑-2↑');
});

test('다른 선이나 팔에 닿는 선, 같은 팔끼리, 쓴 팔은 그을 수 없다', () => {
  const s = start();
  // 1번 십자 오른쪽 팔(1)에서 2번 십자 왼쪽 팔(7)로 곧장: 문제없음
  assert.ok(brusselsCheck(s, { a: 1, b: 7, path: [] }));
  // 1번 십자 위 팔(0)에서 아래 팔(2)로 가며 십자 한가운데를 지나는 선
  assert.equal(brusselsCheck(s, { a: 0, b: 2, path: [160, 240] }), null);
  assert.equal(brusselsCheck(s, { a: 0, b: 0, path: [] }), null);
  const t = brussels.play(s, { a: 1, b: 7, path: [] });
  assert.equal(brusselsCheck(t, { a: 1, b: 3, path: [] }), null);
  // 이미 그은 선(가로)을 위아래로 가로지르는 선
  assert.equal(brusselsCheck(t, { a: 0, b: 6, path: [160, 200, 240, 300, 320, 300] }), null);
});

test('라플라스끼리 두면 끝까지 선을 긋고, 수순은 기보로 저장·복원된다', () => {
  let s = start();
  const sol = solve(brussels, s);
  const tree = new HistoryTree(brussels, s);
  let seed = 3;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (!brussels.outcome(s)) {
    const m = chooseMove(brussels, sol, s, rng) as { a: number; b: number; path: number[] };
    assert.ok(brussels.isLegal(s, m));
    tree.play(m);
    s = brussels.play(s, m);
  }
  assert.ok(brussels.outcome(s));
  for (const a of s.arms) if (!a.used) assert.ok(armTip(a).every(Number.isFinite));
  const back = HistoryTree.fromRecord(brussels, start(), JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
  assert.ok(back);
  assert.equal(back!.dropped, 0);
  assert.equal(back!.tree.path().length, tree.path().length);
});
