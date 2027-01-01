// 상점 기계의 그림: 쇠판, SHOP 간판, 판에서 불룩 튀어나온 원통 틀과 그 안에서 도는 드럼 셋, 값과 리롤의 쇠 단추.
import rerollSprite from '../assets/reroll.svg?sprite';
import soulSprite from '../assets/soul.svg?sprite';
import type { RelicId } from '../run/relics';
import { grain } from './contents/drawing';
import { relicPhoto, stampPhoto } from './relicPhotos';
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

// ---------- 임시 그림 ----------
type Pen = CanvasRenderingContext2D;
const disc = (p: Pen, x: number, y: number, r: number) => { p.beginPath(); p.arc(x, y, r, 0, 7); p.fill(); };
const shape = (p: Pen, ...points: number[]) => { p.beginPath(); for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]); p.closePath(); p.fill(); };
const line = (p: Pen, wide: number, ...points: number[]) => { p.lineWidth = wide; p.beginPath(); for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]); p.stroke(); };
/** 톱니바퀴. 이가 n개, 이 끝까지의 반지름이 r */
const cog = (p: Pen, x: number, y: number, r: number, n: number) => { for (let i = 0; i < n; i++) { p.save(); p.translate(x, y); p.rotate(i * Math.PI * 2 / n); p.fillRect(-r * .15, -r, r * .3, r * .5); p.restore(); } disc(p, x, y, r * .76); };
/** 감긴 태엽 */
const coil = (p: Pen, x: number, y: number, r: number, turns: number, wide: number) => { p.lineWidth = wide; p.beginPath(); for (let a = 0; a <= turns * 2 * Math.PI; a += .2) p.lineTo(x + Math.cos(a) * r * (.14 + .86 * a / (turns * 2 * Math.PI)), y + Math.sin(a) * r * (.14 + .86 * a / (turns * 2 * Math.PI))); p.stroke(); };
const cut = (p: Pen, draw: () => void) => { p.globalCompositeOperation = 'destination-out'; draw(); p.globalCompositeOperation = 'source-over'; };
/** 40×40 칸에 그린 유물의 실루엣. 사진(relicPhotos.ts)이 생길 때까지 쓴다 */
const ICONS: Record<RelicId, (p: Pen) => void> = {
  idleGear(p) { for (let i = 0; i < 10; i++) { p.save(); p.translate(20, 20); p.rotate(i * Math.PI / 5); p.fillRect(-3, -18, 6, 8); p.restore(); } disc(p, 20, 20, 13); cut(p, () => disc(p, 20, 20, 5)); },
  looseScrew(p) { p.translate(20, 20); p.rotate(.5); p.translate(-20, -20); p.fillRect(10, 3, 20, 7); shape(p, 15, 10, 25, 10, 25, 32, 20, 38, 15, 32); cut(p, () => { p.fillRect(18, 3, 4, 3); for (let y = 14; y < 32; y += 5) line(p, 1.6, 14, y + 2, 26, y - 1); }); },
  safetyPin(p) { p.translate(20, 20); p.rotate(-.6); p.translate(-20, -20); line(p, 2.6, 7, 15, 32, 15); line(p, 2.6, 7, 25, 31, 25); p.lineWidth = 2.6; p.beginPath(); p.arc(7, 20, 5, Math.PI / 2, Math.PI * 1.5); p.stroke(); p.beginPath(); p.roundRect(28, 11, 9, 18, 4); p.fill(); },
  resistor(p) { p.fillRect(1, 19, 38, 2); p.beginPath(); p.roundRect(7, 11, 10, 18, 4); p.roundRect(23, 11, 10, 18, 4); p.fill(); p.fillRect(12, 13, 16, 14); cut(p, () => { for (const [x, y, w, h] of [[11, 11, 2, 18], [16, 13, 2, 14], [21, 13, 2, 14], [27, 11, 2, 18]]) p.fillRect(x, y, w, h); }); },
  redBulb(p) { disc(p, 20, 15, 12.5); shape(p, 11, 22, 29, 22, 25, 30, 15, 30); p.fillRect(14, 31, 12, 2); p.fillRect(14, 34, 12, 2); p.fillRect(17, 37, 6, 2); cut(p, () => line(p, 1.8, 16, 27, 14, 15, 18, 19, 20, 13, 22, 19, 26, 15, 24, 27)); },
  spareTank(p) { p.beginPath(); p.roundRect(8, 9, 24, 28, 7); p.fill(); p.fillRect(16, 3, 8, 7); p.fillRect(12, 3, 16, 3); cut(p, () => { p.fillRect(8, 16, 24, 1.6); p.fillRect(8, 29, 24, 1.6); }); },
  funnel(p) { shape(p, 3, 6, 37, 6, 37, 11, 24, 25, 24, 34, 16, 38, 16, 25, 3, 11); cut(p, () => p.fillRect(6, 10, 28, 1.6)); },
  idleLever(p) { shape(p, 6, 30, 34, 30, 37, 37, 3, 37); p.beginPath(); p.arc(20, 30, 8, Math.PI, 0); p.fill(); line(p, 3.6, 20, 28, 30, 9); disc(p, 31, 7, 5.5); },
  coinReturn(p) { p.beginPath(); p.roundRect(5, 2, 30, 24, 4); p.fill(); cut(p, () => { p.fillRect(18.5, 6, 3, 10); p.beginPath(); p.roundRect(10, 19, 20, 7, 2); p.fill(); }); p.fillRect(3, 24, 5, 14); p.fillRect(32, 24, 5, 14); p.fillRect(3, 36, 34, 2); disc(p, 20, 29, 6.5); cut(p, () => p.fillRect(19, 26, 2, 6)); },
  punchCard(p) { shape(p, 3, 8, 32, 8, 37, 13, 37, 33, 3, 33); cut(p, () => { for (const [x, y] of [[8, 12], [14, 17], [14, 27], [20, 12], [20, 22], [26, 27], [31, 17], [8, 22], [31, 22]]) p.fillRect(x, y, 2.6, 4); }); },
  clutch(p) { disc(p, 12, 20, 11); disc(p, 28, 20, 11); cut(p, () => { p.fillRect(18.6, 6, 2.8, 28); disc(p, 11, 20, 4); disc(p, 29, 20, 4); }); p.fillRect(0, 18.5, 11, 3); p.fillRect(29, 18.5, 11, 3); },
  capacitor(p) { p.beginPath(); p.roundRect(10, 2, 20, 26, 4); p.fill(); p.fillRect(14, 28, 2, 10); p.fillRect(24, 28, 2, 7); cut(p, () => { p.fillRect(10, 6, 20, 1.6); p.fillRect(23, 10, 4, 15); }); p.fillRect(24, 13, 2, 1.6); p.fillRect(24, 19, 2, 1.6); },
  tally(p) { p.beginPath(); p.roundRect(3, 11, 29, 20, 3); p.fill(); p.fillRect(32, 19, 4, 3); disc(p, 36.5, 20.5, 2.8); p.fillRect(11, 7, 8, 4); cut(p, () => { for (const x of [6, 14, 22]) p.fillRect(x, 15, 7, 12); }); p.font = '700 11px Galmuri11'; for (const x of [7, 15, 23]) p.fillText('0', x, 25); },
  magnifier(p) { disc(p, 16, 15, 13); cut(p, () => disc(p, 16, 15, 9)); line(p, 5, 25, 25, 36, 36); line(p, 1.8, 11, 14, 15, 9.5); },
  blueprint(p) { p.fillRect(4, 7, 32, 26); cut(p, () => { for (const x of [12, 20, 28]) p.fillRect(x, 10, 1, 20); for (const y of [14, 20, 26]) p.fillRect(7, y, 26, 1); p.lineWidth = 2; p.beginPath(); p.arc(20, 20, 7, 0, 7); p.stroke(); }); },
  bookmark(p) { shape(p, 11, 2, 29, 2, 29, 37, 20, 29, 11, 37); cut(p, () => disc(p, 20, 9, 2.6)); },
  mockCircuit(p) { p.fillRect(9, 10, 22, 20); for (let i = 0; i < 4; i++) { p.fillRect(3, 12 + i * 4.6, 6, 2); p.fillRect(31, 12 + i * 4.6, 6, 2); } cut(p, () => { disc(p, 13, 14, 1.8); p.fillRect(14, 20, 12, 1.6); p.fillRect(14, 24, 8, 1.6); }); },
  coin(p) { disc(p, 20, 20, 17); cut(p, () => { p.lineWidth = 1.6; p.beginPath(); p.arc(20, 20, 13.5, 0, 7); p.stroke(); disc(p, 17, 20, 7); }); disc(p, 20.5, 20, 6.4); },
  crank(p) { disc(p, 10, 29, 8); line(p, 5, 10, 29, 27, 15); p.fillRect(24, 3, 7, 14); p.beginPath(); p.roundRect(22.5, 1, 10, 9, 3); p.fill(); cut(p, () => disc(p, 10, 29, 3)); },
  mainspring(p) { coil(p, 20, 20, 17, 4, 2.2); line(p, 2.4, 37, 20, 37, 10); },
  doubleSpring(p) { coil(p, 12, 20, 11, 3, 2); coil(p, 28, 20, 11, 3, 2); },
  reverseGear(p) { cog(p, 20, 20, 18, 10); cut(p, () => { p.lineWidth = 2.6; p.beginPath(); p.arc(20, 20, 7, -2.4, 2.2); p.stroke(); shape(p, 9, 15, 19, 11.5, 16.5, 20); }); },
  longSpring(p) { coil(p, 26, 15, 12, 4, 1.8); line(p, 2.2, 38, 15, 34, 30, 20, 36, 2, 35); },
  pilotLamp(p) { p.beginPath(); p.arc(20, 17, 12, Math.PI, 0); p.fill(); p.fillRect(8, 16, 24, 9); p.fillRect(4, 26, 32, 5); p.fillRect(15, 31, 10, 7); cut(p, () => { p.fillRect(8, 20, 24, 1.4); line(p, 1.8, 13, 17, 17, 9); }); },
  forecast(p) { p.beginPath(); p.roundRect(11, 1, 18, 32, 4); p.fill(); p.fillRect(18, 33, 4, 6); cut(p, () => { disc(p, 20, 9, 5); disc(p, 20, 24, 5); }); disc(p, 20, 24, 3.2); for (const [x, a] of [[3, 7], [37, 33]]) { line(p, 1.8, x, 17, a, 20); line(p, 1.8, x, 31, a, 28); line(p, 1.8, x, 24, a, 24); } },
  spareParts(p) { cog(p, 14, 15, 13, 8); cog(p, 29, 29, 9.5, 8); cut(p, () => { disc(p, 14, 15, 4); disc(p, 29, 29, 2.8); }); },
  springBit(p) { coil(p, 20, 20, 12, 2, 2.6); line(p, 2.6, 32, 20, 35, 30); },
  threadMark(p) { p.fillRect(15, 1, 2.4, 24); p.fillRect(22, 1, 2.4, 18); shape(p, 12, 24, 20.4, 24, 22, 38, 10.4, 38); cut(p, () => { for (const x of [13.4, 16, 18.6]) p.fillRect(x, 29, 1, 9); }); disc(p, 23.2, 21, 3); },
  circuitBit(p) { shape(p, 5, 9, 30, 6, 35, 22, 24, 34, 7, 30); cut(p, () => { line(p, 1.6, 10, 14, 20, 14, 24, 20, 31, 20); line(p, 1.6, 11, 25, 18, 25, 22, 29); disc(p, 20, 14, 2.2); disc(p, 18, 25, 2.2); }); },
  signalBit(p) { disc(p, 12, 28, 5); for (const r of [11, 18, 25]) { p.lineWidth = 2.8; p.beginPath(); p.arc(12, 28, r, -1.5, -.07); p.stroke(); } },
  flickerBulb(p) { disc(p, 20, 17, 9); shape(p, 14, 22, 26, 22, 24, 29, 16, 29); p.fillRect(15, 30, 10, 2); p.fillRect(17, 33, 6, 3); cut(p, () => line(p, 1.6, 17, 26, 16, 16, 20, 19, 24, 16, 23, 26)); for (const [a, b, c, d] of [[20, 1, 20, 5], [6, 6, 10, 9], [34, 6, 30, 9], [3, 18, 8, 18], [37, 18, 32, 18]]) line(p, 1.8, a, b, c, d); },
  practiceSlip(p) { shape(p, 8, 3, 32, 3, 32, 37, 28, 34, 24, 37, 20, 34, 16, 37, 12, 34, 8, 37); cut(p, () => { for (const [y, w] of [[9, 16], [15, 16], [21, 10]]) p.fillRect(12, y, w, 2); }); },
  fuse(p) { p.fillRect(2, 14, 9, 12); p.fillRect(29, 14, 9, 12); p.fillRect(11, 15, 18, 1.8); p.fillRect(11, 23.2, 18, 1.8); line(p, 1.8, 11, 20, 16, 20, 19, 17.6, 22, 22.4, 25, 20, 29, 20); },
};

