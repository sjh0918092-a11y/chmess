// 구겨진 종이에 연필로 그은 선. 종이는 판과 함께 확대되고, 점과 연필 굵기는 확대해도 그대로다.
import type { Gray } from './grayImage';
import { threshold } from './photoBoard';

/** 판에서 지금 보이는 자리. 화면의 점 (x, y)는 판의 (left + x * unit, top + y * unit)이다 */
export interface Look { left: number; top: number; unit: number }

/** 종이가 놓인 각도와, 판 한 변에 대한 종이의 크기 */
const TILT = 1.3 * Math.PI / 180, SIZE = 1.04;
/** 주름 그림(목차의 둘째 장)에서 정사각형으로 잘라 쓰는 자리 */
const CROP = { top: 125, height: 430 };
/** 손이 떨려 선이 휘는 폭(점) */
const TREMBLE = .9;

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
/**
 * 판의 자리 (x, y)에 그은 선이 화면에서 밀리는 만큼(점). 자리마다 정해져 있고 천천히 변하므로
 * 가까운 두 선은 같이 밀려, 닿지 않은 선이 닿아 보이지 않는다. 판정에는 쓰지 않는다
 */
export const tremble = (x: number, y: number): [number, number] => [(noise(x / 26, y / 26) - .5) * 2 * TREMBLE, (noise(x / 26 + 71, y / 26 + 13) - .5) * 2 * TREMBLE];

/** 종이 밖. 아무것도 그리지 않아 뒤가 비친다 */
export const OUTSIDE = 2;
/** 종이를 n×n 점으로 찍는다(0이 종이, 1이 먹). crease는 주름 그림, side는 판 한 변의 길이 */
export function layPaper(n: number, look: Look, side: number, crease: Gray): Uint8Array {
  const out = new Uint8Array(n * n), cos = Math.cos(TILT), sin = Math.sin(TILT), dots = side * SIZE / look.unit; // 종이 한 변이 몇 점인지
  const soft = (d: number) => { const t = Math.min(1, Math.max(0, d / 7 + .5)); return t * t * (3 - 2 * t); };
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const bx = look.left + (x + .5) * look.unit - side / 2, by = look.top + (y + .5) * look.unit - side / 2;
    // 종이의 왼쪽 위를 0, 오른쪽 아래를 1로 본 자리
    const u = (bx * cos + by * sin) / (side * SIZE) + .5, v = (-bx * sin + by * cos) / (side * SIZE) + .5;
    const inside = Math.min(u, v, 1 - u, 1 - v) * dots;
    if (inside >= 0) {
      if (Math.min(u, 1 - v) * dots < 1) { out[i] = 1; continue; } // 빛의 반대쪽 모서리
      const cx = Math.min(crease.width - 1.001, u * crease.width), cy = Math.min(crease.height - 1.001, CROP.top + v * CROP.height), a = Math.floor(cx), b = Math.floor(cy), f = cx - a, g = cy - b;
      const at = b * crease.width + a, value = crease.value;
      const d = ((value[at] * (1 - f) + value[at + 1] * f) * (1 - g) + (value[at + crease.width] * (1 - f) + value[at + crease.width + 1] * f) * g) * .26 - .2;
      if (.985 + d * (d < 0 ? 6 : 1.6) < threshold(x, y)) out[i] = 1;
    } else {
      // 종이 밖: 왼쪽 아래로 진 그림자
      const p = u * dots + 3, q = v * dots - 4;
      const shadow = soft(p) * soft(dots - p) * soft(q) * soft(dots - q);
      out[i] = 1.05 - .75 * shadow < threshold(x, y) ? 1 : OUTSIDE;
    }
  }
  return out;
}

/**
 * (dx, dy)로 뻗은 팔 끝의 번호를 놓을 방향들. 앞에 있는 것부터 쓴다. 팔이 뻗은 쪽 바로 너머가 먼저고, 선에 막히면 옆으로 비킨다.
 * 처음부터 옆에 두면 번호가 네 팔 끝에 같은 방향으로 돌아 붙어, 아직 선이 없는 십자가 멀리서 하켄크로이츠처럼 보인다
 */
