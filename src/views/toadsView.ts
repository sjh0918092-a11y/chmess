import { toads, toadTarget, type ToadsState } from '../families/toads';
import { h } from '../ui/dom';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const CELL = 40;
const PAD = 22;

/**
 * 두꺼비와 개구리 판. 말은 가는 방향을 가리키는 세모로, 선공의 두꺼비는 검게 후공의 개구리는 희게 그린다.
 * 움직일 수 있는 말에 마우스를 올리면 갈 칸을 점선으로 보여 주고, 누르면 움직인다.
 */
export function createToadsView(length: number): BoardView {
  const root = svg('svg', { viewBox: `-2 -2 ${length * CELL + 4} ${CELL + PAD + 4}`, class: 'toads-board', role: 'img',
    'aria-label': `한 줄 ${length}칸 판. 말을 누르면 앞으로 움직입니다.` });
  const grid = svg('g', { class: 'domino-grid' });
  grid.append(svg('rect', { x: 0, y: 0, width: length * CELL, height: CELL, class: 'domino-frame' }));
  for (let c = 1; c < length; c++) grid.append(svg('line', { x1: c * CELL, y1: 0, x2: c * CELL, y2: CELL }));
  const coords = svg('g', { class: 'domino-coords' });
  for (let c = 0; c < length; c++) {
    const t = svg('text', { x: c * CELL + CELL / 2, y: CELL + PAD / 2 + 2 });
    t.textContent = String.fromCharCode(97 + c);
    coords.append(t);
  }
  const pieces = svg('g', { class: 'domino-pieces' });
  const preview = svg('rect', { class: 'domino-preview', y: 4, width: CELL - 8, height: CELL - 8 });
  const hits = svg('g', { class: 'piece-hits' });
  root.append(grid, coords, pieces, preview, hits);
  const el = h('div', { class: 'toads-view' }, root);

  let state: ToadsState | null = null;
  let options: ViewOptions = { interactive: false };
  const target = (i: number) => (state && options.interactive && !toads.outcome(state) ? toadTarget(state, i) : -1);
  const show = (i: number) => {
    const to = target(i);
    preview.setAttribute('class', `domino-preview${to >= 0 ? ' visible' : ''}`);
    if (to >= 0) preview.setAttribute('x', String(to * CELL + 4));
  };
  const cells = Array.from({ length }, (_, i) => {
    const r = svg('rect', { x: i * CELL, y: 0, width: CELL, height: CELL });
    r.addEventListener('pointerenter', () => show(i));
    r.addEventListener('pointerleave', () => show(-1));
    r.addEventListener('click', () => { if (target(i) >= 0) options.onMove?.(i); });
    return r;
  });
  hits.append(...cells);

  return {
    el,
    update(raw, opts) {
      const s = raw as ToadsState;
      state = s;
      options = opts;
      pieces.replaceChildren(...[...s.cells].flatMap((c, i) => {
        if (c === '.') return [];
        const x = i * CELL, toad = c === 'T';
        const g = svg('g', { class: toad ? 'first' : 'second', 'aria-label': `${String.fromCharCode(97 + i)} ${toad ? '두꺼비' : '개구리'}` });
        g.append(svg('polygon', { points: toad ? `${x + 8},7 ${x + 34},20 ${x + 8},33` : `${x + 32},7 ${x + 6},20 ${x + 32},33` }));
        if (i === s.last) g.append(svg('rect', { x: x + (toad ? 14 : 20), y: 17, width: 6, height: 6, class: 'mark' }));
        return [g];
      }));
      cells.forEach((r, i) => r.setAttribute('class', target(i) >= 0 ? 'live' : ''));
      show(-1);
    },
  };
}
