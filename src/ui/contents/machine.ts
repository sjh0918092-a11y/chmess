// 목차 기계: 점 하나가 물리 픽셀 여러 개인 화면에 판과 톱니를 그리고, 판을 이 하나씩 굴려 옮긴다.
import backdropUrl from '../../assets/contents/backdrop.webp';
import paper1Url from '../../assets/contents/paper-1.webp';
import paper2Url from '../../assets/contents/paper-2.webp';
import { h } from '../dom';
import { loadImage, readGray, type Gray } from '../grayImage';
import { unitSize } from '../machine/machine';
import { threshold } from '../photoBoard';
import { MARGIN, MODULE, PANEL, PITCH, RACK_START, RADIUS, ROW, TURNS, WHEEL_STEP, centerOn, layoutPage, lightAt, limits, settle, snap, wheelTurn, type Page } from './layout';
import { PAD, SHADOW, STEEL, TOOTH, face, fill, grain, iron, link, loadFonts, wheel, writing, type Sprite, type Writing } from './drawing';

/** FAR는 뒤에 있는 배경 톱니의 밝은 점이다. 앞의 쇠보다 어두운 색이라 바큇살 사이로 비쳐도 앞 톱니와 섞이지 않는다 */
const PAPER = 0, INK = 1, LIGHT = 2, FAR = 3;
const COARSE = Float32Array.from({ length: 16 }, (_, i) => threshold(i & 3, i >> 2));
/** 판이 새 자리로 가서 멎는 용수철. 조금 지나쳤다가 이에 걸리듯 돌아온다 */
const PULL = 22, DAMP = .7;
/** 처음 열 때 이만큼 위에서 굴러 내려온다 */
const ENTRANCE = 14 * PITCH;

export interface ContentsMachine {
  el: HTMLElement;
  page: Page;
  /** 점 하나의 크기(CSS 픽셀)와 화면의 높이(점) */
  size(): { dot: number; height: number };
  /** 줄 하나를 뒤집어 보인다 */
  mark(row: number | null): void;
  /** 화면 y(CSS 픽셀)에 놓인 줄 */
  rowAt(clientY: number): number | null;
  /** 판을 이만큼(CSS 픽셀) 굴린다. 아래 내용을 보려면 + */
  roll(delta: number): void;
  /** 줄이 밝은 자리에 들어오게 굴린다 */
  show(row: number, center?: boolean): void;
  toEnd(end: 'top' | 'bottom'): void;
  dispose(): void;
}

/** 어느 화면에서나 같은 재료. 목차를 다시 열 때 다시 만들지 않는다 */
interface Stock { backdrop: Gray; tone: Float32Array; rim: Uint8Array; link: Sprite[] }
let stock: { key: string; ready: Promise<Stock> } | null = null;
function prepare(page: Page): Promise<Stock> {
  const key = JSON.stringify([page.rows, page.sheets]);
  if (stock?.key !== key) stock = {
    key, ready: Promise.all([loadImage(backdropUrl), loadImage(paper1Url), loadImage(paper2Url), loadFonts()]).then(([backdrop, first, second]) => ({
      backdrop: readGray(backdrop), ...face(page, [readGray(first), readGray(second)]),
      link: page.wheels.slice(1).map((_, i) => link(WHEEL_STEP - 2 * RADIUS + 34, i + 40)),
    })),
  };
  return stock.ready;
}

let ahead = 0;
/** 쉬는 틈에 톱니 한 바퀴를 미리 그려 둔다. 처음 굴릴 때부터 끊기지 않는다 */
function warmWheels(deadline?: IdleDeadline) {
  const until = performance.now() + Math.min(12, deadline?.timeRemaining() ?? 8);
  while (ahead < TURNS && performance.now() < until) wheel(ahead++);
  if (ahead < TURNS) idle(warmWheels);
}
const idle = (work: (deadline?: IdleDeadline) => void) => { if ('requestIdleCallback' in window) window.requestIdleCallback(work); else setTimeout(work, 30); };
/** 다른 화면에 있는 동안 목차의 재료를 만들어 두어, 목차가 바로 열리게 한다 */
export const warmContents = (counts: readonly number[]) => idle(() => void prepare(layoutPage(counts)).then(() => warmWheels()));

/** 8×8 점무늬의 문턱값. 배경의 옅은 톤에 쓴다 */
const fine = (x: number, y: number) => (threshold(x, y) * 16 - .5 + [[0, .5], [.75, .25]][(y >> 2) & 1][(x >> 2) & 1]) / 16 + 1 / 128;

