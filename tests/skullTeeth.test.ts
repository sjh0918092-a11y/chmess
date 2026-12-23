import assert from 'node:assert/strict';
import test from 'node:test';
import { remainingTeeth, toothSlots } from '../src/ui/skullTeeth';
import { SKULL_PARTS } from '../src/ui/skullPartsLayout';
import { twopiles, type TwoPilesState } from '../src/families/twopiles';
import { HistoryTree } from '../src/core/historyTree';

test('두 턱의 모든 개수를 겹치지 않는 실제 치아 조각으로 표시한다', () => {
  for (let pile = 0; pile < 2; pile++) for (let capacity = 0; capacity <= 14; capacity++) {
    const names = toothSlots(pile, capacity);
    assert.equal(new Set(names).size, capacity);
    assert.ok(names.every(name => SKULL_PARTS.includes(name)));
    for (let count = 0; count <= capacity; count++) {
      assert.equal(remainingTeeth(pile, capacity, count).length, count);
    }
  }
  assert.throws(() => toothSlots(0, 15), RangeError);
});

test('기존 두 무더기 기보를 불러와도 뽑힌 이빨과 턱 이름을 복원한다', () => {
  const params = { piles: [3, 5] };
  const tree = new HistoryTree(twopiles, twopiles.init(params));
  const before = remainingTeeth(1, 5, 5);
  tree.play({ pile: 1, take: 2 });
  const record = tree.toRecord(params);
  const restored = HistoryTree.fromRecord(twopiles, twopiles.init(params), record);
  assert.ok(restored);
  assert.equal(restored.dropped, 0);
  assert.deepEqual(remainingTeeth(1, 5, 3), before.slice(2));
  tree.undo();
  const restoredState = tree.cursor.state as TwoPilesState;
  assert.deepEqual(remainingTeeth(1, 5, restoredState.piles[1]), before);
  assert.equal(twopiles.label(restoredState, { pile: 1, take: 2 }), '아래턱 2개');
  assert.equal(twopiles.label(twopiles.init({ piles: [1, 2, 3] }), { pile: 1, take: 2 }), '가운데 2개');
});
