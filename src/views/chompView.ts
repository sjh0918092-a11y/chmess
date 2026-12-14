import { chomp, chompBites, chompHas, chompPoison, type ChompState } from '../families/chomp';
import skullSprite from '../assets/skull.svg?sprite';
import { maskIcon } from '../ui/sprite';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

/** 초콜릿 판: 남은 조각은 칠한 칸, 먹은 칸은 비움. 마우스를 올리면 함께 먹히는 조각을 표시한다. */
export function createChompView(rows: number, cols: number): BoardView {
  const view = createGridView(rows, cols, { raster: false });
  view.el.classList.add('chomp-view');
  const board = view.el.querySelector<HTMLElement>('.board')!;
  board.classList.add('chomp-board');
  board.querySelector('.grid-lines')?.remove();
  const blank = new Int8Array(rows * cols).fill(-1);
  const p = { rows, cols };
  const cells = () => [...view.el.querySelectorAll<HTMLButtonElement>('.cell')];
  const showBite = (pick: number) => cells().forEach((cell, i) =>
    cell.classList.toggle('bite', pick >= 0 && cell.classList.contains('piece') && chompBites(p, pick, i)));
  return {
    el: view.el,
    dispose: () => view.dispose?.(),
    update(raw, opts: ViewOptions) {
      const s = raw as ChompState;
      const finished = !!chomp.outcome(s);
      view.update({ p: { rows, cols, k: 1 }, cells: blank, turn: s.turn,
        winner: finished ? 1 - s.turn : -1, line: null }, { ...opts, animate: false });
      cells().forEach((cell, i) => {
        cell.replaceChildren();
        cell.className = 'cell chomp-cell';
        const has = chompHas(s, i);
        const labels = [chomp.label(s, i)];
        if (has) { cell.classList.add('piece'); labels.push('조각'); }
        if (i === chompPoison(p)) {
          cell.classList.add('poison');
          if (has) cell.append(maskIcon(skullSprite, 30, 'chomp-skull'));
          labels.push('독');
        }
        cell.disabled = !opts.interactive || !has;
        cell.onpointerenter = () => { if (!cell.disabled) showBite(i); };
        cell.onpointerleave = () => showBite(-1);
        cell.setAttribute('aria-label', labels.join(' '));
      });
    },
  };
}
