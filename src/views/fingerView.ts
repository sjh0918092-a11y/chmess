// 절단 화면: 해부도에 그려진 육손 두 개에서 무작위 순서로 손가락을 자른다. 규칙은 돌 가져가기와 같다.
import type { TakeawayState } from '../families/takeaway';
import plateUrl from '../assets/hand-parts/plate.png';
import { h } from '../ui/dom';
import { loadImage } from '../ui/grayImage';
import { HANDS_HEIGHT, HANDS_WIDTH, PULL, fingerDirection, nextFingers, shuffledFingers } from '../ui/handPartsLayout';
import { composeHands, pieceOfHand, readHandPlate, type HandPlate } from '../ui/handPlate';
import { createPlatePage } from '../ui/platePage';
import type { BoardView, ViewOptions } from './types';

const DURATION = 420, STAGGER = 60, BLINK = 350;

export function createFingerView(): BoardView {
  const canvas = h('canvas', { class: 'finger-canvas', role: 'img', 'aria-label': '손가락이 여섯 개씩 달린 두 손' });
  const sizer = h('div', { class: 'finger-sizer', 'aria-hidden': 'true' });
  const count = h('p', { class: 'pile-count' });
  const buttons = h('div', { class: 'take-buttons', role: 'group', 'aria-label': '자를 손가락 개수' });
  const page = createPlatePage();
  const el = h('div', { class: 'finger-view' }, page.el, sizer, canvas, count, buttons);
  // 순서는 화면에 들어올 때 한 번만 섞는다. 국면과 기보에는 개수만 있으면 된다.
  const order = shuffledFingers();
  const context = canvas.getContext('2d')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let plate: HandPlate | null = null;
  /** 이미 합쳐 둔 그림들. 남은 손가락이나 떨어져 나가는 손가락마다 한 장 */
  const pictures = new Map<string, HTMLCanvasElement>();
  let state: TakeawayState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover = 0, hoverStart = 0;
  let cutting: { fingers: number[]; start: number } | null = null;
  let frame = 0, scale = 1, disposed = false;

  function picture(key: string, make: () => Uint8Array): HTMLCanvasElement {
    const ready = pictures.get(key);
    if (ready) return ready;
    const target = document.createElement('canvas'), dots = make(), theme = getComputedStyle(el);
    target.width = HANDS_WIDTH; target.height = HANDS_HEIGHT;
    const rgb = (name: string) => { const v = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v & 0xff00) | v >> 16) >>> 0; };
    const colors = [0, rgb('--bg'), rgb('--ink')], to = target.getContext('2d')!, image = to.createImageData(HANDS_WIDTH, HANDS_HEIGHT), out = new Uint32Array(image.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = colors[dots[i]];
    to.putImageData(image, 0, 0);
    if (pictures.size > 24) pictures.clear();
    pictures.set(key, target);
    return target;
  }
  const draw = (from: HTMLCanvasElement, dx = 0, dy = 0) => context.drawImage(from, dx * scale, dy * scale, HANDS_WIDTH * scale, HANDS_HEIGHT * scale);

  function render(now = performance.now()) {
    cancelAnimationFrame(frame); frame = 0;
    if (disposed || !plate || !state) return;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const present = nextFingers(order, state.left);
    // 고른 손가락은 잘린 모습과 번갈아 깜빡여 어디가 잘리는지 보여 준다.
    const preview = hover && options.interactive && !cutting ? nextFingers(order, state.left, hover) : [];
    const blinking = preview.length > 0 && !reducedMotion.matches;
    const off = blinking && Math.floor((now - hoverStart) / BLINK) % 2 === 1;
    const shown = present.filter(i => !(off && preview.includes(i))).sort((a, b) => a - b);
    draw(picture(shown.join(' '), () => composeHands(plate!, i => shown.includes(i))));
    if (!cutting) {
      if (blinking) frame = requestAnimationFrame(render);
      return;
    }
    // 잘린 손가락은 손끝 쪽으로 떨어져 나간 자리에서 흐려진다.
    const elapsed = now - cutting.start;
    cutting.fingers.forEach((finger, i) => {
      const t = Math.max(0, Math.min(1, (elapsed - i * STAGGER) / DURATION));
      const [dx, dy] = fingerDirection(finger);
      const move = Math.min(1, t / .5) * PULL;
      context.globalAlpha = 1 - Math.max(0, (t - .5) / .5);
      draw(picture(`piece ${finger}`, () => pieceOfHand(plate!, finger)), Math.round(dx * move), Math.round(dy * move));
    });
    context.globalAlpha = 1;
    if (elapsed >= DURATION + (cutting.fingers.length - 1) * STAGGER) {
      cutting = null;
      refreshButtons();
      render();
    } else frame = requestAnimationFrame(render);
  }

  function preview(take: number) {
    if (cutting) return;
    if (take !== hover) hoverStart = performance.now();
    hover = take;
    render();
  }

  const usable = (take: number) => options.interactive && !cutting && take <= (state?.left ?? 0);

  function refreshButtons() {
    if (!state) return;
    const highlight = new Set((options.highlight ?? []) as number[]);
    if (buttons.childElementCount !== state.p.maxTake) {
      buttons.replaceChildren(...Array.from({ length: state.p.maxTake }, (_, i) => {
        const take = i + 1;
        return h('button', {
          class: 'btn take', type: 'button', 'aria-label': `손가락 ${take}개 자르기`,
          onpointerenter: () => { if (usable(take)) preview(take); },
          onpointerleave: () => preview(0),
          onfocus: () => { if (usable(take)) preview(take); },
          onblur: () => preview(0),
          onclick: () => { if (usable(take)) options.onMove?.(take); },
        }, `${take}개`);
      }));
    }
    [...buttons.children].forEach((button, i) => {
      (button as HTMLButtonElement).disabled = !usable(i + 1);
      button.classList.toggle('key', highlight.has(i + 1));
    });
    buttons.hidden = !options.interactive && highlight.size === 0;
  }

  /** 원본 한 픽셀이 물리 픽셀에 정확히 놓이게 한다. */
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
    scale = Math.max(1, Math.floor(Math.min(sizer.clientWidth / HANDS_WIDTH, sizer.clientHeight / HANDS_HEIGHT) * dpr));
    canvas.width = HANDS_WIDTH * scale; canvas.height = HANDS_HEIGHT * scale;
    // 좁은 창에서는 1배도 넘치므로, 그때만 부드럽게 줄여 폭에 맞춘다.
    const shrink = Math.min(1, sizer.clientWidth * dpr / canvas.width);
    canvas.style.width = `${canvas.width / dpr * shrink}px`; canvas.style.height = `${canvas.height / dpr * shrink}px`;
    canvas.style.imageRendering = shrink < 1 ? 'auto' : '';
    align();
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(sizer);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', align, true);
  void loadImage(plateUrl).then(image => {
    if (disposed) return;
    const reader = document.createElement('canvas'), from = reader.getContext('2d', { willReadFrequently: true })!;
    reader.width = image.naturalWidth; reader.height = image.naturalHeight;
    from.drawImage(image, 0, 0);
    plate = readHandPlate(from.getImageData(0, 0, reader.width, reader.height)); el.dataset.loaded = 'true'; resize();
  }).catch(() => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '손을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  });

  return {
    el, photo: true, page: page.el,
    update(raw, opts) {
      const next = raw as TakeawayState;
      const old = state;
      const changed = old?.left !== next.left;
      options = opts;
      if (changed) {
        cutting = null; hover = 0;
        if (old && next.left < old.left && opts.animate && !reducedMotion.matches && plate)
          cutting = { fingers: nextFingers(order, old.left, old.left - next.left), start: performance.now() };
      }
      state = next;
      Object.assign(el.dataset, { left: String(next.left), turn: String(next.turn) });
      canvas.setAttribute('aria-label', `두 손에 남은 손가락 ${next.left}개`);
      count.textContent = `남은 손가락 ${next.left}개`;
      refreshButtons();
      render();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); page.dispose();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', align, true);
    },
  };
}
