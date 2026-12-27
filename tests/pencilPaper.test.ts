import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { OUTSIDE, layPaper, numberSpots, tremble, visible } from '../src/ui/pencilPaper';

test('연필 — 선이 떨려도 가까운 두 자리는 함께 밀려 닿아 보이지 않는다', () => {
  for (let i = 0; i < 2000; i++) {
    const x = (i * 37.7) % 480, y = (i * 91.3) % 480, a = tremble(x, y), b = tremble(x + 1, y + 1);
    ok(Math.abs(a[0]) <= .9 && Math.abs(a[1]) <= .9);
    ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < .25);
    deepEqual(a, tremble(x, y));
  }
});

test('연필 — 화면에 걸리는 부분만 그린다', () => {
  equal(visible(-50, -50, -10, -20, 0, 100), null);
  deepEqual(visible(0, 50, 100, 50, 0, 100), [0, 1]);
  const [from, to] = visible(-1e9, 40, 1e9, 60, 0, 100)!;
  ok(from > .49 && to < .51 && from < to);
});

test('종이 — 살짝 기울어 밝은 자리 안에 놓이고, 크게 확대하면 종이만 보인다', () => {
  const crease = { width: 374, height: 608, value: new Float32Array(374 * 608).fill(.2 / .26), alpha: new Float32Array(0) };
  const n = 368, unit = 480 / (n * 688 / 736), paper = layPaper(n, { left: -24 * 480 / 688, top: -24 * 480 / 688, unit }, 480, crease);
  const at = (x: number, y: number) => paper[y * n + x];
  equal(at(184, 184), 0);
  // 놓을 수 있는 자리는 모두 종이 위고, 종이는 그림 밖으로 잘리지 않는다
  for (let i = 12; i < 356; i++) for (const d of [at(i, 12), at(i, 355), at(12, i), at(355, i)]) ok(d !== OUTSIDE);
  for (let i = 0; i < n; i++) for (const d of [at(i, 0), at(n - 1, i)]) equal(d, OUTSIDE);
  ok(paper.reduce((a, b) => a + b, 0) > n, '모서리와 그림자가 보인다');
  const close = layPaper(100, { left: 239, top: 239, unit: .02 }, 480, crease);
  equal(close.reduce((a, b) => a + b, 0), 0);
});

test('번호 — 아직 선이 없는 십자의 번호는 팔이 뻗은 쪽 바로 너머에 있어 상하좌우 대칭이다', () => {
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const [x, y] = numberSpots(dx, dy)[0]; ok(x === dx && y === dy); }
});
