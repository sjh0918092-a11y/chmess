import frogSprite from '../assets/frog.svg?sprite';
import toadSprite from '../assets/toad.svg?sprite';
import { toads, toadTarget, type ToadsState } from '../families/toads';
import { h } from '../ui/dom';
import { spritePath } from './spritePath';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const CELL = 40;
const PAD = 22;

/**
 * 두꺼비와 개구리 판. 말은 사용자가 그린 30×30 그림(두꺼비는 속이 빈 그림, 개구리는 채운 그림)이고,
 * 둘 다 오른쪽을 보고 그려져 있어 왼쪽으로 가는 개구리는 뒤집는다.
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
        // 그림 한 칸 = 판 1단위. 30×30 그림을 40칸 가운데에 두고, 발이 칸 아래쪽에 오도록 조금 내린다
        const at = toad ? `translate(${x + 5} 6)` : `translate(${x + 35} 6) scale(-1 1)`;
        g.append(svg('path', { d: spritePath(toad ? toadSprite : frogSprite), transform: at, class: 'sprite' }));
        // 마지막에 움직인 말: 몸통 안쪽에 작은 네모 (속이 빈 두꺼비는 먹색, 채운 개구리는 바탕색)
        if (i === s.last) g.append(svg('rect', { x: toad ? x + 18 : x + 20, y: 18, width: 3, height: 3, class: toad ? 'mark-on-white' : 'mark-on-black' }));
        return [g];
      }));
      cells.forEach((r, i) => r.setAttribute('class', target(i) >= 0 ? 'live' : ''));
      show(-1);
    },
  };
}
