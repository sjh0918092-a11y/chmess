// 콘솔의 부품: 양쪽 톱니 막대, 버튼이 박힌 쇠판, 그림자. 톱니는 목차 기계(ui/contents)의 것이고 쇠는 양옆 판(ui/side)의 것이다.
import { MODULE, PITCH, RACK_START, RADIUS } from '../contents/layout';
import { PAD, SHADOW, STEEL as SOLID, TOOTH, blur, fill, grain, iron, type Sprite } from '../contents/drawing';
import { threshold } from '../photoBoard';
import type { Sprite as Icon } from '../sprite';
import { INK, LIGHT, LIT, PAPER, STEEL, bezelFace, createPainter, type Box, type Mark, type Materials, type Painter } from '../side/paint';

/** 콘솔 옆으로 톱니와 막대가 차지하는 폭(점) */
export const FLANK = 70;
/** 막대의 폭과, 막대가 콘솔 끝을 지나 더 뻗은 길이 */
const RAIL = 22, REST = 34;
/** 안내판이 콘솔 위로 튀어나온 높이 */
export const TAG_RISE = 21;
const limit = (x: number, y: number) => threshold(x, y);

export type Look = 'on' | 'hot' | 'press' | 'off';
export interface Key { box: Box; round: boolean; words: string; look: Look }
/** 왼쪽 위가 (left, top)인 점 그림 */
export interface Layer { width: number; height: number; left: number; top: number; dots: Uint8Array; /** 종이의 톤. 콘솔의 쇠는 점 그대로 둔다 */ tones?: Uint8Array }

/** 막대 두 줄. 콘솔이 드나드는 쪽 화면 끝에서 콘솔을 조금 지난 곳까지 뻗는다 */
export function rails(body: Box, from: 'top' | 'bottom', screenHeight: number): Layer {
  const y0 = from === 'top' ? -2 : body.y0 - REST, y1 = from === 'top' ? Math.min(screenHeight + 2, body.y1 + REST + 10) : screenHeight + 2;
  const left = body.x0 - FLANK, width = body.x1 - body.x0 + FLANK * 2, height = y1 - y0, dots = new Uint8Array(width * height), stain = grain(80, height, 9, 5).value;
  for (const side of [-1, 1]) {
    const line = side < 0 ? body.x0 - RADIUS : body.x1 + RADIUS, ox = Math.floor(line) - 40, inward = -side, at = (d: number) => line + inward * d - ox;
    const teeth: [number, number][] = [];
    for (let n = Math.ceil((y0 + 4 - RACK_START) / PITCH + .5); (n + .5) * PITCH + RACK_START < y1 - 4; n++) for (const [h, w] of TOOTH) teeth.push([at(h * MODULE), (n + w / 2) * PITCH + RACK_START - y0]);
    const bolts = Array.from({ length: Math.ceil(height / 54) }, (_, n) => Array.from({ length: 24 }, (_, i): [number, number] => [at(-13) + 3.2 * Math.cos(i * Math.PI / 12), 20 + n * 54 + 3.2 * Math.sin(i * Math.PI / 12)]));
    const mask = fill(80, height, [[[at(-4), 0], ...teeth, [at(-4), height], [at(-RAIL), height], [at(-RAIL), 0]], ...bolts]), lit = iron(mask, .42, (x, y) => stain[y * 80 + x], 1.2).value;
    const solid = (x: number, y: number) => x >= 0 && x < 80 && y >= 0 && y < height && mask.value[y * 80 + x] > .45;
    for (let y = 0; y < height; y++) for (let u = 0; u < 80; u++) {
      const x = ox + u - left;
      if (x < 0 || x >= width) continue;
      if (solid(u, y)) { dots[y * width + x] = Math.min(1, Math.max(0, (lit[y * 80 + u] - .2) / .46)) >= limit(ox + u, y + y0) ? LIT : INK; continue; }
      const dark = solid(u + 1, y - 1) || solid(u + 2, y - 2) || solid(u + 3, y - 3) || (solid(u + 5, y - 5) && limit(ox + u, y + y0) > .5); // 그림자는 왼쪽 아래로만 진다
      if (dark) dots[y * width + x] = INK;
    }
  }
  return { width, height, left, top: y0, dots };
}

