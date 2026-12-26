import boardUrl from '../assets/title/board.webp';
import kingUrl from '../assets/title/king.webp';
import shadowUrl from '../assets/title/shadow.webp';
import { ui } from '../content/ko/ui';
import { PHOTO, boardToPhoto, createBoardScene, dotSize, placeBoard, type BoardPlace, type BoardScene, type Gray } from './boardPhoto';
import { h } from './dom';

const MOVE_MS = 900;
export type KingMenu = 'start' | 'contents' | 'options' | 'quit';
/** 킹은 두 칸 간격의 아홉 자리(0~2)만 오간다. 화면에서 a는 왼쪽 아래로, b는 오른쪽 아래로 커진다. */
interface Spot { a: number; b: number }
/** 메뉴는 가운데 자리의 대각선 네 칸. 바로 위 칸은 킹의 몸에 가려서 쓰지 않는다. */
const MENU_SPOTS: Record<KingMenu, Spot> = {
  options: { a: 1, b: 0 }, start: { a: 0, b: 1 }, quit: { a: 2, b: 1 }, contents: { a: 1, b: 2 },
};
const MENU_LABELS: Record<KingMenu, string> = {
  start: ui.continue, quit: ui.quitGame, contents: ui.contents, options: ui.options,
};
/** 화면에서 본 방향. [b 변화 + 1][a 변화 + 1] */
const DIRECTIONS = [['n', 'nw', 'w'], ['ne', null, 'sw'], ['e', 'se', 's']] as const;
/** 자리 번호를 판 좌표(칸 한가운데)로 */
const center = (n: number) => 1.5 + 2 * n;
const same = (p: Spot, q: Spot) => p.a === q.a && p.b === q.b;

export interface KingMove { to: Spot; menu?: KingMenu; label: string }
/** at에서 갈 수 있는 곳: 지금 서 있는 칸을 뺀 메뉴 네 칸과, 바로 옆의 빈자리들 */
export function kingMoves(at: Spot, labels: Record<KingMenu, string>): KingMove[] {
  const moves: KingMove[] = [];
  for (const menu of ['start', 'contents', 'options', 'quit'] as const) {
    if (!same(MENU_SPOTS[menu], at)) moves.push({ to: MENU_SPOTS[menu], menu, label: labels[menu] });
  }
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const to = { a, b }, direction = DIRECTIONS[b - at.b + 1]?.[a - at.a + 1];
    if (!direction || Object.values(MENU_SPOTS).some((s) => same(s, to))) continue;
    moves.push({ to, label: ui.kingMove(ui.kingDirections[direction]) });
  }
  return moves;
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
function readGray(image: HTMLImageElement): Gray {
  const canvas = document.createElement('canvas');
  const width = canvas.width = image.naturalWidth, height = canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  const value = new Float32Array(width * height), alpha = new Float32Array(width * height);
  for (let i = 0; i < value.length; i++) { value[i] = data[i * 4] / 255; alpha[i] = data[i * 4 + 3] / 255; }
  return { width, height, value, alpha };
}

/**
 * 메인 화면의 체스판. 화면 전체를 덮는 사진 위에서 킹을 움직여 메뉴를 고른다.
 * labels로 메뉴 글자를 바꿀 수 있다(예: 처음 시작이면 '새 게임').
 * onMenuStart는 메뉴 칸으로 킹이 움직이기 시작할 때, onMenu는 도착한 뒤에 부른다.
 * title은 사진이 비켜 갈 글자 묶음.
 */
