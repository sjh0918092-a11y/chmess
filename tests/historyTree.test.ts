import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HistoryTree } from '../src/core/historyTree';
import { takeaway } from '../src/families/takeaway';
import { endMark, moveName, nodeLabel } from '../src/ui/historyTreeView';

test('초기화는 되돌려 본 수순과 다른 분기까지 지우고 새 판을 시작한다', () => {
  const start = takeaway.init({ n: 12, maxTake: 3 });
  const tree = new HistoryTree(takeaway, start);
  tree.play(1);
  tree.play(2);
  tree.toStart();
  tree.play(3);
  tree.toStart();
  assert.equal(tree.root.children.length, 2);
  assert.equal(tree.future().length, 1);

  tree.reset();
  tree.redo();
  assert.deepEqual(tree.path().map((node) => node.state), [start]);
  assert.deepEqual(tree.future(), []);
  assert.equal(tree.root.children.length, 0);

  tree.play(2);
  assert.deepEqual(tree.cursor.state, takeaway.play(start, 2));
  assert.equal(tree.root.children.length, 1);
  tree.undo();
  tree.redo();
  assert.deepEqual(tree.cursor.state, takeaway.play(start, 2));
});

test('종료된 판도 초기화하면 다시 연구할 수 있다', () => {
  const start = takeaway.init({ n: 3, maxTake: 3 });
  const tree = new HistoryTree(takeaway, start);
  tree.play(3);
  assert.deepEqual(tree.outcome(), { winner: 0 });
  tree.reset();
  assert.deepEqual(tree.cursor.state, start);
  assert.equal(tree.outcome(), null);
  assert.deepEqual(tree.future(), []);
});

/** 수순을 처음부터 두어 끝 노드를 돌려준다 */
function line(tree: HistoryTree, moves: number[]) {
  tree.toStart();
  for (const m of moves) tree.play(m);
  return tree.cursor;
}

test('옆 분기 이동은 다시하기 대상도 그 분기로 바꾼다', () => {
  const tree = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  line(tree, [3, 2]);
  line(tree, [3, 1]);
  tree.undo();
  tree.play(2);
  assert.equal(tree.sibling(-1), false);
  assert.equal(tree.sibling(1), true);
  assert.equal(tree.cursor.move, 1);
  assert.equal(tree.sibling(1), false);
  tree.undo();
  tree.redo();
  assert.equal(tree.cursor.move, 1);
  tree.toStart();
  assert.equal(tree.sibling(1), false);
});

test('주 수순으로 올리면 분기의 첫 수가 형제 중 첫째가 된다', () => {
  const tree = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  line(tree, [3, 2, 1]);
  const deep = line(tree, [3, 1, 2]);
  const branch = deep.parent!;
  assert.equal(tree.variationStart(deep), branch);
  assert.equal(tree.promote(deep), true);
  assert.deepEqual(tree.root.children[0].children.map((c) => c.move), [1, 2]);
  assert.equal(tree.variationStart(deep), null);
  assert.equal(tree.promote(deep), false);
});

test('가지 삭제는 그 뒤 수순을 지우고 커서가 안에 있으면 부모로 옮긴다', () => {
  const tree = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  line(tree, [3, 2, 1]);
  line(tree, [3, 1, 2]);
  const target = tree.root.children[0].children[1];
  tree.remove(target);
  assert.equal(tree.cursor, tree.root.children[0]);
  assert.deepEqual(tree.cursor.children.map((c) => c.move), [2]);
  assert.equal(tree.cursor.lastChild?.move, 2);

  // 커서가 다른 가지에 있으면 그대로 둔다
  const keep = line(tree, [3, 2, 1]);
  line(tree, [2]);
  tree.goTo(keep);
  tree.remove(tree.root.children[1]);
  assert.equal(tree.cursor, keep);
  assert.equal(tree.root.lastChild, tree.root.children[0]);
  tree.remove(tree.root); // 시작 국면은 지우지 않는다
  assert.equal(tree.root.children.length, 1);
});

test('판을 끝낸 수에는 #를 붙인다 (마지막 수를 둔 쪽이 지는 규칙도 같다)', () => {
  for (const misere of [false, true]) {
    const tree = new HistoryTree(takeaway, takeaway.init({ n: 4, maxTake: 3, misere }));
    const mid = line(tree, [1]);
    const end = line(tree, [1, 3]);
    assert.equal(nodeLabel(takeaway, tree, mid), '1개');
    assert.equal(nodeLabel(takeaway, tree, end), '3개#');
    assert.equal(moveName(takeaway, tree, end), '1… 3개#');
  }
  assert.equal(endMark({ draw: true }), '=');
  assert.equal(endMark(null), '');
});
