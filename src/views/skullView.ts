import type { TwoPilesMove, TwoPilesParams, TwoPilesState } from '../families/twopiles';
import { h } from '../ui/dom';
import { createKeys } from '../ui/side/keys';
import { loadSkull } from '../ui/skullParts';
import { createSkullStencil } from '../ui/skullStencil';
import { SKULL_PARTS } from '../ui/skullPartsLayout';
import { remainingTeeth } from '../ui/skullTeeth';
import type { BoardView, ViewOptions } from './types';

// 그림의 위아래 빈 픽셀을 덜어 실제 뼈가 차지하는 높이에 맞춘다.
const WIDTH = 140, HEIGHT = 218, TOP = 5, JAW = 28, JAW_HALF = 52;
// 이를 뿌리 쪽에서 조금 빼내 더 길게 드러낸다.
const EXPOSE = 3, PULL = 23;
const NAMES = ['위턱', '아래턱'];
const TEETH = SKULL_PARTS.filter(name => name.startsWith('tooth_'));
const EXPOSED = Object.fromEntries(TEETH.map(name => [name, { y: name.startsWith('tooth_upper_') ? EXPOSE : -EXPOSE }]));
const DURATION = 420, STAGGER = 25;

export function createSkullView(p: TwoPilesParams): BoardView {
  const canvas = h('canvas', { class: 'skull-canvas', role: 'img', 'aria-label': '이빨을 뽑을 해골' });
  const stage = h('div', { class: 'skull-stage' }, canvas);
  const sizer = h('div', { class: 'skull-sizer', 'aria-hidden': 'true' });
  const counts = NAMES.map(() => h('span', { class: 'pile-count' }));
  const groups = NAMES.map(name => h('div', { class: 'heap-buttons skull-buttons', role: 'group', 'aria-label': `${name}에서 뽑을 개수` }));
  const drums = NAMES.map((name, i) => h('p', { class: i ? 'skull-lower' : 'skull-upper', 'aria-label': `${name}에 남은 이빨` }, counts[i], h('span', { class: 'unit' }, '개')));
  const keys = createKeys(groups, drums);
  const el = h('div', { class: 'skull-view' }, keys.el,
    h('div', { class: 'skull-counts' }, ...drums),
    stage, sizer,
    h('div', { class: 'skull-controls' }, ...groups.map((group, i) =>
      h('div', { class: i ? 'skull-lower' : 'skull-upper' }, group))));
  const context = canvas.getContext('2d')!;
  let skull: ReturnType<typeof createSkullStencil> | null = null;
  let state: TwoPilesState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover: TwoPilesMove | null = null;
  let hoverStart = 0;
  let extraction: { names: string[]; pile: number; start: number } | null = null;
  let frame = 0, scale = 1, disposed = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function visibleTeeth() {
    return state ? state.piles.flatMap((n, i) => remainingTeeth(i, p.piles[i], n)) : [];
  }

  function render(now = performance.now()) {
    cancelAnimationFrame(frame); frame = 0;
    if (disposed || !skull || !state) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const visible = visibleTeeth();
    const preview = hover && options.interactive && !extraction
      ? remainingTeeth(hover.pile, p.piles[hover.pile], state.piles[hover.pile]).slice(0, hover.take) : [];
    const blinking = preview.length > 0 && !reducedMotion.matches;
    const blinkOff = blinking && Math.floor((now - hoverStart) / 350) % 2 === 1;
    skull.draw(context, -30 * scale, -TOP * scale, scale, {
      jaw: { y: JAW }, parts: EXPOSED, outlineTeeth: true,
      hidden: TEETH.filter(name => !visible.includes(name) || (blinkOff && preview.includes(name))),
    });
    // 마우스와 키보드로 고른 치아만 천천히 깜빡인다. 미리보기에서는 움직이지 않는다.
    if (!extraction) {
      if (blinking) frame = requestAnimationFrame(render);
      return;
    }
    const elapsed = now - extraction.start;
    extraction.names.forEach((name, i) => {
      const t = Math.max(0, Math.min(1, (elapsed - Math.min(i * STAGGER, 100)) / DURATION));
      const direction = extraction!.pile === 0 ? 1 : -1;
      // 뿌리가 보일 때까지 뽑은 뒤 그 자리에서 흐려진다. 다른 조각보다 앞에 그린다.
      const pull = (EXPOSE + Math.min(1, t / .6) * (PULL - EXPOSE)) * direction;
      const fade = Math.max(0, (t - .6) / .4);
      context.globalAlpha = 1 - fade;
      skull!.draw(context, -30 * scale, -TOP * scale, scale, {
        jaw: { y: JAW }, outlineTeeth: true, hidden: SKULL_PARTS.filter(part => part !== name),
        parts: { [name]: { y: Math.round(pull) } },
      });
    });
    context.globalAlpha = 1;
    if (elapsed >= DURATION + Math.min((extraction.names.length - 1) * STAGGER, 100)) {
      extraction = null;
      el.classList.remove('extracting');
      refreshButtons();
      render();
    } else frame = requestAnimationFrame(render);
  }

  function preview(move: TwoPilesMove | null) {
    if (extraction) return;
    if (move?.pile !== hover?.pile || move?.take !== hover?.take) hoverStart = performance.now();
    hover = move;
    render();
  }

  function refreshButtons() {
    if (!state) return;
    groups.forEach((group, i) => {
      for (const button of group.querySelectorAll<HTMLButtonElement>('button')) {
        const take = Number(button.dataset.take);
        button.disabled = !options.interactive || !!extraction || take > state!.piles[i];
        button.classList.toggle('key', !!(options.highlight as TwoPilesMove[] | undefined)?.some(m => m.pile === i && m.take === take));
      }
    });
  }

  groups.forEach((group, pile) => group.style.setProperty('--n', String(p.piles[pile])));
  groups.forEach((group, pile) => group.append(...Array.from({ length: p.piles[pile] }, (_, j) => {
    const take = j + 1, move = { pile, take };
    return h('button', {
      class: 'btn take', type: 'button', 'data-take': take,
      'aria-label': `${NAMES[pile]}에서 이빨 ${take}개 뽑기`,
      onpointerenter: () => { if (options.interactive && !extraction && take <= (state?.piles[pile] ?? 0)) preview(move); },
      onpointerleave: () => preview(null),
      onfocus: () => preview(move), onblur: () => preview(null),
      onclick: () => {
        if (options.interactive && !extraction && take <= (state?.piles[pile] ?? 0)) options.onMove?.(move);
      },
    }, String(take));
  })));

  function align() {
    if (disposed) return;
    canvas.style.left = canvas.style.top = '0px';
    const dpr = window.devicePixelRatio || 1, rect = canvas.getBoundingClientRect();
    const x = rect.left + window.scrollX, y = rect.top + window.scrollY;
    canvas.style.left = `${Math.round(x * dpr) / dpr - x}px`;
    canvas.style.top = `${Math.round(y * dpr) / dpr - y}px`;
  }

  function resize() {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    const style = getComputedStyle(el);
    const controlsWidth = parseFloat(style.getPropertyValue('--skull-controls-width'));
    const gap = parseFloat(style.getPropertyValue('--skull-gap'));
    // 조작부는 머리보다 낮게 있다. 턱 너비를 기준으로 간격을 잡아 머리 위 공간까지 좁히지 않는다.
    const room = Math.min(sizer.clientWidth / WIDTH, (sizer.clientWidth / 2 - controlsWidth - gap) / JAW_HALF);
    scale = Math.max(1, Math.floor(Math.min(room, sizer.clientHeight / HEIGHT) * dpr));
    const bottomRoom = (unit: number) => {
      const height = HEIGHT * unit;
      const lowerCenter = Math.max(height * .86 + 12, height * .66 + 60);
      return Math.max(0, Math.ceil(lowerCenter + groups[1].offsetHeight / 2 + 4 - height));
    };
    while (scale > 1 && HEIGHT * scale / dpr + bottomRoom(scale / dpr) > sizer.clientHeight) scale--;
    canvas.width = WIDTH * scale; canvas.height = HEIGHT * scale;
    canvas.style.width = `${canvas.width / dpr}px`; canvas.style.height = `${canvas.height / dpr}px`;
    el.style.setProperty('--skull-height', `${canvas.height / dpr}px`);
    el.style.setProperty('--skull-jaw-half', `${JAW_HALF * scale / dpr}px`);
    el.style.paddingBottom = `${bottomRoom(scale / dpr)}px`;
    align(); keys.repaint();
    // 연출 중에는 기존 rAF가 다음 프레임에 다시 그린다.
    if (!extraction) render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(sizer);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', align, true);
  void loadSkull('--light').then(loaded => {
    if (disposed) return;
    skull = createSkullStencil(loaded); el.dataset.loaded = 'true'; resize();
  }).catch(() => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '해골을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  });

  return {
    el, photo: true,
    update(raw, opts) {
      const next = raw as TwoPilesState;
      const changed = !state || next.piles.some((n, i) => n !== state!.piles[i]);
      const old = state;
      options = opts;
      if (changed) {
        cancelAnimationFrame(frame); extraction = null; hover = null;
        if (old && opts.animate && !reducedMotion.matches && skull) {
          const pile = next.piles.findIndex((n, i) => n < old.piles[i]);
          if (pile >= 0 && next.piles.every((n, i) => i === pile || n === old.piles[i])) {
            extraction = { pile, start: performance.now(), names: remainingTeeth(pile, p.piles[pile], old.piles[pile]).slice(0, old.piles[pile] - next.piles[pile]) };
          }
        }
      }
      state = next;
      Object.assign(el.dataset, { piles: next.piles.join(','), turn: String(next.turn) });
      canvas.setAttribute('aria-label', `해골: 윗니 ${next.piles[0]}개, 아랫니 ${next.piles[1]}개`);
      counts.forEach((count, i) => { count.textContent = String(next.piles[i]); });
      el.classList.toggle('extracting', !!extraction);
      refreshButtons();
      // AI가 생각 중으로 바뀌는 같은 국면 갱신은 진행 중인 연출을 끊지 않는다.
      if (changed || !extraction) render();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); keys.dispose();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', align, true);
    },
  };
}
