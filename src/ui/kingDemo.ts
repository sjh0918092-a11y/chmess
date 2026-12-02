import kingSprite from '../assets/king.svg';
import { h } from './dom';

const DIRECTIONS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
] as const;
const MOVE_MS = 900;
const REST_MS = 1100;

/** A five-square camera window over an infinite checkerboard; the king stays centered. */
export function createKingDemo() {
  const surface = h('div', { class: 'king-surface' });
  const piece = h('img', { class: 'king-piece', src: kingSprite, alt: '', draggable: 'false' });
  const windowEl = h('div', { class: 'king-window' }, surface, piece);
  const el = h('div', { class: 'king-demo' }, windowEl);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let tile = 0;
  let cameraX = 0;
  let cameraY = 0;
  let timer: number | null = null;
  let animation: Animation | null = null;
  let disposed = false;

  function stop() {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = null;
    }
  }

  function schedule() {
    if (!disposed && tile > 0 && !document.hidden && !reduce.matches) {
      timer = window.setTimeout(move, REST_MS);
    }
  }

  function move() {
    timer = null;
    if (disposed || document.hidden || reduce.matches) return;
    const [x, y] = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
    const dx = x * 2;
    const dy = y * 2;
    // Two squares of overscan on every side keep the entire 5×5 window covered.
    animation = surface.animate([
      { transform: 'translate(0px, 0px)' },
      { transform: `translate(${-dx * tile}px, ${-dy * tile}px)` },
    ], { duration: MOVE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    animation.onfinish = () => {
      cameraX += dx;
      cameraY += dy;
      el.dataset.cameraX = String(cameraX);
      el.dataset.cameraY = String(cameraY);
      animation = null;
      // A checker repeats every two squares, so returning its layer to zero is seamless.
      schedule();
    };
  }

  function restart() {
    stop();
    schedule();
  }

  const resize = new ResizeObserver(([entry]) => {
    // Even tile widths also keep the stationary king centered on whole pixels.
    const nextTile = Math.floor(entry.contentRect.width / 10) * 2;
    if (nextTile === tile) return;
    stop();
    tile = nextTile;
    const size = tile * 5;
    windowEl.style.width = `${size}px`;
    windowEl.style.height = `${size}px`;
    el.style.setProperty('--king-tile', `${tile}px`);
    const scale = Math.max(1, Math.floor(tile * 0.9 / 30));
    piece.style.width = `${24 * scale}px`;
    piece.style.height = `${30 * scale}px`;
    schedule();
  });
  el.dataset.cameraX = '0';
  el.dataset.cameraY = '0';
  resize.observe(el);
  reduce.addEventListener('change', restart);
  document.addEventListener('visibilitychange', restart);

  return {
    el,
    dispose() {
      disposed = true;
      stop();
      resize.disconnect();
      reduce.removeEventListener('change', restart);
      document.removeEventListener('visibilitychange', restart);
    },
  };
}
