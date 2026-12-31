import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paintDrum } from '../src/ui/side/drum';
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
