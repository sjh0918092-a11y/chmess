// 런의 판 화면에서 여는 가게와, 지닌 유물을 눌렀을 때의 팝업. 메뉴와 같은 쇠 콘솔이다.
import { effectText, relicTexts } from '../content/ko/relics';
import { runUi } from '../content/ko/run';
import { ui } from '../content/ko/ui';
import { relicOf, resale, type RelicId } from '../run/relics';
import { SHOP_STOCK } from '../run/rules';
import { run } from '../run/run';
import { createConsole, type Console } from './console/console';
import { h } from './dom';
import { gearWidth, NAME_FONTS, NUMERALS, SIGN_FONT, faceMark, paintKey, paintReel, paintShop, type Face, type ShopLayout } from './shopArt';
import { NOTCH_MS, notchAt } from './side/counter';
import { dotGrid } from './side/grid';
import { RIM } from './side/plate';
import type { Look, Materials, Painter } from './side/paint';
import { materials, show } from './side/side';

/** 새로고침하면 계수기의 올림처럼 오른쪽 드럼부터 이만큼(ms) 사이를 두고 한 칸씩 넘어간다 */
const CARRY_MS = 400;
/** 산 자리가 빈칸으로 넘어가는 시간(ms) */
const STEP_MS = 420;
/** 산 자리: 처음엔 빠르고, 멎을 자리를 살짝 지났다가 돌아온다 */
const soldAt = (t: number) => { const k = Math.min(1, Math.max(0, t)), over = 1.008; return k < .88 ? over * (1 - (1 - k / .88) ** 2.2) : over - (over - 1) * (k - .88) / .12; };

