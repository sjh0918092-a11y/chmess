// 욕실 거울의 상점(런). 얼굴 없는 사람 둘레에 지난 런에서 이긴 판의 수(진리)만큼 눈이 뜬 다음, 거울에 김이 서리고 물건 셋이 닦여 나온다.
// 산 것은 다음 런에 지니고 시작하고, 남은 진리는 새 런을 시작하면 사라진다.
import entrancePhoto from '../assets/washstand.webp';
import photo from '../assets/bathroom.webp';
import rerollSprite from '../assets/reroll.svg?sprite';
import truthSprite from '../assets/truth.svg?sprite';
import { effectText, relicTexts } from '../content/ko/relics';
import { runUi } from '../content/ko/run';
import { ui } from '../content/ko/ui';
import { run } from '../run/run';
import { MIRROR_REROLL } from '../run/rules';
import { h } from './dom';
import { TICK } from './eyeball';
import { createMirrorGlass, dropOf, ICON } from './mirrorGlass';
import { eyeDelays } from './mirrorEyes';
import { createRoomPhoto } from './roomPhoto';
import { maskIcon } from './sprite';

/** 눈이 뜨기 전의 얼굴을 보여 주는 시간과, 다 뜬 눈을 보다가 김이 서리기까지의 시간(ms) */
const BLANK = 1100, STARE = 1100;
/** 입김이 번지는 장면들: [번진 반지름, 짙기] */
const BREATH = [[.3, .8], [.62, .95], [.95, 1], [1.3, 1], [1.6, 1]] as const;
/** 새 그림이 드러나는 장면들: [남은 입김의 짙기, 드러난 정도] */
const REVEAL = [[1, 0], [1, 0], [.85, 0], [.65, .2], [.45, .45], [.25, .7], [.1, .9], [0, 1]] as const;
/** 산 자리를 문지르는 장면의 수 */
const RUB = 5;

export interface MirrorShop {
  el: HTMLElement;
  /** 물건을 바꾸는 단추. 거울 밑의 다른 단추와 나란히 놓는다 */
  reroll: HTMLButtonElement;
  /** 거울 앞에 선다. 눈이 뜨고 김이 서려 물건이 나오면 onReady */
  look(onReady: () => void): void;
  dispose(): void;
}

