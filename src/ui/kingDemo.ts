import kingSprite from '../assets/king.svg';
import { ui } from '../content/ko/ui';
import { h } from './dom';

const DIRECTIONS = [
  [-1, -1, 'nw'], [0, -1, 'n'], [1, -1, 'ne'],
  [-1, 0, 'w'], [1, 0, 'e'],
  [-1, 1, 'sw'], [0, 1, 's'], [1, 1, 'se'],
] as const;
const MOVE_MS = 900;
const MENU_MOVE_MS = 320;
export type KingMenuDirection = 'n' | 's' | 'e' | 'w';
const MENU_LABELS: Record<KingMenuDirection, string> = {
  n: ui.continue, s: ui.quitGame, e: ui.contents, w: ui.options,
};

/** Click the centered king, then choose a two-square move on the infinite board. */
export function createKingDemo(onMenu: (direction: KingMenuDirection) => void) {
  const surface = h('div', { class: 'king-surface' });
  const range = h('div', {
    class: 'king-move-range', id: 'king-move-range', role: 'group',
    'aria-label': ui.kingMoveRange, hidden: true,
  });
  const piece = h('button', {
    class: 'king-piece', type: 'button', 'aria-label': ui.kingPiece,
    'aria-expanded': 'false', 'aria-controls': 'king-move-range',
  }, h('img', { src: kingSprite, alt: '', draggable: 'false' }));
  const windowEl = h('div', { class: 'king-window' }, surface, piece, range);
  const el = h('div', { class: 'king-demo', role: 'group', 'aria-label': ui.kingDemo }, windowEl);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let tile = 0;
  let cameraX = 0;
  let cameraY = 0;
  let selected = false;
  let pending: { dx: number; dy: number; menu?: KingMenuDirection } | null = null;
  let animation: Animation | null = null;
  let restoreFocus = false;
  let disposed = false;

  function select(value: boolean) {
    selected = value;
    range.hidden = !value;
    piece.setAttribute('aria-expanded', String(value));
  }

  function cancelAnimation() {
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = null;
    }
  }

  function finishMove() {
    cancelAnimation();
    if (!pending || disposed) return;
    cameraX += pending.dx;
    cameraY += pending.dy;
    el.dataset.cameraX = String(cameraX);
    el.dataset.cameraY = String(cameraY);
    const menu = pending.menu;
    pending = null;
    piece.disabled = false;
    el.setAttribute('aria-busy', 'false');
    // Restore keyboard focus unless the user has already moved to another control.
    if (restoreFocus && !document.hidden &&
      (document.activeElement === document.body || range.contains(document.activeElement))) {
      piece.focus({ preventScroll: true });
    }
    restoreFocus = false;
    if (menu) onMenu(menu);
  }

  function move(x: number, y: number, menu?: KingMenuDirection) {
    if (!selected || pending || disposed || tile === 0) return;
    restoreFocus = range.contains(document.activeElement);
    select(false);
    piece.disabled = true;
    el.setAttribute('aria-busy', 'true');
    pending = { dx: x * 2, dy: y * 2, menu };
    if (reduce.matches) {
      finishMove();
      return;
    }
    // Two-square overscan keeps the entire 5×5 window covered during movement.
    animation = surface.animate([
      { transform: 'translate(0px, 0px)' },
      { transform: `translate(${-pending.dx * tile}px, ${-pending.dy * tile}px)` },
    ], { duration: menu ? MENU_MOVE_MS : MOVE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    // The checker repeats every two squares, so resetting its layer is seamless.
    animation.onfinish = finishMove;
  }

  for (const [x, y, direction] of DIRECTIONS) {
    const menu = direction in MENU_LABELS ? direction as KingMenuDirection : undefined;
    const label = menu ? MENU_LABELS[menu] : ui.kingMove(ui.kingDirections[direction]);
    range.append(h('button', {
      class: `king-destination${menu ? ' has-menu' : ''}`, type: 'button', 'aria-label': label,
      style: `--king-col:${2 + x * 2};--king-row:${2 + y * 2}`,
      onclick: () => move(x, y, menu),
    }, menu ? h('span', { class: 'king-menu-label' }, label) : null));
  }
  piece.addEventListener('click', () => { if (!pending) select(!selected); });
  windowEl.addEventListener('click', (event) => {
    if (!(event.target as Element).closest('button')) select(false);
  });
  windowEl.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && selected) {
      select(false);
      piece.focus({ preventScroll: true });
    }
  });

  const resize = new ResizeObserver(([entry]) => {
    if (disposed) return;
    const nextTile = Math.floor(entry.contentRect.width / 10) * 2;
    if (nextTile === tile) return;
    finishMove();
    tile = nextTile;
    const size = tile * 5;
    windowEl.style.width = `${size}px`;
    windowEl.style.height = `${size}px`;
    el.style.setProperty('--king-tile', `${tile}px`);
    const scale = Math.max(1, Math.floor(tile * 0.9 / 30));
    piece.style.width = `${24 * scale}px`;
    piece.style.height = `${30 * scale}px`;
  });
  const onMotionChange = () => { if (reduce.matches) finishMove(); };
  const onVisibilityChange = () => { if (document.hidden) finishMove(); };
  el.dataset.cameraX = '0';
  el.dataset.cameraY = '0';
  resize.observe(el);
  reduce.addEventListener('change', onMotionChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    el,
    dispose() {
      disposed = true;
      cancelAnimation();
      pending = null;
      resize.disconnect();
      reduce.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
