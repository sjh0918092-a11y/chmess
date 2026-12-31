// 새 게임 다섯의 임시 화면. 도형만으로 그렸다. 그림이 정해지면 게임마다 전용 화면으로 바꾼다.
import type { CarsParams } from '../families/cars';
import { cars } from '../families/cars';
import { photons, type PhotonsParams } from '../families/photons';
import { pins, type PinsMove, type PinsParams, type PinsState } from '../families/pins';
import { robots, type RobotsParams } from '../families/robots';
import { staircase, type StaircaseParams, type StaircaseState } from '../families/staircase';
import type { TokenMove, TokenState } from '../families/tokens';
import type { GameFamily } from '../core/types';
import { h } from '../ui/dom';
import { fitText, svg } from './svg';
import type { BoardView, ViewOptions } from './types';

export const CELL = 40, PAD = 24;
export const box = (x: number, y: number, width: number, height: number, cls = '') => svg('rect', { x, y, width, height, class: cls });
export const text = (x: number, y: number, s: string) => { const t = svg('text', { x, y }); t.textContent = s; return t; };
export const gem = (x: number, y: number, r: number, cls = '') => svg('path', { d: `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`, class: cls });

export function frame(width: number, height: number, label: string) {
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'draft-board', role: 'img', 'aria-label': label });
  fitText(root);
  const layer = (cls = '') => { const g = svg('g', { class: cls }); root.append(g); return g; };
  return { root, el: h('div', { class: 'draft-view' }, root), layer };
}

/** 자리마다 하나씩 놓인 말을 옮기는 판. 말을 누르고 갈 자리를 누른다. 빈자리에 갈 수 있는 말이 하나뿐이면 자리만 눌러도 된다 */
export function createTokenView(family: GameFamily<any, TokenMove, any>, f: ReturnType<typeof frame>, spots: [number, number][], piece: (x: number, y: number, count: number) => SVGElement[]): BoardView {
  const pieces = f.layer('draft-pieces'), marks = f.layer('draft-pieces'), hits = f.layer('piece-hits');
  let state: TokenState | null = null, options: ViewOptions = { interactive: false }, legal: TokenMove[] = [], selected = -1;
  const paint = () => {
    marks.replaceChildren(...legal.filter((m) => m.from === selected).map(({ to }) => {
      const [x, y] = spots[to], taken = state!.at.includes(to) || selected === to;
      return taken ? box(x - 17, y - 17, 34, 34, 'domino-preview visible') : box(x - 3, y - 3, 6, 6);
    }));
    if (selected >= 0) marks.append(box(spots[selected][0] - 17, spots[selected][1] - 17, 34, 34, 'domino-preview visible'));
    cells.forEach((r, i) => r.setAttribute('class', legal.some((m) => m.from === i || m.to === i) ? 'live' : ''));
  };
  const press = (i: number) => {
    if (!state || !legal.length) return;
    const into = legal.filter((m) => m.to === i);
    const move = into.find((m) => m.from === selected) ?? (into.length === 1 && !state.at.includes(i) ? into[0] : undefined);
    if (move) { options.onMove?.(move); return; }
    selected = i !== selected && legal.some((m) => m.from === i) ? i : -1;
    paint();
  };
  const cells = spots.map(([x, y], i) => {
    const r = box(x - CELL / 2, y - CELL / 2, CELL, CELL);
    r.addEventListener('click', () => press(i));
    return r;
  });
  hits.append(...cells);
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as TokenState;
      options = opts;
      legal = opts.interactive && !family.outcome(state) ? family.moves(state) : [];
      selected = -1;
      pieces.replaceChildren(...[...new Set(state.at)].flatMap((i) => piece(...spots[i], state!.at.filter((x) => x === i).length)));
      // 방금 옮긴 자리. 말이 사라졌으면 빈자리에 네모만 남는다
      if (state.last >= 0) {
        const [x, y] = spots[state.last];
        pieces.append(box(x - 4, y - 4, 8, 8), box(x - 2, y - 2, 4, 4, 'light'));
      }
      paint();
    },
  };
}

