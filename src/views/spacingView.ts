import { spacing, type SpacingState } from '../families/spacing';
import { h } from '../ui/dom';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

export function createSpacingView(rows: number, cols: number): BoardView {
  const view = createGridView(rows, cols);
  return {
    el: view.el,
    dispose: () => view.dispose?.(),
    update(raw, opts: ViewOptions) {
      const s = raw as SpacingState;
      const outcome = spacing.outcome(s);
      const legal = new Set(spacing.moves(s));
      view.update({ p: { ...s.p, k: 3 }, cells: s.cells, turn: s.turn,
        winner: outcome && 'winner' in outcome ? outcome.winner : -1, line: null }, opts);
      view.el.querySelectorAll<HTMLButtonElement>('.cell').forEach((cell, i) => {
        cell.disabled = !opts.interactive || !legal.has(i);
        if (s.p.preset?.includes(i)) {
          cell.classList.add('preset');
          cell.setAttribute('aria-label', `${spacing.label(s, i)} 미리 놓인 돌`);
        }
        if (s.cells[i] === -1 && !legal.has(i)) {
          cell.classList.add('blocked');
          cell.setAttribute('aria-label', `${spacing.label(s, i)} 놓을 수 없음`);
          cell.append(h('span', { class: 'blocked-mark', 'aria-hidden': true }, '×'));
        }
      });
      view.redraw();
    },
  };
}
