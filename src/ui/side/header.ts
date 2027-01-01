// 판 위에 와이어로 매단 쇠판. 탭의 톱니 막대와 틀이 그 앞을 오가고, 오른쪽에서는 진리와 영혼의 숫자 바퀴가 돈다.
//
// 톱니와 막대와 틀은 배경과 같은 셰이더로 machine.ts가 그려 건네고, 쇠판과 와이어와 바퀴는 양옆 판과 같은 붓(paint.ts)으로 여기서 그린다.
// 자리는 1920×1080 시안의 점(960×540)으로 적고, 화면의 단위에 맞춰 줄이거나 늘린다.
import soulSprite from '../../assets/soul.svg?sprite';
import truthSprite from '../../assets/truth.svg?sprite';
import { fill, grain, iron } from '../contents/drawing';
import { h } from '../dom';
import { TRAIN_FOOT, type Machine, type Train } from '../machine/machine';
import { CALM, ring, shadeAt } from '../machine/shade';
import { LONG_TRAIN, TRAIN } from '../machine/train';
import type { Sprite } from '../sprite';
import { ROLL_MS, rollAt, wheels } from './counter';
import { paintDrum } from './drum';
import { dotGrid, type Grid } from './grid';
import { INK, LIGHT, PAPER, createPainter, type Box, type Materials, type Painter } from './paint';
import { materials, show } from './side';

type Pt = [number, number];
type Side = 0 | 1 | 2;

export interface Header {
  el: HTMLElement;
  /** 고른 탭 */
  tab(side: Side): void;
  /** 진리와 영혼. 바뀌면 바퀴가 돈다 */
  count(truth: number, soul: number): void;
  hide(hidden: boolean): void;
  dispose(): void;
}

/** 시안에서의 자리(점). 쇠판, 와이어, 막대가 타는 홈, 탭의 명판 가운데, 숫자 창의 왼쪽 */
const PANEL = { x0: 236, y0: 39, x1: 724, y1: 95 } as const, WIRES = [244, 716] as const, SLOT = { x0: 250, y0: 49.5, x1: 523, y1: 57.5 } as const;
const TABS = [339.7, 424.5] as const, KEY = { width: 73, y0: 59.5, y1: 81.5 } as const, WINDOWS = [574, 660] as const, WINDOW_Y = 58;
/** 좁은 화면에서는 숫자 창을 양옆 판의 그림자 밖으로 당긴다(줄어든 비율에 곱하는 점) */
const PULL = [100, 170] as const;
/** 숫자 한 칸의 크기 */
/** 런에서 진리의 숫자 창 대신 놓는 상점 탭의 가운데와, 그만큼 길어진 홈의 끝과 그 옆 나사의 자리. 탭의 간격은 셋이 같다 */
const SHOP = { x: 509.3, slot: 608, screw: 617 } as const;
const DIGIT = { width: 15, height: 26 } as const;
/** 숫자의 글꼴. 폭 10점, 높이 14점이다 */
const NUMERALS = '20px "Kodus Pixel"';
/** 이보다 줄이면 명판에 글자가 들어가지 않는다 */
const MIN_FIT = .8;
/** 톱니와 막대가 쇠판에 드리우는 그림자의 길이(점). 화면이 작으면 함께 줄어든다 */
const DEPTH = 5;
/** 기계의 앞 고리의 원점(machine.ts의 ORIGIN) */
const ORIGIN = [-5.37, -5.07] as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** 배경의 셰이더와 같은 점무늬 문턱값 */
function bayer(x: number, y: number, n: number): number {
  let sum = 0;
  for (let i = 0, k = .25; i < n; i++, k *= .25, x >>= 1, y >>= 1) sum += k * ((x & 1 ^ y & 1) * 2 + (y & 1));
  return sum;
}
const circle = (x: number, y: number, r: number): Pt[] => Array.from({ length: 28 }, (_, i) => [x + r * Math.cos(i * Math.PI / 14), y + r * Math.sin(i * Math.PI / 14)]);

