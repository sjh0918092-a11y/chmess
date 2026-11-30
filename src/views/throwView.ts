// 돌 주워서 던지기 화면: 위에 후공, 가운데 땅, 아래에 선공. 체력 눈금과 주머니 수를 보여 준다.
import type { Player } from '../core/types';
import type { StoneThrowState } from '../families/stonethrow';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

const NAME = ['선공', '후공'];

export function createThrowView(): BoardView {
  const rows: Record<Player, HTMLElement> = { 0: h('div', { class: 'tp-row' }), 1: h('div', { class: 'tp-row' }) };
  const ground = h('div', { class: 'tp-ground' });
  const buttons = h('div', { class: 'take-buttons' });
  const el = h('div', { class: 'throw-view' }, rows[1], ground, rows[0], buttons);

  function playerRow(s: StoneThrowState, p: Player, hit: boolean) {
    const hp = h('span', { class: 'hp', 'aria-label': `체력 ${s.hp[p]}` });
    for (let i = 0; i < s.p.hp; i++)
      hp.append(h('span', { class: `tick${i < s.hp[p] ? ' on' : ''}${hit && i === s.hp[p] ? ' hit' : ''}` }));
    rows[p].className = `tp-row tp-p${p}${s.turn === p ? ' active' : ''}`;
    rows[p].replaceChildren(
      h('span', { class: 'tp-name' }, h('span', { class: `stone ${p === 0 ? 'black' : 'white'} tiny` }), ' ', NAME[p]),
      h('span', { class: 'tp-stat' }, h('span', { class: 'tp-label' }, '체력'), hp, h('span', { class: 'tp-num' }, String(s.hp[p]))),
      h('span', { class: 'tp-stat' }, h('span', { class: 'tp-label' }, '주머니'), h('span', { class: 'tp-num' }, String(s.pocket[p]))),
    );
  }

  return {
    el,
    update(raw, opts: ViewOptions) {
      const s = raw as StoneThrowState;
      Object.assign(el.dataset, {
        ground: String(s.ground), p0: String(s.pocket[0]), p1: String(s.pocket[1]),
        h0: String(s.hp[0]), h1: String(s.hp[1]), turn: String(s.turn),
      });
      const fx = opts.animate ? opts.effect : null;
      const target = fx?.action === 'throw' && fx.by !== undefined ? ((1 - fx.by) as Player) : null;
      playerRow(s, 0, target === 0);
      playerRow(s, 1, target === 1);

      const dots = h('span', { class: 'tp-dots', 'aria-hidden': true });
      for (let i = 0; i < s.p.ground; i++)
        dots.append(h('span', { class: `dot${i >= s.ground ? ' spent' : ''}` }));
      ground.className = `tp-ground${fx?.action === 'take' ? ' took' : ''}`;
      ground.replaceChildren(h('span', { class: 'tp-label' }, `땅 ${s.ground}`), dots);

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