export function strip(length: number, first: number, label: string, dark = false) {
  const f = frame(length * CELL + 4, CELL + PAD + 4, label), grid = f.layer('domino-grid'), coords = f.layer('domino-coords');
  if (dark) grid.append(box(2, 2, CELL, CELL, 'draft-out'));
  grid.append(box(2, 2, length * CELL, CELL, 'domino-frame'));
  for (let i = 1; i < length; i++) grid.append(svg('line', { x1: 2 + i * CELL, y1: 2, x2: 2 + i * CELL, y2: 2 + CELL }));
  const spots = Array.from({ length }, (_, i): [number, number] => [2 + (i + 0.5) * CELL, 2 + CELL / 2]);
  coords.append(...spots.map(([x], i) => text(x, CELL + 4 + PAD / 2, String(i + first))));
  return { f, spots };
}

export function createCarsView(p: CarsParams): BoardView {
  const { f, spots } = strip(p.length, 1, '한 줄로 된 도로. 자동차를 누르고 갈 칸을 누릅니다.');
  return createTokenView(cars, f, spots, (x, y) => [box(x - 14, y - 2, 28, 10), box(x - 7, y - 9, 15, 7), box(x - 10, y + 8, 6, 4), box(x + 4, y + 8, 6, 4)]);
}

export function createRobotsView(p: RobotsParams): BoardView {
  const { f, spots } = strip(p.zones + 1, 0, '번호가 붙은 구역. 로봇을 누르고 갈 구역을 누릅니다.', true);
  return createTokenView(robots, f, spots, (x, y) => [box(x - 1, y - 15, 2, 4), box(x - 9, y - 11, 18, 11), box(x - 12, y + 2, 24, 12), box(x - 6, y - 8, 4, 4, 'light'), box(x + 2, y - 8, 4, 4, 'light')]);
}

export function createPhotonsView(p: PhotonsParams): BoardView {
  const GAP = 88, EDGE = 40, wide = Math.max(...p.nodes.map(([x]) => x)), high = Math.max(...p.nodes.map(([, y]) => y));
  // 작은 회로가 너무 커지지 않게 폭의 아래 끝을 정한다
  const W = Math.max(360, wide * GAP + 2 * EDGE), left = (W - wide * GAP) / 2;
  const f = frame(W, high * GAP + 2 * EDGE, '회로. 광자를 누르고 화살표가 가리키는 지점을 누릅니다.');
  const spots = p.nodes.map(([x, y]): [number, number] => [left + x * GAP, EDGE + y * GAP]);
  const wires = f.layer('draft-wires'), nodes = f.layer('draft-nodes'), coords = f.layer('domino-coords');
  for (const [a, b] of p.edges) {
    const [x1, y1] = spots[a], [x2, y2] = spots[b], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    const tx = x2 - ux * 19, ty = y2 - uy * 19;
    wires.append(svg('line', { x1: x1 + ux * 17, y1: y1 + uy * 17, x2: tx - ux * 6, y2: ty - uy * 6 }),
      svg('path', { d: `M${tx} ${ty}L${tx - ux * 9 - uy * 5} ${ty - uy * 9 + ux * 5}L${tx - ux * 9 + uy * 5} ${ty - uy * 9 - ux * 5}Z` }));
  }
  spots.forEach(([x, y], i) => {
    nodes.append(box(x - 15, y - 15, 30, 30, i === spots.length - 1 ? 'draft-out' : ''));
    coords.append(text(x, p.nodes[i][1] > high / 2 ? y + 27 : y - 27, String.fromCharCode(65 + i)));
  });
  return createTokenView(photons, f, spots, (x, y, n) => (n === 1 ? [gem(x, y, 12)] : Array.from({ length: n }, (_, k) => gem(x + (k % 2 ? 7 : -7), y + (n < 3 ? 0 : k < 2 ? -7 : 7), 6))));
}

