import { test } from 'node:test';
import { deepEqual, equal } from 'node:assert/strict';
import { chocolateEdges, chocolateFace, stampChocolate } from '../src/ui/chocolateTile';

test('초콜릿 칸 — 위·왼쪽은 밝은 빗면, 오른쪽·아래는 어두운 빗면과 그림자', () => {
  const size = 90, [m, b] = chocolateEdges(size);
  const at = (x: number, y: number) => chocolateFace(x, y, size, size, m, b);
  equal(at(45, 45), 'face');
  equal(at(45, m + 1), 'top');
  equal(at(m + 1, 45), 'left');
  equal(at(size - m - 2, 45), 'dark');
  equal(at(45, size - m - 2), 'dark');
  equal(at(size - 1, 45), 'shadow');
  equal(at(45, size - 1), 'shadow');
  equal(at(size - 1, size - 1), 'shadow');
  equal(at(size - 1, 0), 'rim');
  equal(at(0, size - 1), 'rim');
});

test('초콜릿 칸 — 아주 작은 칸에도 윗면이 남고, 자기 칸 밖은 건드리지 않는다', () => {
  const [m, b] = chocolateEdges(14);
  equal(chocolateFace(5, 7, 14, 14, m, b), 'face');
  const data = new Uint8ClampedArray(20 * 20 * 4);
  stampChocolate(data, 20, 3, 4, 14, 12, [m, b], { bg: [1, 1, 1], rule: [2, 2, 2], ink: [3, 3, 3] });
  const painted: number[] = [];
  for (let p = 0; p < 400; p++) if (data[p * 4 + 3]) painted.push(p);
  equal(painted.length, 14 * 12);
  deepEqual([painted[0], painted.at(-1)], [4 * 20 + 3, 15 * 20 + 16]);
});
