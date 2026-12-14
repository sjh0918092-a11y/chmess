import { keyhole, keyholeVisited, type KeyholeState } from '../families/keyhole';
import keySprite from '../assets/key.svg?sprite';
import keyholeSprite from '../assets/keyhole.svg?sprite';
import { h } from '../ui/dom';
import { maskIcon } from '../ui/sprite';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

// 열쇠·열쇠구멍 픽셀 아트. 한 칸이 물리 픽셀 정수 배가 되도록 마스크로 그린다.
const KEY_SIZE = 76;      // 19칸 × 4
const KEYHOLE_SIZE = 30;  // 10칸 × 3

function icon(kind: 'key' | 'lock'): HTMLElement {
  return kind === 'key'
    ? maskIcon(keySprite, KEY_SIZE, 'shared-key')
    : maskIcon(keyholeSprite, KEYHOLE_SIZE, 'keyhole-lock');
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