export const numberSpots = (dx: number, dy: number): [number, number][] =>
  [[1, 0], [0, 1], [0, -1], [.6, 1], [.6, -1], [-.6, 1], [-.6, -1]].map(([out, side]) => [dx * out - dy * side, dy * out + dx * side]);

export interface Stroke { points: ArrayLike<number>; width: number; faint?: boolean }

/** 선분에서 화면에 걸리는 부분만 [시작, 끝](0~1)으로 돌려준다. 크게 확대하면 선이 화면보다 훨씬 길다 */
export function visible(x0: number, y0: number, x1: number, y1: number, low: number, high: number): [number, number] | null {
  let from = 0, to = 1;
  for (const [start, delta] of [[x0, x1 - x0], [y0, y1 - y0]]) {
    if (!delta) { if (start < low || start > high) return null; continue; }
    const a = (low - start) / delta, b = (high - start) / delta;
    from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
  }
  return from < to ? [from, to] : null;
}

/** 이 네모 안에 선이 지나는 점이 몇 개인지 */
export type Busy = (left: number, top: number, width: number, height: number) => number;

/** 연필 선과 글을 종이 위에 쓴다. over는 지금 긋고 있는 선으로, 글이 비켜 가지 않는다. 획 둘레 한 점은 비워 주름과 섞이지 않게 한다 */
export function pencil(context: CanvasRenderingContext2D, n: number, look: Look, strokes: Stroke[], text: (context: CanvasRenderingContext2D, busy: Busy) => void, over: Stroke | null, onto: Uint8Array) {
  const mark = new Uint8Array(n * n), read = (keep: (alpha: number, x: number, y: number) => boolean) => {
    const { data } = context.getImageData(0, 0, n, n);
    for (let i = 0; i < mark.length; i++) if (data[i * 4 + 3] && keep(data[i * 4 + 3] / 255, i % n, Math.floor(i / n))) mark[i] = 1;
    context.clearRect(0, 0, n, n);
  };
  context.clearRect(0, 0, n, n); context.lineCap = context.lineJoin = 'round'; context.strokeStyle = context.fillStyle = '#000';
  const draw = (group: Stroke[], faint = false) => {
    for (const { points, width } of group) {
      context.lineWidth = width; context.beginPath();
      for (let i = 0; i + 3 < points.length; i += 2) {
        const x0 = (points[i] - look.left) / look.unit, y0 = (points[i + 1] - look.top) / look.unit, x1 = (points[i + 2] - look.left) / look.unit, y1 = (points[i + 3] - look.top) / look.unit;
        const seen = visible(x0, y0, x1, y1, -8, n + 8);
        if (!seen) continue;
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * (seen[1] - seen[0]) / 5));
        for (let k = 0; k <= steps; k++) {
          const t = seen[0] + (seen[1] - seen[0]) * k / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
          const [dx, dy] = tremble(look.left + x * look.unit, look.top + y * look.unit);
          if (k) context.lineTo(x + dx, y + dy); else context.moveTo(x + dx, y + dy);
        }
      }
      context.stroke();
    }
    // 종이 결에 걸려 진하기가 고르지 않다
    read((alpha, x, y) => alpha * (.62 + .75 * noise(x / 3, y / 3)) > .44 && (!faint || (x + y) % 2 === 0));
  };
  draw(strokes);
  const lines = mark.slice();
  text(context, (left, top, width, height) => {
    let count = 0;
    for (let y = Math.max(0, top); y < Math.min(n, top + height); y++) for (let x = Math.max(0, left); x < Math.min(n, left + width); x++) count += lines[y * n + x];
    return count;
  });
  read((alpha) => alpha > .5);
  if (over) draw([over], over.faint);
  for (let i = 0; i < mark.length; i++) if (mark[i]) {
    const x = i % n, y = (i - x) / n;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && x + a < n && y + b >= 0 && y + b < n) onto[i + b * n + a] = 0;
  }
  for (let i = 0; i < mark.length; i++) if (mark[i]) onto[i] = 1;
}
