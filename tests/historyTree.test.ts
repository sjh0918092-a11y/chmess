import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HistoryTree } from '../src/core/historyTree';
import { takeaway } from '../src/families/takeaway';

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
