import test from 'node:test';
import assert from 'node:assert/strict';
import { flipAngle, outline } from '../src/ui/flip';
import { shaftAngle } from '../src/ui/machine/drive';
import { TAB_MS, tabEase, plateEase } from '../src/ui/machine/shapes';
import { edgeMesh, faceMesh, flipFaceLight, flipShade } from '../src/ui/flipRaster';

test('판 회전 — 왕복 모두 목표를 넘거나 되돌아가지 않고 출발점과 도착점에서 부드럽게 멎는다', () => {
  assert.equal(plateEase(-100), 0); assert.equal(plateEase(0), 0);
  assert.equal(plateEase(TAB_MS), 1); assert.equal(plateEase(TAB_MS + 100), 1);
  let previous = 0;
  for (let t = 0; t <= TAB_MS; t++) {
    const value = plateEase(t);
    assert.ok(value >= previous && value >= 0 && value <= 1, `${t}ms`);
    assert.ok(1 - value <= 1 - previous, '돌아올 때도 한 방향으로만 간다');
    previous = value;
  }
  assert.ok(plateEase(1) < 1e-6 && 1 - plateEase(TAB_MS - 1) < 1e-6);
  assert.ok(tabEase(100) < 0 && tabEase(1050) > 1, '배경 톱니의 기존 당김과 오버슈트는 유지한다');
});

/** [x, y, 배율, 그림의 가로, 세로, 빛]의 나열 */
const corners = (mesh: Float32Array) => Array.from({ length: mesh.length / 6 }, (_, i) => [...mesh.subarray(i * 6, i * 6 + 6)]);

test('회전하는 면 — 정면에서는 원래 자리, 원래 크기, 원래 밝기다', () => {
  for (const tab of [0, 1]) for (const [x, y, near, u, v, light] of corners(faceMesh(tab, 700, 720, 34))) {
    assert.ok(Math.abs(near - 1) < 1e-6 && Math.abs(light - 1) < 1e-6);
    assert.ok(Math.abs(x - (u - .5) * 700) < 1e-3 && Math.abs(y - (v - .5) * 720) < 1e-3);
  }
});

test('회전하는 면과 옆면 — 철판이 가리는 윤곽 안을 빈틈없이 채운다', () => {
  for (const tab of [.1, .3, .49, .51, .7, .95]) {
    const face = corners(faceMesh(tab, 700, 720, 34)), edge = corners(edgeMesh(tab, 700, 720, 34)), all = [...face, ...edge], edges = outline(flipAngle(tab), 700, 720, 34);
    for (const k of [0, 1]) for (const pick of [Math.min, Math.max]) assert.ok(Math.abs(pick(...all.map((p) => p[k])) - pick(...edges.map((p) => p[k]))) < .01, `${tab}`);
    // 면의 위나 아래 끝이 옆면과 맞닿는다
    const end = tab < .5 ? face.at(-1)! : face[0];
    assert.ok(edge.some((p) => Math.abs(p[1] - end[1]) < .01 && Math.abs(p[0] - (tab < .5 ? end[0] : end[0])) < .01), `${tab}`);
  }
});

test('회전 그늘 — 기우는 동안 점마다 갑자기 켜지거나 꺼지지 않고, 살짝 기울 때는 점무늬가 보이지 않는다', () => {
  const cuts = Array.from({ length: 16 }, (_, i) => (i + .5) / 16);
  for (const cut of cuts) {
    assert.equal(flipShade(1, cut), 1);
    for (let light = 1; light > .01; light -= .01) assert.ok(Math.abs(flipShade(light, cut) - flipShade(light - .01, cut)) < .04, `${light} ${cut}`);
  }
  const spread = (light: number) => { const all = cuts.map((cut) => flipShade(light, cut)); return Math.max(...all) - Math.min(...all); };
  assert.ok(spread(.95) < .04 && spread(.5) > .3);
  // 한 장면(1/60초) 사이에 면의 밝기가 튀지 않는다
  for (let t = 0; t < TAB_MS / 2 - 17; t += 16) for (const y of [0, .5, 1]) assert.ok(Math.abs(flipFaceLight(flipAngle(plateEase(t)), y) - flipFaceLight(flipAngle(plateEase(t + 16)), y)) < .08);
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
