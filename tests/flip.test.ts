import test from 'node:test';
import assert from 'node:assert/strict';
import { EDGE_MS, flipAngle, outline } from '../src/ui/flip';
import { TAB_MS } from '../src/ui/machine/shapes';

test('철판은 정면에서 시작해 옆으로 선 순간 면이 바뀌고 다시 정면으로 걸린다', () => {
  assert.equal(flipAngle(0), 0);
  assert.ok(Math.abs(flipAngle(EDGE_MS - .01) - 90) < 1);
  assert.ok(Math.abs(flipAngle(EDGE_MS) + 90) < 1);
  assert.ok(Math.abs(flipAngle(TAB_MS)) < 1e-9);
  for (let t = 0; t <= TAB_MS; t++) assert.ok(Math.abs(flipAngle(t)) <= 90.5, `${t}ms`);
});

test('철판이 가리는 모양은 정면에서 네모이고, 기울면 가까운 쪽이 넓은 사다리꼴이 된다', () => {
  const span = (points: readonly (readonly number[])[], k: number) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
  for (const side of [0, 1] as const) {
    const flat = outline(0, 700, 720, 34, side);
    assert.equal(flat.length, 4);
    for (const [x, y] of flat) assert.ok(Math.abs(Math.abs(x) - 350) < 1e-9 && Math.abs(Math.abs(y) - 360) < 1e-9);
    const edge = outline(90, 700, 720, 34, side);
    assert.ok(span(edge, 1) > 34 && span(edge, 1) < 60, '옆으로 서면 두께만큼만 가린다');
    for (let angle = -90; angle <= 90; angle += 3) assert.ok(outline(angle, 700, 720, 34, side).length <= 8);
    const tilted = outline(50, 700, 720, 34, side), high = tilted.filter((p) => p[1] < 0), low = tilted.filter((p) => p[1] > 0);
    assert.ok(side ? span(low, 0) > span(high, 0) + 50 : span(high, 0) > span(low, 0) + 50);
  }
});
