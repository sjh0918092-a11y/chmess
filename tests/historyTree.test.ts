import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMMENT_MAX, HistoryTree } from '../src/core/historyTree';
import { takeaway } from '../src/families/takeaway';
import { endMark, moveName, nodeLabel, resultText } from '../src/ui/historyTreeView';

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

test('수를 클릭해 옮기면 처음부터 그 수까지의 길을 다시하기 대상으로 기억한다', () => {
  const tree = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  line(tree, [3, 2, 1]);
  tree.toStart();
  line(tree, [2, 1, 3]);
  const [a, b] = tree.root.children;
  const deep = a.children[0].children[0];
  tree.goTo(deep);
  tree.toStart();
  tree.redo(); tree.redo(); tree.redo();
  assert.equal(tree.cursor, deep);
  // 화살표 이동만으로는 기억이 바뀌지 않는다
  tree.toStart();
  tree.redo();
  assert.equal(tree.cursor, a);
  assert.notEqual(tree.cursor, b);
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
    assert.equal(nodeLabel(takeaway, tree, mid), '1');
    assert.equal(nodeLabel(takeaway, tree, end), '3#');
    assert.equal(moveName(takeaway, tree, end), '1… 3#');
  }
  assert.equal(endMark({ draw: true }), '=');
  assert.equal(endMark(null), '');
});

test('승부가 나면 이긴 쪽에 따라 1-0(선공) 또는 0-1(후공)을 적는다', () => {
  const result = (misere: boolean, moves: number[]) => {
    const tree = new HistoryTree(takeaway, takeaway.init({ n: 4, maxTake: 3, misere }));
    return resultText(tree.outcome(line(tree, moves)));
  };
  assert.equal(result(false, [1, 2, 1]), '1-0');
  assert.equal(result(false, [1, 3]), '0-1');
  // 마지막 수를 둔 쪽이 지는 규칙에서는 뒤집힌다
  assert.equal(result(true, [1, 2, 1]), '0-1');
  assert.equal(result(true, [1, 3]), '1-0');
  assert.equal(result(false, [1, 2]), '');
  assert.equal(resultText({ draw: true }), '');
});

test('기보로 바꿨다가 되살리면 분기 순서, 다시하기 대상, 커서가 그대로다', () => {
  const start = takeaway.init({ n: 12, maxTake: 3 });
  const tree = new HistoryTree(takeaway, start);
  line(tree, [3, 2, 1]);
  line(tree, [3, 1, 2]);
  line(tree, [2, 2]); // 시작 국면과 3 다음의 다시하기 대상이 둘째 자식이 된다
  tree.undo(); // 시작 → 2 를 보는 중. 3 다음의 다시하기 대상(1)은 지금 길 밖에 있다
  assert.equal(tree.root.lastChild, tree.root.children[1]);
  assert.equal(tree.root.children[0].lastChild, tree.root.children[0].children[1]);
  const rec = JSON.parse(JSON.stringify(tree.toRecord({ n: 12, maxTake: 3 })));
  const back = HistoryTree.fromRecord(takeaway, start, rec)!;
  assert.equal(back.dropped, 0);
  const shape = (t: HistoryTree) => {
    const out: string[] = [];
    const walk = (n: typeof t.root, d: string) => {
      out.push(`${d}${String(n.move)}${n.parent?.lastChild === n ? '*' : ''}${n === t.cursor ? '@' : ''}`);
      n.children.forEach((c) => walk(c, d + ' '));
    };
    walk(t.root, '');
    return out.join('\n');
  };
  assert.equal(shape(back.tree), shape(tree));
  assert.equal(back.tree.size(), tree.size());
  assert.deepEqual(back.tree.cursor.state, tree.cursor.state);
});

