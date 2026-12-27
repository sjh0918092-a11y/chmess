import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { FRONT, OPEN_MS, TICK, TURN_MS, between, gazeAt, inSlit, lidsAt, paintEye, turnAt } from '../src/ui/eyeball';

/** 동공(15도)은 검고, 흰자는 희고, 85도 뒤는 어두운 눈알 표면 */
const SIZE = 256, EDGE = 140;
const map = { width: SIZE, height: SIZE, value: new Float32Array(SIZE * SIZE), alpha: new Float32Array() };
for (let i = 0; i < SIZE * SIZE; i++) {
  const angle = Math.hypot(i % SIZE + .5 - SIZE / 2, Math.floor(i / SIZE) + .5 - SIZE / 2) / (SIZE / 2) * EDGE;
  map.value[i] = angle < 15 ? 0 : angle < 85 ? .93 : .3;
}
const paint = (dx: number, dy: number, roll = 0) => { const out = new Float32Array(48 * 48); paintEye(out, 48, map, gazeAt(dx, dy), roll); return out; };
const darkest = (out: Float32Array, limit: number) => {
  let x = 0, y = 0, n = 0;
  out.forEach((v, i) => { if (v >= 0 && v < limit) { x += i % 48 - 23.5; y += Math.floor(i / 48) - 23.5; n++; } });
  return { x: x / n, y: y / n, n };
};

test('눈알 — 동공이 보는 쪽으로 간다(어느 각도든)', () => {
  for (let a = 0; a < 360; a += 17) {
    const dx = Math.cos(a * Math.PI / 180) * 3, dy = Math.sin(a * Math.PI / 180) * 3;
    const pupil = darkest(paint(dx, dy, a), .08), off = Math.abs(Math.atan2(pupil.y, pupil.x) - Math.atan2(dy, dx));
    ok(pupil.n > 20 && Math.min(off, 2 * Math.PI - off) < .12, `${a}도: ${pupil.x}, ${pupil.y}`);
  }
});

test('눈알 — 정면을 볼 때는 뒷면이 거의 안 보이고, 돌면 반대쪽에 드러난다', () => {
  const side = (out: Float32Array, from: number, to: number) => { let n = 0; for (let i = 0; i < out.length; i++) if (i % 48 >= from && i % 48 < to && out[i] >= .08 && out[i] < .26) n++; return n; };
  const front = paint(0, 0), right = paint(4, 0);
  ok(side(right, 0, 10) > side(front, 0, 10) + 60);
  ok(side(right, 38, 48) < 10);
});

test('눈알 — 시선과 눈꺼풀', () => {
  equal(gazeAt(0, 0), FRONT);
  ok(Math.hypot(gazeAt(5, 0).x, 0) > Math.hypot(gazeAt(1, 0).x, 0));
  const half = between(gazeAt(1, 0), gazeAt(-1, 0), .5); ok(Math.abs(half.x) < 1e-9);
  ok(inSlit(0, 0, 0) && !inSlit(0, .1, 0) && inSlit(0, .4, .5) && !inSlit(.9, .4, .5) && inSlit(.9, .9, 1));
});

test('눈알 — 끊어지는 장면으로 뜨고 돌아본다', () => {
  const run = (f: (ms: number) => number, end: number) => Array.from({ length: end + 1 }, (_, ms) => f(ms));
  for (const [f, end] of [[lidsAt, OPEN_MS], [turnAt, TURN_MS]] as const) {
    const values = run(f, end);
    ok(values.every((v, ms) => !ms || v >= values[ms - 1]) && values[end] === 1 && values[end - 1] < 1);
    equal(new Set(values.slice(0, TICK)).size, 1); // 한 장면 동안은 멈춰 있다
    ok(new Set(values).size <= 6);
  }
  equal(turnAt(-1000), 0); equal(lidsAt(Infinity), 1); equal(turnAt(Infinity), 1);
});
