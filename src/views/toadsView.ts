import frogHighUrl from '../assets/frogs/frog-high.webp';
import frogLowUrl from '../assets/frogs/frog-low.webp';
import frogUrl from '../assets/frogs/frog.webp';
import toadHighUrl from '../assets/frogs/toad-high.webp';
import toadLowUrl from '../assets/frogs/toad-low.webp';
import toadUrl from '../assets/frogs/toad.webp';
import { toads, toadTarget, type ToadsState } from '../families/toads';
import { inkTone } from '../ui/boneDots';
import { h } from '../ui/dom';
import { CELL, hopFrames, leapFrames, type LeapFrame, type Pose } from './leap';
import { fitText, svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const PAD = 22;
/** 판 둘레 여백, 말의 키, 칸 바닥에서 띄우는 높이, 뛰는 말이 판 위로 올라갈 자리 (판 단위) */
const EDGE = 2, TALL = 31, FOOT = 3, HEADROOM = 66;
/** 그림에서 앉은 말의 키(픽셀). 자세가 달라도 배율은 같다 */
const ART_TALL = 320;
/** 움직임 애니메이션: 초당 약 30장. 위치는 늘 물리 픽셀 정수로 맞춰 점무늬가 번지지 않게 한다. */
const FRAME_MS = 33;
/** 점무늬에서 먹색이 되는 밝기와 밝은색이 되는 밝기(0~1). 개구리는 윤기만, 두꺼비는 그늘만 점으로 남긴다 */
const FROG_TONE = [0.12, 0.95] as const, TOAD_TONE = [0.15, 0.75] as const;
type Shape = 'sit' | Pose;
/** 말마다 자세 그림. at은 그림에서 몸 중심의 자리(픽셀)로, 자세가 바뀌어도 몸이 이어지게 맞추는 점이다. */
const ART = {
  frog: { tone: FROG_TONE, reach: 46.3, sit: { url: frogUrl, at: [150, 149] }, high: { url: frogHighUrl, at: [219, 172] }, low: { url: frogLowUrl, at: [507, 99] } },
  toad: { tone: TOAD_TONE, reach: 39.6, sit: { url: toadUrl, at: [160, 156] }, high: { url: toadHighUrl, at: [180, 178] }, low: { url: toadLowUrl, at: [435, 112] } },
} as const;
type Animal = keyof typeof ART;
const SHAPES = ['sit', 'high', 'low'] as const;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** prev에서 한 수 만에 s가 되었으면 움직인 말의 출발 칸, 아니면 -1 (수순을 되돌릴 때는 움직이지 않는다) */
function movedFrom(prev: ToadsState | null, s: ToadsState): number {
  if (!prev || s.last < 0 || prev.turn === s.turn) return -1;
  return toads.moves(prev).find((m) => toadTarget(prev, m) === s.last && toads.play(prev, m).cells === s.cells) ?? -1;
}

/**
 * 개구리와 두꺼비 판. 선공은 검은 개구리, 후공은 밝은 두꺼비다. 계열 안에서는 선공 말을 T로 적는다.
 * 두 그림 모두 오른쪽을 보고 그려져 있어 왼쪽으로 가는 두꺼비는 뒤집는다. 회색 렌더를 화면 픽셀 크기로 줄인 뒤 점무늬를 찍는다.
 * 움직일 수 있는 말에 마우스를 올리면 갈 칸을 점선으로 보여 주고, 누르면 움직인다.
 */
export function createToadsView(length: number): BoardView {
  const W = length * CELL + 2 * EDGE, H = CELL + PAD + 2 * EDGE;
  const root = svg('svg', { viewBox: `${-EDGE} ${-EDGE} ${W} ${H}`, class: 'toads-board', role: 'img',
    'aria-label': `한 줄 ${length}칸 판. 말을 누르면 앞으로 움직입니다.` });
  fitText(root, PAD);
  const grid = svg('g', { class: 'domino-grid' });
  grid.append(svg('rect', { x: 0, y: 0, width: length * CELL, height: CELL, class: 'domino-frame' }));
  for (let c = 1; c < length; c++) grid.append(svg('line', { x1: c * CELL, y1: 0, x2: c * CELL, y2: CELL }));
  const coords = svg('g', { class: 'domino-coords' });
  for (let c = 0; c < length; c++) {
    const t = svg('text', { x: c * CELL + CELL / 2, y: CELL + PAD / 2 + 2 });
    t.textContent = String.fromCharCode(97 + c);
    coords.append(t);
  }
  const canvas = h('canvas', { class: 'toads-canvas', width: 1, height: 1, 'aria-hidden': 'true' });
  const preview = svg('rect', { class: 'domino-preview', y: 4, width: CELL - 8, height: CELL - 8 });
  const hits = svg('g', { class: 'piece-hits' });
  root.append(grid, coords, preview, hits);
  const el = h('div', { class: 'toads-view' }, root, canvas);

  let state: ToadsState | null = null;
  let options: ViewOptions = { interactive: false };
  let timer = 0;
  /** 움직이는 중인 말: 도착 칸, 방향, 프레임, 지금 프레임. 같은 국면으로 다시 그려도 이어서 움직인다 */
  let anim: { to: number; dir: number; frames: LeapFrame[]; k: number } | null = null;
  let disposed = false;
  /** 판 1단위의 물리 픽셀 수 */
  let scale = 1;
  /** 지금 크기로 찍어 둔 그림. ax·ay는 그 안에서 몸 중심의 자리 */
  type Drawn = { canvas: HTMLCanvasElement; ax: number; ay: number };
  let art: Record<Animal, Record<Shape, Drawn>> | null = null;
  const theme = getComputedStyle(document.documentElement);
  const rgb = (name: string): [number, number, number] => {
    const n = parseInt(theme.getPropertyValue(name).trim().slice(1), 16);
    return [n >> 16, n >> 8 & 255, n & 255];
  };
  const light = rgb('--light'), ink = rgb('--ink');
  const images = new Map<string, HTMLImageElement>();
  for (const animal of ['frog', 'toad'] as const) for (const shape of SHAPES) {
    const image = new Image();
    image.src = ART[animal][shape].url;
    images.set(`${animal}-${shape}`, image);
  }

  /** 지금 크기의 그림 하나를 찍는다. 두꺼비는 뒤집는다. */
  function render(animal: Animal, shape: Shape): Drawn {
    const image = images.get(`${animal}-${shape}`)!, { tone, [shape]: { at: [ax, ay] } } = ART[animal];
    const ratio = TALL * scale / ART_TALL, flip = animal === 'toad';
    const width = Math.round(image.naturalWidth * ratio), height = Math.round(image.naturalHeight * ratio);
    const one = h('canvas', { width, height });
    const context = one.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';
    if (flip) { context.translate(width, 0); context.scale(-1, 1); }
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    inkTone(pixels.data, width, tone[0], tone[1], light, ink);
    context.putImageData(pixels, 0, 0);
    return { canvas: one, ax: flip ? width - ax * ratio : ax * ratio, ay: ay * ratio };
  }
  const renderAll = (animal: Animal) => ({ sit: render(animal, 'sit'), high: render(animal, 'high'), low: render(animal, 'low') });

  /** 캔버스는 판보다 HEADROOM만큼 위에서 시작한다. 점 하나가 물리 픽셀 하나에 놓이게 자리를 맞춘다. */
  function align() {
    const dpr = window.devicePixelRatio || 1, box = el.getBoundingClientRect();
    canvas.style.left = `${Math.round(box.left * dpr) / dpr - box.left}px`;
    canvas.style.top = `${Math.round(box.top * dpr - HEADROOM * scale) / dpr - box.top}px`;
  }
  function resize() {
    if (disposed || [...images.values()].some((image) => !image.naturalWidth)) return;
    const dpr = window.devicePixelRatio || 1, width = Math.round(root.getBoundingClientRect().width * dpr);
    if (!width) return;
    if (width !== canvas.width || !art) {
      scale = width / W;
      canvas.width = width; canvas.height = Math.round((HEADROOM + EDGE + CELL) * scale);
      canvas.style.width = `${canvas.width / dpr}px`; canvas.style.height = `${canvas.height / dpr}px`;
      art = { frog: renderAll('frog'), toad: renderAll('toad') };
      el.dataset.loaded = 'true';
    }
    align();
    draw();
  }

  function draw() {
    if (!art || !state) return;
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const cells = [...state.cells];
    // 뛰는 말은 넘는 말보다 앞에 보이도록 마지막에 그린다
    const order = cells.map((_, i) => i).filter((i) => cells[i] !== '.').sort((a, b) => Number(a === anim?.to) - Number(b === anim?.to));
    for (const i of order) {
      const first = cells[i] === 'T', piece = art[first ? 'frog' : 'toad'];
      const middle = EDGE + i * CELL + CELL / 2, floor = HEADROOM + EDGE + CELL - FOOT;
      if (anim?.to === i) {
        const { pose, x, y } = anim.frames[anim.k], drawn = piece[pose];
        context.drawImage(drawn.canvas, Math.round((middle + x * anim.dir) * scale - drawn.ax), Math.round((floor - y) * scale - drawn.ay));
        continue;
      }
      const sit = piece.sit.canvas;
      const x = Math.round(middle * scale - sit.width / 2), y = Math.round(floor * scale) - sit.height;
      context.drawImage(sit, x, y);
      // 마지막에 움직인 말: 등 위의 빈자리에 점 하나. 그림을 가리지 않는다
      if (i === state.last) {
        const dot = Math.max(2, Math.round(3 * scale));
        context.fillStyle = `rgb(${ink.join()})`;
        context.fillRect(first ? x : x + sit.width - dot, y, dot, dot);
      }
    }
  }
  const tick = () => {
    if (!anim) return;
    if (++anim.k >= anim.frames.length) anim = null;
    draw();
    if (anim) timer = window.setTimeout(tick, FRAME_MS);
  };
  const target = (i: number) => (state && options.interactive && !toads.outcome(state) ? toadTarget(state, i) : -1);
  const show = (i: number) => {
    const to = target(i);
    preview.setAttribute('class', `domino-preview${to >= 0 ? ' visible' : ''}`);
    if (to >= 0) preview.setAttribute('x', String(to * CELL + 4));
  };
  const cells = Array.from({ length }, (_, i) => {
    const r = svg('rect', { x: i * CELL, y: 0, width: CELL, height: CELL });
    r.addEventListener('pointerenter', () => show(i));
    r.addEventListener('pointerleave', () => show(-1));
    r.addEventListener('click', () => { if (target(i) >= 0) options.onMove?.(i); });
    return r;
  });
  hits.append(...cells);

  const observer = new ResizeObserver(resize);
  observer.observe(el);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', align, true);
  for (const image of images.values()) {
    image.addEventListener('load', resize, { once: true });
    image.addEventListener('error', () => {
      if (!disposed && !el.querySelector('[role=alert]')) el.append(h('p', { role: 'alert' }, '그림을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
    }, { once: true });
  }

  return {
    el,
    update(raw, opts) {
      const s = raw as ToadsState;
      // 같은 국면을 다시 그리면(봇 차례로 넘어갈 때 등) 움직이던 말을 그대로 이어 움직인다
      const same = state !== null && state.cells === s.cells && state.turn === s.turn;
      const from = same ? -1 : movedFrom(state, s);
      state = s;
      if (!same) {
        window.clearTimeout(timer);
        anim = from >= 0 && !reduceMotion()
          ? { to: s.last, dir: Math.sign(s.last - from), frames: Math.abs(s.last - from) === 2 ? leapFrames(ART[s.last > from ? 'frog' : 'toad'].reach) : hopFrames(), k: 0 }
          : null;
        if (anim) timer = window.setTimeout(tick, FRAME_MS);
      }
      options = opts;
      cells.forEach((r, i) => r.setAttribute('class', target(i) >= 0 ? 'live' : ''));
      show(-1);
      align();
      draw();
    },
    dispose() {
      disposed = true;
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', align, true);
    },
  };
}
