import { canPlace, cellLabel, domineering, partner, type DomineeringState } from '../families/domineering';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

const NS = 'http://www.w3.org/2000/svg';
const CELL = 40;
/** 왼쪽·아래 좌표 글자 자리 */
const PAD = 22;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/**
 * 가로 세로 도미노 판. 선공의 가로 도미노는 검게, 후공의 세로 도미노는 희게 그린다.
 * 칸에 마우스를 올리면 차례인 쪽이 그 칸을 덮어 놓을 수 있는 도미노를 점선으로 보여 주고, 누르면 놓는다.
 * 가로는 올린 칸과 오른쪽 칸을 먼저, 안 되면 왼쪽 칸과 덮는다. 세로는 위쪽 칸을 먼저, 안 되면 아래쪽 칸과 덮는다.
 */
export function createDomineeringView(rows: number, cols: number): BoardView {
  const W = cols * CELL, H = rows * CELL;
  const root = svg('svg', { viewBox: `${-PAD} 0 ${W + PAD} ${H + PAD}`, class: 'domino-board', role: 'img',
    'aria-label': `가로 ${cols}칸, 세로 ${rows}칸 판. 칸을 누르면 그 칸을 덮는 도미노를 놓습니다.` });
  const grid = svg('g', { class: 'domino-grid' });
  grid.append(svg('rect', { x: 0, y: 0, width: W, height: H, class: 'domino-frame' }));
  for (let c = 1; c < cols; c++) grid.append(svg('line', { x1: c * CELL, y1: 0, x2: c * CELL, y2: H }));
  for (let r = 1; r < rows; r++) grid.append(svg('line', { x1: 0, y1: r * CELL, x2: W, y2: r * CELL }));
  const coords = svg('g', { class: 'domino-coords' });
  for (let c = 0; c < cols; c++) {
    const t = svg('text', { x: c * CELL + CELL / 2, y: H + PAD / 2 + 2 }); t.textContent = String.fromCharCode(97 + c); coords.append(t);
  }
  for (let r = 0; r < rows; r++) {
    const t = svg('text', { x: -PAD / 2, y: r * CELL + CELL / 2 }); t.textContent = String(rows - r); coords.append(t);
  }
  const pieces = svg('g', { class: 'domino-pieces' });
  const preview = svg('rect', { class: 'domino-preview' });
  root.append(grid, coords, pieces, preview);
  const el = h('div', { class: 'domino-view' }, root);

  let state: DomineeringState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover = -1;

  const rectOf = (m: number, by: 0 | 1, inset: number) => {
    const x = (m % cols) * CELL, y = Math.floor(m / cols) * CELL;
    return { x: x + inset, y: y + inset, width: (by === 0 ? 2 * CELL : CELL) - 2 * inset, height: (by === 0 ? CELL : 2 * CELL) - 2 * inset };
  };
  const live = () => !!state && options.interactive && !domineering.outcome(state);
  /** 칸 c를 덮는, 지금 둘 수 있는 도미노 */
  const moveAt = (c: number): number => {
    if (!state || c < 0) return -1;
    const other = state.turn === 0 ? (c % cols > 0 ? c - 1 : -1) : c - cols;
    if (canPlace(state, c)) return c;
    return other >= 0 && canPlace(state, other) ? other : -1;
  };
  const cellAt = (e: PointerEvent): number => {
    const r = root.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * (W + PAD) - PAD, y = ((e.clientY - r.top) / r.height) * (H + PAD);
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    return Math.floor(y / CELL) * cols + Math.floor(x / CELL);
  };
  const showPreview = () => {
    const m = live() ? moveAt(hover) : -1;
    el.classList.toggle('can-place', m >= 0);
    if (m < 0 || !state) { preview.setAttribute('class', 'domino-preview'); return; }
    for (const [k, v] of Object.entries(rectOf(m, state.turn, 4))) preview.setAttribute(k, String(v));
    preview.setAttribute('class', `domino-preview visible ${state.turn === 0 ? 'first' : 'second'}`);
    preview.setAttribute('aria-label', domineering.label(state, m));
  };
  root.addEventListener('pointermove', (e) => { hover = cellAt(e); showPreview(); });
  root.addEventListener('pointerleave', () => { hover = -1; showPreview(); });
  root.addEventListener('click', (e) => {
    if (!live()) return;
    const m = moveAt(cellAt(e as PointerEvent));
    if (m >= 0) options.onMove?.(m);
  });

  return {
    el,
    update(raw, opts) {
      const s = raw as DomineeringState;
      state = s;
      options = opts;
      el.classList.toggle('interactive', live());
      pieces.replaceChildren(...s.pieces.map(([m, by], i) => {
        const r = rectOf(m, by, 4);
        const g = svg('g', { class: `${by === 0 ? 'first' : 'second'}${i === s.pieces.length - 1 ? ' last' : ''}` });
        g.append(svg('rect', r));
        if (i === s.pieces.length - 1) g.append(svg('rect', { x: r.x + r.width / 2 - 3, y: r.y + r.height / 2 - 3, width: 6, height: 6, class: 'mark' }));
        g.setAttribute('aria-label', `${cellLabel(s.p, m)}·${cellLabel(s.p, partner(s.p, by, m))} ${by === 0 ? '가로' : '세로'}`);
        return g;
      }));
      showPreview();
    },
  };
}
