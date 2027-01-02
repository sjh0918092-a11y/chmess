// 욕실 거울의 그림(런): 얼굴 없는 사람 둘레에 눈이 뜨고, 거울에 김이 서리고, 물건 셋이 김이 닦인 자리로 나타난다.
// 사진의 점(roomPhoto.ts)과 같은 크기, 같은 눈금으로 거울 안만 다시 찍는다. 길이는 모두 1920×1080에서의 픽셀로 적는다.
import mapUrl from '../assets/eye/eye-map.webp';
import photoUrl from '../assets/bathroom.webp';
import type { RelicId } from '../run/relics';
import { CAP, GAIN } from './ditherPhoto';
import { FRONT, between, gazeAt, inSlit, lidsAt, paintEye, TICK, type Gaze } from './eyeball';
import { loadImage, readGray, type Gray } from './grayImage';
import { DRAWN, relicBits } from './relicInk';
import type { Placement } from './roomPhoto';
import { EYE, EYES, GLASS, PERSON } from './mirrorLayout';

/** 물건 그림 한 점의 크기, 가로 자리, 세로 가운데 */
export const ICON = { dot: 6, xs: [758, 972, 1186], y: 316 } as const;
const LIGHT = 0xff8a8a8a, DARK = 0xff0c0c0c;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
/** 인물을 누르는 정도(사용자가 정했다) */
const PRESS = .6;
/** 눈의 밝기, 거울에 스며드는 가장자리의 폭(반지름에 대한 비율)과 짙기 */
const EYE_TONE = .5, SOAK = .24, SOLID = .9;
/** 김의 짙기와 밝기 */
const FOG = .76, MIST = .73;
/** 다 뜬 눈의 장면 번호(eyeball.ts의 lidsAt) */
const OPEN = 6;

const seeded = (seed: number) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** 가우시안에 가까운 흐림(상자 흐림 세 번). 끝은 마지막 값을 늘인다 */
function blur(a: Float32Array, w: number, h: number, sigma: number) {
  const r = Math.round(sigma);
  if (r < 1) return a;
  const line = new Float32Array(Math.max(w, h));
  const pass = (start: number, step: number, n: number) => {
    for (let i = 0; i < n; i++) line[i] = a[start + i * step];
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += line[Math.min(n - 1, Math.max(0, i))];
    for (let i = 0; i < n; i++) { a[start + i * step] = sum / (2 * r + 1); sum += line[Math.min(n - 1, i + r + 1)] - line[Math.max(0, i - r)]; }
  };
  for (let t = 0; t < 3; t++) { for (let y = 0; y < h; y++) pass(y * w, 1, w); for (let x = 0; x < w; x++) pass(x, w, h); }
  return a;
}
/** 고르게 얼룩진 무늬. 평균 0, 표준편차 amp */
function mottle(w: number, h: number, sigma: number, amp: number, random: () => number) {
  const step = Math.max(1, sigma / 3), gw = Math.ceil(w / step) + 2, gh = Math.ceil(h / step) + 2, g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = random() + random() + random() - 1.5;
  blur(g, gw, gh, sigma / step);
  let mean = 0, square = 0;
  for (const v of g) mean += v / g.length;
  for (const v of g) square += (v - mean) ** 2 / g.length;
  const k = amp / Math.sqrt(square || 1), out = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const gy = y / step, y0 = Math.floor(gy), fy = gy - y0;
    for (let x = 0; x < w; x++, i++) {
      const gx = x / step, x0 = Math.floor(gx), fx = gx - x0, at = y0 * gw + x0;
      out[i] = k * ((g[at] * (1 - fx) + g[at + 1] * fx) * (1 - fy) + (g[at + gw] * (1 - fx) + g[at + gw + 1] * fx) * fy - mean);
    }
  }
  return out;
}

interface Layers {
  /** 거울을 담은 상자: 화면에서의 자리와 크기(물리 픽셀). s는 1920×1080의 한 픽셀이 물리 픽셀 몇 개인가 */
  x0: number; y0: number; w: number; h: number; s: number; left: number; top: number;
  glass: Float32Array; room: Float32Array; soft: Float32Array; lit: Float32Array;
  fog: Float32Array; mist: Float32Array; reach: Float32Array;
  /** 닦인 정도 */
  clear: Float32Array;
  /** 물자국: 얼마나 흘렀을 때 젖는가(0은 마른 자리) */
  drip: Float32Array;
  image: ImageData; pixels: Uint32Array;
}
/** 거울의 김. reach는 입김이 번진 반지름, thick은 입김의 짙기, shown은 닦인 그림이 드러난 정도 */
export interface Mist { fogged: boolean; reach: number; thick: number; shown: number; covering: boolean }

