import { pileName, type TwoPilesMove, type TwoPilesParams, type TwoPilesState } from '../families/twopiles';
import { h } from '../ui/dom';
import { createStonePile } from '../ui/stonePile';
import { createSkullView } from './skullView';
import type { BoardView, ViewOptions } from './types';

export function createTwoPilesView(p: TwoPilesParams): BoardView {
  if (p.piles.length === 2 && p.piles.every(n => n <= 14)) return createSkullView(p);
  const size = Math.max(...p.piles);
  const name = (i: number) => pileName(p.piles.length, i);
  const piles = p.piles.map(() => createStonePile({ slots: size, columns: Math.min(size, 3), className: 'pile' }));
  const counts = p.piles.map(() => h('p', { class: 'pile-count' }));
  const buttons = p.piles.map(() => h('div', { class: 'heap-buttons' }));
  const el = h('div', { class: `two-pile-view${p.piles.length === 3 ? ' three' : ''}` }, ...p.piles.map((_n, i) =>
    h('section', { class: 'heap', 'aria-label': `${name(i)} 무더기` },
      h('p', { class: 'heap-name' }, name(i)), piles[i].el, counts[i], buttons[i])));

  return {
    el,
    dispose: () => piles.forEach((pile) => pile.dispose()),
    update(raw, opts: ViewOptions) {
      const s = raw as TwoPilesState;
      Object.assign(el.dataset, { piles: s.piles.join(','), turn: String(s.turn) });
      const highlights = new Set((opts.highlight as TwoPilesMove[] | undefined)?.map((m) => `${m.pile}:${m.take}`));
      for (let i = 0; i < p.piles.length; i++) {
        piles[i].update(s.piles[i]);
        counts[i].textContent = `${s.piles[i]}개`;
        buttons[i].replaceChildren(...Array.from({ length: p.piles[i] }, (_, j) => {
          const take = j + 1;
          return h('button', {
            class: `btn take${highlights.has(`${i}:${take}`) ? ' key' : ''}`,
            type: 'button', 'aria-label': `${name(i)} ${take}개`,
            disabled: !opts.interactive || take > s.piles[i],
            onclick: () => opts.onMove?.({ pile: i, take }),
          }, `${take}개`);
        }));
        buttons[i].style.visibility = opts.interactive || highlights.size ? 'visible' : 'hidden';
      }
    },
  };
}
