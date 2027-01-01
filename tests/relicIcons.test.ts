import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { parseSprite } from '../plugins/pixel-sprite';
import { relicIds } from '../src/run/relics';

const folder = new URL('../src/assets/relics/', import.meta.url);
test('유물마다 32×32 그림이 하나씩 있다', () => {
  assert.deepEqual(readdirSync(folder).sort(), relicIds.map((id) => `${id}.svg`).sort());
  for (const id of relicIds) {
    const { width, height, bits } = parseSprite(readFileSync(new URL(`${id}.svg`, folder), 'utf8'));
    assert.deepEqual([width, height], [32, 32], id);
    assert.ok(Buffer.from(bits, 'base64').some((byte) => byte), `${id}: 빈 그림`);
  }
});
