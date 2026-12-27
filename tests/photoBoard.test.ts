import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { EMPTY, INK, LIGHT, RIM, ditherBoard, edge, stampDot, stampPiece } from '../src/ui/photoBoard';

const gray = (width: number, height: number, tone: (x: number, y: number) => number, alpha = 1) => ({
  width, height, value: Float32Array.from({ length: width * height }, (_, i) => tone(i % width, Math.floor(i / width))), alpha: new Float32Array(width * height).fill(alpha),
});

test('사진 판 — 테두리 폭을 빼면 칸이 고르게 나뉜다', () => {
  for (const n of [4, 5]) {
    ok(Math.abs(edge(0, n) - RIM / (n + 2 * RIM)) < 1e-12 && Math.abs(edge(n, n) + edge(0, n) - 1) < 1e-12);
    ok(Math.abs((edge(1, n) - edge(0, n)) - (edge(n, n) - edge(n - 1, n))) < 1e-12);
  }
});

test('사진 판 — 어두운 나무는 점으로 차고 밝은 나무는 비며, 밝은색은 물체에만 쓴다', () => {
  const photo = ditherBoard(gray(40, 40, (x) => x < 20 ? .08 : .9), .65);
  const count = (kind: number, from: number, to: number) => photo.dots.filter((d, i) => d === kind && i % 40 >= from && i % 40 < to).length;
  ok(count(INK, 0, 20) > 700); equal(count(EMPTY, 20, 40), 800); equal(count(LIGHT, 0, 40), 0);
  stampPiece(photo, gray(8, 8, () => 1), 30, 20);
  equal(count(LIGHT, 0, 40), 64);
  // 둘레에 선이 없고, 그림자는 왼쪽 아래로만 진다
  const ink = [...photo.dots].flatMap((d, i) => (d === INK && i % 40 >= 20 ? [[i % 40, Math.floor(i / 40)]] : []));
  ok(ink.length > 8 && ink.every(([x, y]) => (x < 26 && y > 16) || (y >= 24 && x < 33)));
  stampDot(photo, 0, 0, LIGHT); // 판 밖으로 나가는 점은 버린다
  equal(photo.dots.length, 1600);
  // 물체와 그 그림자는 점의 종류대로 칠하고, 사진은 점 사이를 메운다
  ok([...photo.dots].every((d, i) => d !== LIGHT || photo.share[i] === 0));
  equal([...photo.share].filter((s) => s === 0).length, 64 + ink.length + 4);
});
