import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { HistoryTree } from '../src/core/historyTree';
import { takeaway } from '../src/families/takeaway';
import { MAX_RECORDS, records } from '../src/store/records';

let store = new Map<string, string>();
let failWrites = false;
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { if (failWrites) throw new Error('QuotaExceededError'); store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
};
beforeEach(() => { store = new Map(); failWrites = false; });

const rec = (moves: number[]) => {
  const t = new HistoryTree(takeaway, takeaway.init({ n: 12, maxTake: 3 }));
  t.importLine(moves);
  return t.toRecord({ n: 12, maxTake: 3 });
};

test('레벨마다 따로 저장하고, 덮어쓰고, 지운다', () => {
  const a = records.save('take-12', '  첫 기보 ', rec([3]), 1);
  assert.ok(a.ok);
  assert.equal(a.entry.name, '첫 기보');
  records.save('take-12-misere', '다른 레벨', rec([1]), 1);
  assert.equal(records.list('take-12').length, 1);

  const o = records.overwrite('take-12', a.entry.id, rec([3, 2]), 2);
  assert.ok(o.ok);
  assert.equal(o.entry.name, '첫 기보');
  assert.equal(records.get('take-12', a.entry.id)!.moves, 2);
  assert.equal(records.list('take-12').length, 1);

  assert.equal(records.remove('take-12', a.entry.id), true);
  assert.deepEqual(records.list('take-12'), []);
  assert.equal(records.list('take-12-misere').length, 1);
  assert.equal(records.remove('take-12', 'none'), false);
});

test('빈 이름은 기본 이름으로, 긴 이름은 잘라서 저장한다', () => {
  const r = records.save('take-12', '   ', rec([3]), 1, '돌 줍기 12.10');
  assert.ok(r.ok);
  assert.equal(r.entry.name, '돌 줍기 12.10');
  const long = records.save('take-12', 'ㄱ'.repeat(50), rec([3]), 1);
  assert.ok(long.ok);
  assert.equal(long.entry.name.length, 30);
});

test('저장 칸이 차면 새로 저장하지 않지만 덮어쓰기는 된다', () => {
  let first = '';
  for (let i = 0; i < MAX_RECORDS; i++) {
    const r = records.save('take-12', `기보 ${i}`, rec([3]), 1);
    assert.ok(r.ok);
    if (i === 0) first = r.entry.id;
  }
  assert.deepEqual(records.save('take-12', '하나 더', rec([3]), 1), { ok: false, reason: 'full' });
  assert.ok(records.overwrite('take-12', first, rec([2]), 1).ok);
});

test('저장소에 쓰지 못하면 실패를 알리고 기존 기록은 그대로다', () => {
  assert.ok(records.save('take-12', '있던 것', rec([3]), 1).ok);
  failWrites = true;
  assert.deepEqual(records.save('take-12', '새것', rec([3]), 1), { ok: false, reason: 'storage' });
  failWrites = false;
  assert.deepEqual(records.list('take-12').map((r) => r.name), ['있던 것']);
});

test('저장한 기보를 불러오면 같은 트리가 된다', () => {
  const r = records.save('take-12', '왕복', rec([3, 2, 1]), 3);
  assert.ok(r.ok);
  const back = HistoryTree.fromRecord(takeaway, takeaway.init({ n: 12, maxTake: 3 }), records.get('take-12', r.entry.id)!.record)!;
  assert.equal(back.dropped, 0);
  assert.deepEqual(back.tree.path().slice(1).map((n) => n.move), [3, 2, 1]);
});
