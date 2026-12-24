// 절단 화면: 육손 두 개에서 무작위 순서로 손가락을 자른다. 규칙은 돌 가져가기와 같다.
import type { TakeawayState } from '../families/takeaway';
import handUrl from '../assets/hand-parts/hand.png';
import { h } from '../ui/dom';
import {
  HANDS_HEIGHT, HANDS_WIDTH, PULL, fingerDirection, fingerPiece, handsLayout, nextFingers, shuffledFingers,
  type HandPiece,
} from '../ui/handPartsLayout';
import { recolorSheet } from '../ui/recolorSheet';
import type { BoardView, ViewOptions } from './types';

const DURATION = 420, STAGGER = 60, BLINK = 350;

export function createFingerView(): BoardView {
  const canvas = h('canvas', { class: 'finger-canvas', role: 'img', 'aria-label': '손가락이 여섯 개씩 달린 두 손' });
  const sizer = h('div', { class: 'finger-sizer', 'aria-hidden': 'true' });
  const count = h('p', { class: 'pile-count' });
  const buttons = h('div', { class: 'take-buttons', role: 'group', 'aria-label': '자를 손가락 개수' });
  const el = h('div', { class: 'finger-view' }, sizer, canvas, count, buttons);
  // 순서는 화면에 들어올 때 한 번만 섞는다. 국면과 기보에는 개수만 있으면 된다.
  const order = shuffledFingers();
  const context = canvas.getContext('2d')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sheet: HTMLCanvasElement | null = null;
  let state: TakeawayState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover = 0, hoverStart = 0;
  let cutting: { fingers: number[]; start: number } | null = null;
  let frame = 0, scale = 1, disposed = false;

  function drawPiece(p: HandPiece, dx = 0, dy = 0) {
    const x = (p.x + dx) * scale, y = (p.y + dy) * scale, w = p.w * scale;
    context.save();
    context.translate(p.flip ? x + w : x, y);
    if (p.flip) context.scale(-1, 1);
    context.drawImage(sheet!, p.sx, p.sy, p.w, p.h, 0, 0, w, p.h * scale);
    context.restore();
  }

  function render(now = performance.now()) {
    cancelAnimationFrame(frame); frame = 0;
    if (disposed || !sheet || !state) return;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const present = nextFingers(order, state.left);
    // 고른 손가락은 단면과 번갈아 깜빡여 어디가 잘리는지 보여 준다.
    const preview = hover && options.interactive && !cutting ? nextFingers(order, state.left, hover) : [];
    const blinking = preview.length > 0 && !reducedMotion.matches;
    const off = blinking && Math.floor((now - hoverStart) / BLINK) % 2 === 1;
    for (const piece of handsLayout(i => present.includes(i) && !(off && preview.includes(i)))) drawPiece(piece);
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
      drawPiece(fingerPiece(finger), Math.round(dx * move), Math.round(dy * move));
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
  void recolorSheet(handUrl, '--light').then(loaded => {
    if (disposed) return;
    sheet = loaded; el.dataset.loaded = 'true'; resize();
  }).catch(() => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '손을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  });

  return {
    el,
    update(raw, opts) {
      const next = raw as TakeawayState;
      const old = state;
      const changed = old?.left !== next.left;
      options = opts;
      if (changed) {
        cutting = null; hover = 0;
        if (old && next.left < old.left && opts.animate && !reducedMotion.matches && sheet)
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
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', align, true);
    },
  };
}
