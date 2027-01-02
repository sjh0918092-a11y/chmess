// 콘 화면: 길에서 찍은 콘을 한 줄로 세운다. 콘을 누르면 하나, 붙어 선 두 콘의 사이를 누르면 둘이 쓰러진다.
import sheetUrl from '../assets/street/cones.webp';
import fallenUrl from '../assets/street/fallen.webp';
import { pins, type PinsMove, type PinsParams, type PinsState } from '../families/pins';
import { inkBone, type BoneLook } from '../ui/boneDots';
import { h } from '../ui/dom';
import { dotGrid } from '../ui/side/grid';
import { BORDER, createScene, roomOf } from './boneScene';
import type { BoardView, ViewOptions } from './types';

/** 시트에서 콘마다의 [왼쪽, 너비, 높이, 몸통 한가운데] (art-source/street/street.py) */
const CONES = [[0, 422, 608, 215], [424, 390, 578, 194]] as const;
/** 쓰러진 콘마다의 [왼쪽, 너비, 높이]. 앞의 넷은 꼭대기가 왼쪽, 뒤의 넷은 오른쪽이다 (art-source/street/fallen.py) */
const FALLEN = [[0, 326, 294], [328, 441, 302], [771, 530, 315], [1303, 575, 314], [1880, 362, 319], [2244, 473, 339], [2719, 564, 339], [3285, 592, 358]] as const;
/** 자리마다 돌아가며 쓰는 쓰러진 모습. 이웃끼리 각도가 겹치지 않게 섞었다. 서 있는 콘이 빨강과 주황을 번갈아 쓰므로, 빨간 콘(4~7)과 주황 콘(0~3)도 번갈아 놓는다 */
const POSES = [5, 2, 4, 1, 6, 3, 7, 0];
const WIDE = 422, TALL = 608;
/** 사진의 흰 테두리를 비켜 두는 점 */
const EDGE = 20;
/** 콘 바닥의 높이(판에 대한 비율). 체스판에서는 칸을 따른다 */
const GROUND = .84;

