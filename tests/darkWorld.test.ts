import { test } from 'node:test';
import { deepEqual } from 'node:assert/strict';
import { darken } from '../src/ui/darkWorld';

const map = (rgb: number[]) => rgb.map((v, i) => darken(v, i as 0 | 1 | 2));

test('어둠 — 먹색과 바탕색을 맞바꾸고 밝은색은 그대로 둔다', () => {
  const ink = [0x11, 0x19, 0x0e], bg = [0x87, 0xa4, 0x51], light = [0xd8, 0xe6, 0xad];
  deepEqual(map(ink), bg);
  deepEqual(map(bg), ink);
  deepEqual(map(light), light);
});
