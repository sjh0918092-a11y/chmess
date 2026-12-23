import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sheet from '../src/assets/skull-parts/skull.json';
import { SKULL_PARTS, SKULL_SIZE, skullLayout } from '../src/ui/skullPartsLayout';

test('해골 조각 32개를 정해진 앞뒤 순서로 그린다', () => {
  assert.equal(SKULL_PARTS.length, 32);
  assert.deepEqual([...SKULL_PARTS].sort(), Object.keys(sheet.frames).sort());
  const at = (name: string) => SKULL_PARTS.indexOf(name);
  const order = ['Layer 1', 'tooth_lower_01', 'tooth_lower_08', 'Lower gum cover', 'Layer', 'tooth_upper_01', 'tooth_upper_08', 'Upper gum cover'];
  assert.deepEqual(order.map(at), order.map(at).sort((a, b) => a - b));
  assert.ok(!order.map(at).includes(-1));
});

test('조각은 시트와 캔버스 안에 있고 시트에서 서로 겹치지 않는다', () => {
  const png = readFileSync(new URL('../src/assets/skull-parts/skull.png', import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [sheet.meta.size.w, sheet.meta.size.h]);
  const parts = skullLayout();
  parts.forEach((a, i) => {
    assert.ok(a.sx + a.w <= sheet.meta.size.w && a.sy + a.h <= sheet.meta.size.h, a.name);
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= SKULL_SIZE && a.y + a.h <= SKULL_SIZE, a.name);
    for (const b of parts.slice(i + 1)) {
      assert.ok(a.sx + a.w <= b.sx || b.sx + b.w <= a.sx || a.sy + a.h <= b.sy || b.sy + b.h <= a.sy, `${a.name} / ${b.name}`);
    }
  });
});

test('턱을 옮기면 아래쪽 조각 16개만 함께 움직이고, 조각별 이동은 더해진다', () => {
  const rest = skullLayout();
  const moved = skullLayout({ jaw: { y: 10 }, parts: { tooth_lower_07: { x: 3, y: 2 }, tooth_upper_07: { y: 5 } } });
  const delta = Object.fromEntries(moved.map((p, i) => [p.name, [p.x - rest[i].x, p.y - rest[i].y]]));
  assert.equal(Object.values(delta).filter(([, y]) => y >= 10).length, 16);
  assert.deepEqual(delta['Lower gum cover'], [0, 10]);
  assert.deepEqual(delta.tooth_lower_07, [3, 12]);
  assert.deepEqual(delta.tooth_upper_07, [0, 5]);
  assert.deepEqual(delta.Layer, [0, 0]);
  assert.equal(skullLayout({ hidden: ['tooth_upper_07'] }).length, 31);
});