/** 쇠테를 두르고 체크 철판을 댄 몸통. 버튼은 아직 없다 */
export function paintBody(body: Box, screen: { width: number; height: number; unit: number }, m: Materials): Painter & { left: number; top: number } {
  const left = body.x0 - 12, top = body.y0 - TAG_RISE - 4, p = createPainter(body.x1 - body.x0 + 16, body.y1 - top + 12, left, top, screen, m);
  p.rust(body, 3, { face: .3, gain: 1.9, depth: 7 });
  const inner: Box = { x0: body.x0 + 13, y0: body.y0 + 13, x1: body.x1 - 13, y1: body.y1 - 13 };
  p.hole(inner); p.tread({ x0: inner.x0 + 2, y0: inner.y0 + 1, x1: inner.x1 - 1, y1: inner.y1 - 2 }, 6, true);
  for (const x of [body.x0 + 7, body.x1 - 8]) for (const y of [body.y0 + 7, body.y1 - 8]) p.knob(x, y, 2.6, 'off');
  return Object.assign(p, { left, top });
}

const pen = () => (sheet ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!);
let sheet: CanvasRenderingContext2D | null = null;
/** 글자를 찍는다 */
function letter(p: Painter, words: string, cx: number, cy: number, font: string, size: number, color: number) {
  const context = pen();
  context.font = font;
  const w = Math.ceil(context.measureText(words).width), width = w + 4, height = size + 10;
  context.canvas.width = width; context.canvas.height = height; context.font = font; context.fillText(words, 2, size + 2);
  const { data } = context.getImageData(0, 0, width, height), x0 = Math.round(cx - w / 2) - 2, y0 = Math.round(cy + size * .37) - size - 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 127) p.set(x0 + x, y0 + y, color);
}
export const LETTERS = { bar: '15px Galmuri14', small: '12px Galmuri11', serif: '20px "Kodus Pixel"' } as const;

/** 콘솔 위 테두리에 덧대어 위로 튀어나온 쇠판과, 거기 볼트로 박은 종이. 아이콘과 글을 한 줄로 적는다. 쇠판의 자리를 돌려준다 */
export function paintTag(p: Painter, body: Box, words: string, icon?: Icon): Box {
  const context = pen(), size = Math.max(16, icon?.height ?? 0), x = icon ? icon.width + 6 : 0;
  const font = /[가-힣]/.test(words) ? LETTERS.bar : LETTERS.serif;
  context.font = font;
  const width = x + Math.ceil(context.measureText(words).width);
  context.canvas.width = width; context.canvas.height = size; context.font = font; context.textBaseline = 'middle'; context.fillText(words, x, size / 2 + 1);
  const { data } = context.getImageData(0, 0, width, size), ink = Float32Array.from({ length: width * size }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0));
  if (icon) {
    const bytes = atob(icon.bits), top = (size - icon.height) >> 1;
    for (let v = 0; v < icon.height; v++) for (let u = 0; u < icon.width; u++) { const n = v * icon.width + u; if (bytes.charCodeAt(n >> 3) & (1 << (n & 7))) ink[(v + top) * width + u] = 1; }
  }
  const cx = Math.round((body.x0 + body.x1) / 2), half = Math.ceil(width / 2) + 29, plate: Box = { x0: cx - half, y0: body.y0 - TAG_RISE, x1: cx + half, y1: body.y0 + 13 };
  p.rust(plate, 41, { face: .3, gain: 1.9, depth: 5 });
  p.label(cx, body.y0 - 5, { width, height: size, ink });
  return plate;
}

const measure = (words: string, font: string) => { pen().font = font; return pen().measureText(words).width; };
/** 밝아진 단추에서 검은 글자가 놓일 자리의 검은 점을 걷는다. 획과 점이 같은 색이라 남기면 글자가 묻힌다.
 *  글자 둘레만 비우면 외곽선처럼 보이므로 단추의 높이를 다 비우고, 양 끝으로 가며 점이 천천히 돌아오게 한다. 닳은 가장자리는 둔다 */
export function clearFace(p: Pick<Painter, 'get' | 'set'>, b: Box, cx: number, half: number) {
  const reach = Math.max(1, (b.x1 - b.x0) / 2 - half - CLEAR_PAD);
  for (let y = b.y0 + 3; y < b.y1 - 3; y++) for (let x = b.x0 + 3; x < b.x1 - 3; x++) {
    const far = (Math.abs(x + .5 - cx) - half - CLEAR_PAD) / reach;
    if (p.get(x, y) === INK && far < limit(x, y)) p.set(x, y, LIT);
  }
}
/** 글자의 양옆으로 점을 다 비우는 너비(점) */
const CLEAR_PAD = 6;

