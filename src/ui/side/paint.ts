// 레벨 화면 양옆의 물건을 점으로 그린다: 체크 철판, 녹슨 쇠판, 볼트, 도전 단추, 종이. 재료는 사진이고 테두리의 빛과 그림자만 셈한다.
import { random } from '../contents/drawing';
import type { Gray } from '../grayImage';
import { CALM, ring, shadeAt } from '../machine/shade';
import { threshold } from '../photoBoard';

/** 점의 종류. CLEAR는 뒤의 기계가 비친다. SHADE는 뒤의 기계를 덮는 그림자다. 쇠(STEEL)보다 종이(PAPER)가 반 단 밝고, 판만큼 밝은 LIT은 원판 단추와 숫자창에 쓴다 */
export const CLEAR = 0, INK = 1, STEEL = 2, PAPER = 3, LIT = 4, LIGHT = 5, SHADE = 6;
const COARSE = Float32Array.from({ length: 16 }, (_, i) => threshold(i & 3, i >> 2));

/** 점 단위의 네모. 오른쪽과 아래 끝은 들어가지 않는다 */
export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Materials { tread: Gray; rust: Gray; button: Gray; beam: Gray; pebble: Gray; nut: Gray; screws: Gray; crosses: Gray; rules: Gray; tape: Gray; tact: Gray; bezel: Gray; port: Gray }
/** 종이에 얹을 글씨. ink는 점마다 물감이 묻은 정도(0~1)다 */
export interface Mark { width: number; height: number; ink: Float32Array }
/** 사진의 요철을 담을 때 쓴 범위(art-source/side/extract.py, pebble.py) */
const RANGE = { tread: [-1, 1.2], rust: [-.5, .5], button: [-.6, .8], beam: [-.4, .5], pebble: [-.5, .5] } as const;
type Relief = keyof typeof RANGE;

/** 사진 속 원판의 자리: 쇠판의 폭과 높이에 대한 가운데, 높이에 대한 반지름 */
const HOLE = { x: 850 / 1700, y: 690 / 1280, radius: 372 / 1280 } as const;
/** 원판 대신 붙인 택트 스위치. 몸통의 가운데와, 쇠판의 높이에 대한 몸통 한 변·다리 하나의 길이. 가운데의 둥근 단추만 눌린다 */
export const SWITCH = { x: .5, y: .394, size: .476, leg: .384 } as const;
/** 스위치 사진(art-source/side/switch.py) 속의 자리(픽셀): 몸통의 가운데와 한 변, 둥근 단추가 몸통의 가운데보다 올라간 만큼과 반지름 */
export const TACT = { x: 267.5, y: 116, size: 186, up: 2, radius: 59 } as const;
/** 둥근 단추의 세로 가운데와 반지름(쇠판의 높이에 대한 비율). 도전 버튼(side.css)이 이 동그라미만 덮는다 */
export const CAP = { y: SWITCH.y - TACT.up / TACT.size * SWITCH.size, radius: TACT.radius / TACT.size * SWITCH.size } as const;
/** 쇠테 사진(art-source/side/bezel.py) 속의 자리. 바깥 반지름에 대해 구멍의 가운데가 내려온 만큼과 구멍의 반지름 */
const BEZEL = { drop: 8 / 415, hole: 361 / 415 } as const;
/** 지름 size점인 쇠테에 끼운 원판의 반지름과, 테의 가운데보다 내려온 만큼. 테와 원판 사이는 틈을 둔다(지름 78점에서 3점) */
export const bezelFace = (size: number) => ({ radius: BEZEL.hole * size / 2 - Math.round(size / 26), drop: Math.round(BEZEL.drop * size / 2) });
/** 이름표의 세로 가운데와, 글자 크기(쇠판의 높이에 대한 비율) */
export const LABEL = { y: .802, size: .205 } as const;
export const labelSize = (h: number) => Math.max(15, Math.round(h * LABEL.size));

/** 단추의 모습: 그대로, 가리킴, 눌림, 못 누름 */
export type Look = 'on' | 'hot' | 'press' | 'off';
/** 종이에 박은 나사의 그림자에 남는 밝기 */
const PRESSED = .42;
/** 솟은 쇠 단추의 두께와, 눌렸을 때 들어가는 깊이(점) */
export const KEY_DEPTH = 4, SINK = 2;
/** 솟은 단추 바로 밑 쇠판의 구멍. 같은 구멍에 단추가 둘 들어갈 수도 있다 */
export const keyHole = (b: Box): Box => ({ x0: b.x0 - KEY_DEPTH, y0: b.y0 + KEY_DEPTH, x1: b.x1 - KEY_DEPTH, y1: b.y1 + KEY_DEPTH });
/** 단추가 구멍 바닥까지 들어가는 깊이 */
export const PLUNGE = 13;
const KEYS: Record<Look, { face: number; edge: number }> = { on: { face: .72, edge: .95 }, hot: { face: .95, edge: 1.1 }, press: { face: .78, edge: .55 }, off: { face: .30, edge: .42 } };
/** 밝은 글을 적는 어두운 쇠 단추. 바탕의 쇠판보다 매끈하고 위 모서리에만 빛이 걸린다 */
const DARK_KEYS: typeof KEYS = { on: { face: .36, edge: .98 }, hot: { face: .54, edge: 1.15 }, press: { face: .30, edge: .4 }, off: { face: .16, edge: .28 } };

