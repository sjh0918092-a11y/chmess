import stoneBlack from '../assets/stone-black.svg';
import stoneWhite from '../assets/stone-white.svg';
import { foxCell, foxhounds, type FoxMove, type FoxState } from '../families/foxhounds';
import { h } from '../ui/dom';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const CELL = 40;
const PAD = 22;

/**
 * 여우와 사냥개 판. 여우는 검은 돌, 사냥개는 흰 돌이다. 말이 다니지 않는 칸은 어둡게 칠한다.
 * 여우는 하나뿐이라 갈 칸을 바로 누른다. 사냥개는 말을 누르고 갈 칸을 누르며, 그 칸에 갈 수 있는 말이 하나면 칸만 눌러도 된다.
 */
export function createFoxView(size: number): BoardView {
  const S = size * CELL;
  const root = svg('svg', { viewBox: `${-PAD} -2 ${S + PAD + 2} ${S + PAD + 2}`, class: 'fox-board', role: 'img',
    'aria-label': `가로세로 ${size}칸 판. 말을 누르고 갈 칸을 누릅니다.` });
  const squares = svg('g', { class: 'fox-squares' });
  const coords = svg('g', { class: 'domino-coords' });
  const pieces = svg('g', { class: 'fox-pieces' });
  const marks = svg('g', { class: 'fox-marks' });
  const hits = svg('g', { class: 'piece-hits' });
  const xy = (i: number) => ({ x: (i % size) * CELL, y: Math.floor(i / size) * CELL });
  for (let i = 0; i < size * size; i++)
    if (!foxCell(size, i)) squares.append(svg('rect', { ...xy(i), width: CELL, height: CELL }));
  for (let i = 0; i < size; i++) {
    const col = svg('text', { x: i * CELL + CELL / 2, y: S + PAD / 2 }); col.textContent = String.fromCharCode(97 + i);
    const row = svg('text', { x: -PAD / 2, y: i * CELL + CELL / 2 }); row.textContent = String(size - i);
    coords.append(col, row);
  }
  root.append(squares, svg('rect', { x: 0, y: 0, width: S, height: S, class: 'domino-frame' }), coords, pieces, marks, hits);
  const el = h('div', { class: 'fox-view' }, root);

  let state: FoxState | null = null;
  let options: ViewOptions = { interactive: false };
  let legal: FoxMove[] = [];
  let selected = -1;

  const paintMarks = () => {
    const targets = legal.filter((m) => m.from === selected).map((m) => m.to);
    marks.replaceChildren(...targets.map((i) => {
      const { x, y } = xy(i);
      return svg('rect', { x: x + 16, y: y + 16, width: 8, height: 8, class: 'fox-target' });
    }));
    if (selected >= 0 && state?.turn === 1) {
      const { x, y } = xy(selected);
      marks.append(svg('rect', { x: x + 2.5, y: y + 2.5, width: CELL - 5, height: CELL - 5, class: 'domino-preview visible' }));
    }
    cells.forEach((r, i) => r.setAttribute('class', legal.some((m) => m.from === i || m.to === i) ? 'live' : ''));
  };
  const press = (i: number) => {
    if (!state || !legal.length) return;
    const into = legal.filter((m) => m.to === i);
    const move = into.find((m) => m.from === selected) ?? (into.length === 1 ? into[0] : undefined);
    if (move) { options.onMove?.(move); return; }
    if (state.turn === 1) { selected = legal.some((m) => m.from === i) && selected !== i ? i : -1; paintMarks(); }
  };
  const cells = Array.from({ length: size * size }, (_, i) => {
    const r = svg('rect', { ...xy(i), width: CELL, height: CELL });
    r.addEventListener('click', () => press(i));
    return r;
  });
  hits.append(...cells);

  return {
    el,
    update(raw, opts) {
      const s = raw as FoxState;
      state = s;
      options = opts;
      legal = opts.interactive && !foxhounds.outcome(s) ? foxhounds.moves(s) : [];
      selected = legal.length && s.turn === 0 ? s.fox : -1;
      pieces.replaceChildren(...[s.fox, ...s.hounds].flatMap((i, k) => {
        const { x, y } = xy(i);
        const stone = svg('image', { href: k === 0 ? stoneBlack : stoneWhite, x: x + 3, y: y + 3, width: 34, height: 34 });
        stone.setAttribute('aria-label', k === 0 ? '여우' : '사냥개');
        return i === s.last
          ? [stone, svg('rect', { x: x + 17, y: y + 17, width: 6, height: 6, class: k === 0 ? 'mark-on-black' : 'mark-on-white' })]
          : [stone];
      }));
      paintMarks();
    },
  };
}
