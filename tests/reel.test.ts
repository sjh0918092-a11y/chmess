import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paintDrum } from '../src/ui/side/drum';
import { NOTCH_FRAME, NOTCH_MS, notchAt } from '../src/ui/side/counter';
import { INK } from '../src/ui/side/paint';

/** 높이 76점인 창을 20점짜리 띠가 지나갈 때, 창 안에 다 들어온 띠의 높이들 */
function heights(rigid: boolean): Set<number> {
  const high = 76, bar = Uint8Array.from({ length: high }, (_, v) => (v >= 28 && v < 48 ? 1 : 0)), blank = new Uint8Array(high), seen = new Set<number>();
  for (let step = -40; step <= 40; step++) {
    const rows: number[] = [];
    paintDrum({ set: (_x, y, kind) => { if (kind === INK) rows.push(y); } }, { x0: 0, y0: 0, x1: 1, y1: high }, step / 100, (n) => (n ? blank : bar), rigid);
    if (rows.length && rows[0] > 0 && rows.at(-1)! < high - 1) seen.add(rows.length);
  }
  return seen;
}

test('상점의 드럼: 그림이 도는 동안 늘거나 줄지 않는다', () => {
  assert.deepEqual([...heights(true)], [20]);
  assert.ok(heights(false).size > 1, '숫자창은 끝에서 곡면으로 눌린다');
});

test('상점의 드럼: 차례 전에는 가만히 있고, 천천히 밀리다가 덜컥 넘어가 한 칸에 멎는다', () => {
  assert.equal(notchAt(-400), 0); assert.equal(notchAt(NOTCH_MS), 1); assert.equal(notchAt(NOTCH_MS + 999), 1);
  assert.equal(notchAt(NOTCH_FRAME), notchAt(NOTCH_FRAME * 2 - 1)); // 한 장면 동안은 움직이지 않는다
  assert.ok(notchAt(NOTCH_MS * .6) < .4); assert.ok(notchAt(NOTCH_FRAME * 9) > 1);
});
