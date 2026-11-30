import type { TwoPilesMove, TwoPilesParams, TwoPilesState } from '../families/twopiles';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

export function createTwoPilesView(p: TwoPilesParams): BoardView {
  const size = Math.max(...p.piles);
  const piles = [h('div', { class: 'pile' }), h('div', { class: 'pile' })];
  const counts = [h('p', { class: 'pile-count' }), h('p', { class: 'pile-count' })];
  const buttons = [h('div', { class: 'heap-buttons' }), h('div', { class: 'heap-buttons' })];
  const el = h('div', { class: 'two-pile-view' }, ...p.piles.map((_n, i) =>
    h('section', { class: 'heap', 'aria-label': i === 0 ? '왼쪽 무더기' : '오른쪽 무더기' },
      h('p', { class: 'heap-name' }, i === 0 ? '왼쪽' : '오른쪽'), piles[i], counts[i], buttons[i])));
  piles.forEach((pile) => pile.style.setProperty('--per-row', String(Math.min(size, 3))));

  return {
    el,
    update(raw, opts: ViewOptions) {
      const s = raw as TwoPilesState;
      Object.assign(el.dataset, { left: String(s.piles[0]), right: String(s.piles[1]), turn: String(s.turn) });
      const highlights = new Set((opts.highlight as TwoPilesMove[] | undefined)?.map((m) => `${m.pile}:${m.take}`));
      for (const i of [0, 1] as const) {
        piles[i].replaceChildren(...Array.from({ length: size }, (_, j) =>
          h('span', { class: 'pile-slot', 'aria-hidden': true }, j < s.piles[i] ? h('span', { class: 'stone black' }) : null)));
        counts[i].textContent = `${s.piles[i]}개`;
        buttons[i].replaceChildren(...Array.from({ length: p.piles[i] }, (_, j) => {
          const take = j + 1;
          return h('button', {
            class: `btn take${highlights.has(`${i}:${take}`) ? ' key' : ''}`,
            type: 'button', 'aria-label': `${i === 0 ? '왼쪽' : '오른쪽'} ${take}개`,
            disabled: !opts.interactive || take > s.piles[i],
            onclick: () => opts.onMove?.({ pile: i, take }),
          }, `${take}개`);
        }));
        buttons[i].style.visibility = opts.interactive || highlights.size ? 'visible' : 'hidden';
      }
    },
  };
}
