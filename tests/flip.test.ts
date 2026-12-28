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

test('철판이 가리는 폭은 정면에서 철판의 높이이고, 옆으로 서면 두께만큼으로 좁아진다', () => {
  for (const side of [0, 1] as const) {
    const [top, bottom] = outline(0, 700, 34, side);
    assert.ok(Math.abs(top + 350) < 1e-9 && Math.abs(bottom - 350) < 1e-9);
    const [a, b] = outline(90, 700, 34, side);
    assert.ok(b - a > 34 && b - a < 60, `${b - a}`);
  }
  // 방향이 반대면 위아래가 뒤집힌다
  const [a, b] = outline(40, 700, 34, 1), [c, d] = outline(40, 700, 34, 0);
  assert.ok(Math.abs(a + d) < 1e-9 && Math.abs(b + c) < 1e-9);
});