test('규칙에 맞지 않는 수는 그 뒤 가지와 함께 버린다', () => {
  const start = takeaway.init({ n: 12, maxTake: 3 });
  const tree = new HistoryTree(takeaway, start);
  line(tree, [3, 2]);
  line(tree, [3, 3, 3, 3]);
  const rec = tree.toRecord(null);
  // 한 번에 3개까지 → 2개까지로 규칙이 바뀌었다고 치자
  const back = HistoryTree.fromRecord(takeaway, takeaway.init({ n: 12, maxTake: 2 }), rec)!;
  assert.equal(back.dropped, 5);
  assert.equal(back.tree.size(), 0);
  assert.equal(back.tree.cursor, back.tree.root);

  // 끝난 판 뒤에 붙은 수도 버린다
  const bad = tree.toRecord(null);
  bad.nodes.push([bad.nodes.length, 1]);
  assert.equal(HistoryTree.fromRecord(takeaway, start, bad)!.dropped, 1);
});

test('다른 계열이나 형식이 틀린 기보는 불러오지 않는다', () => {
  const start = takeaway.init({ n: 12, maxTake: 3 });
  const rec = new HistoryTree(takeaway, start).toRecord(null);
  assert.equal(HistoryTree.fromRecord({ ...takeaway, id: 'other' }, start, rec), null);
  assert.equal(HistoryTree.fromRecord(takeaway, start, { ...rec, v: 2 }), null);
  assert.equal(HistoryTree.fromRecord(takeaway, start, null), null);
  assert.equal(HistoryTree.fromRecord(takeaway, start, { ...rec, nodes: [[0], 'x', [9, 1]] })!.dropped, 3);
});

test('대국 수순을 가져오면 같은 수순은 합치고 다른 수는 분기가 된다', () => {
  const tree = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  line(tree, [3, 2, 1]);
  tree.importLine([3, 2, 3]);
  assert.equal(tree.root.children.length, 1);
  assert.deepEqual(tree.root.children[0].children[0].children.map((c) => c.move), [1, 3]);
  assert.equal(tree.cursor.move, 3);
  assert.equal(tree.size(), 4);
});

test('주석은 앞뒤 공백을 빼고 달며, 비우면 지우고, 길면 자른다', () => {
  const tree = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  const n = line(tree, [3]);
  tree.setComment(n, '  좋은 수\n');
  assert.equal(n.comment, '좋은 수');
  tree.setComment(n, '   ');
  assert.equal('comment' in n, false);
  tree.setComment(n, 'ㄱ'.repeat(COMMENT_MAX + 20));
  assert.equal(n.comment!.length, COMMENT_MAX);
});

test('주석은 기보에 담겨 저장되고 되살아난다 (주석 없는 예전 기보도 그대로 읽는다)', () => {
  const start = takeaway.init({ n: 12, maxTake: 3 });
  const tree = new HistoryTree(takeaway, start);
  line(tree, [3, 2]);
  const alt = line(tree, [3, 1]);
  tree.setComment(alt, '여기서는 1개가 낫다');
  tree.setComment(tree.root.children[0], '첫 수\n둘째 줄');
  const rec = JSON.parse(JSON.stringify(tree.toRecord(null)));
  const back = HistoryTree.fromRecord(takeaway, start, rec)!.tree;
  assert.equal(back.root.children[0].comment, '첫 수\n둘째 줄');
  assert.equal(back.root.children[0].children[1].comment, '여기서는 1개가 낫다');
  assert.equal(back.root.children[0].children[0].comment, undefined);
  assert.equal(back.root.children[0].lastChild, back.root.children[0].children[1]);

  // 예전 형식 [부모, 수] / [부모, 수, 1]
  const old = { v: 1, family: 'takeaway', params: null, nodes: [[0, 3], [1, 2], [1, 1, 1]], cursor: 3 };
  const o = HistoryTree.fromRecord(takeaway, start, old)!;
  assert.equal(o.dropped, 0);
  assert.equal(o.tree.cursor.move, 1);
  assert.equal(o.tree.root.children[0].lastChild!.move, 1);
});