interface Scene { width: number; height: number; left: number; base: Uint8Array; light: Float32Array; dim: Float32Array; near: Uint8Array; rack: Uint8Array; night: Uint8Array }

/** 판 뒤에 가만히 있는 것들: 배경 기계와 벽에 붙은 톱니 막대, 화면 위아래 끝의 어둠 */
function buildScene(width: number, height: number, backdrop: Gray): Scene {
  const size = width * height, left = Math.floor(width / 2) - PANEL / 2;
  const base = new Uint8Array(size).fill(INK), light = new Float32Array(size), dim = new Float32Array(size), near = new Uint8Array(size), rack = new Uint8Array(size), night = new Uint8Array(size);
  const scale = Math.max(width / backdrop.width, height / backdrop.height);
  const reach = (x: number) => Math.exp(-((Math.max(0, Math.abs(x + .5 - width / 2) - 250) / 150) ** 2.2));
  /** 판과 톱니 막대 사이는 앞 톱니가 드리운 그늘이라 뒤가 더 어둡다 */
  const behind = (x: number) => { const d = Math.abs(x + .5 - width / 2) - PANEL / 2; return d > 0 && d < RADIUS ? .5 : 1; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, u = Math.floor((x + .5 - width / 2) / scale + backdrop.width / 2), v = Math.floor((y + .5 - height / 2) / scale + backdrop.height / 2);
    light[i] = lightAt(x, y, width, height); dim[i] = .2 + .8 * light[i]; // 쇠는 어둠 속에서도 조금은 보인다
    const seen = backdrop.value[Math.min(backdrop.height - 1, Math.max(0, v)) * backdrop.width + Math.min(backdrop.width - 1, Math.max(0, u))];
    if (Math.min(1, Math.max(0, (seen - .11) / .52)) ** .8 * reach(x) * .9 * dim[i] * behind(x) > fine(x, y)) base[i] = FAR;
    const e = Math.min(1, Math.min(y, height - 1 - y) / 40);
    if (e * e * (3 - 2 * e) * 1.02 < fine(x, y) * .98) night[i] = 1;
  }
  const stain = grain(80, height, 9, 5);
  for (const side of [-1, 1]) {
    const line = side < 0 ? left - RADIUS : left + PANEL + RADIUS, x0 = Math.floor(line) - 40, inward = -side;
    const teeth = Array.from({ length: Math.ceil(height / PITCH) + 3 }, (_, n) => TOOTH.map(([h, w]): [number, number] => [line + inward * h * MODULE - x0, (n - 1 + w / 2) * PITCH + RACK_START])).flat();
    const bolts = Array.from({ length: Math.ceil(height / 54) }, (_, n) => Array.from({ length: 24 }, (_, i): [number, number] => [line - inward * 13 - x0 + 3.2 * Math.cos(i * Math.PI / 12), 27 + n * 54 + 3.2 * Math.sin(i * Math.PI / 12)]));
    const back = line - inward * 22 - x0, mask = fill(80, height, [[...teeth, [back, height + 40], [back, -40]], ...bolts]);
    const lit = iron(mask, .55, (x, y) => stain.value[y * 80 + x]).value;
    const solid = (x: number, y: number) => x >= 0 && x < 80 && y >= 0 && y < height && mask.value[y * 80 + x] > .45;
    for (let y = 0; y < height; y++) for (let u = 0; u < 80; u++) {
      const x = x0 + u, i = y * width + x;
      if (x < 0 || x >= width) continue;
      let beside = false;
      for (let b = -1; b <= 1 && !beside; b++) for (let a = -1; a <= 1; a++) if (solid(u + a, y + b)) { beside = true; break; }
      if (!beside) continue;
      if (Math.abs(x - line) < 6) near[i] = 1;
      if (!solid(u, y)) { if (solid(u + 1, y - 1) || solid(u + 2, y - 2) || solid(u + 3, y - 3)) base[i] = INK; continue; } // 그림자는 왼쪽 아래로만 진다
      base[i] = INK;
      rack[i] = 1;
      if (Math.min(1, Math.max(0, (lit[y * 80 + u] - .2) / .46)) * (.25 + .75 * reach(x)) * dim[i] >= threshold(x, y)) base[i] = PAPER;
    }
  }
  return { width, height, left, base, light, dim, near, rack, night };
}