/** onScale: 1920×1080의 한 픽셀이 화면에서 차지하는 크기와, 그 그림의 왼쪽 위(CSS 픽셀). 글과 단추를 거울에 맞추는 데 쓴다 */
export function createMirrorShop(onScale: (s: number, left: number, top: number) => void): MirrorShop {
  const shop = run.mirror, glass = createMirrorGlass(), { mist } = glass;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** 차례로 보여 줄 장면들. TICK마다 하나씩 한다 */
  const scenes: (() => void)[] = [];
  const timers: number[] = [];
  let timer = 0, ready = false, disposed = false, pointer: { x: number; y: number } | null = null;
  const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(() => { if (!disposed) fn(); }, ms)); };

  const digits = h('span', { class: 'mirror-digits' }), count = h('p', { class: 'mirror-truth', role: 'status' }, maskIcon(truthSprite, 38, 'soul-icon'), digits);
  const title = h('b'), effect = h('span'), sign = h('p', { class: 'mirror-sign', role: 'status' }, title, effect);
  const items = ICON.xs.map((x, slot) => {
    const price = h('span', { class: 'mirror-price' });
    const button = h('button', { class: 'mirror-item', type: 'button', style: `--x:${x}`, onclick: () => buy(slot) }, price) as HTMLButtonElement;
    const show = () => describe(slot), hide = () => describe(-1);
    button.addEventListener('pointerenter', show); button.addEventListener('pointerleave', hide);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(); }); button.addEventListener('blur', hide);
    return { button, price };
  });
  const board = h('div', { class: 'mirror-board' }, count, ...items.map((i) => i.button), sign);
  const reroll = h('button', { class: 'btn mirror-reroll', type: 'button', disabled: true, 'aria-label': `${runUi.reroll} ${runUi.truthPrice(MIRROR_REROLL)}`, onclick: change },
    maskIcon(rerollSprite, 38, 'soul-icon'), maskIcon(truthSprite, 38, 'soul-icon'), h('span', {}, String(MIRROR_REROLL))) as HTMLButtonElement;

  const room = createRoomPhoto(photo, 0.5, (at) => {
    glass.place(at);
    const dpr = window.devicePixelRatio || 1, s = at.scale / 1.5;
    onScale(s / dpr, at.left / dpr, (at.top + dropOf(at)) / dpr);
  });
  const entrance = createRoomPhoto(entrancePhoto, 0.5);
  const el = h('div', { class: 'bathroom mirror-shop' }, room.el, glass.el, board, entrance.el);

  const busy = () => scenes.length > 0;
  function describe(slot: number) {
    const id = slot < 0 || !ready || busy() ? null : shop.stock()[slot];
    sign.classList.toggle('on', !!id);
    if (id) { title.textContent = relicTexts[id].name; effect.textContent = effectText(id).replace('\n', ' '); }
  }
  /** 글과 단추를 지금 진열에 맞춘다. 김이 움직이는 동안에는 값을 감춘다 */
  function draw() {
    const truth = shop.truth(), stock = shop.stock();
    // 자릿수가 바뀌어도 상자가 움직이지 않게 늘 두 자리를 같은 폭의 칸에 적는다
    digits.replaceChildren(...String(truth).padStart(2, '0').split('').map((d) => h('i', {}, d)));
    count.setAttribute('aria-label', ui.truth(truth));
    board.classList.toggle('still', ready && !busy());
    items.forEach(({ button, price }, slot) => {
      const id = stock[slot], no = shop.cannotBuy(slot);
      button.hidden = !id;
      if (!id) return;
      button.setAttribute('aria-disabled', String(!!no));
      button.setAttribute('aria-label', `${relicTexts[id].name} ${runUi.truthPrice(shop.price(id))}. ${effectText(id).replace('\n', ' ')}`);
      price.replaceChildren(...(no === 'full' ? [runUi.slotsFull] : [maskIcon(truthSprite, 38, 'soul-icon'), String(shop.price(id))]));
    });
    reroll.disabled = !ready || !shop.canReroll(); // 움직이는 동안에는 눌러도 듣지 않을 뿐, 흐려지지 않는다
  }
  /** 장면들을 차례로 보여 주고 끝나면 then */
  function play(list: (() => void)[], then: () => void) {
    if (reduce.matches) { list.forEach((scene) => scene()); glass.paint(); then(); return; }
    scenes.push(...list.map((scene, i) => () => { scene(); glass.paint(); if (i === list.length - 1) finish = then; }));
  }
  let finish: (() => void) | null = null;
  function tick() {
    glass.lookAt(pointer);
    scenes.shift()?.();
    if (finish && !busy()) { const then = finish; finish = null; then(); }
  }
  /** 입김이 거울을 덮었다가, 지금 진열한 것이 닦여 나온다 */
  const breathe = (then: () => void) => play([
    ...BREATH.map(([reach, thick]) => () => Object.assign(mist, { reach, thick, covering: true })),
    ...REVEAL.map(([thick, shown], i) => () => { if (!i) glass.setStock(shop.stock()); Object.assign(mist, { thick, shown, covering: false, fogged: true }); if (!thick) mist.reach = 0; }),
  ], then);
  const settle = () => { draw(); describe(items.findIndex(({ button }) => button.matches(':hover'))); };

  function buy(slot: number) {
    if (!ready || busy() || !shop.buy(slot)) return;
    glass.open(shop.truth());
    play(Array.from({ length: RUB }, (_, i) => () => glass.wipe(slot, (i + 1) / RUB)), settle);
    draw(); describe(-1);
  }
  function change() {
    if (!ready || busy() || !shop.reroll()) return;
    glass.open(shop.truth());
    breathe(settle);
    draw(); describe(-1);
  }
  const follow = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
  window.addEventListener('pointermove', follow);
  draw();

  return {
    el, reroll,
    look(onReady) {
      timer = window.setInterval(tick, TICK);
      entrance.el.remove();
      const truth = shop.truth(), delays = eyeDelays(truth);
      let opened = 0;
      const fog = () => breathe(() => { ready = true; board.classList.add('on'); settle(); onReady(); });
      const next = () => {
        if (opened < truth) glass.open(++opened);
        if (opened < truth) later(next, delays[opened - 1]); else later(fog, STARE);
      };
      later(next, BLANK);
    },
    dispose() {
      disposed = true;
      window.clearInterval(timer);
      timers.forEach(clearTimeout);
      window.removeEventListener('pointermove', follow);
      room.dispose();
      entrance.dispose();
      el.remove();
    },
  };
}
