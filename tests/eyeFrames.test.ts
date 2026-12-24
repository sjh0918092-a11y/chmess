import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { crackColumn, EYE_FRONT, EYE_SIZE, gazeFrame, openingFrame } from '../src/ui/eyeFrames';

test('눈은 여덟 방향 가운데 가장 가까운 쪽을 본다', () => {
  // 시트 순서: 아래, 왼쪽 아래, 왼쪽, 왼쪽 위, 위, 오른쪽 위, 오른쪽, 오른쪽 아래
  const ways = [[0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1]];
  ways.forEach(([dx, dy], i) => equal(gazeFrame(dx, dy), 5 + i));
  equal(gazeFrame(5, 1), 11);
  equal(gazeFrame(-5, -1), 7);
  equal(gazeFrame(0, 0), EYE_FRONT);
});

test('눈은 감은 장면에서 정면까지 차례로 뜬다', () => {
  deepEqual([0, 70, 140, 210, 280, Infinity].map(openingFrame), [0, 1, 2, 3, 4, 4]);
});

test('금은 한 줄로 시작해 장면마다 더 벌어지고 칸을 벗어나지 않는다', () => {
  for (let x = 0; x < EYE_SIZE; x++) {
    const gaps = [0, 1, 2, 3].map(n => crackColumn(n, x));
    if (!gaps[0]) { deepEqual(gaps, [null, null, null, null]); continue; }
    equal(gaps[0].top, gaps[0].bottom);
    gaps.reduce((a, b) => { ok(b!.top <= a!.top && b!.bottom >= a!.bottom); return b; });
    ok(gaps[3]!.top >= 0 && gaps[3]!.bottom < EYE_SIZE);
  }
});
