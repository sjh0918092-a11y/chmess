import { test } from 'node:test';
import { deepEqual, equal } from 'node:assert/strict';
import { EYE_FRONT, gazeFrame, EYES_SETTLED, openingFrame, turningFrame } from '../src/ui/eyeFrames';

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

test('다른 눈은 보던 방향에서 가까운 쪽으로 한 방향씩 돌고 정면을 거치지 않는다', () => {
  const path = (from: number, to: number) => {
    const seen: number[] = [];
    for (let ms = 0; ms <= EYES_SETTLED; ms += 10) {
      const n = turningFrame(from, to, ms);
      if (n !== seen[seen.length - 1]) seen.push(n);
    }
    return seen;
  };
  deepEqual(path(5, 7), [5, 6, 7]);
  deepEqual(path(6, 11), [6, 5, 12, 11]);
  deepEqual(path(11, 7), [11, 12, 5, 6, 7]);
  deepEqual(path(EYE_FRONT, 9), [EYE_FRONT, 9]);
  for (let from = 5; from <= 12; from++) for (let to = 5; to <= 12; to++) {
    equal(turningFrame(from, to, EYES_SETTLED), to);
    equal(turningFrame(from, to, Infinity), to);
    equal(path(from, to).includes(EYE_FRONT), false);
  }
});
