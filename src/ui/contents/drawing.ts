// 목차 기계에 쓰는 그림: 쇠의 결과 빛, 톱니, 종이, 글자. 모두 점 하나를 픽셀 하나로 그린다.
import type { Gray } from '../grayImage';
import { MODULE, PANEL, RADIUS, RIM, ROW, TEETH, TURNS, type Page } from './layout';

export interface Field { width: number; height: number; value: Float32Array }
/** 판 위에 놓는 쇠 부품. 둘레에 PAD만큼 남겨 그림자까지 담는다. kind는 아래의 종류다 */
export interface Sprite { width: number; height: number; kind: Uint8Array; tone: Float32Array }
export const PAD = 4, NONE = 0, STEEL = 1, EDGE = 2, SHADOW = 3;
type Point = [number, number];

const field = (width: number, height: number, fill = 0): Field => ({ width, height, value: new Float32Array(width * height).fill(fill) });
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export function random(seed: number): () => number {
  return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** 쇠의 얼룩(0~1) */
export function grain(width: number, height: number, size: number, seed: number): Field {
  const out = field(width, height), next = random(seed);
  for (let octave = 0, amount = .5; octave < 4; octave++, size /= 2, amount /= 2) {
    const columns = Math.ceil(width / size) + 2, lattice = Float32Array.from({ length: columns * (Math.ceil(height / size) + 2) }, next);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = Math.floor(x / size), j = Math.floor(y / size), at = j * columns + i;
      let u = x / size - i, v = y / size - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      out.value[y * width + x] += amount * ((lattice[at] * (1 - u) + lattice[at + 1] * u) * (1 - v) + (lattice[at + columns] * (1 - u) + lattice[at + columns + 1] * u) * v);
    }
  }
  for (let i = 0; i < out.value.length; i++) out.value[i] = clamp((out.value[i] / .94 - .5) * 2.3 + .5);
  return out;
}

export function blur({ width, height, value }: Field, sigma: number): Field {
  const reach = Math.ceil(sigma * 2.6), weights = Float32Array.from({ length: reach + 1 }, (_, i) => Math.exp(-(i * i) / (2 * sigma * sigma)));
  const sum = 2 * weights.reduce((a, b) => a + b) - weights[0];
  let from = value;
  for (const [step, count, stride, lines] of [[1, width, width, height], [width, height, 1, width]]) { // 가로 한 번, 세로 한 번
    const to = new Float32Array(from.length);
    for (let line = 0; line < lines; line++) for (let i = 0, at = line * stride; i < count; i++, at += step) {
      let v = weights[0] * from[at];
      for (let k = 1; k <= reach; k++) v += weights[k] * (from[i >= k ? at - k * step : at - i * step] + from[i + k < count ? at + k * step : at + (count - 1 - i) * step]);
      to[at] = v / sum;
    }
    from = to;
  }
  return { width, height, value: from };
}

/** 오른쪽 위에서 빛을 받는 납작한 쇠. mask의 가장자리가 깎인 모서리가 된다 */
export function iron(mask: Field, albedo: number, rust: (x: number, y: number) => number, bevel = 1): Field {
  const { width, height, value } = blur(mask, .9), out = field(width, height);
  const at = (x: number, y: number) => value[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (mask.value[y * width + x] < .02) continue;
    const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 8;
    const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 8;
    const nx = -2.2 * bevel * gx, ny = 2.2 * bevel * gy;
    const facing = Math.max(0, (nx * .747 + ny * .336 + .579) / Math.sqrt(nx * nx + ny * ny + 1));
    out.value[y * width + x] = (albedo * (.45 + .55 * rust(x, y)) * (.05 + .955 * facing)) ** (1 / 2.2);
  }
  return out;
}

const sketches = new Map<string, CanvasRenderingContext2D>();
/** 윤곽을 칠할 때 쓰고 또 쓰는 캔버스 */
function sketch(width: number, height: number): CanvasRenderingContext2D {
  const key = `${width}x${height}`, context = sketches.get(key) ?? canvas2d(width, height);
  sketches.set(key, context); context.clearRect(0, 0, width, height);
  return context;
}
function canvas2d(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}
/** 윤곽(첫 줄이 바깥, 나머지는 구멍)을 칠한 자리 */
export function fill(width: number, height: number, rings: Point[][]): Field {
  const context = sketch(width, height), out = field(width, height);
  context.beginPath();
  for (const ring of rings) { ring.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y))); context.closePath(); }
  context.fill('evenodd');
  const { data } = context.getImageData(0, 0, width, height);
  for (let i = 0; i < out.value.length; i++) out.value[i] = data[i * 4 + 3] / 255;
  return out;
}

