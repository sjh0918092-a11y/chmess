// 돌 주워서 던지기 화면: 위에 후공, 가운데 땅, 아래에 선공. 체력 눈금과 주머니 수를 보여 준다.
import type { Player } from '../core/types';
import type { StoneThrowState } from '../families/stonethrow';
import { h } from '../ui/dom';
import { createStonePile } from '../ui/stonePile';
import type { BoardView, ViewOptions } from './types';

const NAME = ['선공', '후공'];

export function createThrowView(): BoardView {
  const rows: Record<Player, HTMLElement> = { 0: h('div', { class: 'tp-row' }), 1: h('div', { class: 'tp-row' }) };
  const ground = h('div', { class: 'tp-ground' });
  const buttons = h('div', { class: 'take-buttons' });
  const el = h('div', { class: 'throw-view' }, rows[1], ground, rows[0], buttons);
  const icons = ([0, 1] as const).map((side) => createStonePile({ slots: 1, columns: 1, side, inline: true, className: 'stone-icon' }));
  let dots: ReturnType<typeof createStonePile> | null = null;

  function playerRow(s: StoneThrowState, p: Player) {
    const hp = h('span', { class: 'hp', 'aria-label': `체력 ${s.hp[p]}` });
    for (let i = 0; i < s.p.hp; i++)
      hp.append(h('span', { class: `tick${i < s.hp[p] ? ' on' : ''}` }));
    rows[p].className = `tp-row tp-p${p}${s.turn === p ? ' active' : ''}`;
    rows[p].replaceChildren(
      h('span', { class: 'tp-name' }, icons[p].el, ' ', NAME[p]),
      h('span', { class: 'tp-stat' }, h('span', { class: 'tp-label' }, '체력'), hp, h('span', { class: 'tp-num' }, String(s.hp[p]))),
      h('span', { class: 'tp-stat' }, h('span', { class: 'tp-label' }, '주머니'), h('span', { class: 'tp-num' }, String(s.pocket[p]))),
    );
  }

  return {
    el,
    dispose() { dots?.dispose(); icons.forEach((icon) => icon.dispose()); },
    update(raw, opts: ViewOptions) {
      const s = raw as StoneThrowState;
      Object.assign(el.dataset, {
        ground: String(s.ground), p0: String(s.pocket[0]), p1: String(s.pocket[1]),
        h0: String(s.hp[0]), h1: String(s.hp[1]), turn: String(s.turn),
      });
      const fx = opts.animate ? opts.effect : null;
      playerRow(s, 0);
      playerRow(s, 1);

      if (!dots) dots = createStonePile({ slots: s.p.ground, columns: 12, gap: 1, maxStoneSize: 10, className: 'tp-dots' });
      dots.update(s.ground);
      ground.className = `tp-ground${fx?.action === 'take' ? ' took' : ''}`;
      ground.replaceChildren(h('span', { class: 'tp-label' }, `땅 ${s.ground}`), dots.el);

      const hl = new Set((opts.highlight ?? []) as string[]);
      const legal = new Set(opts.interactive ? (['take', 'throw'] as const).filter((m) =>
        m === 'take' ? s.ground > 0 : s.pocket[s.turn] > 0) : []);
      buttons.replaceChildren(...(['take', 'throw'] as const).map((m) => {
        const b = h('button', { class: `btn take${hl.has(m) ? ' key' : ''}`, type: 'button', disabled: !legal.has(m) },
          m === 'take' ? `줍기 (${Math.min(s.p.take, s.ground)}개)` : '던지기');
        b.addEventListener('click', () => opts.onMove?.(m));
        return b;
      }));
      buttons.hidden = !opts.interactive && hl.size === 0;
    },
  };
}
