import { keyhole, keyholeVisited, type KeyholeState } from '../families/keyhole';
import { h } from '../ui/dom';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

function icon(kind: 'key' | 'lock'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', kind === 'key' ? 'shared-key' : 'keyhole-lock');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('d', kind === 'key'
    ? 'M2 8H16V14H30V18H29V23H25V18H22V23H18V18H16V22H2ZM6 12V18H12V12Z'
    : 'M11 3h10v3h3v10h-3v3h-1v10h-8V19h-1v-3H8V6h3z');
  svg.append(path);
  return svg;
}

export function createKeyholeView(rows: number, cols: number): BoardView {
  const view = createGridView(rows, cols, { raster: false });
  view.el.classList.add('keyhole-view');
  const board = view.el.querySelector<HTMLElement>('.board')!;
  board.classList.add('keyhole-board');
  board.querySelector('.grid-lines')?.remove();
  const blank = new Int8Array(rows * cols).fill(-1);
  return {
    el: view.el,
    dispose: () => view.dispose?.(),
    update(raw, opts: ViewOptions) {
      const s = raw as KeyholeState;
      const finished = !!keyhole.outcome(s);
      const legal = new Set(keyhole.moves(s));
      view.update({ p: { rows, cols, k: 1 }, cells: blank, turn: s.turn,
        winner: finished ? 1 - s.turn : -1, line: null }, { ...opts, animate: false });
      board.dataset.position = String(s.at);
      board.classList.toggle('key-arrived', finished);
      view.el.querySelectorAll<HTMLButtonElement>('.cell').forEach((cell, i) => {
        cell.replaceChildren();
        cell.className = 'cell keyhole-cell';
        const row = Math.floor(i / cols), col = i % cols;
        if ((rows - 1 - row + col) % 2 === 0) cell.classList.add('dark');
        cell.disabled = !opts.interactive || !legal.has(i);
        const labels = [keyhole.label(s, i)];
        if (i === cols - 1) {
          cell.classList.add('goal');
          cell.append(icon('lock'));
          labels.push('열쇠구멍');
        }
        if (i === s.at) {
          cell.append(icon('key'));
          labels.push('열쇠');
        } else if (keyholeVisited(s, i)) {
          cell.classList.add('visited');
          cell.append(h('span', { class: 'blocked-mark', 'aria-hidden': true }, '×'));
          labels.push('지나온 칸');
        }
        if (legal.has(i)) {
          cell.classList.add('destination');
          cell.append(h('span', { class: 'key-destination', 'aria-hidden': true }));
          labels.push('이동 가능');
        }
        cell.setAttribute('aria-label', labels.join(' '));
      });
    },
  };
}
