import { test } from 'node:test';
import { deepEqual, equal } from 'node:assert/strict';
import { EYE_FRONT, gazeFrame, openingFrame } from '../src/ui/eyeFrames';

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
