import kingSprite from '../assets/king.svg';
import { ui } from '../content/ko/ui';
import { h } from './dom';

const DIRECTIONS = [
  [-1, -1, 'nw'], [0, -1, 'n'], [1, -1, 'ne'],
  [-1, 0, 'w'], [1, 0, 'e'],
  [-1, 1, 'sw'], [0, 1, 's'], [1, 1, 'se'],
] as const;
const MOVE_MS = 900;
export type KingMenuDirection = 'n' | 's' | 'e' | 'w';
const MENU_LABELS: Record<KingMenuDirection, string> = {
  n: ui.continue, s: ui.quitGame, e: ui.contents, w: ui.options,
};

/** Two-square moves and directional menus stay visible whenever the king is idle. */
export function createKingDemo(onMenu: (direction: KingMenuDirection) => boolean) {
  // SVG의 면과 윤곽을 원본 격자에서 합친 뒤 확대해 경계가 갈라지지 않게 한다.
  const sprite = h('canvas', { width: 24, height: 32, 'aria-hidden': 'true' });
  const image = new Image();
  image.addEventListener('load', () => {
    sprite.getContext('2d')?.drawImage(image, 0, 0, sprite.width, sprite.height);
  }, { once: true });
  image.src = kingSprite;
  const surface = h('div', { class: 'king-surface' });
  const range = h('div', {
    class: 'king-move-range', id: 'king-move-range', role: 'group',
    'aria-label': ui.kingMoveRange,
  });
  const piece = h('span', {
    class: 'king-piece', role: 'img', 'aria-label': ui.kingPiece,
  }, sprite);
  const windowEl = h('div', { class: 'king-window' }, surface, piece, range);
  const el = h('div', { class: 'king-demo', role: 'group', 'aria-label': ui.kingDemo }, windowEl);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let tile = 0;
  let cameraX = 0;
  let cameraY = 0;
  let pending: { dx: number; dy: number; menu?: KingMenuDirection } | null = null;
  let animation: Animation | null = null;
  let restoreFocus: HTMLElement | null = null;
  let disposed = false;
  let leaving = false;

  function alignToPixels() {
    // 홀수 너비의 화면에서 가운데 정렬이 반 픽셀에 걸리지 않게 판 전체를 맞춘다.
    windowEl.style.left = '';
    windowEl.style.top = '';
    const { x, y } = windowEl.getBoundingClientRect();
    windowEl.style.left = `${Math.round(x) - x}px`;
    windowEl.style.top = `${Math.round(y) - y}px`;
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
    const focus = restoreFocus;
    restoreFocus = null;
    if (menu && onMenu(menu)) {
      leaving = true;
      return;
    }
    range.hidden = false;
    el.setAttribute('aria-busy', 'false');
    // Restore keyboard focus unless the user has already moved to another control.
    if (focus && !document.hidden &&
      (document.activeElement === document.body || range.contains(document.activeElement))) {
      focus.focus({ preventScroll: true });
    }
  }

  function move(x: number, y: number, menu?: KingMenuDirection) {
    if (pending || disposed || leaving || tile === 0) return;
    restoreFocus = range.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    range.hidden = true;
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
    ], { duration: MOVE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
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
  const resize = new ResizeObserver(([entry]) => {
    if (disposed) return;
    // 최소 상하 2px 여백을 포함해 배율을 고르고, 여유가 있으면 원본 2픽셀씩 띄운다.
    const maxTile = Math.floor(entry.contentRect.width / 10) * 2;
    const scale = Math.max(1, Math.floor((maxTile - 4) / sprite.height));
    const nextTile = Math.min(maxTile, (sprite.height + 4) * scale);
    if (nextTile === tile) return;
    finishMove();
    tile = nextTile;
    const size = tile * 5;
    windowEl.style.width = `${size}px`;
    windowEl.style.height = `${size}px`;
    el.style.setProperty('--king-tile', `${tile}px`);
    piece.style.width = `${sprite.width * scale}px`;
    piece.style.height = `${sprite.height * scale}px`;
    alignToPixels();
  });
  const onMotionChange = () => { if (reduce.matches) finishMove(); };
  const onVisibilityChange = () => { if (document.hidden) finishMove(); };
  el.dataset.cameraX = '0';
  el.dataset.cameraY = '0';
  resize.observe(el);
  window.addEventListener('resize', alignToPixels);
  reduce.addEventListener('change', onMotionChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    el,
    dispose() {
      disposed = true;
      cancelAnimation();
      pending = null;
      resize.disconnect();
      window.removeEventListener('resize', alignToPixels);
      reduce.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
