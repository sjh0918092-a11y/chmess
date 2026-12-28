import test from 'node:test';
import assert from 'node:assert/strict';
import { EDGE_MS, flipAngle } from '../src/ui/flip';
import { TAB_MS } from '../src/ui/machine/shapes';

test('철판은 정면에서 시작해 옆으로 선 순간 면이 바뀌고 다시 정면으로 걸린다', () => {
  assert.equal(flipAngle(0), 0);
  assert.ok(Math.abs(flipAngle(EDGE_MS - .01) - 90) < 1);
  assert.ok(Math.abs(flipAngle(EDGE_MS) + 90) < 1);
  assert.ok(Math.abs(flipAngle(TAB_MS)) < 1e-9);
  for (let t = 0; t <= TAB_MS; t++) assert.ok(Math.abs(flipAngle(t)) <= 90.5, `${t}ms`);
});