/** 상점 탭의 판: 드럼 셋이 도는 기계. wait는 판이 다 뒤집힐 때까지 남은 시간이다. changed는 영혼이나 유물이 바뀔 때마다 부른다 */
export function createShopBoard(changed: () => void, wait: () => number) {
  const canvas = h('canvas', { class: 'shop-art', width: 1, height: 1, 'aria-hidden': 'true' }), reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const reroll = h('button', { class: 'shop-key shop-reroll', type: 'button', onclick: () => { if (busy() || !run.reroll()) return; spin(performance.now()); draw(); changed(); } });
  const slots = Array.from({ length: SHOP_STOCK }, (_, slot) => ({
    window: h('div', { class: 'shop-window' }), effect: h('p', { class: 'shop-effect' }),
    button: h('button', { class: 'shop-key', type: 'button', onclick: () => {
      if (busy()) return;
      const id = run.current().shop.stock[slot]; if (!run.buy(slot)) return;
      reels[slot] = { strip: [faceOf(id), faceOf(null)], at: performance.now(), ms: STEP_MS };
      draw(); changed();
    } }),
  }));
  const barrel = h('div', { class: 'shop-barrel' }, ...slots.map((s) => s.window)), sign = h('div', { class: 'shop-sign', role: 'heading', 'aria-label': runUi.shop });
  const paper = h('div', { class: 'shop-paper' });
  const keys = [...slots.map((s) => s.button), reroll];
  const el = h('div', { class: 'shop-board' }, canvas, sign, reroll, barrel, paper, h('div', { class: 'shop-prices' }, ...slots.map((s) => s.button)), h('div', { class: 'shop-effects' }, ...slots.map((s) => s.effect)));
  type Reel = { strip: Face[]; at: number; ms: number };
  const reels: (Reel | null)[] = slots.map(() => null), marks = new Map<string, Uint8Array>();
  let m: Materials | null = null, frame = 0, timer = 0, disposed = false, hidden = false, pressed: Element | null = null, base: { key: string; p: Painter; at: ShopLayout; dots: Uint8Array; tones: Uint8Array } | null = null;
  const BLANK: Face = { id: null, name: '' };
  const faceOf = (id: RelicId | null): Face => (id ? { id, name: relicTexts[id].name } : { id: null, name: runUi.sold });
  const busy = () => hidden || reels.some((r) => r && r.ms !== STEP_MS);

  /** 셋을 한 칸씩 넘긴다. 여러 칸을 훑고 지나가면 슬롯머신처럼 보인다 */
  function spin(at: number) {
    if (reduce.matches) return;
    run.current().shop.stock.forEach((id, i) => {
      reels[i] = { strip: [hidden ? BLANK : reels[i]?.strip.at(-1) ?? shown[i], faceOf(id)], at: at + (SHOP_STOCK - 1 - i) * CARRY_MS, ms: NOTCH_MS };
    });
  }
  let shown: Face[] = slots.map(() => BLANK);
  /** 상점 탭을 연다. 새로 들어온 물건이면 판이 다 뒤집힌 다음 드럼이 혼자 한 번 돈다 */
  function open() {
    clearTimeout(timer);
    hidden = !reduce.matches && run.shopIsNew();
    // 뒤집기는 이 화면을 다 바꾼 다음에 시작하므로, 남은 시간은 한 박자 뒤에 묻는다
    if (hidden) timer = window.setTimeout(() => {
      timer = window.setTimeout(() => { spin(performance.now()); hidden = false; run.seeShop(); draw(); }, wait() + 120);
    }, 0);
    draw();
  }
  function draw() {
    const { stock } = run.current().shop, still = !busy();
    // 값과 설명은 드럼 셋이 모두 멎은 다음 한 번에 나온다
    slots.forEach(({ button, effect }, slot) => {
      const id = stock[slot], no = run.cannotBuy(slot), name = id ? relicTexts[id].name : runUi.sold, text = id ? effectText(id) : '';
      effect.replaceChildren(...(still && id ? [h('b', {}, name), text] : [])); button.disabled = !still || !!no;
      button.dataset.price = still && id ? String(relicOf(id).price) : '';
      button.setAttribute('aria-label', !still || !id ? runUi.sold : `${name}. ${text} ${no === 'full' ? runUi.slotsFull : no === 'poor' ? runUi.poor : runUi.price(relicOf(id).price)}`);
    });
    reroll.dataset.price = String(run.rerollCost()); reroll.disabled = !still || !run.canReroll();
    reroll.setAttribute('aria-label', `${runUi.reroll} ${runUi.price(run.rerollCost())}`);
    ask();
  }
  function paint(now: number) {
    frame = 0;
    if (disposed || !m || !el.getClientRects().length) return;
    const grid = dotGrid(), sheet = grid.box(el.parentElement!.querySelector('.sheet-area')!), board = { x0: sheet.x0 - RIM.x, y0: sheet.y0 - RIM.top, x1: sheet.x1 + RIM.x, y1: sheet.y1 + RIM.bottom }, key = JSON.stringify([board, grid.width, grid.height, grid.device]);
    if (base?.key !== key) {
      const plate = grid.box(sign), at: ShopLayout = { board, barrel: grid.box(barrel), paper: grid.box(paper), windows: slots.map((s) => grid.box(s.window)), prices: slots.map((s) => grid.box(s.button)), reroll: grid.box(reroll), sign: { x: Math.round((plate.x0 + plate.x1) / 2), y: Math.round((plate.y0 + plate.y1) / 2) } };
      const p = paintShop(grid, at, m, runUi.shopBoard);
      base = { key, p, at, dots: p.dots.slice(), tones: p.tones.slice() }; marks.clear();
      const r = el.getBoundingClientRect();
      Object.assign(canvas.style, { width: `${p.width * grid.dot}px`, height: `${p.height * grid.dot}px`, left: `${grid.left + board.x0 * grid.dot - r.left}px`, top: `${grid.top + board.y0 * grid.dot - r.top}px` });
    }
    const { p, at } = base, { stock } = run.current().shop;
    p.dots.set(base.dots); p.tones.set(base.tones);
    let rolling = false, ended = false;
    at.windows.forEach((b, i) => {
      if (reels[i] && now - reels[i]!.at >= reels[i]!.ms) { reels[i] = null; ended = true; }
      const reel = reels[i], w = b.x1 - b.x0, high = b.y1 - b.y0, strip = reel?.strip ?? [hidden ? BLANK : faceOf(stock[i])];
      if (reel) rolling = true; else shown[i] = strip[0];
      const mark = (face: Face) => { const k = `${w},${high},${face.id},${face.name}`; let made = marks.get(k); if (!made) marks.set(k, made = faceMark(face, w - gearWidth(w) * 2, high)); return made; };
      // 위에서 아래로 돈다: 다음 칸은 위에 있다
      paintReel(p, b, reel ? -(reel.ms === STEP_MS ? soldAt((now - reel.at) / STEP_MS) : notchAt(now - reel.at)) : 0, (n) => mark(strip[-n] ?? (n > 0 ? BLANK : strip[strip.length - 1])));
    });
    if (ended) draw();
    keys.forEach((node, i) => {
      const look: Look = node.disabled ? 'off' : node === pressed ? 'press' : node.matches(':hover, :focus-visible') ? 'hot' : 'on';
      paintKey(p, i < slots.length ? at.prices[i] : at.reroll, look, 91 + i * 5, node.dataset.price ? Number(node.dataset.price) : null, node === reroll);
    });
    show(canvas, p);
    if (rolling) ask();
  }
  const ask = () => { if (!frame && !disposed) frame = requestAnimationFrame(paint); };
  const press = (e: Event) => { pressed = e.target instanceof Element ? e.target.closest('button') : null; ask(); }, release = () => { if (pressed) { pressed = null; ask(); } };
  el.addEventListener('pointerdown', press);
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) el.addEventListener(type, ask);
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, release);
  const sizes = new ResizeObserver(ask); sizes.observe(el);
  void Promise.all([materials(), ...NAME_FONTS.map((font) => document.fonts.load(font, '연')), document.fonts.load(NUMERALS, '0'), document.fonts.load(SIGN_FONT, 'S')]).then(([ready]) => { m = ready; base = null; ask(); });
  draw();
  return {
    el, open, draw,
    dispose() { disposed = true; clearTimeout(timer); cancelAnimationFrame(frame); sizes.disconnect(); for (const type of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(type, release); },
  };
}

