// 돌 가져가기 화면: 남은 돌을 늘어놓고, 가져갈 개수를 버튼으로 고른다.
import type { TakeawayState } from '../families/takeaway';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

export function createTakeView(n: number): BoardView {
  const pile = h('div', { class: 'pile', style: `--per-row:${Math.min(n, 6)}` });
  const count = h('p', { class: 'pile-count' });
  const buttons = h('div', { class: 'take-buttons' });
  const el = h('div', { class: 'take-view' }, pile, count, buttons);

  return {
    el,
    update(raw, opts: ViewOptions) {
      const s = raw as TakeawayState;
      el.dataset.left = String(s.left);
      el.dataset.turn = String(s.turn);
      pile.replaceChildren();
      // 빈 자리는 남겨 돌이 줄어도 판 높이를 유지한다.
      for (let i = 0; i < n; i++)
        pile.append(h('span', { class: 'pile-slot', 'aria-hidden': true },
          i < s.left ? h('span', { class: 'stone black' }) : null));
      count.textContent = `남은 돌 ${s.left}개`;
      const hl = new Set((opts.highlight ?? []) as number[]);
      buttons.replaceChildren();
      for (let k = 1; k <= s.p.maxTake; k++) {
        const b = h('button', {
          class: `btn take${hl.has(k) ? ' key' : ''}`, type: 'button',
          disabled: !opts.interactive || k > s.left,
        }, `${k}개`);
        b.addEventListener('click', () => opts.onMove?.(k));
        buttons.append(b);
      }
      buttons.hidden = !opts.interactive && hl.size === 0;
    },
  };
}