const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/** 가장자리가 자잘하게 들쭉날쭉한 줄. 같은 씨앗이면 늘 같은 모양이라 다시 그려도 떨리지 않는다 */
function rough(length: number, step: number, amount: number, seed: number): Float32Array {
  const next = random(seed), knots = Array.from({ length: Math.ceil(length / step) + 2 }, () => (next() + next() + next() - 1.5) * 1.6 * amount);
  return Float32Array.from({ length }, (_, i) => { const t = i / step, k = Math.floor(t); return knots[k] * (1 - t + k) + knots[k + 1] * (t - k); });
}
/** 넓게 번진 얼룩(0~1) */
function blotches(x: number, y: number): number {
  const u = x / 23, v = y / 23, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const at = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
}

/**
 * width×height 점짜리 그림판. (left, top)은 그 왼쪽 위 점이 화면의 몇 번째 점인지로, 점무늬와 빛은 늘 화면을 따른다.
 * screen은 화면의 크기(점)와 1단위가 몇 점인지다
 */
export function createPainter(width: number, height: number, left: number, top: number, screen: { width: number; height: number; unit: number }, m: Materials) {
  // tones는 쇠와 그림자와 종이의 원래 톤(0~255)이다. 옮겨 찍을 때 점 사이를 이만큼 메워 가라앉힌다(CALM). 0이면 점 그대로다.
  // 종이의 결만 점을 찍지 않고 톤으로 칠한다. 종이에 지는 그림자와 글씨, 쇠 단추는 stipple로 점을 찍는다. 도전 스위치와 육각 볼트, 십자 나사는 메우지 않고 두 색의 점으로만 찍는다
  const dots = new Uint8Array(width * height), tones = new Uint8Array(width * height), light = new Float32Array(width * height);
  /** 판의 어둠과 같은 빛. 쇠와 종이는 화면 끝에서도 조금은 보인다. 쓰는 자리만 셈한다 */
  const lit = (x: number, y: number, i: number) => light[i] ||= .62 + .38 * shadeAt(ring((x + .5 - screen.width / 2) / screen.unit, (y + .5 - screen.height / 2) / screen.unit), 1);
  const limit = (x: number, y: number) => COARSE[(y & 3) << 2 | x & 3];
  /** 톤을 쇠와 똑같이 점으로 찍는다: 점과 빈 곳의 차이를 1 - CALM만큼 남긴다. PAPER로 칠하는 것에 쓴다 */
  const stipple = (x: number, y: number, tone: number) => CALM * tone + (tone >= limit(x, y) ? 1 - CALM : 0);
  const relief = (name: Relief, x: number, y: number) => {
    const { width: w, height: h, value } = m[name], [low, high] = RANGE[name], u = ((x % w) + w) % w, v = ((y % h) + h) % h;
    return low + value[v * w + u] * (high - low);
  };

  /** 밑에 있는 것을 keep(0~1)만큼만 남기고 어둡게 한다. 밑의 결은 비친다 */
  function shadow(i: number, x: number, y: number, keep: number) {
    if (dots[i] !== STEEL && dots[i] !== PAPER) { if (keep < limit(x, y)) { dots[i] = INK; tones[i] = 0; } return; }
    const t = tones[i] / 255 * (dots[i] === PAPER ? stipple(x, y, keep) : keep);
    if (dots[i] === STEEL && t < limit(x, y)) dots[i] = INK;
    tones[i] = t * 255;
  }
  /** 물건 하나: inside인 자리에 tone을 찍고(face가 LIT이면 점 사이를 메우지 않는다), 빛을 등진 왼쪽 아래로 depth만큼 옅어지는 그림자를 드리운다. 둘레에 선을 두르면 스티커처럼 보인다 */
  function piece(b: Box, depth: number, inside: (x: number, y: number) => boolean, tone: (x: number, y: number, light: number) => number, face = STEEL) {
    const bx0 = Math.floor(b.x0), by0 = Math.floor(b.y0), w = Math.ceil(b.x1) - bx0, h = Math.ceil(b.y1) - by0, pad = depth + 2, W = w + pad * 2;
    const on = new Uint8Array(W * (h + pad * 2));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(bx0 + x, by0 + y)) on[(y + pad) * W + x + pad] = 1;
    const has = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < h + pad * 2 && on[y * W + x] === 1;
    for (let v = 0; v < h + pad * 2; v++) for (let u = 0; u < W; u++) {
      const x = bx0 + u - pad, y = by0 + v - pad, i = (y - top) * width + x - left;
      if (x < left || y < top || x >= left + width || y >= top + height) continue;
      if (on[v * W + u]) { const t = tone(x, y, lit(x, y, i)); dots[i] = (face === PAPER ? t > 0 : t >= limit(x, y)) ? face : INK; tones[i] = face === LIT ? 0 : clamp(t) * 255; continue; }
      let near = 0;
      for (let k = 1; k <= depth + 1 && !near; k++) if (has(u + k, v - k) || has(u + k - 1, v - k) || has(u + k, v - k + 1)) near = k;
      if (near) shadow(i, x, y, .12 + .62 * ((near - 1) / (depth + 1)));
    }
  }
  const within = (b: Box) => (x: number, y: number) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1;

  return {
    dots, tones, width, height, piece,
    /** 판 전체가 뒤의 기계에 드리우는 그림자. 왼쪽 아래로 길고, 판에 붙은 틈은 어느 쪽이나 어둡다 */
    drop({ x0, y0, x1, y1 }: Box) {
      const soft = (d: number, size: number) => { const t = clamp(d / (size * 4) + .5); return t * t * (3 - 2 * t); };
      const cover = (x: number, y: number, grow: number, size: number) => soft(Math.min(x - x0 + grow, x1 + grow - x), size) * soft(Math.min(y - y0 + grow, y1 + grow - y), size);
      for (let y = 0; y < height; y++) for (let x = Math.max(0, Math.floor(x0) - 64 - left); x < Math.min(width, x1 + 44 - left); x++) {
        const px = x + left, py = y + top, v0 = clamp(Math.max(cover(px + 14, py - 10, 0, 13) * 1.1, cover(px, py, 4, 11) * 1.3 - .05)), v = v0 * v0 * (3 - 2 * v0);
        // 뒤의 톱니도 같은 점무늬라, 밝기를 낮춘 만큼 점이 차례로 빠진다
        const rest = (1 - v) * (1 - .45 * Math.min(1, v * 4)), i = y * width + x;
        if (v > .04) { dots[i] = SHADE; tones[i] = 255 * (CALM * (1 - rest) + (rest < limit(px, py) ? 1 - CALM : 0)); }
      }
    },
    /** 체크 철판. inner면 상자 안쪽 벽이라 오른쪽 위 모서리의 그늘에 든다. depth는 드리우는 그림자의 길이다 */
    tread(b: Box, seed: number, inner = false, depth = inner ? 0 : 6) {
      const h = b.y1 - b.y0, shift = seed * 37;
      piece(b, depth, within(b), (x, y, a) => {
        const right = b.x1 - 1 - x, below = b.y1 - 1 - y;
        let v = (inner ? .04 : .06) + (inner ? .7 : 1.05) * relief('tread', x - b.x0 + 8, y - b.y0 + shift) + .10 * (blotches(x, y) - .5);
        if (inner) v = y - b.y0 < 9 || right < 7 ? 0 : v * clamp(.45 + (y - b.y0) / h * .75);
        else if (y - b.y0 < 2 || right < 2) v = .62 + .3 * relief('rust', x, y);
        else if (x - b.x0 < 2 || below < 2) v = .03;
        return v * a;
      });
    },
    /** 상자 안쪽의 오톨도톨한 벽. 오른쪽 위 모서리의 그늘에 들고 아래로 갈수록 밝다. 사진보다 큰 칸에서는 되접어 잇는다 */
    pebble(b: Box) {
      const h = b.y1 - b.y0, fold = (n: number, size: number) => { const k = n % (size * 2); return k < size ? k : size * 2 - 1 - k; };
      piece(b, 0, within(b), (x, y, a) => {
        const i = x - b.x0, j = y - b.y0;
        if (j < 9 || b.x1 - 1 - x < 7) return 0;
        const v = .17 + relief('pebble', fold(i, m.pebble.width), fold(j, m.pebble.height)) + .14 * (blotches(x, y) - .5);
        return Math.max(0, v) * clamp(.45 + j / h * .75) * a;
      });
    },
    /** 녹슨 쇠판. 오른쪽과 위 모서리가 빛나고 왼쪽과 아래는 그늘진다 */
    rust(b: Box, seed: number, { face = .24, gain = 2.2, depth = 5, edge = .75, kind = STEEL } = {}) {
      const w = b.x1 - b.x0, h = b.y1 - b.y0, l = rough(h, 4, .55, seed), r = rough(h, 4, .55, seed + 1), t = rough(w, 4, .55, seed + 2), u = rough(w, 4, .55, seed + 3);
      const edges = (x: number, y: number) => { const i = x - b.x0, j = y - b.y0; return [i - l[j] - .5, w - 1.5 - i - r[j], j - t[i] - .5, h - 1.5 - j - u[i]]; };
      piece(b, depth, (x, y) => { const [a, c, d, e] = edges(x, y); return Math.min(a, c, d, e) >= 0 && Math.min(a, c) + Math.min(d, e) >= 2; }, (x, y, a) => {
        const [dl, dr, dt, db] = edges(x, y), q = relief('rust', x - b.x0 + seed * 31, y - b.y0 + seed * 17);
        let v = face + gain * q;
        if (dt < 1.7 || dr < 1.7) v = Math.max(v, edge + 1.3 * q); else if (db < 1.6 || dl < 1.6) v *= .25;
        return kind === PAPER ? stipple(x, y, clamp(v * a, .05)) : v * a;
      }, kind);
    },
    /** 쇠 단추 하나. b는 누를 수 있는 자리 전체다. 솟아 있다가 누르면 SINK점만큼 왼쪽 아래로 들어가고, 못 누르는 단추는 들어간 채 어둡다 */
    key(b: Box, look: Look, seed: number, dark = false) {
      const sink = look === 'press' || look === 'off' ? SINK : 0, { face, edge } = (dark ? DARK_KEYS : KEYS)[look];
      this.rust({ x0: b.x0 - sink, y0: b.y0 + sink, x1: b.x1 - sink, y1: b.y1 + sink }, seed, { face, edge, gain: dark ? .5 : 1.1, depth: KEY_DEPTH - sink, kind: look === 'off' && !dark ? STEEL : PAPER });
    },
    /** 볼트. (cx, cy)가 가운데다 */
    bolt(cx: number, cy: number) {
      const { width: w, height: h, value, alpha } = m.nut, x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2), at = (x: number, y: number) => (y - y0) * w + x - x0;
      piece({ x0, y0, x1: x0 + w, y1: y0 + h }, 3, (x, y) => alpha[at(x, y)] > .5, (x, y, a) => value[at(x, y)] * a);
    },
    /** 제 구멍 속으로 들어가는 단추. off는 솟은 자리에서 들어간 깊이(점)이고, KEY_DEPTH를 넘으면 쇠판보다 낮아 구멍 안에서만 보인다 */
    plunge(b: Box, look: Look, off: number, seed: number, sharedHole?: Box) {
      const { face, edge } = DARK_KEYS[look], at = { x0: b.x0 - off, y0: b.y0 + off, x1: b.x1 - off, y1: b.y1 + off };
      if (off <= KEY_DEPTH) { this.rust(at, seed, { face, edge, gain: .5, depth: KEY_DEPTH - off, kind: PAPER }); return; }
      const own = keyHole(b), hole = sharedHole ?? own, shared = hole.x0 !== own.x0 || hole.y0 !== own.y0 || hole.x1 !== own.x1 || hole.y1 !== own.y1;
      const deep = clamp(1 - (off - KEY_DEPTH) / (PLUNGE - KEY_DEPTH)), inHole = within(hole), inFace = within(at);
      // 긴 구멍을 나눠 쓰는 단추는 자기 면만 찍는다. 옆 단추나 둘 사이의 빈 구멍을 덮지 않는다.
      piece(hole, 0, (x, y) => inHole(x, y) && (!shared || inFace(x, y)), (x, y, a) => {
        // 빛은 오른쪽 위에서 오므로 그쪽 벽의 그림자가 먼저 덮는다
        const top_ = y - at.y0, right = at.x1 - 1 - x, wall = (off - KEY_DEPTH) * .8;
        if (top_ < 0 || right < 0 || top_ < wall - 2 || right < wall - 2) return 0;
        const q = relief('rust', x + off + seed * 31, y - off + seed * 17);
        return stipple(x, y, clamp((top_ < 2 || right < 2 ? edge * .8 : face) + .5 * q) * deep * a);
      }, PAPER);
      if (!shared) this.keyRim(hole);
    },
    /** 단추보다 앞에 있는 구멍의 왼쪽·아래 모서리. 면을 찍은 뒤 마지막에 그려야 들어간 단추가 모서리를 덮지 않는다 */
    keyRim(hole: Box) {
      for (let x = hole.x0; x < hole.x1; x++) if (.7 > limit(x, hole.y1 - 1)) this.set(x, hole.y1 - 1, STEEL, .5);
      for (let y = hole.y0; y < hole.y1; y++) if (.7 > limit(hole.x0, y)) this.set(hole.x0, y, STEEL, .5);
    },
    /** 종이가 나오는 틈의 막대 */
    beam(b: Box) {
      const h = b.y1 - b.y0;
      piece(b, 4, within(b), (x, y, a) => {
        const j = y - b.y0, q = relief('beam', x - b.x0, Math.round(j / Math.max(1, h - 1) * (m.beam.height - 1)));
        return (h - 1 - j < 2 ? .08 : j < 2 ? Math.max(.36 + 1.5 * q, .8 + q) : .36 + 1.5 * q) * a;
      });
      for (let x = b.x0 + 6; x < b.x1 - 6; x++) this.set(x, b.y0 + 1, INK);
    },
    /** 유물 칸의 쇠 상자. 얼룩과 이음새는 USB 포트 사진(art-source/side/port.py)이고, 다른 쇠판과 같은 녹을 섞는다. (cx, cy)가 가운데, wide가 폭이다 */
    port(cx: number, cy: number, wide: number) {
      const { width: w, height: h, value } = m.port, k = w / wide, high = Math.round(h / k), x0 = Math.round(cx - wide / 2), y0 = Math.round(cy - high / 2), x1 = x0 + wide, y1 = y0 + high, R = 5;
      /** 점 하나가 덮는 사진의 넓이를 고르게 읽는다. 고른 면이 0이다 */
      const read = (x: number, y: number) => {
        let sum = 0, n = 0;
        for (let v = Math.floor((y - y0) * k); v < Math.min(h, (y - y0 + 1) * k); v++) for (let u = Math.floor((x - x0) * k); u < Math.min(w, (x - x0 + 1) * k); u++) { sum += value[v * w + u]; n++; }
        return sum / n - .5;
      };
      // 귀는 둥글다. 모서리는 여섯 점에 걸쳐 말려 내려가며, 위와 오른쪽은 빛을 받고 아래와 왼쪽은 어둡다. 맨 끝은 넘어가며 조금 어둡다
      const bend = (n: number) => clamp(1 - n / 6), glow = (n: number) => (n > .9 ? .55 : n > .35 ? 1 : n * 1.2);
      const inside = (x: number, y: number) => within({ x0, y0, x1, y1 })(x, y) && Math.hypot(Math.max(0, R - .5 - Math.min(x - x0, x1 - 1 - x)), Math.max(0, R - .5 - Math.min(y - y0, y1 - 1 - y))) <= R;
      piece({ x0, y0, x1, y1 }, 12, inside, (x, y, a) => {
        const up = bend(y - y0), right = bend(x1 - 1 - x), down = bend(y1 - 1 - y), left = bend(x - x0);
        const v = .40 + 1.15 * read(x, y) + 1.7 * relief('rust', x + 77, y + 31) + glow(up) + .75 * glow(right) * (1 - up);
        return clamp(v * (1 - .85 * Math.max(down, left * .8))) * a;
      });
    },
    /** 뚫린 자리: 오른쪽 위는 그늘, 왼쪽 아래 모서리에 빛이 걸린다 */
    hole(b: Box) {
      for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) this.set(x, y, (b.y1 - 1 - y < 2 || x - b.x0 < 2) && .6 > limit(x, y) ? STEEL : INK);
    },
    /** 볼트로 박은 쇠판과 가운데의 도전 단추. press는 눌린 정도(0~1), hot이면 스위치의 둥근 단추만 빛난다 */
    button(b: Box, press: number, hot: boolean, words?: Mark) {
      const w = b.x1 - b.x0, h = b.y1 - b.y0, { width: sw, height: sh } = m.button, cx = Math.round(b.x0 + SWITCH.x * w), cy = Math.round(b.y0 + SWITCH.y * h);
      const l = rough(h, 5, .5, 71), t = rough(w, 5, .5, 72);
      // 사진은 높이에 맞춰 줄인다. 칸이 더 넓으면 볼트는 양 끝에 그대로 두고 사이를 평평한 녹으로 메운다
      const k = h / sh, reach = 47, spare = Math.max(0, (w / k - sw) / 2);
      const tone = (x: number, y: number) => {
        const i = x - b.x0, j = y - b.y0, across = (i + .5 - w / 2) / k, far = Math.abs(across);
        const u0 = sw / 2 + Math.sign(across) * (far > reach ? far - spare : far), gap = far > reach && far < reach + spare;
        const hole = Math.hypot(x + .5 - b.x0 - HOLE.x * w, y + .5 - b.y0 - HOLE.y * h) / HOLE.radius / h; // 사진 속 원판과 그 둘레의 검은 홈은 녹으로 메운다
        const q = gap ? relief('rust', x, y) : hole < 1.45 ? .8 * relief('rust', x, y) : relief('button', clamp(Math.floor(u0), 0, sw - 1), Math.floor((j + .5) / k));
        const v = .20 + 1.5 * q;
        return w - 1 - i < 2.6 || j < 1.6 ? Math.max(v, .75 + 1.2 * q) : i < 1.4 || h - 1 - j < 2.4 ? v * .3 : v;
      };
      const inside = (x: number, y: number) => { const i = x - b.x0, j = y - b.y0; return i >= l[j] && i <= w - 1 + l[j] && j >= t[i] && j <= h - 1 + t[i]; };
      piece(b, 6, inside, (x, y) => tone(x, y) * .95);
      this.tact(cx, cy, SWITCH.size * h, SWITCH.leg * h, press, hot);
      if (words) this.label(cx, Math.round(b.y0 + LABEL.y * h), words);
    },
    /** 택트 스위치. size는 몸통의 한 변, leg는 다리의 길이(점) */
    tact(cx: number, cy: number, size: number, leg: number, press: number, hot: boolean) {
      const { width: gw, height: gh, value, alpha } = m.tact, n = size / TACT.size, half = size / 2, R = TACT.radius * n, sink = press * 1.5;
      /** 점 하나가 덮는 사진의 넓이를 고르게 읽는다 */
      const read = (x: number, y: number) => {
        const u0 = (x - cx) / n + TACT.x, v0 = (y - cy) / n + TACT.y;
        let sum = 0, cover = 0;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
          const u = Math.floor(u0 + (i + .5) / 4 / n), v = Math.floor(v0 + (j + .5) / 4 / n);
          if (u >= 0 && v >= 0 && u < gw && v < gh) { const a = alpha[v * gw + u]; cover += a; sum += a * value[v * gw + u]; }
        }
        return { tone: cover ? sum / cover : 0, on: cover > 8 };
      };
      const onBody = (x: number, y: number) => Math.abs(x + .5 - cx) <= half + .5 && Math.abs(y + .5 - cy) <= half + .5;
      const fromCap = (x: number, y: number): [number, number] => [x + .5 - cx, y + .5 - cy + TACT.up * n];
      const area = (pad: number): Box => ({ x0: Math.floor(cx - half - pad), y0: Math.floor(cy - half), x1: Math.ceil(cx + half + pad), y1: Math.ceil(cy + half) });
      piece(area(leg + 2), 2, (x, y) => !onBody(x, y) && read(x, y).on, (x, y) => .10 + 1.15 * read(x, y).tone, LIT);
      piece(area(0), 5, (x, y) => onBody(x, y) && read(x, y).on, (x, y) => {
        const [u, v] = fromCap(x, y), away = Math.hypot(u + 3 - press * 2, v - 3 + press * 2); // 둥근 단추가 왼쪽 아래에 드리우는 그림자
        return .06 + 1.25 * read(x, y).tone * (away < R ? .25 : away < R + 1.5 ? .6 : 1);
      }, LIT);
      // 솟은 둥근 단추. 윗면만 오른쪽 위를 조금 밝힌다. 모서리의 반사광은 그려 넣지 않고 사진에 찍힌 것을 쓴다
      const [x0, y0, reach] = [Math.floor(cx - R) - 1, Math.floor(cy - TACT.up * n - R) - 1, Math.ceil(R * 2) + 2];
      for (let y = y0; y <= y0 + reach; y++) for (let x = x0; x <= x0 + reach; x++) {
        const [a, c] = fromCap(x, y), u = a + sink, v = c - sink, d = Math.hypot(u, v), side = (u - v) / Math.max(1, d) / Math.SQRT2, slope = (u - v) / R;
        if (d >= R) { if (Math.hypot(a, c) < R) this.set(x, y, INK); continue; } // 들어간 만큼 드러난 틈
        const grain = read(x + Math.round(sink), y - Math.round(sink)).tone - .08, rim = d > R - 2.1;
        if (hot) this.set(x, y, (rim ? (side > 0 ? 1.05 - press * .4 : .4) : .82 + .5 * grain + .2 * slope - press * .14) >= limit(x, y) ? LIGHT : INK);
        else this.set(x, y, .17 + 1.1 * grain + .17 * slope - press * .08 >= limit(x, y) ? LIT : INK);
      }
    },
    /** 십자 나사 두 개로 박은 이름표. 글씨는 콘솔의 先·後처럼 획을 점으로만 얹는다 */
    label(cx: number, cy: number, { width: w, height: h, ink }: Mark) {
      // 나사의 그림자가 왼쪽 아래로 지므로 글의 오른쪽을 조금 더 비운다
      const half = Math.ceil(w / 2), b = { x0: cx - half - 23, y0: cy - Math.ceil(h / 2) - 4, x1: cx + half + 23, y1: cy + Math.ceil(h / 2) + 6 }, x0 = cx - Math.floor(w / 2) - 2, y0 = cy - Math.floor(h / 2);
      this.paper(b, { x0: x0 - 4, y0: b.y0 + 3, x1: x0 + w + 4, y1: b.y1 - 5 });
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x] > .3 + .4 * limit(x0 + x, y0 + y)) this.shade(x0 + x, y0 + y, .03);
      this.screw(b.x0 + 12, cy, 2, true); this.screw(b.x1 - 11, cy, 3, true);
    },
    /** 볼트와 나사. 쇠판을 조립한 것은 육각 볼트이고, 종이를 박은 것은 십자 나사다. 0과 1은 큰 것, 2와 3은 작은 것이다. 홈이 조금 뭉개지더라도 중간톤 없이 점으로만 찍는다 */
    screw(cx: number, cy: number, which: number, onPaper = false) {
      const { width: sw, height: n, value, alpha } = onPaper ? m.crosses : m.screws, half = n >> 1, r = which < 2 ? 6.5 : 5.5;
      for (let y = -half - 4; y <= half + 4; y++) for (let x = -half - 4; x <= half + 4; x++) {
        const i = (y + half) * sw + which * n + x + half;
        if (Math.abs(x) <= half && Math.abs(y) <= half && alpha[i] > .5) {
          const px = cx + x, py = cy + y, t = .1 + .9 * value[i];
          // 종이 위에서는 쇠판과 같은 쇠 색으로 찍는다. 종이 색으로 찍으면 머리가 종이에 묻힌다
          this.set(px, py, t >= limit(px, py) ? (onPaper ? STEEL : PAPER) : INK);
          continue;
        }
        if (onPaper) {
          // 종이에 납작하게 조인 머리라, 머리 모양 그대로 왼쪽 아래에 얇고 또렷하게 진다. 번지게 하면 떠 있는 것처럼 보인다
          const head = (k: number) => { const u = x + k, v = y - k; return Math.abs(u) <= half && Math.abs(v) <= half && alpha[(v + half) * sw + which * n + u + half] > .5; };
          if (head(1)) this.shade(cx + x, cy + y, PRESSED);
          continue;
        }
        const d = Math.hypot(x + 2, y - 2) - r;
        if (d < 1.6) this.shade(cx + x, cy + y, clamp(.34 + .24 * d, .22, 1));
      }
    },
    /** 쇠판에 박힌 작은 원판 단추. off면 못 누르는 단추라 불이 꺼져 있다 */
    knob(cx: number, cy: number, radius: number, look: 'on' | 'hot' | 'press' | 'off') {
      const out = Math.ceil(radius + 5), kind = look === 'off' ? STEEL : look === 'on' ? LIT : LIGHT, sink = look === 'press' ? 1 : 0;
      for (let y = Math.floor(cy) - out; y <= cy + out; y++) for (let x = Math.floor(cx) - out; x <= cx + out; x++) {
        const dx = x + .5 - cx, dy = y + .5 - cy, r = Math.hypot(dx, dy), e = (dx - dy) / Math.max(1, r) / Math.SQRT2;
        const u = dx + sink, w = dy - sink, d = Math.hypot(u, w), side = (u - w) / Math.max(1, d) / Math.SQRT2;
        let v: number, body = false;
        if (d < radius) {
          body = true;
          v = (look === 'off' ? .34 : .88) + .55 * relief('rust', x, y) + (look === 'off' ? .12 : .26) * clamp((u - w) / radius / 1.2, -1, 1) - sink * .25;
          if (d > radius - 1.7) v = side > 0 ? (look === 'off' ? .7 : 1.05) : look === 'off' ? .15 : .35;
        } else { if (r < radius + 4 && e < .3) this.shade(x, y, 1 - .85 * clamp(.35 - e) * (1 - (r - radius) / 4 * .6)); continue; }
        this.set(x, y, v >= limit(x, y) ? (body ? kind : STEEL) : INK, body && kind !== STEEL ? 0 : clamp(v));
      }
    },
    /** 원판 단추에 두른 쇠테와 그 사이의 어두운 틈. b는 테의 바깥이다. 원판(knob)을 먼저 그린 뒤에 얹는다 */
    bezel(b: Box) {
      const { width: size, value } = m.bezel, n = b.x1 - b.x0, R = n / 2, face = bezelFace(n), at = (i: number) => Math.round(i * size / n);
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
        const dx = u + .5 - R, dy = v + .5 - R, x = b.x0 + u, y = b.y0 + v;
        if (Math.hypot(dx, dy) >= R || Math.hypot(dx, dy - face.drop) < face.radius + 1) continue;
        let sum = 0;
        for (let j = at(v); j < at(v + 1); j++) for (let i = at(u); i < at(u + 1); i++) sum += value[j * size + i];
        const tone = Math.hypot(dx, dy - BEZEL.drop * R) < BEZEL.hole * R ? 0 : sum / (at(v + 1) - at(v)) / (at(u + 1) - at(u));
        this.set(x, y, tone >= limit(x, y) ? LIT : INK);
      }
    },
    /** 수를 보여 주는 창. 안에서 숫자 바퀴가 돈다. 위와 아래로 갈수록 어둡다. round가 크면 가장자리만 어두워 글이 차는 창에 쓴다 */
    drum(b: Box, round = 2.6) {
      for (let y = b.y0 - 2; y < b.y1 + 2; y++) for (let x = b.x0 - 2; x < b.x1 + 2; x++) {
        const inside = x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1, t = (y + .5 - b.y0) / (b.y1 - b.y0) * 2 - 1;
        const v = inside ? (x >= b.x1 - 2 ? .05 : 1.12 - 1.05 * Math.abs(t) ** round - (t < -.2 ? .1 : 0)) : x >= b.x1 || y < b.y0 ? .05 : .75;
        this.set(x, y, v >= limit(x, y) ? (inside ? LIT : STEEL) : INK);
      }
    },
    /** 쇠판 밑에 물려 늘어진 종이. 글이 놓이는 words 안에서는 주름을 옅게 누른다 */
    paper(b: Box, words: Box) {
      const w = b.x1 - b.x0, h = b.y1 - b.y0, l = rough(h, 40, 1.3, 8), r = rough(h, 40, 1.3, 9), { width: sw, height: sh, value } = m.rules;
      const inside = (x: number, y: number) => { const j = y - b.y0; return x >= b.x0 + 2 + l[j] && x < b.x1 - 2 + r[j] && j < h - 3 + .012 * (x - b.x0); };
      piece(b, 4, inside, (x, y, a) => {
        const d = value[Math.floor(30 + (y - b.y0) / h * (sh - 58)) * sw + Math.min(sw - 1, Math.floor((x - b.x0 + .5) / w * sw))] * .26 - .2;
        const near = clamp(1 + Math.min(x - words.x0, words.x1 - x, y - words.y0, words.y1 - y) / 8), fold = 1 - .65 * near;
        return inside(x - 1, y) && inside(x, y + 1) ? (.99 + d * (d < 0 ? 6.5 : 1.5) * fold) * Math.min(1, a + .3) : 0;
      }, PAPER);
    },
    /** 틈에서 올라온 종이테이프. head는 찢긴 위 끝의 자리로, 구김은 위 끝에 붙어 함께 오르내린다 */
    tape(b: Box, head: number) {
      const w = b.x1 - b.x0, jag = rough(w, 3, 1.6, 3), { width: sw, height: sh, value } = m.tape, span = sh - 160;
      const inside = (x: number, y: number) => x >= b.x0 && x < b.x1 && y < b.y1 && y >= head + jag[x - b.x0];
      piece({ ...b, y0: Math.max(b.y0, Math.floor(head) - 4) }, 4, inside, (x, y, a) => {
        const along = Math.abs(Math.floor((y - head) * sw / w)), v = along % (span * 2), row = 150 + (v < span ? v : span * 2 - 1 - v);
        const d = value[Math.min(sh - 1, row) * sw + Math.min(sw - 1, Math.floor((x - b.x0 + .5) / w * sw))] * .26 - .2;
        return inside(x - 1, y) ? (1 + d * (d < 0 ? 4.8 : 1.2)) * Math.min(1, a + .3) : 0;
      }, PAPER);
    },
    /** 이 자리를 keep만큼만 남기고 어둡게 한다 */
    shade(x: number, y: number, keep: number) { if (x >= left && y >= top && x < left + width && y < top + height) shadow((y - top) * width + x - left, x, y, keep); },
    /** 점 하나. tone은 쇠의 원래 톤(0~1)이고, 비우면 가라앉히지 않는다 */
    set(x: number, y: number, kind: number, tone = 0) { if (x >= left && y >= top && x < left + width && y < top + height) { const i = (y - top) * width + x - left; dots[i] = kind; tones[i] = tone * 255; } },
    get: (x: number, y: number) => (x >= left && y >= top && x < left + width && y < top + height ? dots[(y - top) * width + x - left] : CLEAR),
  };
}
export type Painter = ReturnType<typeof createPainter>;