/** 눌러서 쓰는 유물이 지금 어떤지. ready가 아니면 단추가 꺼진다. note는 남은 횟수처럼 그때그때 달라지는 말이다 */
export interface RelicUse { label: string; ready: boolean; note: string; go(): void }

/** 왼쪽 아래의 유물 칸들. 누르면 아래에서 콘솔이 올라와 효과와 사용, 되팔기가 나온다. use는 눌러서 쓰는 유물이면 돌려주고, canDrop이 아니면(도전 중) 되팔지 못한다 */
export function createRelicSlots(count: number, { canOpen, canDrop, use, changed }: { canOpen(): boolean; canDrop(): boolean; use(id: RelicId): RelicUse | null; changed(): void }) {
  const name = h('p', { class: 'tag' }), effect = h('p', { class: 'goods-effect' }), note = h('p', { class: 'goods-note' });
  const drop = h('button', { type: 'button', onclick: () => box.close(() => { run.drop(chosen); draw(); changed(); }) });
  const apply = h('button', { type: 'button', onclick: () => { const { id } = run.items()[chosen]; box.close(() => { const now = use(id); if (now?.ready) now.go(); draw(); }); } });
  let chosen = 0;
  const box: Console = createConsole({
    from: 'bottom', label: runUi.items(0, count), onCancel: () => box.close(),
    keys: h('div', { class: 'relic-keys' }, name, effect, note, h('div', { class: 'relic-foot' }, apply, drop, h('button', { type: 'button', onclick: () => box.close() }, ui.close))),
  });
  const slots = Array.from({ length: count }, (_, i) => h('button', { class: 'link relic-slot', type: 'button', 'data-popup-sound': true, onclick: () => {
    if (!canOpen()) return;
    const { id } = run.items()[i]; chosen = i;
    name.textContent = relicTexts[id].name; effect.textContent = effectText(id);
    drop.textContent = relicOf(id).kind === 'rare' ? runUi.sell(resale(id)) : runUi.discard; drop.hidden = !canDrop();
    refresh();
    box.open();
  } }, h('span', {})));
  /** 열어 둔 사이에 기계가 두면 쓸 수 있게 되기도 한다 */
  function refresh() {
    const item = run.items()[chosen], now = item ? use(item.id) : null;
    apply.hidden = !now; apply.disabled = !now?.ready; apply.textContent = now?.label ?? ''; note.textContent = now?.note ?? '';
  }
  function draw() {
    slots.forEach((slot, i) => {
      const item = run.items()[i], stored: Partial<Record<RelicId, number>> = { funnel: run.spill(), slipPrinter: run.refund(), tally: run.tally() };
      const kept = item ? stored[item.id] : 0, count = kept ? `${kept}` : item?.left && item.left > 1 ? `×${item.left}` : '';
      slot.disabled = !item; slot.dataset.relic = item?.id ?? ''; slot.dataset.count = count; // 그림은 side/side.ts가 그린다
      slot.firstElementChild!.textContent = item ? `${relicTexts[item.id].name} ${count}`.trim() : '';
    });
    if (box.isOpen) refresh();
  }
  draw();
  return { el: h('div', { class: 'relic-slots' }, ...slots), slots, box, draw };
}
