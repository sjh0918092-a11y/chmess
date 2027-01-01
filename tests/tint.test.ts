import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { sink, toLab } from '../src/ui/tint';

const css = readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8');
const tones = Object.fromEntries([...css.matchAll(/--tone-(\w+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('깊이의 색: 원본 색이 모두 적혀 있고, 0이면 그대로이며, 뼈의 색은 남는다', () => {
  assert.deepEqual(css.match(/--tones: ([^;]+);/)![1].split(' '), Object.keys(tones));
  for (const hex of Object.values(tones)) assert.equal(sink(hex, 0), hex);
  assert.equal(sink(tones.bone, 1), tones.bone);
});

test('깊이의 색: 판마다 튀지 않고 조금씩 변하고, 가장 깊은 곳에서도 글자가 읽힌다', () => {
  const papers = Array.from({ length: 16 }, (_, i) => toLab(sink(tones.paper, i / 15)));
  const steps = papers.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - papers[i][k])));
  // 한 판 사이에 눈에 띄게 튀지도, 멈춰 있지도 않는다. 색 값이 1만 달라져도 .003쯤이다
  assert.ok(Math.max(...steps) < .0045 && Math.min(...steps) > .001, steps.map((s) => s.toFixed(4)).join());
  assert.ok(contrast(sink(tones.paper, 1), sink(tones.ink, 1)) >= 3.9);
});