/** 명판의 글은 tabs의 버튼에서 읽는다. 글이 없는 버튼은 들어가 있는 빈 명판이 된다. shop이면 상점까지 탭이 셋이다 */
export function createHeader(machine: Machine, tabs: HTMLElement, shop: boolean): Header {
  const canvas = h('canvas', { class: 'header-plate', width: 1, height: 1, 'aria-hidden': 'true' }), reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const sheet = document.createElement('canvas'), pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const cogs = shop ? LONG_TRAIN : TRAIN;
  let m: Materials | null = null, request = 0, disposed = false, hidden = true, side: Side = 0, pressed: Element | null = null;
  let front: { pixels: Uint8Array; area: Box } | null = null;
  const shown: [number, number] = [-1, -1], rolls: ({ from: number; at: number } | null)[] = [null, null];

  // ---------- 화면에 맞춘 자리 ----------
  let fitted = { key: '', scale: 1 };
  /** 양옆 판 사이가 좁은 화면(16:10, 5:4)에서는 톱니까지 통째로 줄인다. 글자를 새길 수 있는 데까지만 줄인다 */
  function fit(): number {
    const key = [innerWidth, innerHeight, devicePixelRatio].join(), screen = canvas.closest('.level-screen'), left = screen?.querySelector('.col-left'), right = screen?.querySelector('.col-right');
    if (key === fitted.key || !left || !right || !canvas.isConnected) return fitted.scale;
    const room = Math.min(innerWidth / 2 - left.getBoundingClientRect().right, right.getBoundingClientRect().left - innerWidth / 2), { screen: { unit }, dot } = dotGrid();
    const scale = Math.min(1, Math.max(MIN_FIT, (room - 8) / ((PANEL.x1 - 480) / 50 * unit * dot)));
    fitted = { key, scale };
    canvas.parentElement!.style.setProperty('--fit', String(scale)); // 누르는 자리도 따라 줄어든다(level.css)
    return scale;
  }
  function layout(grid: Grid) {
    const k = grid.screen.unit / 50 * fit(), foot = grid.height / 2 - TRAIN_FOOT * grid.screen.unit, X = (v: number) => Math.round(grid.width / 2 + (v - 480) * k), Y = (v: number) => Math.round(foot + (v - PANEL.y1) * k);
    const box = (b: { x0: number; y0: number; x1: number; y1: number }): Box => ({ x0: X(b.x0), y0: Y(b.y0), x1: X(b.x1), y1: Y(b.y1) });
    const panel = box(PANEL), w = Math.max(9, Math.round(DIGIT.width * k)), high = Math.max(16, Math.round(DIGIT.height * k)), top = Math.round((Y(KEY.y0) + Y(KEY.y1) - high) / 2);
    return {
      k, X, Y, panel, area: { x0: Math.max(0, panel.x0 - 66), y0: 0, x1: Math.min(grid.width, panel.x1 + 46), y1: panel.y1 + 33 } as Box,
      wires: WIRES.map(X), slot: box(shop ? { ...SLOT, x1: SHOP.slot } : SLOT),
      keys: [...TABS, ...(shop ? [SHOP.x] : [])].map((x): Box => ({ x0: X(x - KEY.width / 2), y0: Y(KEY.y0), x1: X(x + KEY.width / 2), y1: Y(KEY.y1) })),
      windows: WINDOWS.map((x, i) => X(x - PULL[i] * (1 - fit()))).map((x): Box => ({ x0: x, y0: top, x1: x + w * 2 + 1, y1: top + high })), digit: { w, high },
    };
  }
  type Layout = ReturnType<typeof layout>;
  let base: { key: string; grid: Grid; at: Layout; p: Painter; dots: Uint8Array; tones: Uint8Array; words: Pt[][]; digits: Uint8Array[] } | null = null;

  // ---------- 멈춰 있는 것 ----------
  /** 윤곽대로 자른 쇠 */
  function plate(p: Painter, rings: Pt[][], albedo: number, seed: number, depth: number, bevel: number) {
    const xs = rings[0].map((q) => q[0]), ys = rings[0].map((q) => q[1]), x0 = Math.floor(Math.min(...xs)) - 2, y0 = Math.floor(Math.min(...ys)) - 2;
    const w = Math.ceil(Math.max(...xs)) + 2 - x0, high = Math.ceil(Math.max(...ys)) + 2 - y0, mask = fill(w, high, rings.map((r) => r.map(([x, y]): Pt => [x - x0, y - y0])));
    const rust = grain(w, high, 8, seed).value, lit = iron(mask, albedo, (x, y) => rust[y * w + x], bevel).value;
    p.piece({ x0, y0, x1: x0 + w, y1: y0 + high }, depth, (x, y) => mask.value[(y - y0) * w + x - x0] > .45, (x, y, a) => clamp((lit[(y - y0) * w + x - x0] - .2) / .46) * a);
  }
  /** 꼰 강철 줄. 끝을 쇠 토막으로 눌러 물고, 쇠판의 고리에 걸었다 */
  function wire(p: Painter, x: number, foot: number) {
    p.piece({ x0: x - 1, y0: -2, x1: x + 2, y1: foot - 9 }, 3, () => true, (u, v) => [.16, .5, .72][u - x + 1] + (((v + (u - x) * 2) % 5 + 5) % 5 < 2 ? .3 : -.12));
    p.piece({ x0: x - 2, y0: foot - 16, x1: x + 3, y1: foot - 6 }, 3, () => true, (u, v) => [.12, .3, .5, .78, .9][u - x + 2] * (v === foot - 13 || v === foot - 9 ? .35 : 1));
    plate(p, [circle(x + .5, foot - 2.5, 5.2), circle(x + .5, foot - 2.5, 2.2)], .62, 5, 3, 1.6);
  }
  function icon(p: Painter, { width, height, bits }: Sprite, x0: number, y0: number) {
    const bytes = atob(bits), on = (x: number, y: number) => { const n = y * width + x; return (bytes.charCodeAt(n >> 3) & 1 << (n & 7)) !== 0; };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (on(x, y)) p.shade(x0 + x - 1, y0 + y + 1, .15);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (on(x, y)) p.set(x0 + x, y0 + y, PAPER, .92);
  }
  /** 글을 점으로 찍는다. 세로는 글자가 찬 만큼만 담는다 */
  function print(text: string, font: string, tight = '0px') {
    pen.font = font; pen.wordSpacing = tight;
    const width = Math.ceil(pen.measureText(text).width);
    pen.canvas.width = width + 2; pen.canvas.height = 32; pen.font = font; pen.wordSpacing = tight; pen.fillText(text, 1, 22);
    const { data } = pen.getImageData(0, 0, width + 2, 32), dots: Pt[] = [];
    for (let y = 0; y < 32; y++) for (let x = 0; x < width + 2; x++) if (data[(y * (width + 2) + x) * 4 + 3] > 127) dots.push([x, y]);
    const across = dots.map((d) => d[0]), down = dots.map((d) => d[1]), left = Math.min(...across), top = Math.min(...down);
    return { width: Math.max(...across) - left + 1, height: Math.max(...down) - top + 1, dots: dots.map(([x, y]): Pt => [x - left, y - top]) };
  }

  const labels = () => [...tabs.children].map((b) => b.textContent ?? '');
  function build(grid: Grid, key: string) {
    const at = layout(grid), { panel, area, k, X, Y } = at, p = createPainter(area.x1 - area.x0, area.y1 - area.y0, area.x0, area.y0, grid.screen, m!);
    p.drop(panel);
    // 톱니의 축을 붙드는 귀
    for (const { x, y } of cogs) {
      const cx = X(480 + (x + ORIGIN[0]) * 50), cy = Y(270 + (ORIGIN[1] - y) * 50);
      plate(p, [[[cx - 6 * k, panel.y0 + 4], [cx - 5 * k, cy - 5 * k], [cx - 2 * k, cy - 8 * k], [cx + 2 * k, cy - 8 * k], [cx + 5 * k, cy - 5 * k], [cx + 6 * k, panel.y0 + 4]]], .16, 9, 3, 1.2);
    }
    for (const x of at.wires) wire(p, x, panel.y0 + 4);
    p.rust(panel, 23, { face: .22, gain: 1.7, depth: 6 });
    for (const x of at.wires) {
      plate(p, [[[x - 4, panel.y0 + 2], [x + 5, panel.y0 + 2], [x + 5, panel.y0 + 11], [x - 4, panel.y0 + 11]]], .5, 13, 3, 1.2);
      p.knob(x + .5, panel.y0 + 6.5, 2.2, 'off');
    }
    p.hole(at.slot);
    at.windows.forEach((b, i) => {
      if (shop && !i) return;
      const sprite = [truthSprite, soulSprite][i];
      icon(p, sprite, b.x0 - sprite.width - Math.round(6 * k), Math.round((b.y0 + b.y1 - sprite.height) / 2));
      p.hole({ x0: b.x0 - 2, y0: b.y0 - 2, x1: b.x1 + 2, y1: b.y1 + 2 });
    });
    const low = panel.y1 - 10, middle = X(shop ? SHOP.screw : 532);
    p.screw(panel.x0 + 9, low, 2); p.screw(panel.x1 - 9, low, 3);
    if (middle + 8 < at.windows[shop ? 1 : 0].x0 - truthSprite.width - Math.round(6 * k)) { p.screw(middle, low, 3); p.screw(middle, Y(49), 2); }
    // 명판에 들어가는 가장 큰 글꼴을 쓴다
    const room = at.keys[0].x1 - at.keys[0].x0 - 8, printed = [['12px Galmuri11'], ['10px Galmuri9', '-2px']].map(([font, tight]) => labels().map((text) => (text ? print(text, font, tight) : { width: 0, height: 0, dots: [] as Pt[] }))), fits = printed.find((all) => all.every((w) => w.width <= room)) ?? printed[1];
    const words = fits.map((w, i) => { const b = at.keys[i], x0 = Math.round((b.x0 + b.x1 - w.width) / 2), y0 = Math.round((b.y0 + b.y1 - w.height) / 2); return w.dots.map(([x, y]): Pt => [x0 + x, y0 + y]); });
    // 숫자는 제목과 같은 명조. 획이 두 점이라 바퀴의 점무늬 위에서도 읽힌다
    const { w, high } = at.digit, digits = Array.from({ length: 10 }, (_, n) => {
      const mark = print(String(n), NUMERALS), out = new Uint8Array(w * high), x0 = Math.round((w - mark.width) / 2), y0 = Math.round((high - mark.height) / 2);
      for (const [x, y] of mark.dots) if (x + x0 >= 0 && x + x0 < w) out[(y + y0) * w + x + x0] = 1;
      return out;
    });
    Object.assign(canvas.style, { width: `${p.width * grid.dot}px`, height: `${p.height * grid.dot}px`, left: `${grid.left + area.x0 * grid.dot}px`, top: `${grid.top + area.y0 * grid.dot}px` });
    return { key, grid, at, p, dots: p.dots.slice(), tones: p.tones.slice(), words, digits };
  }

  // ---------- 움직이는 것 ----------
  /** 숫자 바퀴 하나. value가 소수면 도는 중이다. 원통이라 위아래로 갈수록 눌리고 어둡다. 어두워지는 것은 쇠처럼 점의 밀도로 나타낸다 */
  function wheel(p: Painter, x0: number, y0: number, value: number) {
    const { at, digits } = base!, { w, high } = at.digit;
    paintDrum(p, { x0, y0, x1: x0 + w, y1: y0 + high }, value, (n) => digits[(n % 10 + 10) % 10]);
  }
  /** 톱니와 막대: 쇠판에 그림자를 드리우고, 배경의 셰이더와 같은 식으로 점을 찍어 sheet에 담는다 */
  function parts(p: Painter, { pixels, area }: NonNullable<typeof front>, grid: Grid) {
    const w = area.x1 - area.x0, high = area.y1 - area.y0, covers = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < high && pixels[((high - 1 - y) * w + x) * 4 + 3] > 114;
    const depth = Math.max(2, Math.round(DEPTH * base!.at.k));
    sheet.width = w; sheet.height = high;
    const theme = getComputedStyle(document.documentElement), color = (name: string) => { const v = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255]; };
    const paper = color('--machine-light'), gear = color('--machine-far'), ink = color('--machine-dark'), context = sheet.getContext('2d')!, image = context.createImageData(w, high);
    for (let y = 0; y < high; y++) for (let x = 0; x < w; x++) {
      const px = x + area.x0, py = y + area.y0;
      if (!covers(x, y)) {
        let near = 0;
        for (let k = 1; k <= depth + 1 && !near; k++) if (covers(x + k, y - k) || covers(x + k - 1, y - k) || covers(x + k, y - k + 1)) near = k;
        if (near) p.shade(px, py, .12 + .62 * (near - 1) / (depth + 1));
        continue;
      }
      const from = ((high - 1 - y) * w + x) * 4, a = pixels[from + 3] / 255, cog = pixels[from] / 255 / a, bar = pixels[from + 1] / 255 / a, i = (y * w + x) * 4;
      const light = .62 + .38 * shadeAt(ring((px + .5 - grid.width / 2) / grid.screen.unit, (py + .5 - grid.height / 2) / grid.screen.unit));
      let share: number, face = gear;
      if (bar > cog) { share = clamp((bar - .22) / .42) * light > bayer(px, py, 2) + 1 / 32 ? 1 : 0; face = paper; } else { const v = clamp((cog - .11) / .52) * light; share = (v > bayer(px, py, 3) + 1 / 128 ? 1 - CALM : 0) + CALM * v; }
      for (let c = 0; c < 3; c++) image.data[i + c] = ink[c] + (face[c] - ink[c]) * share;
      image.data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }

  function paint(now: number) {
    request = 0;
    if (disposed || hidden || !m) return;
    const grid = dotGrid(), key = [grid.width, grid.height, grid.device, grid.dot, grid.screen.unit, fit(), ...labels()].join();
    if (base?.key !== key) base = build(grid, key);
    const { p, at, words } = base;
    p.dots.set(base.dots); p.tones.set(base.tones);
    [...tabs.children].forEach((button, i) => {
      if (!at.keys[i]) return;
      const hot = button.matches(':is(:hover, :focus-visible):not(:disabled)');
      p.key(at.keys[i], !button.textContent ? 'off' : button === pressed ? 'press' : hot ? 'hot' : 'on', 51 + i * 6, true);
    });
    let rolling = false;
    at.windows.forEach((b, i) => {
      if (shop && !i) return;
      const roll = rolls[i], t = roll ? now - roll.at : 0;
      if (roll && t >= ROLL_MS) rolls[i] = null; else if (roll) rolling = true;
      wheels(rolls[i] ? rollAt(rolls[i]!.from, shown[i], Math.max(0, t)) : shown[i]).forEach((value, n) => wheel(p, b.x0 + n * (at.digit.w + 1), b.y0, value));
    });
    const fits = front && front.area.x1 <= grid.width && front.area.y1 <= grid.height ? front : null;
    if (fits) parts(p, fits, grid);
    // 글자는 틀의 그림자에 묻히지 않게 나중에 새긴다. 고른 탭은 틀이 알려 주므로 두 글자의 밝기는 같다. 틀 자체는 sheet에 있어 글자를 가리며 지나간다
    [...tabs.children].forEach((button, i) => {
      if (!at.keys[i]) return;
      const sunk = button === pressed ? 2 : 0;
      for (const [x, y] of words[i]) p.set(x - sunk, y + sunk, LIGHT);
    });
    show(canvas, p);
    if (fits) canvas.getContext('2d')!.drawImage(sheet, fits.area.x0 - at.area.x0, fits.area.y0 - at.area.y0);
    if (rolling) ask();
  }
  const ask = () => { if (!request && !disposed) request = requestAnimationFrame(paint); };
  const train: Train = {
    fit, cogs,
    area() { const { X, panel, area } = layout(dotGrid()); return { x0: Math.max(area.x0, panel.x0 - 8), y0: 0, x1: Math.min(area.x1, X(shop ? SHOP.screw - 5 : 532)), y1: panel.y1 }; },
    // 기계와 같은 장면에 그린다
    paint(pixels, area) { front = { pixels, area }; if (request) cancelAnimationFrame(request); paint(performance.now()); },
  };

  const press = (e: Event) => { pressed = e.target instanceof Element ? e.target.closest('button') : null; ask(); }, release = () => { if (pressed) { pressed = null; ask(); } };
  tabs.addEventListener('pointerdown', press);
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) tabs.addEventListener(type, ask);
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, release);
  void Promise.all([materials(), ...['12px Galmuri11', '10px Galmuri9'].map((font) => document.fonts.load(font, '연')), document.fonts.load(NUMERALS, '0')]).then(([ready]) => { m = ready; ask(); });
  return {
    el: canvas,
    tab(next) { if (next !== side) { side = next; ask(); } },
    count(...next) {
      next.forEach((n, i) => {
        if (n === shown[i]) return;
        rolls[i] = shown[i] < 0 || hidden || reduce.matches ? null : { from: shown[i], at: performance.now() };
        shown[i] = n;
      });
      ask();
    },
    hide(next) {
      if (next === hidden) return;
      hidden = next; canvas.style.visibility = hidden ? 'hidden' : '';
      machine.train(hidden ? null : train); ask();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(request); machine.train(null);
      for (const type of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(type, release);
    },
  };
}
