// 런의 층 화면: 세트와 관문을 늘어놓고 둘 판을 고른다. 아직 그림 없이 글자뿐이라 좁은 화면 목차의 모양을 빌린다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { runUi } from '../../content/ko/run';
import { ui } from '../../content/ko/ui';
import { relicTexts } from '../../content/ko/relics';
import { relicOf, resale, type RelicId } from '../../run/relics';
import { RUN_SLOTS, RUN_WIN_REWARD, floorPlans } from '../../run/rules';
import { run, type Place } from '../../run/run';
import { placeHash, placeNumber } from '../../run/session';
import { h } from '../dom';
import { createQuit } from '../quitRun';
import { soulBadge, soulNumber } from '../soul';

function row(at: Place, floor: number): HTMLElement {
  const state = run.state(at);
  const tag = state === 'won' ? runUi.won : state === 'locked' ? runUi.locked : runUi.reward(RUN_WIN_REWARD);
  return h('button', {
    class: `level-row${state === 'open' ? '' : ' locked'}`, type: 'button', disabled: state !== 'open', onclick: () => go(placeHash(at)),
  },
    h('span', { class: 'num' }, ui.levelLabel(floor + 1, placeNumber(at).index)),
    h('span', { class: 'leader', 'aria-hidden': 'true' }),
    h('span', { class: 'tag' }, tag));
}

/** 유물 한 줄: 이름과 효과, 오른쪽에 버튼 */
const relicRow = (id: RelicId | null, blank: string, button?: HTMLElement, note = '') => h('div', { class: `relic-row${id ? '' : ' blank'}` },
  h('div', {}, h('p', { class: 'name' }, id ? relicTexts[id].name : blank, note ? h('span', { class: 'fine' }, note) : null),
    id ? h('p', { class: 'fine' }, relicTexts[id].effect) : null),
  button);

/** 가게와 지닌 유물. 사거나 팔 때마다 changed를 부르고 스스로 다시 그린다 */
function shopColumn(changed: () => void): HTMLElement {
  const el = h('div', { class: 'floor-shop' });
  const act = (does: () => unknown) => () => { does(); draw(); changed(); };
  /** 되돌릴 수 없으므로 한 번 누르면 묻고, 3초 안에 다시 눌러야 한다 */
  const dropButton = (id: RelicId, index: number) => {
    const text = relicOf(id).kind === 'rare' ? runUi.sell(resale(id)) : runUi.discard, drop = act(() => run.drop(index));
    let armed = false;
    const button = h('button', { class: 'btn', type: 'button', 'aria-label': `${relicTexts[id].name} ${text}`, onclick: () => {
      if (armed) { drop(); return; }
      armed = true; button.textContent = runUi.sure(text);
      window.setTimeout(() => { armed = false; button.textContent = text; }, 3000);
    } }, text);
    return button;
  };
  function draw() {
    const { stock } = run.current().shop, items = run.items(), cost = run.rerollCost();
    const buyButton = (id: RelicId, slot: number) => {
      const no = run.cannotBuy(slot), text = no === 'full' ? runUi.slotsFull : no === 'poor' ? runUi.poor : runUi.price(relicOf(id).price);
      return h('button', { class: 'btn', type: 'button', disabled: !!no, 'aria-label': `${relicTexts[id].name} ${text}`, onclick: act(() => run.buy(slot)) }, text);
    };
    el.replaceChildren(
      h('section', { class: 'chapter' },
        h('h2', {}, runUi.shop, h('button', { class: 'link', type: 'button', disabled: !run.canReroll(), onclick: act(() => run.reroll()) }, `${runUi.reroll} ${runUi.price(cost)}`)),
        ...stock.map((id, slot) => relicRow(id, runUi.sold, id ? buyButton(id, slot) : undefined, id && run.cannotBuy(slot) ? runUi.price(relicOf(id).price) : ''))),
      h('section', { class: 'chapter' },
        h('h2', {}, runUi.items(items.length, RUN_SLOTS)),
        ...Array.from({ length: RUN_SLOTS }, (_, i) => {
          const item = items[i];
          if (!item) return relicRow(null, runUi.empty);
          return relicRow(item.id, '', dropButton(item.id, i), item.id === 'funnel' ? runUi.spill(run.spill()) : item.left && item.left > 1 ? runUi.left(item.left) : '');
        })));
  }
  draw();
  return el;
}

export function floorScreen(): Screen {
  const { floors, floor } = run.current(), { sets } = floors[floor], quit = createQuit();
  const soul = h('span', {}), showSoul = () => { const n = run.soul(); soul.replaceChildren(soulBadge(n, { label: ui.soul(soulNumber(n)) })); };
  showSoul();
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && quit.isOpen) quit.close(); };
  window.addEventListener('keydown', key);
  return {
    dispose() { quit.dispose(); window.removeEventListener('keydown', key); },
    el: h('div', { class: 'screen page floor-screen' },
      h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, `${floor + 1} / ${floorPlans.length}`)),
      h('nav', { class: 'topnav' },
        h('button', { class: 'link', type: 'button', onclick: () => go('') }, '← ' + ui.home),
        h('button', { class: 'link', type: 'button', 'data-popup-sound': true, onclick: () => quit.open() }, runUi.quit)),
      h('h1', { class: 'page-title' }, runUi.floor(floor + 1), soul),
      h('div', { class: 'floor-columns' }, h('div', { class: 'chapters' },
        ...sets.map((set, s) => h('section', { class: 'chapter' },
          h('h2', {}, runUi.set(s + 1)),
          ...set.map((_, room) => row({ set: s, room }, floor)))),
        h('section', { class: 'chapter' },
          h('h2', {}, runUi.gate),
          row('gate', floor),
          run.gateOpen() ? null : h('p', { class: 'fine' }, runUi.gateLocked))),
        shopColumn(showSoul)),
      quit.el),
  };
}