export interface MirrorGlass {
  el: HTMLCanvasElement;
  place(at: Placement): void;
  mist: Mist;
  /** 진열한 것이 바뀌었다 */
  setStock(stock: readonly (RelicId | null)[]): void;
  /** 산 자리를 문지른다. done은 문지른 정도(0~1) */
  wipe(slot: number, done: number): void;
  /** 눈 count개를 뜨고 나머지는 감는다 */
  open(count: number): void;
  /** 눈들을 한 장면 움직인다. pointer는 화면의 CSS 픽셀 */
  lookAt(pointer: { x: number; y: number } | null): void;
  paint(): void;
}

/** 사진의 위가 잘린 만큼, 거울에서 보이는 부분의 가운데로 내리는 양(물리 픽셀) */
export const dropOf = ({ top }: Placement) => Math.max(0, -top) / 2;

export function createMirrorGlass(): MirrorGlass {
  const el = document.createElement('canvas');
  el.className = 'mirror-eyes'; el.width = el.height = 1; el.setAttribute('aria-hidden', 'true');
  let photo: HTMLImageElement | null = null, map: Gray | null = null, at: Placement | null = null, layers: Layers | null = null;
  let stock: readonly (RelicId | null)[] = [], open = 0;
  const wiped = new Map<number, number>(), mist: Mist = { fogged: false, reach: 0, thick: 0, shown: 1, covering: false };
  const eyes = EYES.map(() => ({ stage: -1, gaze: FRONT as Gaze }));
  void Promise.all([loadImage(photoUrl), loadImage(mapUrl)]).then(([p, m]) => { photo = p; map = readGray(m); build(); }).catch(() => { /* 그림이 없어도 고르고 돌아갈 수 있다 */ });

  function build() {
    if (!photo || !at) return;
    const s = at.scale / 1.5, { left, top } = at;
    const x0 = Math.max(0, Math.floor(left + 498 * s)), y0 = Math.max(0, Math.floor(top - 5 * s));
    const w = Math.min(at.width, Math.ceil(left + 1432 * s)) - x0, h = Math.min(at.height, Math.ceil(top + 874 * s)) - y0;
    const scratch = document.createElement('canvas'); scratch.width = w; scratch.height = h;
    const context = scratch.getContext('2d', { willReadFrequently: true })!;
    const read = (gain: number) => { const { data } = context.getImageData(0, 0, w, h); return Float32Array.from({ length: w * h }, (_, i) => data[i * 4] * gain); };
    const shape = (points: readonly (readonly [number, number])[]) => {
      context.fillStyle = '#000'; context.fillRect(0, 0, w, h); context.fillStyle = '#fff'; context.beginPath();
      for (const [x, y] of points) context.lineTo(left + x * s - x0, top + y * s - y0);
      context.fill();
      return read(1 / 255);
    };
    context.imageSmoothingQuality = 'high';
    context.drawImage(photo, left - x0, top - y0, photo.naturalWidth * at.scale, photo.naturalHeight * at.scale);
    const room = read(GAIN / 255), glass = shape(GLASS), person = blur(shape(PERSON), w, h, 7 * s);
    for (let i = 0; i < room.length; i++) room[i] = Math.min(CAP, room[i] * (1 - (1 - PRESS) * person[i] * glass[i]));
    const random = seeded(3), edge = blur(glass.slice(), w, h, 26 * s), patch = mottle(w, h, 70 * s, .09, random);
    const cloud = mottle(w, h, 50 * s, .025, random), grain = mottle(w, h, 1.2, .02, random), wobble = mottle(w, h, 60 * s, .07, random);
    const fog = new Float32Array(w * h), mistTone = new Float32Array(w * h), reach = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      fog[i] = clamp(.62 + .5 * clamp((edge[i] - .5) * 2) + patch[i]) * FOG;
      mistTone[i] = MIST + cloud[i] + grain[i];
      reach[i] = Math.hypot(((x + x0 - left) / s - 972) / 620, ((y + y0 - top) / s - 560) / 600) + wobble[i];
    }
    const dpr = window.devicePixelRatio || 1, image = new ImageData(w, h);
    el.width = w; el.height = h;
    Object.assign(el.style, { left: `${x0 / dpr}px`, top: `${y0 / dpr}px`, width: `${w / dpr}px`, height: `${h / dpr}px` });
    layers = { x0, y0, w, h, s, left, top, glass, room, soft: blur(room.slice(), w, h, 3 * s), lit: room.slice(), fog, mist: mistTone, reach, clear: new Float32Array(w * h), drip: new Float32Array(w * h), image, pixels: new Uint32Array(image.data.buffer) };
    eyes.forEach((_, i) => paintOne(i));
    wipeClean();
    compose();
  }

  // ---------- 닦인 자리 ----------
  /** 물건의 세로 가운데. 사진의 위가 잘리는 넓은 화면에서는 보이는 부분의 가운데로 내린다 */
  const row = () => layers!.top + ICON.y * layers!.s - layers!.y0 + dropOf(at!);
  /** 물건 그림과 물자국, 문지른 자국을 새로 얹는다 */
  function wipeClean() {
    if (!layers) return;
    const { w, h, s, left, top, x0, y0, clear, drip, glass } = layers, steam = seeded(8);
    clear.fill(0); drip.fill(0);
    const run = (x: number, y: number, length: number, wide: number, random: () => number) => {
      for (let k = 0, px = x; k < length; k++) {
        px += (random() - .5) * .55;
        const row = Math.round(y + k), from = Math.floor(px), broad = wide + (k > length - 7 * s ? 1 : 0);
        if (row < 0 || row >= h) continue;
        for (let c = from; c < from + broad; c++) if (c >= 0 && c < w && glass[row * w + c] > .9) drip[row * w + c] = (k + 1) / length;
      }
    };
    for (let n = 0; n < 9; n++) run(left + (560 + steam() * 830) * s - x0, top + (20 + steam() * 540) * s - y0, (60 + steam() * 170) * s, 1, steam);
    const k = Math.max(1, Math.round(ICON.dot * s));
    stock.forEach((id, slot) => {
      if (!id || (wiped.get(slot) ?? 0) > .5) return;
      // 한 자리가 팔려도 옆의 물자국이 달라지지 않게 자리마다 따로 센다
      const random = seeded(31 + slot), bits = relicBits(id), ix = Math.round(left + ICON.xs[slot] * s - x0) - DRAWN / 2 * k, iy = Math.round(row()) - DRAWN / 2 * k, ends: [number, number][] = [];
      for (let c = 0; c < DRAWN; c++) {
        let low = -1;
        for (let r = 0; r < DRAWN; r++) if (bits[r * DRAWN + c]) {
          low = r;
          for (let y = Math.max(0, iy + r * k); y < Math.min(h, iy + (r + 1) * k); y++) for (let x = Math.max(0, ix + c * k); x < Math.min(w, ix + (c + 1) * k); x++) clear[y * w + x] = 1;
        }
        if (low >= DRAWN / 2 - 1) ends.push([c, low]);
      }
      // 그림의 아래 끝 몇 군데에서 물이 흐른다
      const taken: number[] = [];
      while (ends.length && taken.length < 4) {
        const [[c, r]] = ends.splice(Math.floor(random() * ends.length), 1);
        if (taken.some((other) => Math.abs(other - c) < 4)) continue;
        taken.push(c);
        run(ix + (c + random()) * k, iy + (r + 1) * k, (28 + random() * 102) * s, random() < .33 ? 1 : 2, random);
      }
    });
    for (const [slot, done] of wiped) rub(slot, done);
  }
  /** 손으로 문지른 자국: 지그재그로 내려오며 닦는다 */
  function rub(slot: number, done: number) {
    const { w, h, s, left, top, x0, y0, clear } = layers!;
    const path = [[-80, -75], [76, -60], [-78, -5], [80, 12], [-74, 62], [80, 80]], size = Math.ceil(260 * s), cx = size / 2;
    const scratch = document.createElement('canvas'); scratch.width = scratch.height = size;
    const context = scratch.getContext('2d', { willReadFrequently: true })!, far = done * (path.length - 1);
    context.lineWidth = 56 * s; context.lineJoin = context.lineCap = 'round'; context.strokeStyle = '#000'; context.beginPath();
    path.forEach(([x, y], i) => {
      if (i - 1 >= far) return;
      const t = i <= far ? 1 : far - (i - 1), [px, py] = path[Math.max(0, i - 1)];
      context.lineTo(cx + (px + (x - px) * t) * s, cx + (py + (y - py) * t) * s);
    });
    context.stroke();
    const { data } = context.getImageData(0, 0, size, size), mark = blur(Float32Array.from({ length: size * size }, (_, i) => data[i * 4 + 3] / 255), size, size, 5 * s), rough = mottle(size, size, 5 * s, .1, seeded(slot + 21));
    const ox = Math.round(left + ICON.xs[slot] * s - x0 - cx), oy = Math.round(row() - cx);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = (y + oy) * w + x + ox;
      if (x + ox >= 0 && x + ox < w && y + oy >= 0 && y + oy < h) clear[i] = Math.max(clear[i], clamp(mark[y * size + x] * (.82 + rough[y * size + x])));
    }
  }

  // ---------- 눈 ----------
  const sizeOf = (s: number) => 2 * Math.max(4, Math.round(EYE * s / 2));
  const boxOf = (i: number): [number, number, number] => {
    const { s, left, top, x0, y0 } = layers!, d = sizeOf(s), [x, y] = EYES[i];
    return [Math.round(left + x * s - x0 - d / 2), Math.round(top + y * s - y0 - d / 2), d];
  };
  function paintOne(i: number) {
    if (!layers || !map) return;
    const { w, h, room, soft, lit } = layers, [bx, by, d] = boxOf(i), { stage, gaze } = eyes[i], half = d / 2, lids = lidsAt(stage * TICK);
    const value = stage < 0 ? null : new Float32Array(d * d), fall = Math.max(2, Math.round(d / .89 / 20));
    if (value) paintEye(value, d, map, gaze, i * 2.4);
    const seen = (r: number, c: number) => { if (r < 0 || c < 0 || r >= d || c >= d) return false; const x = (c + .5 - half) / half, y = (r + .5 - half) / half; return x * x + y * y <= 1 && inSlit(x, y, lids); };
    for (let r = 0; r < d; r++) for (let c = 0; c < d; c++) {
      const x = bx + c, y = by + r, p = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      lit[p] = room[p];
      if (!value || !seen(r, c)) continue;
      let k = 1;
      while (k <= fall && seen(r - k, c + k)) k++; // 오른쪽 위 턱의 그늘(eyeView.ts와 같은 셈)
      const tone = clamp((value[r * d + c] - .06) / .79) * (k > fall ? 1 : .6 + .4 * (k - 1) / fall) * EYE_TONE;
      const soak = clamp((1 - Math.hypot(c + .5 - half, r + .5 - half) / half) / SOAK) * SOLID;
      lit[p] = soft[p] + (tone - soft[p]) * soak;
    }
  }

  // ---------- 점으로 찍기 ----------
  function compose(bx = 0, by = 0, bw = Infinity, bh = Infinity) {
    if (!layers) return;
    const { x0, y0, w, h, glass, lit, fog, mist: tone, reach, clear, drip, image, pixels } = layers;
    const x1 = Math.max(0, bx), y1 = Math.max(0, by), x2 = Math.min(w, bx + bw), y2 = Math.min(h, by + bh);
    const wet = mist.shown * 1.5 - .5;
    for (let y = y1; y < y2; y++) for (let x = x1, i = y * w + x1; x < x2; x++, i++) {
      if (glass[i] < .5) { pixels[i] = 0; continue; }
      const breath = mist.reach ? clamp((mist.reach - reach[i]) / .22) : 0;
      const open = Math.max(clear[i] * mist.shown, drip[i] && drip[i] <= wet ? .95 : 0) * (mist.covering ? 1 - breath : 1);
      const base = mist.fogged ? fog[i] : 0, cover = (base + breath * mist.thick * (1 - base)) * (mist.fogged ? 1 - open : 1);
      const v = lit[i] * (1 - cover) + (tone[i] + .1 * mist.thick * breath) * cover;
      pixels[i] = v > BAYER[(y + y0 & 3) * 4 + (x + x0 & 3)] ? LIGHT : DARK;
    }
    if (x2 > x1 && y2 > y1) el.getContext('2d')!.putImageData(image, 0, 0, x1, y1, x2 - x1, y2 - y1);
  }

  return {
    el, mist,
    place(next) { at = next; build(); },
    setStock(next) { stock = next.slice(); wiped.clear(); wipeClean(); },
    wipe(slot, done) { wiped.set(slot, done); wipeClean(); },
    open(count) { open = count; },
    lookAt(pointer) {
      const dpr = window.devicePixelRatio || 1;
      eyes.forEach((eye, i) => {
        const before = eye.stage, { gaze } = eye;
        eye.stage = i < open ? Math.min(OPEN, before + 1) : Math.max(-1, before - 2);
        if (!layers || (eye.stage < 0 && before < 0)) return;
        const [bx, by, d] = boxOf(i);
        let want = FRONT;
        if (pointer) {
          const unit = 90 * layers.s, dx = (pointer.x * dpr - layers.x0 - bx - d / 2) / unit, dy = (pointer.y * dpr - layers.y0 - by - d / 2) / unit;
          if (Math.hypot(dx, dy) > EYE / 180) want = gazeAt(dx, dy);
        }
        const far = Math.hypot(want.x - gaze.x, want.y - gaze.y);
        if (far > .02) eye.gaze = far < .08 ? want : between(gaze, want, .5);
        if (eye.stage === before && eye.gaze === gaze) return;
        paintOne(i);
        compose(bx, by, d, d);
      });
    },
    paint: () => compose(),
  };
}