export interface ShopLayout { board: Box; barrel: Box; paper: Box; windows: Box[]; prices: Box[]; reroll: Box; sign: { x: number; y: number } }
export type Face = { id: RelicId | null; name: string };

/** 그림과 이름을 드럼 한 칸에 놓는다. 없는 칸(null)은 팔린 자리다. room은 양옆의 톱니까지 넣은 창의 폭이고, 그림의 크기는 이것으로 정한다 */
export function faceMark({ id, name }: Face, width: number, height: number, room = width): Uint8Array {
  const photo = relicPhoto(id); let left = 0, top = 0, icon = 0;
  const marks = pixels(width, height, (p) => {
    p.fillStyle = p.strokeStyle = '#000'; p.textAlign = 'left';
    p.font = NAME_FONTS.find((font) => { p.font = font; return p.measureText(name).width <= width - (room > width ? 4 : 8); }) ?? NAME_FONTS[1];
    const wide = p.measureText(name).width, gap = id ? 5 : 0;
    icon = id ? Math.round(Math.min(height * .5, room * .56)) : 0; top = Math.round((height - icon - gap - 11) / 2); left = Math.round((width - icon) / 2);
    p.fillText(name, Math.round((width - wide) / 2), top + icon + gap + 10);
    if (!id || photo) return;
    p.translate(left, top); p.scale(icon / 40, icon / 40);
    ICONS[id](p);
  });
  return photo ? stampPhoto(marks, width, photo, left, top, icon) : marks;
}
/** 볼트는 뭉툭해서 다른 유물만큼 키우면 좁은 칸에서 혼자 커 보인다 */
const SLOT_SCALE: Partial<Record<RelicId, number>> = { looseScrew: .82 };
/** 지닌 유물 한 칸. 그림은 칸의 열에 여덟이고, 남은 횟수나 모은 수(count)는 오른쪽 아래에 둘레를 비우고 적는다 */
export function itemMark(id: RelicId | null, count: string, width: number, height: number): Uint8Array {
  const size = Math.round(Math.round(width * .8) * (id && SLOT_SCALE[id] || 1)), left = Math.round((width - size) / 2) - (count ? 4 : 0), top = Math.round((height - size) / 2), photo = relicPhoto(id);
  let skip: Box | undefined;
  const marks = pixels(width, height, (p) => {
    if (!id) return;
    p.fillStyle = p.strokeStyle = '#000';
    if (!photo) { p.save(); p.translate(left, top); p.scale(size / 40, size / 40); ICONS[id](p); p.restore(); }
    if (!count) return;
    p.font = '700 12px Galmuri11';
    const w = Math.ceil(p.measureText(count).width), x = width - w - 2, y = height - 5;
    skip = { x0: x - 2, y0: y - 12, x1: x + w + 2, y1: y + 3 };
    cut(p, () => p.fillRect(x - 2, y - 12, w + 4, 15)); p.fillText(count, x, y);
  });
  return photo ? stampPhoto(marks, width, photo, left, top, size, skip) : marks;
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
