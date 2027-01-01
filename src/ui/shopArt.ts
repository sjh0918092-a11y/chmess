// 상점 기계의 그림: 쇠판, SHOP 간판, 판에서 불룩 튀어나온 원통 틀과 그 안에서 도는 드럼 셋, 값과 리롤의 쇠 단추.
import rerollSprite from '../assets/reroll.svg?sprite';
import soulSprite from '../assets/soul.svg?sprite';
import type { RelicId } from '../run/relics';
import { grain } from './contents/drawing';
import { DRAWN, INKED, relicInk } from './relicInk';
import type { Grid } from './side/grid';
import { paintDrum } from './side/drum';
import { threshold } from './photoBoard';
import { INK, LIGHT, STEEL, createPainter, type Box, type Look, type Mark, type Materials, type Painter } from './side/paint';
import { sideGear } from './sideGear';
import type { Sprite } from './sprite';

export const NUMERALS = '20px "Kodus Pixel"', SIGN_FONT = '30px "Kodus Pixel"', SMALL_SIGN = '20px "Kodus Pixel"', NAME_FONTS = ['12px Galmuri11', '10px Galmuri9'] as const;
/** 원통 틀이 쇠판에 드리우는 그림자의 길이(점) */
const BARREL_DEPTH = 14;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function pixels(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void): Uint8Array {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  pen.canvas.width = width; pen.canvas.height = height; draw(pen);
  const { data } = pen.getImageData(0, 0, width, height);
  return Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0));
}

/** 유물 그림을 (x0, y0)에 찍는다. 늘리거나 줄이지 않는다. skip은 비워 둘 자리다 */
function stampInk(marks: Uint8Array, width: number, id: RelicId, x0: number, y0: number, skip?: Box): Uint8Array {
  relicInk(id).forEach((on, i) => {
    const x = x0 + i % INKED, y = y0 + Math.floor(i / INKED);
    if (on && x >= 0 && x < width && y >= 0 && y * width < marks.length && !(skip && x >= skip.x0 && x < skip.x1 && y >= skip.y0 && y < skip.y1)) marks[y * width + x] = 1;
  });
  return marks;
}

export interface ShopLayout { board: Box; barrel: Box; paper: Box; windows: Box[]; prices: Box[]; reroll: Box; sign: { x: number; y: number } }
export type Face = { id: RelicId | null; name: string };

/** 그림과 이름을 드럼 한 칸에 놓는다. 없는 칸(null)은 팔린 자리다. room은 양옆의 톱니까지 넣은 창의 폭이다 */
export function faceMark({ id, name }: Face, width: number, height: number, room = width): Uint8Array {
  const gap = id ? 5 : 0, icon = id ? DRAWN : 0, top = Math.round((height - icon - gap - 11) / 2);
  const marks = pixels(width, height, (p) => {
    p.fillStyle = '#000'; p.textAlign = 'left';
    p.font = NAME_FONTS.find((font) => { p.font = font; return p.measureText(name).width <= width - (room > width ? 4 : 8); }) ?? NAME_FONTS[1];
    p.fillText(name, Math.round((width - p.measureText(name).width) / 2), top + icon + gap + 10);
  });
  return id ? stampInk(marks, width, id, Math.round((width - INKED) / 2), top - (INKED - DRAWN) / 2, { x0: 0, x1: width, y0: top + icon + 3, y1: height }) : marks;
}
/** 지닌 유물 한 칸. 남은 횟수나 모은 수(count)는 오른쪽 아래에 둘레를 비우고 적는다 */
export function itemMark(id: RelicId | null, count: string, width: number, height: number): Uint8Array {
  let skip: Box | undefined;
  const marks = pixels(width, height, (p) => {
    if (!id || !count) return;
    p.fillStyle = '#000'; p.font = '700 12px Galmuri11';
    const w = Math.ceil(p.measureText(count).width), x = width - w - 2, y = height - 5;
    skip = { x0: x - 2, y0: y - 12, x1: x + w + 2, y1: y + 3 }; p.fillText(count, x, y);
  });
  return id ? stampInk(marks, width, id, Math.round((width - INKED) / 2) - (count ? 4 : 0), Math.round((height - INKED) / 2), skip) : marks;
}
/** 글을 물감이 묻은 자국으로 바꾼다 */
function signMark(text: string, font: string): Mark {
  const width = 200, height = 40, dots = pixels(width, height, (p) => { p.font = font; p.letterSpacing = '3px'; p.fillText(text, 4, 32); });
  let x0 = width, x1 = 0, y0 = height, y1 = 0;
  dots.forEach((on, i) => { if (on) { const x = i % width, y = Math.floor(i / width); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } });
  return { width: x1 - x0, height: y1 - y0, ink: Float32Array.from({ length: (x1 - x0) * (y1 - y0) }, (_, i) => dots[(y0 + Math.floor(i / (x1 - x0))) * width + x0 + i % (x1 - x0)]) };
}