export function createConeView(p: PinsParams, scenery?: number): BoardView {
  const n = p.row.length;
  const canvas = h('canvas', { class: 'spine-canvas', width: 1, height: 1, 'aria-hidden': 'true' }), hits = h('div', { class: 'spine-hits' });
  const labels = Array.from({ length: n }, (_, i) => h('span', { class: 'cone-label' }, String(i + 1)));
  const room = roomOf([...p.row].reduce((n, c) => (n * 31 + (c === 'I' ? 2 : 1)) % 9973, 0), n, scenery), scene = createScene(room.src, .12);
  const el = h('div', { class: 'spine-view cone-view', role: 'img', 'aria-label': '한 줄로 선 콘. 콘을 누르면 하나, 두 콘 사이를 누르면 둘을 쓰러뜨립니다.' }, scene.el, canvas, ...labels, hits);
  const image = new Image(), fallen = new Image(), theme = getComputedStyle(document.documentElement);
  const rgb = (name: string): [number, number, number] => { const v = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255]; };
  const light = rgb('--light'), steel = rgb('--machine-near'), ink = rgb('--ink');
  let state: PinsState | null = null, options: ViewOptions = { interactive: false }, over: PinsMove | null = null;
  /** 캔버스의 크기와 콘 한 자리의 폭(점), 점 하나의 CSS 픽셀 */
  let width = 0, height = 0, pitch = 0, dot = 1, disposed = false;
  const cache = new Map<string, HTMLCanvasElement>();
  const scale = () => (pitch - 2) / WIDE;
  const onPhoto = (v: number, size: number) => Math.round(BORDER + v * (size - 2 * BORDER));
  /** 체스판에서는 한 칸에 하나씩, 가운데로 모아 세운다 */
  const middle = (i: number) => room.rank ? onPhoto(room.rank.x[(8 - n >> 1) + i], width) : Math.round((width - n * pitch) / 2 + (i + .5) * pitch);
  const floor = () => room.rank ? onPhoto(room.rank.y, height) : Math.round(height * (room.ground ?? GROUND));

  /** down이면 쓰러진 콘 */
  function cone(kind: number, look: BoneLook, down = false) {
    const key = `${kind} ${look} ${down}`, old = cache.get(key);
    if (old) return old;
    const [x, w, high] = (down ? FALLEN : CONES)[kind], one = h('canvas', { width: Math.round(w * scale()), height: Math.round(high * scale()) }), context = one.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(down ? fallen : image, x, 0, w, high, 0, 0, one.width, one.height);
    const pixels = context.getImageData(0, 0, one.width, one.height);
    inkBone(pixels.data, one.width, look, look === 'solid' ? steel : light, ink, light);
    context.putImageData(pixels, 0, 0);
    cache.set(key, one);
    return one;
  }
  function paint() {
    if (!state || !width) return;
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, width, height);
    // 쓰러진 콘을 먼저 놓아, 긴 것은 이웃한 콘의 뒤로 들어가게 한다
    [...p.row].forEach((c, i) => {
      if (c !== 'I' || state!.row[i] === 'I') return;
      const one = cone(POSES[i % POSES.length], 'solid', true);
      context.drawImage(one, middle(i) - (one.width >> 1), floor() - one.height);
    });
    [...state.row].forEach((c, i) => {
      labels[i].classList.toggle('last', state!.last.includes(i));
      if (c !== 'I') return;
      const aimed = over && i >= over.at && i < over.at + over.count, one = cone(i % 2, aimed ? 'ants' : 'solid');
      context.drawImage(one, middle(i) - Math.round(CONES[i % 2][3] * scale()), floor() - one.height);
    });
  }
  /** 사진과 그 위의 그림자를 찍는다. 콘이 쓰러지면 그림자도 눕는다 */
  function backdrop() {
    if (!state || !width || !scene.image.naturalWidth) return;
    // 그림자는 받침과 같은 높이에서 왼쪽으로만 눕는다. 받침 아래로 삐져나오면 콘이 떠 보인다
    scene.draw(el, [...p.row].flatMap((c, i) => {
      if (c !== 'I') return [];
      const half = (state!.row[i] === 'I' ? CONES[i % 2][1] : FALLEN[POSES[i % POSES.length]][1]) * scale() / 2, tall = WIDE * scale() * .07;
      return [{ x: middle(i), y: floor() - tall - 1, half, cast: [.4, 1.2, tall / half] as [number, number, number] }];
    }), rgb('--bg'), ink, light);
  }
  function aim() {
    if (!state || !width) return;
    const live = options.interactive ? pins.moves(state) : [], top = floor() - TALL * scale(), half = pitch * .27;
    hits.replaceChildren(...live.map((m) => {
      const hit = h('div', { class: 'spine-hit' }), left = m.count === 1 ? middle(m.at) - half : middle(m.at) + half;
      Object.assign(hit.style, { left: `${left * dot}px`, top: `${top * dot}px`, width: `${(m.count === 1 ? 2 * half : pitch - 2 * half) * dot}px`, height: `${(floor() - top) * dot}px` });
      hit.addEventListener('pointerenter', () => { over = m; paint(); });
      hit.addEventListener('pointerleave', () => { over = null; paint(); });
      hit.addEventListener('click', () => options.onMove?.(m));
      return hit;
    }));
  }
  /** 점을 레벨 화면의 눈금에 맞춘다 */
  function resize() {
    if (disposed || !image.naturalWidth || !fallen.naturalWidth || !scene.image.naturalWidth || !el.getClientRects().length) return;
    const grid = dotGrid(), b = grid.box(el), at = el.getBoundingClientRect();
    dot = grid.dot;
    if (b.x1 - b.x0 !== width || b.y1 - b.y0 !== height) {
      width = canvas.width = b.x1 - b.x0; height = canvas.height = b.y1 - b.y0;
      pitch = room.rank ? Math.floor((room.rank.x[4] - room.rank.x[3]) * (width - 2 * BORDER)) : Math.floor((width - 2 * EDGE) / Math.max(n, 4));
      cache.clear();
    }
    const left = grid.left + b.x0 * dot - at.left, top = grid.top + b.y0 * dot - at.top;
    for (const node of [canvas, hits]) Object.assign(node.style, { width: `${width * dot}px`, height: `${height * dot}px`, left: `${left}px`, top: `${top}px` });
    labels.forEach((l, i) => Object.assign(l.style, { left: `${left + middle(i) * dot}px`, top: `${top + (floor() + 4) * dot}px` }));
    backdrop(); aim(); paint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  window.addEventListener('resize', resize);
  image.addEventListener('load', resize, { once: true });
  image.addEventListener('error', () => { if (!disposed) el.append(h('p', { role: 'alert' }, '콘을 불러오지 못했습니다. 페이지를 새로고침해 주세요.')); }, { once: true });
  fallen.addEventListener('load', resize, { once: true });
  scene.image.addEventListener('load', resize, { once: true });
  image.src = sheetUrl;
  fallen.src = fallenUrl;
  return {
    el, photo: true,
    update(raw, opts) { state = raw as PinsState; options = opts; over = null; backdrop(); aim(); paint(); },
    dispose() { disposed = true; observer.disconnect(); window.removeEventListener('resize', resize); },
  };
}
