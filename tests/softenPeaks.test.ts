import assert from 'node:assert/strict';
import { test } from 'node:test';
import { softenPeaks } from '../src/ui/softenPeaks';

const RATE = 44100;

test('뾰족한 곳은 한도를 넘지 않게 누르고, 멀리 떨어진 곳은 그대로 둔다', () => {
  const left = new Float32Array(4000).fill(.1), right = new Float32Array(4000).fill(.05);
  left[2000] = .9; right[2010] = -.7; left[0] = .8; left[3999] = -.8;
  softenPeaks([left, right], RATE, .33);
  for (const data of [left, right]) for (const v of data) assert.ok(Math.abs(v) <= .33 + 1e-6);
  assert.equal(left[1000], Math.fround(.1));
  assert.equal(right[3000], Math.fround(.05));
});

test('좌우를 같은 양으로 줄여 소리의 자리가 움직이지 않는다', () => {
  const left = new Float32Array(1000).fill(.2), right = new Float32Array(1000).fill(.1);
  left[500] = .9;
  softenPeaks([left, right], RATE, .33);
  for (let i = 0; i < 1000; i++) if (i !== 500) assert.ok(Math.abs(left[i] - right[i] * 2) < 1e-6);
});