/** 멈춰 있는 것: 쇠판, 간판, 원통 틀 */
export function paintShop(grid: Grid, at: ShopLayout, m: Materials, sign: string): Painter {
  const { board: b, barrel: c, windows } = at, p = createPainter(b.x1 - b.x0, b.y1 - b.y0, b.x0, b.y0, grid.screen, m);
  p.rust(b, 61, { face: .33, gain: 1.5, depth: 0 });
  for (const [x, y, n] of [[b.x0 + 15, b.y0 + 15, 0], [b.x1 - 15, b.y0 + 15, 1], [b.x0 + 15, b.y1 - 15, 1], [b.x1 - 15, b.y1 - 15, 0]]) p.screw(x, y, n);
  p.label(at.sign.x, at.sign.y, signMark(sign, b.y1 - b.y0 < 300 ? SMALL_SIGN : SIGN_FONT));
  // 원통 틀. 위에서 빛을 받아 위쪽이 밝고, 아래로 말려 들어가며 어두워진다
  const w = c.x1 - c.x0, high = c.y1 - c.y0, rust = grain(w + 8, high + 12, 9, 83).value, ring = 9;
  const collar = (x: number) => x < c.x0 + ring || x >= c.x1 - ring, seams = windows.slice(1).map((v, i) => Math.round((windows[i].x1 + v.x0) / 2));
  const body = { x0: c.x0, y0: c.y0 - 4, x1: c.x1, y1: c.y1 + 4 };
  p.piece(body, BARREL_DEPTH, (x, y) => (collar(x) ? true : y >= c.y0 && y < c.y1), (x, y, a) => {
    const thick = collar(x), half = high / 2 + (thick ? 4 : 0), s = Math.max(-1, Math.min(1, (y + .5 - (c.y0 + c.y1) / 2) / half)), round = Math.sqrt(1 - s * s);
    const light = Math.max(0, round * .62 - s * .72), q = rust[(y - c.y0 + 5) * (w + 8) + x - c.x0] - .5;
    let v = .13 + .10 * round + .58 * light + .34 * q + .42 * clamp(1 - Math.abs(s + .66) / .13);
    if (thick) { const i = x < c.x0 + ring ? x - c.x0 : x - c.x1 + ring; v = v * 1.2 + .1; if (i === 0) v *= .3; else if (i === ring - 1) v += .3 * round; }
    for (const seam of seams) { if (x === seam) v = 0; else if (x === seam - 1) v += .22 * round; }
    if (x === c.x0 + ring || x === c.x0 + ring + 1) v *= 1.1; else if (x === c.x1 - ring - 1 || x === c.x1 - ring - 2) v *= .4;
    return clamp(v) * a;
  });
  for (const v of windows) {
    p.hole({ x0: v.x0 - 3, y0: v.y0 - 3, x1: v.x1 + 3, y1: v.y1 + 3 });
  }
  // 설명이 적히는 종이. 양옆과 아래를 두른 쇠 꽂이에 위에서 끼웠다
  const s = at.paper, rail = { face: .5, gain: 1.5, depth: 2 };
  p.paper({ x0: s.x0 + 1, y0: s.y0 - 3, x1: s.x1 - 1, y1: s.y1 + 2 }, { x0: s.x0 + 8, y0: s.y0 + 3, x1: s.x1 - 8, y1: s.y1 - 5 });
  p.rust({ x0: s.x0 - 3, y0: s.y0 + 3, x1: s.x0 + 5, y1: s.y1 + 4 }, 71, rail); p.rust({ x0: s.x1 - 5, y0: s.y0 + 3, x1: s.x1 + 3, y1: s.y1 + 4 }, 72, rail);
  p.rust({ x0: s.x0 - 3, y0: s.y1 - 4, x1: s.x1 + 3, y1: s.y1 + 4 }, 73, rail);
  return p;
}

