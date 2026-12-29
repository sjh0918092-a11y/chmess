import test from 'node:test';
import assert from 'node:assert/strict';
import { flipAngle, outline } from '../src/ui/flip';
import { shaftAngle } from '../src/ui/machine/drive';
import { TAB_MS, tabEase, plateEase } from '../src/ui/machine/shapes';
import { faceAt, paintFlip, shadeFlipPixel, type FlipTexture } from '../src/ui/flipRaster';
import { DISTANCE } from '../src/ui/flipGeometry';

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

test('회전 재질 — 정면에서는 원래 색과 점 배열을 픽셀까지 그대로 보존한다', () => {
  const palette = [0xff0f1510, 0xff3f594e, 0xff627d76, 0xffbdd8d2], width = 8, height = 8;
  const pixels = Uint32Array.from({ length: width * height }, (_, i) => palette[(i + Math.floor(i / width)) % palette.length]);
  const face: FlipTexture = { width, height, pixels }, edge: FlipTexture = { width: 1, height: 1, pixels: new Uint32Array(1) };
  let drawn = new Uint32Array();
  const canvas = { width: 0, height: 0, style: {}, getContext: () => ({
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (image: ImageData) => { drawn = new Uint32Array(image.data.buffer); },
  }) } as unknown as HTMLCanvasElement;
  const area = { left: 20, top: 40, right: 36, bottom: 56 }, grid = { dot: 2, left: 0, top: 0 }, dark = [16, 21, 15];
  paintFlip(canvas, face, edge, area, 2, grid, 0, dark);
  assert.deepEqual(drawn, pixels);
  paintFlip(canvas, face, edge, area, 2, grid, .25, dark);
  const allowed = new Set([0, ...palette]);
  assert.ok(drawn.every(pixel => allowed.has(pixel)), '기울어져도 원본 색이나 원래 먹색만 쓰고 다른 밝은 색을 만들지 않는다');
});

test('회전 그림자 — 밝은 점의 RGB와 투명도를 유지하고 어두운 점에만 먹색을 쓴다', () => {
  const pixel = 0x80768a7d, dark = 0xff0f1510;
  assert.equal(shadeFlipPixel(pixel, .25, .8, dark), pixel);
  assert.equal(shadeFlipPixel(pixel, .9, .8, dark), 0x800f1510);
});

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
