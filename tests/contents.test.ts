import { test } from 'node:test';
import { deepEqual, equal, ok, notEqual } from 'node:assert/strict';
import { chapters, chapterLevels, levels } from '../src/levels/levels';
import { MODULE, PITCH, RACK_START, RADIUS, ROW, TEETH, TURNS, centerOn, layoutPage, lightAt, limits, roman, settle, wheelTurn } from '../src/ui/contents/layout';
import { strokes } from '../src/ui/contents/drawing';

const counts = chapters.map((c) => chapterLevels(c.id).length), page = layoutPage(counts);

test('목차 — 모든 레벨이 한 줄씩, 겹치지 않고 종이 위에 놓인다', () => {
  equal(page.rows.length, levels.length);
  page.rows.forEach((r, i) => {
    if (i) ok(r.y >= page.rows[i - 1].y + ROW);
    equal(page.sheets.filter(([a, b]) => r.y >= a && r.y + ROW <= b).length, 1, '종이 이음매가 줄을 가르지 않는다');
  });
  ok(page.rows[page.rows.length - 1].y + ROW + 20 < page.height);
  ok(page.wheels[0] > 30 && page.wheels[page.wheels.length - 1] < page.height - 30, '톱니가 판 모서리에 달려 있다');
});

test('목차 — 장이 늘면 종이도 장 사이에서 늘어난다', () => {
  const more = layoutPage([...counts, 5, 6, 4]);
  ok(more.sheets.length > page.sheets.length);
  for (const r of more.rows) equal(more.sheets.filter(([a, b]) => r.y >= a && r.y + ROW <= b).length, 1);
  more.sheets.forEach(([a, b], i) => { ok(b - a <= 700); if (i) equal(a, more.sheets[i - 1][1]); });
});

test('목차 — 맨 위와 맨 아래 레벨도 밝은 자리까지 온다', () => {
  for (const [w, h] of [[640, 360], [683, 384], [960, 540], [960, 600], [1147, 480]]) for (const row of page.rows) {
    const top = centerOn(page, h, row), [low, high] = limits(page, h);
    ok(top >= low && top <= high);
    ok(lightAt(w / 2, top + row.y + ROW / 2, w, h) > .8, `${w}x${h} ${row.chapter}-${row.level}`);
  }
  ok(Math.abs(settle(page, 540, 13) / PITCH % 1) < 1e-9, '이 하나의 폭만큼씩 선다');
});

test('목차 — 양쪽 톱니는 서로 반대로 돌고, 어느 높이에서나 막대의 이 사이에 이가 들어간다', () => {
  for (let y = -40; y < 640; y++) for (const side of ['left', 'right'] as const) {
    const step = (wheelTurn(side, y + 1) - wheelTurn(side, y) + TURNS) % TURNS;
    equal(step, side === 'left' ? TURNS - 1 : 1);
    // 막대 쪽으로 가장 가까운 톱니 이의 높이가 막대의 이와 이 사이에 온다
    const contact = side === 'left' ? Math.PI : 0, phi = wheelTurn(side, y) / TURNS * 2 * Math.PI, pitch = 2 * Math.PI / TEETH;
    const off = phi - contact, nearest = off - Math.round(off / pitch) * pitch;
    const toothY = y - (side === 'left' ? -1 : 1) * nearest * RADIUS; // 왼쪽을 향한 이는 돌수록 내려온다
    const gap = (toothY - RACK_START) / PITCH;
    ok(Math.abs(Math.abs(gap - Math.round(gap)) - .5) < .09, `${side} ${y}: ${gap}`);
  }
  ok(Math.abs(2 * Math.PI * RADIUS - TURNS) < .2 && RADIUS === MODULE * TEETH / 2);
});

test('목차 — 장 번호는 로마 숫자, 꿈속의 글자는 늘 같은 모양', () => {
  deepEqual([1, 2, 3, 4, 5, 6, 9, 14].map(roman), ['I', 'II', 'III', 'IV', 'V', 'VI', 'IX', 'XIV']);
  deepEqual(strokes('골'), strokes('골'));
  notEqual(strokes('골').join(), strokes('절').join());
});