/** 볼링핀. 핀을 누르면 하나, 붙어 선 두 핀의 사이를 누르면 둘이 쓰러진다 */
export function createPinsView(p: PinsParams): BoardView {
  const n = p.row.length, W = Math.max(n, 5) * CELL + 4, left = (W - n * CELL) / 2;
  const f = frame(W, 92, '한 줄로 선 볼링핀. 핀을 누르면 하나, 두 핀 사이를 누르면 둘을 쓰러뜨립니다.');
  const pieces = f.layer('draft-pieces'), coords = f.layer('domino-coords'), hits = f.layer('piece-hits');
  const mid = (i: number) => left + (i + 0.5) * CELL;
  let state: PinsState | null = null, options: ViewOptions = { interactive: false }, legal: PinsMove[] = [], over: PinsMove | null = null;
  const paint = () => {
    if (!state) return;
    pieces.replaceChildren(box(left, 63, n * CELL, 2), ...[...p.row].flatMap((c, i) => {
      const x = mid(i), aimed = over && i >= over.at && i < over.at + over.count;
      if (c !== 'I') return [];
      if (state!.row[i] !== 'I') return [box(x - 14, 56, 22, 7, 'fallen'), box(x + 9, 57, 6, 5, 'fallen'), ...(state!.last.includes(i) ? [box(x - 3, 45, 6, 6)] : [])];
      return [box(x - 5, 6, 10, 12), box(x - 3, 18, 6, 6), box(x - 8, 24, 16, 39), box(x - 3, 20, 6, 2, 'light'), ...(aimed ? [box(x - 12, 2, 24, 64, 'domino-preview visible')] : [])];
    }));
  };
  // 핀마다 가운데 절반은 하나, 사이는 둘
  const zones = [...p.row].flatMap((_, at) => ([1, 2] as const).filter((count) => at + count <= n).map((count) => {
    const r = count === 1 ? box(mid(at) - 11, 2, 22, 64) : box(mid(at) + 11, 2, CELL - 22, 64), move: PinsMove = { at, count };
    const can = () => legal.some((m) => m.at === at && m.count === count);
    r.addEventListener('pointerenter', () => { over = can() ? move : null; paint(); });
    r.addEventListener('pointerleave', () => { over = null; paint(); });
    r.addEventListener('click', () => { if (can()) options.onMove?.(move); });
    return { r, can };
  }));
  hits.append(...zones.map((z) => z.r));
  coords.append(...[...p.row].map((_, i) => text(mid(i), 79, String(i + 1))));
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as PinsState;
      options = opts;
      legal = opts.interactive ? pins.moves(state) : [];
      over = null;
      zones.forEach((z) => z.r.setAttribute('class', z.can() ? 'live' : ''));
      paint();
    },
  };
}

/** 계단. 보석 하나를 누르면 그 보석과 그 위에 쌓인 것이 함께 한 단 내려간다 */
export function createStaircaseView(p: StaircaseParams): BoardView {
  const STEP = 64, RISE = 26, GEM = 18, PER = 3, count = p.steps.length + 1, total = p.steps.reduce((a, b) => a + b, 0);
  const rows = (n: number) => Math.ceil(n / PER), top = rows(total) * GEM + 6, W = Math.max(count, 5) * STEP, left = (W - count * STEP) / 2;
  const base = (count - 1) * RISE + top, H = base + PAD + 12;
  const f = frame(W, H, '계단에 놓인 보석. 보석을 누르면 그 위에 쌓인 것까지 바로 아래 계단으로 내려갑니다.');
  const stairs = f.layer('draft-stairs'), pieces = f.layer('draft-pieces'), coords = f.layer('domino-coords'), hits = f.layer('piece-hits');
  for (let i = 0; i < count; i++) {
    stairs.append(box(left + i * STEP, base - i * RISE, STEP, i * RISE + 8));
    coords.append(text(left + (i + 0.5) * STEP, base + 8 + PAD / 2, String(i)));
  }
  const spot = (step: number, k: number): [number, number] => [left + (step + 0.5) * STEP + (k % PER - 1) * GEM, base - step * RISE - GEM / 2 - 1 - Math.floor(k / PER) * GEM];
  let state: StaircaseState | null = null, over: [number, number] | null = null, live = false;
  const paint = () => {
    if (!state) return;
    const { gems, last } = state;
    pieces.replaceChildren(...gems.flatMap((n, step) => Array.from({ length: n }, (_, k) => {
      const [x, y] = spot(step, k), aimed = over && over[0] === step && k >= over[1];
      const parts: SVGElement[] = [gem(x, y, 8, aimed ? 'aimed' : '')];
      if (last?.to === step && k >= n - last.count) parts.push(box(x - 2, y - 2, 4, 4, 'light'));
      return parts;
    }).flat()));
  };
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as StaircaseState;
      live = opts.interactive && !staircase.outcome(state);
      over = null;
      hits.replaceChildren(...(live ? state.gems.flatMap((n, from) => (from ? Array.from({ length: n }, (_, k) => {
        const [x, y] = spot(from, k), r = box(x - GEM / 2, y - GEM / 2, GEM, GEM, 'live');
        r.addEventListener('pointerenter', () => { over = [from, k]; paint(); });
        r.addEventListener('pointerleave', () => { over = null; paint(); });
        r.addEventListener('click', () => opts.onMove?.({ from, count: n - k }));
        return r;
      }) : [])) : []));
      paint();
    },
  };
}
