import test from 'node:test';
import assert from 'node:assert/strict';
import { flipAngle, outline } from '../src/ui/flip';
import { shaftAngle } from '../src/ui/machine/drive';
import { TAB_MS, tabEase } from '../src/ui/machine/shapes';
import { faceAt } from '../src/ui/flipRaster';
import { DISTANCE } from '../src/ui/flipGeometry';

test('회전 점무늬 — 화면에서 거꾸로 찾은 자리가 원래 면의 자리와 일치한다', () => {
  const high = 728, thick = 34, away = high * DISTANCE;
  for (const angle of [-89, -60, -30, 0, 30, 60, 89]) for (const y of [-high / 2, -120, 0, 120, high / 2]) {
    const a = angle * Math.PI / 180, scale = away / (away + thick / 2 - y * Math.sin(a) - thick / 2 * Math.cos(a));
    const projected = (y * Math.cos(a) - thick / 2 * Math.sin(a)) * scale, restored = faceAt(projected, angle, high, thick);
    assert.ok(Math.abs(restored.y - y) < 1e-8);
    assert.ok(Math.abs(restored.scale - scale) < 1e-8);
  }
});

test('철판은 정면에서 시작해 옆으로 선 순간 면이 바뀌고 다시 정면으로 걸린다', () => {
  assert.equal(flipAngle(0), 0);
  assert.ok(Math.abs(flipAngle(.4999) - 90) < 1);
  assert.equal(flipAngle(.5), -90);
  assert.equal(flipAngle(1), 0);
  for (let t = 0; t <= TAB_MS; t++) assert.ok(Math.abs(flipAngle(tabEase(t))) <= 90.5, `${t}ms`);
});

test('철판은 양옆 톱니에 물린 굴대와 늘 같은 각도로 돈다', () => {
  for (let tab = -.03; tab < 1.03; tab += .01) {
    const off = (flipAngle(tab) - shaftAngle(tab) * 180 / Math.PI) / 180;
    assert.ok(Math.abs(off - Math.round(off)) < 1e-9);
  }
});

test('철판이 가리는 모양은 정면에서 네모이고, 기울면 가까운 쪽이 넓은 사다리꼴이 된다', () => {
  const span = (points: readonly (readonly number[])[], k: number) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
  for (const way of [1, -1]) {
    const flat = outline(0, 700, 720, 34);
    assert.equal(flat.length, 4);
    for (const [x, y] of flat) assert.ok(Math.abs(Math.abs(x) - 350) < 1e-9 && Math.abs(Math.abs(y) - 360) < 1e-9);
    const edge = outline(90 * way, 700, 720, 34);
    assert.ok(span(edge, 1) > 34 && span(edge, 1) < 60, '옆으로 서면 두께만큼만 가린다');
    for (let angle = -90; angle <= 90; angle += 3) assert.ok(outline(angle, 700, 720, 34).length <= 8);
    const tilted = outline(50 * way, 700, 720, 34), high = tilted.filter((p) => p[1] < 0), low = tilted.filter((p) => p[1] > 0);
    assert.ok(way > 0 ? span(low, 0) > span(high, 0) + 50 : span(high, 0) > span(low, 0) + 50);
  }
});