const sprite = (p: Painter, { width, height, bits }: Sprite, x0: number, y0: number, kind: number, tone = 0) => {
  const bytes = atob(bits);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const n = y * width + x; if (bytes.charCodeAt(n >> 3) & 1 << (n & 7)) p.set(x0 + x, y0 + y, kind, tone); }
};
/** 값이 적힌 단추. turn이면 앞에 도는 화살표를 붙인다. 값이 없으면 빈 단추다 */
export function paintKey(p: Painter, b: Box, look: Look, seed: number, price: number | null, turn = false) {
  p.key(b, look, seed, true);
  if (price === null) return;
  const sink = look === 'press' || look === 'off' ? 2 : 0, dim = look === 'off', kind = dim ? STEEL : LIGHT, tone = dim ? .8 : 0, text = String(price);
  const N = 24, digits = pixels(40, N, (pen) => { pen.font = NUMERALS; pen.fillText(text, 1, 19); });
  let x0 = 40, x1 = 0, y0 = N, y1 = 0;
  digits.forEach((on, i) => { if (on) { x0 = Math.min(x0, i % 40); x1 = Math.max(x1, i % 40 + 1); y0 = Math.min(y0, Math.floor(i / 40)); y1 = Math.max(y1, Math.floor(i / 40) + 1); } });
  const gap = 4, wide = (turn ? rerollSprite.width + gap : 0) + soulSprite.width + gap + x1 - x0, cy = (b.y0 + b.y1) / 2 + sink;
  let x = Math.round((b.x0 + b.x1 - wide) / 2) - sink;
  if (turn) {
    sprite(p, rerollSprite, x, Math.round(cy - rerollSprite.height / 2), kind, tone); x += rerollSprite.width + gap;
  }
  sprite(p, soulSprite, x, Math.round(cy - soulSprite.height / 2), kind, tone); x += soulSprite.width + gap;
  const top = Math.round(cy - (y1 - y0) / 2);
  digits.forEach((on, i) => { if (on) p.set(x + i % 40 - x0, top + Math.floor(i / 40) - y0, kind, tone); });
}
/** 드럼 하나. value가 소수면 도는 중이다. 창의 오른쪽 위 안쪽에는 틀의 그늘이 진다 */
/** 드럼 양옆에서 함께 도는 톱니바퀴의 두께(점) */
export const gearWidth = (window: number) => (window < 80 ? 5 : 9);
/** 드럼은 세 칸이 한 바퀴다. 한 칸에 이가 정수 개라 멎을 때마다 같은 자리에 온다 */
const FACES = 3, STEP_TEETH = 7;
/** 톱니는 드럼보다 지름이 작아 창틀의 위아래에 닿지 않는다. 그 바깥은 어두운 속이다 */
const GEAR_SIZE = .8;
/** 톱니는 드럼과 축이 같고 지름이 작으니, 반지름의 차이만큼 드럼 면보다 안쪽에 있다. 빛이 오른쪽 위에서 오므로 왼쪽 톱니에는 드럼이, 오른쪽 톱니에는 창틀이
 *  그림자를 드리운다. 다른 부품처럼 물건에 닿은 곳이 가장 짙고, 깊은 자리일수록 멀리까지 간다. SLOPE는 한 점 깊이에 그림자가 옆과 아래로 가는 거리다 */
const SLOPE = { x: .747 / .579, y: .336 / .579 } as const, SHADOW = .8;

function paintGear(p: Painter, b: Box, value: number, seed: number) {
  const w = b.x1 - b.x0, high = b.y1 - b.y0, gap = Math.round(high * (1 - GEAR_SIZE) / 2), tones = sideGear(w, high - gap * 2, STEP_TEETH * FACES, value * 2 * Math.PI / FACES, STEP_TEETH, seed);
  const drum = high / 2, gear = drum - gap, cast = (far: number, reach: number) => 1 - SHADOW * Math.max(0, 1 - far / reach);
  for (let y = b.y0; y < b.y1; y++) {
    const up = y + .5 - b.y0 - drum, z = Math.sqrt(Math.max(0, gear * gear - up * up)), over = cast(y + .5 - b.y0, (drum - z) * SLOPE.y);
    for (let x = b.x0; x < b.x1; x++) {
      const v = (tones[(y - b.y0 - gap) * w + x - b.x0] ?? 0) * over * cast(b.x1 - x - .5, (drum - z) * SLOPE.x);
      p.set(x, y, v > threshold(x & 3, y & 3) ? STEEL : INK, Math.max(.01, v));
    }
  }
}
export function paintReel(p: Painter, b: Box, value: number, mark: (n: number) => Uint8Array) {
  const GEAR = gearWidth(b.x1 - b.x0);
  paintDrum(p, { ...b, x0: b.x0 + GEAR, x1: b.x1 - GEAR }, value, mark, true);
  for (const x0 of [b.x0, b.x1 - GEAR]) paintGear(p, { ...b, x0, x1: x0 + GEAR }, value, 420 + (x0 & 7));
  for (let x = b.x0; x < b.x1; x++) for (let k = 0; k < 3; k++) p.shade(x, b.y0 + k, .25 + k * .22);
  for (let y = b.y0 + 3; y < b.y1; y++) for (let k = 0; k < 3; k++) p.shade(b.x1 - 1 - k, y, .25 + k * .22);
}
