import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paintDrum } from '../src/ui/side/drum';
import { NOTCH_MS, notchAt } from '../src/ui/side/counter';
import { sideGear } from '../src/ui/sideGear';
import { tabEase } from '../src/ui/machine/shapes';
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

test('상점의 드럼은 탭을 옮길 때의 톱니와 같은 곡선으로, 초당 30장면으로 넘어간다', () => {
  assert.equal(notchAt(-400), 0); assert.equal(notchAt(NOTCH_MS), 1); assert.equal(notchAt(NOTCH_MS + 999), 1);
  for (let f = 0; f < NOTCH_MS * .03; f++) { assert.equal(notchAt((f + .02) / .03), notchAt((f + .98) / .03)); assert.ok(Math.abs(notchAt((f + .5) / .03) - tabEase(f / .03)) < 1e-9); }
});

test('드럼 옆의 톱니는 한 칸을 돌면 처음과 똑같다', () => {
  const at = (step: number) => sideGear(9, 67, 21, step * 2 * Math.PI / 3, 7, 420), still = at(0);
  assert.ok(still.some((v) => v > .5) && still.some((v) => v < .2));
  assert.ok(at(1).every((v, i) => Math.abs(v - still[i]) < .02)); assert.ok(at(.5).some((v, i) => Math.abs(v - still[i]) > .2));
});
