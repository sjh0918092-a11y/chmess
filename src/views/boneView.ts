// 골절(해켄부시) 화면: 화분에 꽂힌 뼈를 부러뜨린다. 선분 하나가 뼈 하나, 꼭짓점이 관절이다.
import { createScene, lift, photoOf } from './boneScene';
import sheetUrl from '../assets/bones/bones.webp';
import potsUrl from '../assets/street/pots.webp';
import { canCut, grounded, hackenbush, type HackenbushState } from '../families/hackenbush';
import { inkBone, type BoneLook } from '../ui/boneDots';
import { h } from '../ui/dom';
import { dotGrid } from '../ui/side/grid';
import { fitText, svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const UNIT = 60;
const PAD = 30;
/** 시트에서 뼈마다의 [왼쪽, 너비, 높이]. 모두 위에 붙어 있고, 굵은 쪽이 아래다. */
const BONES = [[0, 38, 126], [38, 46, 170], [84, 48, 186], [132, 38, 124], [170, 37, 123],
  [207, 47, 212], [254, 48, 180], [302, 37, 123], [339, 42, 176], [381, 40, 108]] as const;
/** 시트에서 화분마다의 [왼쪽, 너비, 높이, 한가운데, 뼈가 꽂히는 높이, 앞 테두리의 안쪽 선] (art-source/street/street.py) */
const POTS: [number, number, number, number, number, [number, number][]][] = [
  [0, 206, 216, 103, 16, [[2, 9], [15, 12], [39, 14], [89, 15], [113, 16], [138, 13], [176, 7], [190, 5]]],
  [208, 188, 221, 94, 21, [[4, 16], [12, 18], [32, 22], [55, 22], [88, 22], [126, 18], [151, 16], [174, 11], [181, 7]]],
  [398, 196, 224, 98, 24, [[7, 14], [15, 17], [30, 20], [53, 23], [85, 24], [116, 23], [147, 20], [170, 16], [181, 13], [188, 9]]],
  [596, 190, 216, 97, 16, [[8, 6], [14, 9], [30, 12], [63, 15], [103, 16], [135, 15], [164, 13], [173, 12], [181, 8]]],
];
/** 시트의 화분이 판에서 차지하는 배율, 뼈가 꽂힌 데부터 바닥까지의 높이 */
const POT = .39, DEEP = 200 * POT, HALF = 104 * POT;
/** 어두운 뼈의 밝기를 줄이는 비율 */
const DARK = .55;
/** 관절에서 앞뒤로 겹치는 길이, 화분에 묻히는 길이, 뼈 굵기의 범위. 한 칸(UNIT)에 대한 비율 */
const OVERLAP = 0.07, BURIED = 0.16, THIN = 0.28, THICK = 0.36;

/** 배경을 고르는 판의 수 */
const numberOf = ({ nodes, edges, owners }: HackenbushState['p']) => {
  let n = owners ? 1 : 0;
  for (const [x, y] of nodes) n = (n * 31 + Math.round(x * 8) * 7 + Math.round(y * 8) * 3) % 9973;
  for (const [a, b] of edges) n = (n * 31 + a * 5 + b) % 9973;
  return n;
};

/**
 * 뼈마다 번호를 붙이고(기보 표기), 부러뜨려도 번호는 그대로 둔다.
 * 주인이 있는 판에서는 선공의 뼈를 어둡게, 후공의 뼈를 밝게 그린다.
 * 뼈에 마우스를 올리면 그 뼈와 함께 떨어질 뼈를 점선으로 보여 주고, 누르면 부러뜨린다.
 */
export function createBoneView(params: HackenbushState['p'], scenery?: number): BoardView {
  const xs = params.nodes.map(([x]) => x), ys = params.nodes.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys);
  const feet = params.nodes.filter(([, y]) => y === 0).map(([x]) => x).sort((a, b) => a - b);
  // 화분이 뼈보다 바깥으로 나오면 그만큼 옆을 비운다. 판은 정사각형보다 높아지지 않게 한다
  const padLeft = Math.max(PAD, HALF + 4 - (feet[0] - minX) * UNIT), padRight = Math.max(PAD, HALF + 4 - (maxX - feet[feet.length - 1]) * UNIT);
  const H = maxY * UNIT + PAD + DEEP + 6, span0 = (maxX - minX) * UNIT + padLeft + padRight, W = Math.max(span0, H);
  const left = padLeft + (W - span0) / 2;
  const at = (i: number): [number, number] => [(params.nodes[i][0] - minX) * UNIT + left, (maxY - params.nodes[i][1]) * UNIT + PAD];
  /** 뼈의 [아래 끝, 위 끝] */
  const ends = params.edges.map(([a, b]) => (params.nodes[a][1] <= params.nodes[b][1] ? [at(a), at(b)] : [at(b), at(a)]));
  const canvas = h('canvas', { class: 'bone-canvas', width: 1, height: 1, 'aria-hidden': 'true' });
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hack-board', role: 'img',
    'aria-label': '골절 판. 뼈를 누르면 부러뜨립니다.' });
  fitText(root);
  const labels = svg('g', { class: 'hack-labels' });
  const hits = svg('g', { class: 'hack-hits' });
  root.append(labels, hits);
  // 화분이 사진의 바닥에 놓이도록 아래를 비운다. 키 큰 판은 그만큼 덜 비운다
  root.style.bottom = `${Math.max(.03, Math.min(.12, .97 - .91 * H / W)) * 100}%`;
  // 한 그루는 늘 엘리베이터에 둔다. 어두운 뼈가 있는 판은 사진을 더 밝게 찍는다
  const scene = createScene(feet.length === 1 ? lift : photoOf(numberOf(params), scenery), params.owners ? .52 : .3);
  const el = h('div', { class: 'hack-view' }, scene.el, canvas, root);

  /** 한 그루에서는 갈래가 빽빽하니 번호를 다른 뼈와 번호에서 먼 쪽, 먼 높이에 놓는다 */
  const placed: [number, number][] = [];
  const roomy = (i: number, gap: number): [number, number] => {
    const [[x1, y1], [x2, y2]] = ends[i], len = Math.hypot(x2 - x1, y2 - y1) || 1;
    let best: [number, number] = [0, 0], most = -Infinity;
    for (const side of [1, -1]) for (const t of [.5, .6, .4, .7, .8]) {
      const x = x1 + (x2 - x1) * t + (y2 - y1) / len * gap * side, y = y1 + (y2 - y1) * t - (x2 - x1) / len * gap * side;
      const clear = Math.min(26, ...placed.map(([px, py]) => Math.hypot(px - x, py - y) - 4), ...ends.map(([[ax, ay], [bx, by]], j) => {
        if (j === i) return 26;
        const k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        return Math.hypot(ax + (bx - ax) * k - x, ay + (by - ay) * k - y);
      })) - Math.abs(t - .5) * 6 - (side < 0 ? 1 : 0);
      if (clear > most) { most = clear; best = [x, y]; }
    }
    placed.push(best);
    return best;
  };
  const nums = ends.map(([[x1, y1], [x2, y2]], i) => {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    // 뼈의 가운데에서 옆으로 비켜 적는다. 오른쪽으로 기운 뼈는 오른쪽, 나머지는 왼쪽
    const gap = (x2 > x1 ? -1 : 1) * (i > 8 ? 28 : Math.abs(y2 - y1) < Math.abs(x2 - x1) / 2 ? 19 : 24); // 누운 뼈는 번호가 이웃과 부딪히지 않게 바짝 붙인다
    const [x, y] = feet.length === 1 ? roomy(i, gap) : [(x1 + x2) / 2 + ((y2 - y1) / len) * gap, (y1 + y2) / 2 - ((x2 - x1) / len) * gap];
    const g = svg('g', { transform: `translate(${x} ${y})` }), t = svg('text', {});
    t.textContent = String(i + 1);
    g.append(svg('rect', { class: i > 8 ? 'wide' : '' }), t); // 사진 위에서도 읽히게 먹색 상자에 밝은 글자로 적는다
    return g;
  });
  labels.append(...nums);
  const hitLines = ends.map(([[x1, y1], [x2, y2]], i) => {
    const l = svg('line', { x1, y1, x2, y2, 'data-edge': i });
    l.addEventListener('pointerenter', () => { hover = i; paint(); });
    l.addEventListener('pointerleave', () => { if (hover === i) { hover = -1; paint(); } });
    l.addEventListener('click', () => { if (live() && state && canCut(state, i)) options.onMove?.(i); });
    return l;
  });
  hits.append(...hitLines);
  // 관절에서는 아래쪽 뼈가 앞에 온다
  const order = ends.map((_, i) => i).sort((a, b) => ends[a][0][1] - ends[b][0][1]);

  let state: HackenbushState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover = -1;
  let disposed = false;
  /** 지금 크기로 찍어 둔 뼈. x·y는 캔버스에서의 자리 */
  let bones: { x: number; y: number; solid: HTMLCanvasElement; ghost: HTMLCanvasElement; shade: HTMLCanvasElement }[] = [];
  let pots: { x: number; y: number; back: HTMLCanvasElement; front: HTMLCanvasElement }[] = [];
  const layer = h('canvas', { width: 1, height: 1 });
  const live = () => !!state && options.interactive && !hackenbush.outcome(state);

  const image = new Image(), potImage = new Image();
  const theme = getComputedStyle(document.documentElement);
  const rgb = (name: string): [number, number, number] => {
    const n = parseInt(theme.getPropertyValue(name).trim().slice(1), 16);
    return [n >> 16, n >> 8 & 255, n & 255];
  };
  const light = rgb('--light'), steel = rgb('--machine-near'), ink = rgb('--ink');

  /** 뼈 i를 배율 scale(판 1단위의 점 수)에서 찍는다 */
  function render(i: number, scale: number) {
    const [[x1, y1], [x2, y2]] = ends[i];
    const [sx, sw, sh] = BONES[i % BONES.length];
    const unit = UNIT * scale;
    const angle = Math.atan2(x2 - x1, y1 - y2);
    const span = Math.hypot(x2 - x1, y2 - y1) * scale;
    const below = (y1 === maxY * UNIT + PAD ? BURIED : OVERLAP) * unit, above = OVERLAP * unit;
    const length = span + below + above;
    const width = Math.min(THICK * unit, Math.max(THIN * unit, sw * length / sh));
    const reach = Math.ceil(Math.max(span + above, below) + width);
    const x = Math.round(x1 * scale) - reach, y = Math.round(y1 * scale) - reach;
    // 두 색 판의 선공 뼈는 화분처럼 먹색에 쇠 색 점을 찍는다. 중간 밝기로 칠하면 사진의 점무늬에 묻힌다
    const dark = params.owners?.[i] === 0;
    const draw = (look: BoneLook) => {
      const one = h('canvas', { width: reach * 2, height: reach * 2 });
      const context = one.getContext('2d', { willReadFrequently: true })!;
      context.imageSmoothingQuality = 'high';
      context.translate(reach, reach);
      context.rotate(angle);
      context.drawImage(image, sx, 0, sw, sh, -width / 2, -span - above, width, length);
      const pixels = context.getImageData(0, 0, one.width, one.height);
      if (dark && look === 'solid') for (let k = 0; k < pixels.data.length; k += 4) pixels.data[k] *= DARK;
      inkBone(pixels.data, one.width, look, dark && look === 'solid' ? steel : light, ink);
      context.putImageData(pixels, 0, 0);
      return one;
    };
    const solid = draw('solid');
    const shade = h('canvas', { width: solid.width, height: solid.height });
    const context = shade.getContext('2d')!;
    context.drawImage(solid, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = `rgb(${ink.join()})`;
    context.fillRect(0, 0, shade.width, shade.height);
    return { x, y, solid, ghost: draw('ants'), shade };
  }

  /** 화분을 찍는다. 뼈보다 튀지 않게 밝은 점을 쇠 색으로 둔다. front는 뼈 앞으로 오는 앞 테두리와 몸통이다 */
  function renderPot(i: number, scale: number) {
    const [sx, sw, sh, mid, deep, lip] = POTS[i % POTS.length], k = POT * scale;
    const back = h('canvas', { width: Math.round(sw * k), height: Math.round(sh * k) }), context = back.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(potImage, sx, 0, sw, sh, 0, 0, back.width, back.height);
    const pixels = context.getImageData(0, 0, back.width, back.height);
    inkBone(pixels.data, back.width, 'solid', steel, ink);
    context.putImageData(pixels, 0, 0);
    const front = h('canvas', { width: back.width, height: back.height }), f = front.getContext('2d')!, edge = (x: number) => {
      const j = Math.max(1, lip.findIndex(([px]) => px >= x)), [[x0, y0], [x1, y1]] = [lip[j - 1], lip[j]];
      return x <= lip[0][0] ? lip[0][1] : x >= lip[lip.length - 1][0] ? lip[lip.length - 1][1] : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    };
    for (let x = 0; x < back.width; x++) { const y = Math.round(edge(x / k) * k); f.drawImage(back, x, y, 1, back.height - y, x, y, 1, back.height - y); }
    return { x: Math.round(((feet[i] - minX) * UNIT + left) * scale - mid * k), y: Math.round((maxY * UNIT + PAD) * scale - deep * k), back, front };
  }

  /** 점을 레벨 화면의 눈금에 맞춘다. 캔버스의 한 칸이 기계의 점 하나다 */
  function resize() {
    if (disposed || !image.naturalWidth || !potImage.naturalWidth || !scene.image.naturalWidth || !el.getClientRects().length) return;
    const b = dotGrid().box(root), width = b.x1 - b.x0, height = b.y1 - b.y0;
    if (!width || !height) return;
    if (width !== canvas.width || height !== canvas.height || !bones.length) {
      canvas.width = layer.width = width; canvas.height = layer.height = height;
      pots = feet.map((_, i) => renderPot(i, width / W));
      bones = ends.map((_, i) => render(i, width / W));
      el.dataset.loaded = 'true';
    }
    const v = dotGrid().box(el);
    scene.draw(el, pots.map(({ x, y, back }) => ({ x: x + b.x0 - v.x0 + back.width / 2, y: y + b.y0 - v.y0 + back.height - 2, half: back.width / 2 })), rgb('--bg'), ink, light);
    paint();
  }
  function align() {
    if (!el.getClientRects().length) return;
    const grid = dotGrid(), b = grid.box(root), at = el.getBoundingClientRect();
    Object.assign(canvas.style, { width: `${canvas.width * grid.dot}px`, height: `${canvas.height * grid.dot}px`,
      left: `${grid.left + b.x0 * grid.dot - at.left}px`, top: `${grid.top + b.y0 * grid.dot - at.top}px` });
  }

  function paint() {
    if (!state || disposed) return;
    const s = state;
    const cutting = live() && hover >= 0 && canCut(s, hover) ? hover : -1;
    const after = cutting >= 0 ? grounded(s.p, s.alive & ~(1 << cutting)) : s.alive;
    nums.forEach((n, i) => {
      n.setAttribute('class', s.alive >> i & 1 ? '' : 'gone');
      hitLines[i].setAttribute('class', live() && canCut(s, i) ? 'live' : '');
    });
    if (!bones.length) return;
    align();
    const context = layer.getContext('2d')!;
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, canvas.width, canvas.height);
    const contact = Math.max(1, Math.round(canvas.width / W));
    for (const i of order) {
      if (!(s.alive >> i & 1)) continue;
      const { x, y, solid, ghost, shade } = bones[i];
      const stays = !!(after >> i & 1);
      // 맞닿은 뼈 위에만 그림자를 한 줄 드리운다. 바탕에는 번지지 않아 뼈가 떠 보이지 않고, 몇 개인지도 보인다.
      context.globalCompositeOperation = stays ? 'source-atop' : 'destination-out';
      const d = stays ? contact : 0;
      for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d]]) context.drawImage(shade, x + dx, y + dy);
      context.globalCompositeOperation = 'source-over';
      context.drawImage(stays ? solid : ghost, x, y);
    }
    // 화분, 그 안에 꽂힌 뼈, 뼈를 가리는 앞 테두리 차례로 얹는다
    const out = canvas.getContext('2d')!;
    out.clearRect(0, 0, canvas.width, canvas.height);
    for (const { x, y, back } of pots) out.drawImage(back, x, y);
    out.drawImage(layer, 0, 0);
    for (const { x, y, front } of pots) out.drawImage(front, x, y);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(el);
  window.addEventListener('resize', resize);
  image.addEventListener('load', resize, { once: true });
  image.addEventListener('error', () => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '뼈를 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  }, { once: true });
  potImage.addEventListener('load', resize, { once: true });
  scene.image.addEventListener('load', resize, { once: true });
  image.src = sheetUrl;
  potImage.src = potsUrl;

  return {
    el, photo: true,
    update(raw, opts) {
      state = raw as HackenbushState;
      options = opts;
      hover = -1;
      el.classList.toggle('interactive', live());
      paint();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      window.removeEventListener('resize', resize);
    },
  };
}