/** 버튼 하나를 제자리에 다시 그린다. 둥근 단추는 쇠테에 끼운 원판이고, 눌려도 테는 그대로다. 글씨(mark)를 바로 얹는다 */
export function paintKey(p: Painter, { box: b, round, words, look }: Key, seed: number, mark?: Mark) {
  const cx = (b.x0 + b.x1) / 2, face = bezelFace(b.x1 - b.x0), cy = (b.y0 + b.y1) / 2 + (round ? face.drop : 0);
  if (round) {
    p.knob(cx, cy - face.drop, (b.x1 - b.x0) / 2, 'off'); // 쇠테가 드리우는 그림자만 쓰고 속은 비운다
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) < face.radius + 1) p.set(x, y, INK);
    p.knob(cx, cy, face.radius, look); p.bezel(b);
    if (!mark) return;
    const sink = look === 'press' ? 1 : 0, { width: w, height: h, ink } = mark, x0 = Math.round(cx - w / 2) - sink, y0 = Math.round(cy - h / 2) + sink;
    // 획만 얹는다. 둘레의 점을 비우면 글자에 외곽선을 두른 것처럼 보인다
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x] > .3 + .4 * limit(x0 + x, y0 + y)) p.set(x0 + x, y0 + y, look === 'off' ? STEEL : INK);
    return;
  }
  const lit = look === 'hot' || look === 'press', small = b.y1 - b.y0 < 26;
  p.rust(b, 11 + seed * 3, lit ? { face: look === 'press' ? .7 : .9, gain: .8, depth: 3 } : { face: .24, gain: 1.5, depth: 3 });
  if (lit) for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) if (p.get(x, y) === STEEL) p.set(x, y, LIT);
  const font = small ? LETTERS.small : LETTERS.bar;
  if (lit) clearFace(p, b, cx, measure(words, font) / 2);
  letter(p, words, cx, cy, font, small ? 12 : 15, lit ? INK : LIGHT);
}

/** 콘솔이 뒤에 드리우는 부드러운 그림자. plate는 위로 튀어나온 안내판이다 */
export function castShadow(body: Box, plate: Box | null = null): Layer {
  const left = body.x0 - FLANK, top = body.y0 - 30, width = body.x1 - body.x0 + FLANK * 2, height = body.y1 - body.y0 + 70, value = new Float32Array(width * height);
  for (let y = body.y0 + 12 - top; y < body.y1 + 12 - top; y++) value.fill(1, y * width + FLANK - 42, y * width + width - FLANK + 18);
  if (plate) for (let y = plate.y0 + 8 - top; y < body.y0 + 12 - top; y++) value.fill(1, y * width + plate.x0 - left - 10, y * width + plate.x1 - left);
  const soft = blur({ width, height, value }, 9).value;
  return { width, height, left, top, dots: Uint8Array.from(soft, (v, i) => (v * .85 > 1 - limit(left + i % width, top + Math.floor(i / width)) ? INK : 0)) };
}

/** from을 dy만큼 밀어 to에 겹친다 */
export function lay(to: Layer, from: Layer, dy: number) {
  const across = from.left - to.left, down = from.top + dy - to.top;
  const x0 = Math.max(0, -across), x1 = Math.min(from.width, to.width - across);
  for (let y = Math.max(0, -down), end = Math.min(from.height, to.height - down); y < end; y++) for (let x = x0, i = y * from.width + x0, o = (y + down) * to.width + x0 + across; x < x1; x++, i++, o++) if (from.dots[i]) { to.dots[o] = from.dots[i]; if (to.tones) to.tones[o] = from.tones && from.dots[i] === PAPER ? from.tones[i] : 0; }
}
/** 톱니나 이음대를 놓는다. 막대의 이와 겹치는 점은 막대에 양보해, 맞물린 틈이 보이게 한다 */
export function layPart(to: Layer, { width, height, kind, tone }: Sprite, x0: number, y0: number, rack: Layer, slide: number) {
  x0 -= PAD; y0 -= PAD;
  for (let v = 0; v < height; v++) {
    const y = y0 + v;
    if (y < to.top || y >= to.top + to.height) continue;
    const r = y - slide - rack.top, held = r >= 0 && r < rack.height;
    for (let u = 0; u < width; u++) {
      const k = kind[v * width + u], x = x0 + u;
      if (!k || x < to.left || x >= to.left + to.width) continue;
      if (held && rack.dots[r * rack.width + x - rack.left]) continue;
      if (k === SOLID) to.dots[(y - to.top) * to.width + x - to.left] = tone[v * width + u] < limit(x, y) ? INK : LIT;
      else if (k !== SHADOW || limit(x, y) > .35) to.dots[(y - to.top) * to.width + x - to.left] = INK;
    }
  }
}
