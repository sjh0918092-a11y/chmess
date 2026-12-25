import { chocobreak, colName, type ChocoBreakState, type ChocoPiece } from '../families/chocobreak';
import { createChocolateBoard, type ChocolateGap } from '../ui/chocolateBoard';
import { h } from '../ui/dom';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

/**
 * 초콜릿 쪼개기 판: 조각은 원래 자리에 두고 조각 사이를 바탕색 틈으로 벌린다. 조각 안의 칸은 딱 붙인다.
 * 쪼갤 수 있는 홈마다 투명한 버튼을 겹쳐 두고, 마우스를 올리면 그 홈을 점선으로 보여 준다.
 */
export function createChocoBreakView(rows: number, cols: number): BoardView {
  const view = createGridView(rows, cols, { raster: false });
  view.el.classList.add('choco-view');
  const board = view.el.querySelector<HTMLElement>('.board')!;
  board.classList.add('choco-board');
  // 칸이 아주 작은 큰 판: 좌표 글자는 칸보다 커서 줄 높이를 밀어내므로 숨기고, 틈·테두리도 얇게
  const dense = rows > 12 || cols > 12;
  if (dense) view.el.classList.add('dense');
  const gap = dense ? 3 : 5; // 쪼개진 조각 가장자리에서 비우는 폭(CSS px)
  const chocolate = createChocolateBoard(board, rows, cols);
  board.querySelector('.grid-lines')?.remove();
  const blank = new Int8Array(rows * cols).fill(-1);
  const cuts = h('div', { class: 'choco-cuts' });
  board.append(cuts);
  const pct = (n: number, of: number) => `${(n / of) * 100}%`;

  return {
    el: view.el,
    dispose: () => { chocolate.dispose(); view.dispose?.(); },
    update(raw, opts: ViewOptions) {
      const s = raw as ChocoBreakState;
      const finished = !!chocobreak.outcome(s);
      view.update({ p: { rows, cols, k: 1 }, cells: blank, turn: s.turn,
        winner: finished ? 1 - s.turn : -1, line: null }, { ...opts, animate: false });
      // 칸마다 속한 조각을 찾아, 조각 가장자리 쪽만 틈을 비운다
      const owner = new Array<ChocoPiece>(rows * cols);
      for (const q of s.pieces)
        for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) owner[y * cols + x] = q;
      board.querySelectorAll<HTMLButtonElement>('.cell').forEach((cell, i) => {
        const q = owner[i];
        const x = i % cols, y = Math.floor(i / cols);
        cell.replaceChildren();
        cell.className = 'cell choco-cell';
        cell.disabled = true;
        cell.setAttribute('aria-label', `${colName(x)}${rows - y} ${q.w}×${q.h} 조각`);
      });
      chocolate.paint(owner.map((q, i): ChocolateGap => {
        const x = i % cols, y = Math.floor(i / cols);
        return [y === q.y ? gap : 0, x === q.x + q.w - 1 ? gap : 0, y === q.y + q.h - 1 ? gap : 0, x === q.x ? gap : 0];
      }));
      cuts.replaceChildren();
      if (!opts.interactive || finished) return;
      for (const m of chocobreak.moves(s)) {
        const vertical = m[0] === 'v';
        const [at, from] = m.slice(1).split(',').map(Number);
        const q = s.pieces.find((p) => vertical ? p.y === from && p.x < at && at < p.x + p.w : p.x === from && p.y < at && at < p.y + p.h)!;
        const style = vertical
          ? `left:${pct(at, cols)};top:${pct(q.y, rows)};height:${pct(q.h, rows)}`
          : `top:${pct(at, rows)};left:${pct(q.x, cols)};width:${pct(q.w, cols)}`;
        const button = h('button', {
          class: `choco-cut ${vertical ? 'vertical' : 'horizontal'}`, type: 'button', style,
          'aria-label': `${chocobreak.label(s, m)} 쪼개기`,
          onclick: () => opts.onMove?.(m),
        });
        cuts.append(button);
      }
    },
  };
}
