import test from 'node:test';
import assert from 'node:assert/strict';
import { flipAngle, outline } from '../src/ui/flip';
import { shaftAngle } from '../src/ui/machine/drive';
import { TAB_MS, tabEase } from '../src/ui/machine/shapes';
import { bulgeMesh, edgeMesh, faceMesh, flipFaceLight, flipShade } from '../src/ui/flipRaster';

test('판 회전 — 살짝 뒤로 당겼다가 목표를 조금 지나친 뒤 제자리에 걸린다', () => {
  const seen = Array.from({ length: Math.floor(TAB_MS) + 1 }, (_, t) => tabEase(t)), low = Math.min(...seen), high = Math.max(...seen);
  assert.equal(tabEase(0), 0); assert.equal(tabEase(TAB_MS), 1);
  assert.ok(low < -.02 && low > -.05 && high > 1.01 && high < 1.03);
  assert.ok(seen.indexOf(low) < TAB_MS * .2 && seen.indexOf(high) > TAB_MS * .8);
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
  for (const tab of [-.03, .1, .3, .49, .51, .7, .95, 1.018]) {
    const face = corners(faceMesh(tab, 700, 720, 34)), edge = corners(edgeMesh(tab, 700, 720, 34)), all = [...face, ...edge], edges = outline(flipAngle(tab), 700, 720, 34);
    for (const k of [0, 1]) for (const pick of [Math.min, Math.max]) assert.ok(Math.abs(pick(...all.map((p) => p[k])) - pick(...edges.map((p) => p[k]))) < .01, `${tab}`);
    // 면의 위나 아래 끝이 옆면과 맞닿는다
    const end = flipAngle(tab) > 0 ? face.at(-1)! : face[0];
    assert.ok(edge.some((p) => Math.abs(p[1] - end[1]) < .01 && Math.abs(p[0] - end[0]) < .01), `${tab}`);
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
  for (let t = 0; t < TAB_MS / 2 - 17; t += 16) for (const y of [0, .5, 1]) assert.ok(Math.abs(flipFaceLight(flipAngle(tabEase(t)), y) - flipFaceLight(flipAngle(tabEase(t + 16)), y)) < .08);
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

test('튀어나온 원통: 판이 자리를 잡는 동안 부풀거나 꺼지지 않고, 멎으면 면과 똑같이 겹친다', () => {
  const at = { x0: .05, x1: .95, y0: .27, y1: .6 }, rows = (tab: number) => { const m = bulgeMesh(tab, 700, 720, 34, at), out = []; for (let i = 0; i < m.length; i += 12) out.push({ left: m[i], y: m[i + 1], near: m[i + 2], t: m[i + 4], light: m[i + 5] }); return out; };
  for (const r of rows(1)) { assert.ok(Math.abs(r.near - 1) < 1e-6 && Math.abs(r.y - (r.t - .5) * 720) < 1e-3 && Math.abs(r.light - 1) < 1e-6); }
  // 원통의 꼭대기가 판에서 떠 보이는 거리는 기운 각의 사인만큼만 준다
  const lift = (tab: number) => { const a = flipAngle(tab) * Math.PI / 180, r = rows(tab).reduce((p, q) => (Math.abs(q.t - .435) < Math.abs(p.t - .435) ? q : p)); return ((r.t - .5) * 720 * Math.cos(a) - 17 * Math.sin(a) - r.y / r.near) / Math.sin(a); };
  const lifts = [.8, .9, .95, .98, .995].map(lift);
  assert.ok(Math.max(...lifts) - Math.min(...lifts) < .01, lifts.join());
});