/** 이 하나의 옆선: [피치선에서의 높이(모듈), 반쪽 폭(이 간격의 절반에 대한 비율)]. 레벨 화면의 톱니와 같다 */
const FLANK: Point[] = [[-1.2, .72], [-.55, .60], [0, .47], [.55, .335], [.95, .21]];
export const TOOTH: Point[] = [...FLANK.map(([h, w]): Point => [h, -w]), ...[...FLANK].reverse()];

function cut(width: number, height: number, solid: (i: number) => boolean, tone: (i: number) => number): Sprite {
  const w = width + PAD * 2, h = height + PAD * 2, kind = new Uint8Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = y * width + x, i = (y + PAD) * w + x + PAD;
    if (!solid(from)) continue;
    kind[i] = STEEL; out[i] = clamp((tone(from) - .31) / .5);
    // 둘레에 선을 두르지 않고, 왼쪽 아래로만 그림자를 드리운다
    for (const k of [1, 2, 3]) if (kind[i + k * w - k] !== STEEL) kind[i + k * w - k] = EDGE;
    if (!kind[i + 4 * w - 4]) kind[i + 4 * w - 4] = SHADOW;
  }
  return { width: w, height: h, kind, tone: out };
}

const WHEEL = 100, SPOKES = 5;
const { PI, cos, sin } = Math;
let still: { rust: Float32Array; hub: Field; bore: Field } | null = null; // 돌아도 그대로인 것
const wheels = new Map<number, Sprite>();
/** turn칸 돌아간 톱니. 한 번 그린 것은 다시 쓴다 */
export function wheel(turn: number): Sprite {
  let sprite = wheels.get(turn);
  if (sprite) return sprite;
  const phi = turn / TURNS * 2 * PI, c = WHEEL / 2, at = (r: number, t: number): Point => [c + r * cos(t), c - r * sin(t)];
  const circle = (r: number) => Array.from({ length: 40 }, (_, i) => at(r, 2 * PI * i / 40));
  const rim = Array.from({ length: TEETH }, (_, i) => TOOTH.map(([h, w]) => at(RADIUS + h * MODULE, phi + PI / TEETH * (2 * i + w)))).flat();
  const holes = Array.from({ length: SPOKES }, (_, j) => {
    const a = phi + 2 * PI * j / SPOKES + .17, b = phi + 2 * PI * (j + 1) / SPOKES - .17;
    return [...Array.from({ length: 13 }, (_, i) => at(RADIUS - 10, a + (b - a) * i / 12)), ...Array.from({ length: 9 }, (_, i) => at(15, b - (b - a) * i / 8))];
  });
  still ??= { rust: grain(WHEEL * 2, WHEEL * 2, 8, 21).value, hub: fill(WHEEL, WHEEL, [circle(11), circle(4)]), bore: fill(WHEEL, WHEEL, [circle(4)]) };
  const plate = fill(WHEEL, WHEEL, [rim, ...holes]), { rust, hub, bore } = still, spin = sin(phi), lean = cos(phi);
  // 얼룩은 톱니에 붙어 함께 돈다
  const stain = (x: number, y: number) => { const u = x - c, v = y - c; return rust[(WHEEL + Math.round(u * spin + v * lean)) * WHEEL * 2 + WHEEL + Math.round(u * lean - v * spin)]; };
  const flat = iron(plate, .62, stain), raised = iron(hub, .5, stain, 1.6);
  sprite = cut(WHEEL, WHEEL, (i) => Math.max(bore.value[i] < .5 ? plate.value[i] : 0, hub.value[i]) > .45, (i) => (hub.value[i] > .5 ? raised : flat).value[i]);
  wheels.set(turn, sprite);
  return sprite;
}
/** 위아래 톱니를 잇는 막대 */
export function link(length: number, seed: number): Sprite {
  const width = 22, height = Math.round(length) + 8, mask = field(width, height), stain = grain(width, height, 9, seed);
  for (let y = 4; y < height - 4; y++) for (let x = 5; x < 17; x++) mask.value[y * width + x] = 1;
  const lit = iron(mask, .72, (x, y) => stain.value[y * width + x], 1.6);
  return cut(width, height, (i) => mask.value[i] > .45, (i) => lit.value[i]);
}