export function createKingDemo(title: HTMLElement, onMenu: (menu: KingMenu) => boolean,
  labels: Partial<Record<KingMenu, string>> = {}, onMenuStart?: (menu: KingMenu) => void) {
  const menuLabels = { ...MENU_LABELS, ...labels };
  const canvas = h('canvas', { class: 'king-canvas', width: 1, height: 1, role: 'img', 'aria-label': ui.kingPiece });
  const context = canvas.getContext('2d')!;
  const range = h('div', { class: 'king-move-range', role: 'group', 'aria-label': ui.kingMoveRange });
  const el = h('div', { class: 'king-demo', role: 'group', 'aria-label': ui.kingDemo }, canvas, range);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let images: { board: HTMLImageElement; king: Gray; shadow: Gray } | null = null;
  let scene: BoardScene | null = null;
  let place: BoardPlace = placeBoard(window.innerWidth, window.innerHeight);
  let at: Spot = { a: 1, b: 1 };
  let pending: { move: KingMove; started: number } | null = null;
  let frame = 0, laidOut = '';
  let disposed = false, leaving = false;

  function draw(a = at.a, b = at.b) {
    if (scene) context.putImageData(new ImageData(scene.render(center(a), center(b)) as Uint8ClampedArray<ArrayBuffer>, canvas.width, canvas.height), 0, 0);
  }

  /** 색 변수(#rrggbb)를 숫자로 */
  function color(name: string): [number, number, number] {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  }

  /** 창 크기에 맞춰 사진을 다시 찍고 버튼을 옮긴다 */
  function layout() {
    if (disposed || !el.isConnected) return;
    const dpr = window.devicePixelRatio || 1;
    // 줄마다 폭이 달라서 줄 묶음(제목, 부제)별로 비켜 간다
    const words = [...title.children].map((line) => {
      const text = document.createRange();
      text.selectNodeContents(line);
      return text.getBoundingClientRect();
    });
    const key = [window.innerWidth, window.innerHeight, dpr, ...words.flatMap((r) => [r.right, r.bottom])].join();
    if (key === laidOut) return;
    place = placeBoard(window.innerWidth, window.innerHeight);
    if (images) {
      laidOut = key;
      const dot = dotSize(window.innerHeight * dpr) / dpr; // 점 하나의 CSS 크기
      const width = canvas.width = Math.ceil(window.innerWidth / dot), height = canvas.height = Math.ceil(window.innerHeight / dot);
      canvas.style.width = `${width * dot}px`; canvas.style.height = `${height * dot}px`;
      const art = { scale: place.scale / dot, left: place.left / dot, top: place.top / dot };
      const work = document.createElement('canvas');
      work.width = width; work.height = height;
      const pen = work.getContext('2d', { willReadFrequently: true })!;
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(images.board, art.left, art.top, PHOTO.width * art.scale, PHOTO.height * art.scale);
      const { data } = pen.getImageData(0, 0, width, height);
      const base = new Float32Array(width * height);
      for (let i = 0; i < base.length; i++) base[i] = data[i * 4] / 255;
      const clear = words.map((r) => ({ x: (r.right + 16) / dot, y: r.bottom / dot }));
      scene = createBoardScene(base, width, height, art, clear, images.king, images.shadow,
        { bg: color('--bg'), ink: color('--ink'), light: color('--light') });
      if (!pending) draw();
    }
    placeButtons();
  }

  function placeButtons() {
    for (const button of range.children) {
      const { a, b } = (button as HTMLElement).dataset;
      const u = center(Number(a)), v = center(Number(b));
      // 비스듬한 칸을 감싸는 네모
      const corners = [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]].map(([x, y]) => boardToPhoto(u + x, v + y));
      const xs = corners.map((c) => place.left + c.x * place.scale), ys = corners.map((c) => place.top + c.y * place.scale);
      const middle = boardToPhoto(u, v), y = place.top + middle.y * place.scale, x = place.left + middle.x * place.scale;
      const halfWidth = Math.min(x - Math.min(...xs), Math.max(...xs) - x), halfHeight = Math.min(y - Math.min(...ys), Math.max(...ys) - y);
      (button as HTMLElement).style.cssText = `left:${x - halfWidth}px;top:${y - halfHeight}px;width:${halfWidth * 2}px;height:${halfHeight * 2}px`;
    }
  }

  function renderButtons() {
    range.replaceChildren(...kingMoves(at, menuLabels).map((move) => h('button', {
      class: `king-destination${move.menu ? ' has-menu' : ''}`, type: 'button', 'aria-label': move.label,
      'data-a': String(move.to.a), 'data-b': String(move.to.b),
      onclick: () => start(move),
    }, h('span', { class: move.menu ? 'king-menu-label' : 'king-dot' }, move.menu ? move.label : ''))));
    placeButtons();
  }

  function finishMove() {
    cancelAnimationFrame(frame);
    if (!pending || disposed) return;
    const { menu, to } = pending.move;
    pending = null;
    at = to;
    draw();
    if (menu && onMenu(menu)) { leaving = true; return; }
    const refocus = document.activeElement === document.body && !document.hidden;
    renderButtons();
    range.hidden = false;
    el.setAttribute('aria-busy', 'false');
    if (refocus && keyboard) (range.firstElementChild as HTMLElement).focus({ preventScroll: true });
  }

  function animate(now: number) {
    if (!pending || disposed) return;
    const t = Math.min(1, Math.max(0, (now - pending.started) / MOVE_MS));
    if (t >= 1) { finishMove(); return; }
    const eased = t * t * (3 - 2 * t), { to } = pending.move;
    draw(at.a + (to.a - at.a) * eased, at.b + (to.b - at.b) * eased);
    frame = requestAnimationFrame(animate);
  }

  let keyboard = false; // 키보드로 고르던 중이면 도착한 뒤 초점을 돌려준다
  function start(move: KingMove) {
    if (pending || disposed || leaving) return;
    keyboard = !!range.querySelector(':focus-visible');
    range.hidden = true;
    el.setAttribute('aria-busy', 'true');
    pending = { move, started: performance.now() };
    if (move.menu) onMenuStart?.(move.menu);
    if (reduce.matches) finishMove();
    else frame = requestAnimationFrame(animate);
  }

  renderButtons();
  const onMotionChange = () => { if (reduce.matches) finishMove(); };
  const onVisibilityChange = () => { if (document.hidden) finishMove(); };
  const observer = new ResizeObserver(layout); // 글꼴이 늦게 와서 제목 크기가 바뀔 때도 다시 놓는다
  observer.observe(title);
  observer.observe(el);
  window.addEventListener('resize', layout); // 배율(devicePixelRatio)만 바뀔 때
  reduce.addEventListener('change', onMotionChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  void Promise.all([loadImage(boardUrl), loadImage(kingUrl), loadImage(shadowUrl)]).then(([board, king, shadow]) => {
    images = { board, king: readGray(king), shadow: readGray(shadow) };
    layout();
  }).catch(() => { /* 그림이 없어도 메뉴는 쓸 수 있다 */ });

  return {
    el,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      pending = null;
      observer.disconnect();
      window.removeEventListener('resize', layout);
      reduce.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