export function createContentsMachine(counts: readonly number[], write: (page: Page, pen: Writing) => void, start: number, onMove: (left: number, top: number, dot: number) => void): ContentsMachine {
  const page = layoutPage(counts), size = PANEL * page.height;
  const canvas = h('canvas', { class: 'contents-canvas', 'aria-hidden': 'true' }), context = canvas.getContext('2d')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let things: Stock | null = null, scene: Scene | null = null, letters: Uint8Array | null = null, clear: Uint8Array | null = null;
  let picture = context.createImageData(1, 1), pixels = new Uint32Array(1), screen = new Uint8Array(1), colors = new Uint32Array(4);
  let dot = 1, height = 540, wide = 960, offsetX = 0, offsetY = 0;
  let top = 0, target = 0, wanted = 0, speed = 0, last = 0, drawnTop = NaN;
  let marked: number | null = null, dirty = true, request = 0, disposed = false;

  function measure() {
    const dpr = window.devicePixelRatio || 1, unit = unitSize(window.innerWidth, window.innerHeight), device = Math.max(2, Math.round(unit * dpr / 50));
    dot = device / dpr; wide = Math.ceil(window.innerWidth * dpr / device); height = Math.ceil(window.innerHeight * dpr / device);
    canvas.width = wide; canvas.height = height;
    offsetX = Math.round((window.innerWidth * dpr - wide * device) / 2) / dpr; offsetY = Math.round((window.innerHeight * dpr - height * device) / 2) / dpr;
    Object.assign(canvas.style, { width: `${wide * dot}px`, height: `${height * dot}px`, left: `${offsetX}px`, top: `${offsetY}px` });
    picture = context.createImageData(wide, height); pixels = new Uint32Array(picture.data.buffer); screen = new Uint8Array(wide * height);
    const theme = getComputedStyle(canvas.parentElement ?? document.documentElement);
    colors = Uint32Array.from(['--dots-paper', '--dots-ink', '--dots-light', '--machine-far'].map((name, i) => {
      const n = parseInt((theme.getPropertyValue(name).trim() || ['#7d8a68', '#10150f', '#d2d8bd', '#4d5540'][i]).slice(1), 16);
      return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0;
    }));
    scene = things ? buildScene(wide, height, things.backdrop) : null;
  }

  /** 쇠 부품을 판 위에 놓는다. 막대의 이와 맞물린 곳에는 한 점 틈을 둔다 */
  function put({ width, height: tall, kind, tone }: Sprite, x0: number, y0: number, s: Scene) {
    x0 -= PAD; y0 -= PAD;
    const from = Math.max(0, -x0), to = Math.min(width, wide - x0);
    for (let v = Math.max(0, -y0), end = Math.min(tall, height - y0); v < end; v++) for (let u = from; u < to; u++) {
      const k = kind[v * width + u];
      if (!k) continue;
      const x = x0 + u, y = y0 + v, i = y * wide + x, limit = COARSE[(y & 3) << 2 | x & 3];
      if (k === STEEL && !s.near[i]) screen[i] = tone[v * width + u] * s.dim[i] < limit ? INK : PAPER;
      else if (!s.rack[i] && (k !== SHADOW || limit > .35)) screen[i] = INK;
    }
  }

  function draw() {
    const s = scene!, { tone, rim, link: links } = things!, at = Math.round(top);
    screen.set(s.base);
    const row = marked === null ? null : page.rows[marked], bar0 = row ? row.y + 2 : -1, bar1 = row ? row.y + ROW - 2 : -1;
    for (let y = Math.max(0, -at), end = Math.min(page.height, height - at); y < end; y++) for (let x = 0; x < PANEL; x++) {
      const sx = s.left + x;
      if (sx < 0 || sx >= wide) continue;
      const i = y * PANEL + x, o = (y + at) * wide + sx, light = s.light[o];
      if (rim[i] === 2) { screen[o] = INK; continue; }
      const written = letters![i] === 1;
      if (y >= bar0 && y < bar1 && x >= MARGIN && x < PANEL - MARGIN) { screen[o] = written ? LIGHT : INK; continue; }
      const v = tone[i];
      // 밝은 가운데에서는 종이의 점이 종이를 따라가고, 어두워지는 곳에서는 화면에 붙어 있다. 어둠은 화면에 고정이라 점까지 움직이면 출렁인다
      const limit = light < 1 ? COARSE[(y + at & 3) << 2 | sx & 3] : COARSE[(y & 3) << 2 | x & 3];
      screen[o] = written || (v * light < limit && !(clear![i] && light > .82)) ? INK : PAPER;
    }
    page.wheels.forEach((y, i) => {
      if (i) for (const x of [s.left, s.left + PANEL]) { const bar = links[i - 1]; put(bar, x - 11, Math.round(at + (y + page.wheels[i - 1]) / 2 - bar.height / 2) + PAD, s); }
    });
    for (const y of page.wheels) {
      const center = Math.round(at + y);
      if (center < -50 || center > height + 50) continue;
      put(wheel(wheelTurn('left', center)), s.left - 50, center - 50, s);
      put(wheel(wheelTurn('right', center)), s.left + PANEL - 50, center - 50, s);
    }
    for (let i = 0; i < pixels.length; i++) pixels[i] = colors[s.night[i] ? INK : screen[i]];
    context.putImageData(picture, 0, 0);
    onMove(offsetX + s.left * dot, offsetY + at * dot, dot);
  }

  function frame(now: number) {
    request = 0;
    if (disposed || !scene) return;
    if (top !== target || speed) {
      let left = Math.min(64, last ? now - last : 16) / 1000;
      for (; left > 1e-6; left -= .004) { // 잘게 나눠 셈해 화면 주사율이 달라도 같게 움직인다
        const step = Math.min(.004, left);
        speed += (PULL * PULL * (target - top) - 2 * DAMP * PULL * speed) * step;
        top += speed * step;
      }
      if (Math.abs(target - top) < .3 && Math.abs(speed) < 8) { top = target; speed = 0; }
    }
    last = now;
    if (dirty || Math.round(top) !== drawnTop) { draw(); drawnTop = Math.round(top); dirty = false; }
    if (top !== target || speed) schedule(); else last = 0;
  }
  function schedule() { if (!request && !disposed) request = requestAnimationFrame(frame); }
  function redraw() { dirty = true; schedule(); }
  function moveTo(next: number) {
    target = wanted = settle(page, height, next);
    if (reduce.matches) { top = target; speed = 0; }
    schedule();
  }

  function resize() {
    measure();
    target = wanted = settle(page, height, target); top = target; speed = 0;
    redraw();
  }
  measure();
  target = wanted = centerOn(page, height, page.rows[start]);
  top = reduce.matches ? target : target - ENTRANCE;
  window.addEventListener('resize', resize);
  void prepare(page).then((ready) => {
    if (disposed) return;
    things = ready;
    const pen = writing(PANEL, page.height);
    write(page, pen);
    letters = pen.dots(); clear = new Uint8Array(size);
    // 주름의 점이 획에 붙어 다른 글자로 읽히지 않게 둘레 두 점을 비운다
    for (let y = 0; y < page.height; y++) for (let x = 0; x < PANEL; x++) if (letters[y * PANEL + x])
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < PANEL && v < page.height) clear[v * PANEL + u] = 1; }
    measure(); redraw(); idle(warmWheels);
  });

  return {
    el: canvas, page,
    size: () => ({ dot, height }),
    mark(row) { if (row !== marked) { marked = row; redraw(); } },
    rowAt(clientY) {
      const y = (clientY - offsetY) / dot - Math.round(top), found = page.rows.findIndex((r) => y >= r.y && y < r.y + ROW);
      return found < 0 ? null : found;
    },
    roll(delta) {
      const [low, high] = limits(page, height), before = target;
      wanted = Math.min(high, Math.max(low, wanted - delta / dot));
      target = snap(wanted);
      if (reduce.matches) { top = target; speed = 0; }
      // 끝에 닿은 채로 더 굴리면 한 번 덜컥하고 돌아온다
      else if (target === before && (target === low || target === high) && Math.abs(top - target) < 1) speed = -Math.sign(delta) * 110;
      schedule();
    },
    show(row, center = false) {
      const r = page.rows[row], y = target + r.y + ROW / 2 - height / 2, reach = height * .24;
      if (center) moveTo(centerOn(page, height, r));
      else if (Math.abs(y) > reach) moveTo(target - y + Math.sign(y) * reach);
    },
    toEnd(end) { moveTo(end === 'top' ? Infinity : -Infinity); },
    dispose() { disposed = true; cancelAnimationFrame(request); window.removeEventListener('resize', resize); },
  };
}