/** 판의 바닥: 쇠테를 두른 철판에 종이를 겹쳐 붙인 것. rim이 1이면 쇠테, 2이면 테가 종이에 드리우는 그늘이다. 빛이 오른쪽 위에서 오므로 위와 오른쪽 테 밑에만 진다 */
export function face(page: Page, papers: Gray[]): { tone: Float32Array; rim: Uint8Array } {
  const width = PANEL, { height } = page, metal = grain(width, height, 9, 3), tone = metal.value.map((v) => .58 + .25 * (v - .5));
  const x0 = 28, x1 = width - 28, TUCK = 8;
  // 아래 장부터 놓는다. 위 장이 아래 장을 조금 덮는다
  for (let s = page.sheets.length - 1; s >= 0; s--) {
    const y0 = page.sheets[s][0] - (s ? TUCK : 0), y1 = page.sheets[s][1] + (s < page.sheets.length - 1 ? 4 : 0), next = random(s + 11);
    const wobble = (n: number) => { const knots = Array.from({ length: 9 }, () => (next() - .5) * 3.4); return Float32Array.from({ length: n }, (_, i) => { const t = i / n * 7, k = Math.floor(t), f = t - k, e = f * f * (3 - 2 * f); return knots[k] * (1 - e) + knots[k + 1] * e; }); };
    const left = wobble(height), right = wobble(height), top = wobble(width), bottom = wobble(width);
    const on = (x: number, y: number) => x >= x0 + 1 + left[y] && x <= x1 - 2 + right[y] && y >= y0 + 1 + top[x] && y <= y1 - 2 + bottom[x];
    // 이 장의 둘레만 셈한다
    const from = Math.max(0, Math.floor(y0) - 4), to = Math.min(height, Math.ceil(y1) + 16), cover = new Uint8Array(width * (to - from)), cast = field(width, to - from);
    for (let y = from; y < to; y++) for (let x = x0 - 2; x < x1 + 2; x++) if (on(x, y)) {
      cover[(y - from) * width + x] = 1;
      if (y + 5 < to) cast.value[(y + 5 - from) * width + x - 3] = 1; // 그림자는 왼쪽 아래로 진다
    }
    const shadow = blur(cast, 2.6).value;
    const paper = papers[s % papers.length], turned = s % (papers.length * 2) >= papers.length; // 셋째 장부터는 뒤집어 다시 쓴다
    for (let y = from; y < to; y++) for (let x = 0; x < width; x++) {
      const i = y * width + x, here = (y - from) * width + x;
      if (!cover[here]) { tone[i] *= 1 - .62 * shadow[here]; continue; }
      const u = Math.min(paper.width - 1, Math.floor((x - x0) / (x1 - x0) * paper.width)), v = Math.min(paper.height - 1, Math.floor((y - y0) / (y1 - y0) * paper.height));
      const d = paper.value[turned ? paper.value.length - 1 - (v * paper.width + u) : v * paper.width + u] * .26 - .2;
      tone[i] = y + 1 >= to || !cover[here + width] ? .3 : .97 + d * (d < 0 ? 6.3 : 2);
    }
  }
  // 글자 뒤의 주름은 옅게 눌러 둔다
  const across = field(width, 1), down = field(1, height);
  across.value.fill(1, 50, 250);
  for (const { y } of page.rows) down.value.fill(1, y + 3, y + ROW - 3);
  const calmX = blur(across, 7).value, calmY = blur(down, 7).value, rim = new Uint8Array(width * height), band = field(width, height);
  const inside = (x: number, y: number) => Math.min(x, width - 1 - x, y, height - 1 - y);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (inside(x, y) < RIM) band.value[y * width + x] = 1;
  const steel = iron(band, .8, (x, y) => metal.value[y * width + x], 1.4).value;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, d = inside(x, y);
    if (d === RIM && (y === RIM || width - 1 - x === RIM)) rim[i] = 2;
    else if (d < RIM) { rim[i] = 1; tone[i] = clamp((steel[i] - .24) / .46); }
    else tone[i] += (Math.max(tone[i], 1) - tone[i]) * calmX[x] * calmY[y] * .85 - .22 * Math.exp(-(d - RIM) / 5);
  }
  return { tone, rim };
}

