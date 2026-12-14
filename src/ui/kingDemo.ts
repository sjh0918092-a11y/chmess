import kingSprite from '../assets/king.svg';
import { ui } from '../content/ko/ui';
import { h } from './dom';

// 판·킹·목적지는 이 좌표계에서만 배치하고 완성된 판 전체를 확대한다.
const CELL = 36;
const BOARD = CELL * 5;
const KING_WIDTH = 24;
const KING_HEIGHT = 32;
const MOVE_MS = 900;
const DIRECTIONS = [
  [-1, -1, 'nw'], [0, -1, 'n'], [1, -1, 'ne'],
  [-1, 0, 'w'], [1, 0, 'e'],
  [-1, 1, 'sw'], [0, 1, 's'], [1, 1, 'se'],
] as const;
export type KingMenuDirection = 'n' | 's' | 'e' | 'w';
const MENU_LABELS: Record<KingMenuDirection, string> = {
  n: ui.continue, s: ui.quitGame, e: ui.contents, w: ui.options,
};

/** 고정된 가상 해상도의 판과 같은 칸 좌표를 사용하는 접근 가능한 메뉴. */
/** labels로 메뉴 글자를 바꿀 수 있다(예: 처음 시작이면 북쪽이 '새 게임'). */
/** onMenuStart는 메뉴 칸으로 킹이 움직이기 시작할 때 부른다(onMenu는 도착한 뒤). */
export function createKingDemo(onMenu: (direction: KingMenuDirection) => boolean,
  labels: Partial<Record<KingMenuDirection, string>> = {},
  onMenuStart?: (direction: KingMenuDirection) => void) {
  const menuLabels: Record<KingMenuDirection, string> = { ...MENU_LABELS, ...labels };
  const canvas = h('canvas', {
    class: 'king-canvas', width: BOARD, height: BOARD, role: 'img', 'aria-label': ui.kingPiece,
  });
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  const range = h('div', {
    class: 'king-move-range', id: 'king-move-range', role: 'group',
    'aria-label': ui.kingMoveRange,
  });
  const el = h('div', { class: 'king-demo', role: 'group', 'aria-label': ui.kingDemo }, canvas, range);
  const theme = getComputedStyle(document.documentElement);
  const background = theme.getPropertyValue('--bg').trim();
  const dark = theme.getPropertyValue('--rule').trim();
  const ink = theme.getPropertyValue('--ink').trim();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const image = new Image();
  let imageReady = false;
  let cameraX = 0;
  let cameraY = 0;
  let offsetX = 0;
  let offsetY = 0;
  let pending: { dx: number; dy: number; menu?: KingMenuDirection; started: number } | null = null;
  let frame = 0;
  let hovered: string | null = null;
  let restoreFocus: HTMLElement | null = null;
  let disposed = false;
  let leaving = false;

  function draw() {
    if (disposed) return;
    context.fillStyle = background;
    context.fillRect(0, 0, BOARD, BOARD);
    context.fillStyle = dark;
    // 주변 2칸도 그려 어느 방향으로 2칸 이동해도 판 전체를 채운다.
    for (let row = -2; row < 7; row++) {
      for (let col = -2; col < 7; col++) {
        if ((row + col) % 2 !== 0)
          context.fillRect(col * CELL - offsetX, row * CELL - offsetY, CELL, CELL);
      }
    }
    if (imageReady)
      context.drawImage(image, (BOARD - KING_WIDTH) / 2, (BOARD - KING_HEIGHT) / 2, KING_WIDTH, KING_HEIGHT);
    if (!pending && !leaving) {
      for (const [x, y, direction] of DIRECTIONS) {
        if (direction in MENU_LABELS) continue;
        context.fillStyle = hovered === direction ? '#d8e6ad' : ink;
        context.fillRect((2 + x * 2) * CELL + CELL / 2 - 1, (2 + y * 2) * CELL + CELL / 2 - 1, 2, 2);
      }
    }
  }

  function cancelAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function finishMove() {
    cancelAnimation();
    if (!pending || disposed) return;
    cameraX += pending.dx * 2;
    cameraY += pending.dy * 2;
    el.dataset.cameraX = String(cameraX);
    el.dataset.cameraY = String(cameraY);
    const menu = pending.menu;
    pending = null;
    // 2칸 이동하면 체크 무늬가 같으므로 원래 좌표로 돌아와도 이어진다.
    offsetX = offsetY = 0;
    const focus = restoreFocus;
    restoreFocus = null;
    if (menu && onMenu(menu)) {
      leaving = true;
      draw();
      return;
    }
    range.hidden = false;
    el.setAttribute('aria-busy', 'false');
    draw();
    if (focus && !document.hidden &&
      (document.activeElement === document.body || range.contains(document.activeElement))) {
      focus.focus({ preventScroll: true });
    }
  }

  function animate(now: number) {
    frame = 0;
    if (!pending || disposed) return;
    const progress = Math.min((now - pending.started) / MOVE_MS, 1);
    const eased = progress * progress * (3 - 2 * progress);
    offsetX = Math.round(pending.dx * 2 * CELL * eased);
    offsetY = Math.round(pending.dy * 2 * CELL * eased);
    draw();
    if (progress < 1) frame = requestAnimationFrame(animate);
    else finishMove();
  }

  function move(dx: number, dy: number, menu?: KingMenuDirection) {
    if (pending || disposed || leaving) return;
    restoreFocus = range.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    range.hidden = true;
    el.setAttribute('aria-busy', 'true');
    pending = { dx, dy, menu, started: performance.now() };
    if (menu) onMenuStart?.(menu);
    if (reduce.matches) finishMove();
    else {
      draw();
      frame = requestAnimationFrame(animate);
    }
  }

  for (const [x, y, direction] of DIRECTIONS) {
    const menu = direction in MENU_LABELS ? direction as KingMenuDirection : undefined;
    const label = menu ? menuLabels[menu] : ui.kingMove(ui.kingDirections[direction]);
    range.append(h('button', {
      class: `king-destination${menu ? ' has-menu' : ''}`, type: 'button', 'aria-label': label,
      style: `--king-col:${2 + x * 2};--king-row:${2 + y * 2}`,
      onclick: () => move(x, y, menu),
      onpointerenter: () => { hovered = direction; draw(); },
      onpointerleave: () => { hovered = null; draw(); },
    }, menu ? h('span', { class: 'king-menu-label' }, label) : null));
  }
  const onLoad = () => { imageReady = true; draw(); };
  const onMotionChange = () => { if (reduce.matches) finishMove(); };
  const onVisibilityChange = () => { if (document.hidden) finishMove(); };
  image.addEventListener('load', onLoad, { once: true });
  image.src = kingSprite;
  el.dataset.cameraX = '0';
  el.dataset.cameraY = '0';
  draw();
  reduce.addEventListener('change', onMotionChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    el,
    dispose() {
      disposed = true;
      cancelAnimation();
      pending = null;
      image.removeEventListener('load', onLoad);
      reduce.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
