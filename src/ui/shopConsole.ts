// 런의 판 화면에서 여는 가게와, 지닌 유물을 눌렀을 때의 팝업. 메뉴와 같은 쇠 콘솔이다.
import { relicTexts } from '../content/ko/relics';
import { runUi } from '../content/ko/run';
import { ui } from '../content/ko/ui';
import { relicOf, resale } from '../run/relics';
import { SHOP_PARTS } from '../run/rules';
import { run } from '../run/run';
import { MENU_DIM, createConsole, type Console } from './console/console';
import { h } from './dom';

const goods = () => { const name = h('p', { class: 'goods-name' }), effect = h('p', { class: 'goods-effect' }); return { el: h('div', { class: 'goods' }, name, effect), name, effect }; };

/** changed는 영혼이나 유물이 바뀔 때마다 부른다 */
export function createShopConsole(changed: () => void): Console {
  const soul = h('p', { class: 'goods-name' }), reroll = h('button', { type: 'button', onclick: () => act(() => run.reroll()) });
  const rows = Array.from({ length: SHOP_PARTS + 1 }, (_, slot) => ({ ...goods(), button: h('button', { type: 'button', onclick: () => act(() => run.buy(slot)) }) }));
  const box: Console = createConsole({
    from: 'top', label: runUi.shop, dim: MENU_DIM, onCancel: () => box.close(),
    keys: h('div', { class: 'shop-keys' },
      h('div', { class: 'shop-head' }, h('p', { class: 'goods-name' }, runUi.shop), soul),
      ...rows.map((r) => h('div', { class: 'shop-row' }, r.el, r.button)),
      h('div', { class: 'shop-foot' }, reroll, h('button', { type: 'button', onclick: () => box.close() }, ui.close))),
  });
  function act(does: () => unknown) { does(); draw(); changed(); }
  function draw() {
    soul.textContent = ui.soul(String(run.soul())) + (run.spill() ? ` + ${run.spill()}` : '');
    rows.forEach((r, slot) => {
      const id = run.current().shop.stock[slot], no = run.cannotBuy(slot);
      r.name.textContent = id ? relicTexts[id].name : ''; r.effect.textContent = id ? relicTexts[id].effect : '';
      r.button.disabled = !!no;
      r.button.textContent = !id ? runUi.sold : no === 'full' ? runUi.slotsFull : no === 'poor' ? runUi.poor : runUi.price(relicOf(id).price);
    });
    reroll.textContent = `${runUi.reroll} ${runUi.price(run.rerollCost())}`; reroll.disabled = !run.canReroll();
  }
  return { ...box, get isOpen() { return box.isOpen; }, open() { draw(); box.open(); } };
}

/** 왼쪽 아래의 유물 칸들. 누르면 그 유물의 효과와 되팔기가 나온다 */
export function createRelicSlots(count: number, canOpen: () => boolean, changed: () => void) {
  const text = goods(), drop = h('button', { type: 'button', onclick: () => box.close(() => { run.drop(chosen); draw(); changed(); }) });
  let chosen = 0;
  const box: Console = createConsole({
    from: 'top', label: runUi.items(0, count), dim: MENU_DIM, onCancel: () => box.close(),
    keys: h('div', { class: 'shop-keys relic-keys' }, text.el, h('div', { class: 'shop-foot' }, drop, h('button', { type: 'button', onclick: () => box.close() }, ui.close))),
  });
  const slots = Array.from({ length: count }, (_, i) => h('button', { class: 'link relic-slot', type: 'button', 'data-popup-sound': true, onclick: () => {
    if (!canOpen()) return;
    const { id } = run.items()[i]; chosen = i;
    text.name.textContent = relicTexts[id].name; text.effect.textContent = relicTexts[id].effect;
    drop.textContent = relicOf(id).kind === 'rare' ? runUi.sell(resale(id)) : runUi.discard;
    box.open();
  } }, h('span', {})));
  function draw() {
    slots.forEach((slot, i) => {
      const item = run.items()[i];
      slot.disabled = !item;
      slot.firstElementChild!.textContent = item ? relicTexts[item.id].name + (item.id === 'funnel' && run.spill() ? ` ${run.spill()}` : item.left && item.left > 1 ? ` ×${item.left}` : '') : '';
    });
  }
  draw();
  return { el: h('div', { class: 'relic-slots' }, ...slots), slots, box, draw };
}