// ---------- 글자 ----------
export const FONTS = { numeral: '40px "Kodus Pixel"', number: '20px "Kodus Pixel"', name: '15px "Kodus Numerals", Galmuri14' } as const;
export type Font = keyof typeof FONTS;
export const loadFonts = () => Promise.all(Object.entries(FONTS).map(([key, font]) => document.fonts.load(font, key === 'name' ? '가0' : 'I')));

/** 꿈속의 글자. 진짜 글자의 획을 뒤집어 엉뚱하게 이어 붙인다. 같은 글자는 늘 같은 모양이 된다 */
const BOX = 15, HALF = 7, WAIST = 8;
/** 뒤집지 않고 그대로 적는 글자의 폭. 숫자는 명조라 더 넓다 */
const plain = (letter: string) => (letter >= '0' && letter <= '9' ? 12 : HALF + 1);
const SIMPLE = { first: [0, 2, 3, 6, 9, 11, 12], vowel: [0, 4, 20], last: [1, 4, 7, 8, 16, 19, 21, 22] };
export function strokes(letter: string): [first: string, second: string, last: string, flips: boolean] {
  const next = random(letter.charCodeAt(0) * 7 + 1), pick = (list: number[]) => list[Math.floor(next() * list.length)];
  const syllable = () => String.fromCharCode(0xac00 + pick(SIMPLE.first) * 588 + pick(SIMPLE.vowel) * 28 + 21); // 받침이 있어야 첫소리와 모음이 위쪽 절반에 모인다
  return [syllable(), syllable(), String.fromCharCode(0xac00 + 11 * 588 + pick(SIMPLE.last)), next() < .5];
}

export interface Writing {
  text(t: string, x: number, baseline: number, font: Font, options?: { align?: 'left' | 'center' | 'right'; heavy?: boolean; strange?: boolean }): number;
  /** 글의 폭 */
  width(t: string, font: Font): number;
  rect(x: number, y: number, width: number, height: number): void;
  dots(): Uint8Array;
}
/** 판에 적을 글을 모은다. text는 글이 끝난 x를 돌려준다 */
export function writing(width: number, height: number): Writing {
  const context = canvas2d(width, height), glyph = canvas2d(BOX, BOX + 2);
  const bits = (letter: string) => {
    glyph.clearRect(0, 0, BOX, BOX + 2); glyph.font = FONTS.name; glyph.fillText(letter, 0, WAIST + 5);
    const { data } = glyph.getImageData(0, 0, BOX, BOX + 2);
    return (x: number, y: number) => x >= 0 && y >= 0 && x < BOX && y < BOX + 2 && data[(y * BOX + x) * 4 + 3] > 127;
  };
  function strange(t: string, x: number, top: number, heavy: boolean): number {
    for (const letter of t) {
      if (letter < '가' || letter > '힣') { // 숫자는 꿈속에서도 읽힌다
        context.fillText(letter, x, top + WAIST + 5);
        x += plain(letter); continue;
      }
      const [a, b, c, flips] = strokes(letter), [first, second, last] = [bits(a), bits(b), bits(c)];
      for (let v = 0; v < BOX; v++) for (let u = 0; u < BOX - 1; u++) {
        const on = v >= WAIST ? last(BOX - 2 - u, BOX - 1 - (v - WAIST)) : u < HALF ? (flips ? first(HALF - u, WAIST - 1 - v) : first(HALF - u, v)) : second(BOX - 1 + HALF - u, flips ? v : WAIST - 1 - v);
        if (on) context.fillRect(x + u, top + v, heavy ? 2 : 1, 1);
      }
      x += BOX;
    }
    return x;
  }
  return {
    text(t, x, baseline, font, { align = 'left', heavy = false, strange: odd = false } = {}) {
      context.font = FONTS[font];
      const w = odd ? [...t].reduce((n, c) => n + (c < '가' || c > '힣' ? plain(c) : BOX), 0) : Math.round(context.measureText(t).width);
      x = Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2);
      if (odd) return strange(t, x, baseline - WAIST - 5, heavy);
      context.fillText(t, x, baseline);
      if (heavy) context.fillText(t, x + 1, baseline);
      return x + w;
    },
    width(t, font) { context.font = FONTS[font]; return Math.round(context.measureText(t).width); },
    rect(x, y, w, h) { context.fillRect(x, y, w, h); },
    dots() {
      const { data } = context.getImageData(0, 0, width, height);
      return Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0));
    },
  };
}
