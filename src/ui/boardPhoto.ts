// 메인 화면의 체스판 사진. 킹이 없는 판, 킹, 킹의 그림자를 따로 두고, 킹이 선 자리에 맞춰 합친 뒤 점무늬로 찍는다.
// 좌표는 셋이다. 판(u, v: 칸 단위), 사진(원본 2352×1568), 그림(점무늬 한 점이 1).
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export interface Point { x: number; y: number }
/** 회색 그림 한 장(0~1). alpha는 킹만 쓴다 */
export interface Gray { width: number; height: number; value: Float32Array; alpha?: Float32Array }
type Rgb = readonly [number, number, number];

/** 사진 크기. 넣어 둔 그림은 용량 때문에 그 절반(SOURCE)이다 */
export const PHOTO = { width: 2352, height: 1568 };
const SOURCE = 0.5;
/** 킹·그림자 그림을 사진에서 잘라 낸 왼쪽 위 자리 */
const KING_AT = { x: 1170, y: 490 }, SHADOW_AT = { x: 780, y: 700 };
/** 사진 속 킹이 선 자리(판 좌표) */
export const KING_HOME = { u: 3.42, v: 3.5 };
/** 판 좌표 → 사진. 칸 모서리 49곳을 맞춰 구했다. (0, 0)은 사진에서 가장 먼 모서리 */
const H = [
  -156.21979970831595, 58.25868463324695, 1340.868488958362,
  28.096297294223675, 26.933779948167075, 468.4218076354332,
  -0.023202126426505362, -0.03205325011933819, 1,
];
/** 테두리까지 포함한 판의 네 모서리(사진 좌표). 사진 밖으로 나간 모서리는 어림한 자리 */
const FRAME: readonly (readonly [number, number])[] = [[1355, 420], [2560, 985], [900, 1700], [-60, 872]];

function invert(m: readonly number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((n) => n / det);
}
const H_INV = invert(H);
const apply = (m: readonly number[], x: number, y: number): Point => {
  const w = m[6] * x + m[7] * y + m[8];
  return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w };
};
/** 판 좌표를 사진 좌표로 */
export const boardToPhoto = (u: number, v: number) => apply(H, u, v);
export const photoToBoard = (x: number, y: number): { u: number; v: number } => {
  const p = apply(H_INV, x, y);
  return { u: p.x, v: p.y };
};
/** 그 자리의 원근 배율. 킹이 원래 선 자리가 1 */
export function depth(u: number, v: number): number {
  const across = (a: number, b: number) => {
    const p = boardToPhoto(a + .5, b - .5), q = boardToPhoto(a - .5, b + .5);
    return Math.hypot(p.x - q.x, p.y - q.y);
  };
  return across(u, v) / across(KING_HOME.u, KING_HOME.v);
}

/** 사진을 놓는 자리. 사진의 점 (x, y)는 화면의 (left + x * scale, top + y * scale) */
export interface BoardPlace { scale: number; left: number; top: number }
/** 화면 오른쪽 아래에 맞춰 놓는다. 가로로 아주 긴 화면에서도 판이 늘 오른쪽 끝까지 이어진다. */
export function placeBoard(width: number, height: number): BoardPlace {
  if (width < 1000) { // 한 열 배치: 제목 아래에 킹을 가운데 두고 놓는다
    const scale = Math.min(.8, width / 930);
    return { scale, left: width / 2 - 1250 * scale, top: height * .68 - 815 * scale };
  }
  const fit = Math.min(width / 1920, height / 1080);
  const scale = .8 * fit * (fit < 1 ? .97 : 1); // 작은 화면은 제목이 상대적으로 커서 판을 조금 더 줄인다
  return { scale, left: width - 1937.5 * scale, top: height - 1337.5 * scale };
}

/** 점 하나의 크기(물리 픽셀). 해골·제목 글꼴처럼 굵은 점으로 보이게 2 아래로는 내리지 않는다. */
export const dotSize = (physicalHeight: number) => Math.max(2, Math.round(physicalHeight / 540));

const clamp01 = (n: number) => n < 0 ? 0 : n > 1 ? 1 : n;
/** 자리마다 늘 같은 0~1 난수. 다시 그려도 흩어진 점이 바뀌지 않는다 */
function noise(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
/** 부드럽게 이어진 난수. 흩어지는 경계가 직선이 되지 않게 한다 */
function drift(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), fx = s(x - ix), fy = s(y - iy);
  const top = noise(ix, iy) * (1 - fx) + noise(ix + 1, iy) * fx, low = noise(ix, iy + 1) * (1 - fx) + noise(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + low * fy;
}
function toSegment(x: number, y: number, a: readonly [number, number], b: readonly [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** 사진이 남는 정도(0~1). 판은 남기고 이불은 멀어질수록, 사진 끝과 제목 둘레는 가까울수록 흩어진다. */
export function presence(x: number, y: number, clear: readonly Point[]): number {
  const outside = FRAME.some((a, i) => {
    const b = FRAME[(i + 1) % 4];
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0;
  });
  const near = outside ? clamp01(1 - Math.min(...FRAME.map((a, i) => toSegment(x, y, a, FRAME[(i + 1) % 4]))) / 375) : 1;
  const title = Math.min(...clear.map((c) => Math.hypot(Math.max(0, x - c.x), Math.max(0, y - c.y))));
  const edge = Math.min(x, y, PHOTO.width - x, PHOTO.height - y) + 220 * (drift(x / 45, y / 45) - .5);
  return (outside ? near ** 1.5 * clamp01(title / 290) ** 1.3 : clamp01(title / 75)) * clamp01(edge / 230) ** 1.2;
}

/** 이웃한 네 점을 섞어 읽는다. 그림 밖은 fallback */
function sample(data: Float32Array, width: number, height: number, x: number, y: number, fallback: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const at = (a: number, b: number) => a < 0 || b < 0 || a >= width || b >= height ? fallback : data[b * width + a];
  return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
}

export interface BoardScene {
  /** 킹을 판 좌표 (u, v)에 세워 그린다. 돌려준 픽셀은 다음에 그릴 때 다시 쓴다 */
  render(u: number, v: number): Uint8ClampedArray;
}

/**
 * base는 그림 크기로 미리 줄인 빈 판(width×height), place는 그림 좌표로 놓은 자리, clear는 비워 둘 글자들의 오른쪽 아래(그림 좌표).
 * 어두운 점만 찍고 밝은 곳은 바탕을 비워 두며, 밝은색은 킹에만 쓴다.
 */
export function createBoardScene(base: Float32Array, width: number, height: number, place: BoardPlace, clear: readonly Point[],
  king: Gray, shadow: Gray, colors: { bg: Rgb; ink: Rgb; light: Rgb }): BoardScene {
  const { scale, left, top } = place;
  const photoX = (x: number) => (x + .5 - left) / scale, photoY = (y: number) => (y + .5 - top) / scale;
  const clearAt = clear.map((c) => ({ x: (c.x - left) / scale, y: (c.y - top) / scale }));
  const threshold = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;
  const keep = new Uint8Array(width * height);
  const still = new Uint8ClampedArray(width * height * 4), out = new Uint8ClampedArray(width * height * 4);
  const paint = (to: Uint8ClampedArray, p: number, c: Rgb) => { to[p * 4] = c[0]; to[p * 4 + 1] = c[1]; to[p * 4 + 2] = c[2]; to[p * 4 + 3] = 255; };
  const dark = (tone: number, x: number, y: number) => clamp01((tone - .1) / .62) < threshold(x, y);
  for (let y = 0, p = 0; y < height; y++) for (let x = 0; x < width; x++, p++) {
    const px = photoX(x), py = photoY(y);
    keep[p] = px >= 0 && py >= 0 && px < PHOTO.width && py < PHOTO.height && noise(x, y) < presence(px, py, clearAt) ? 1 : 0;
    paint(still, p, keep[p] && dark(base[p], x, y) ? colors.ink : colors.bg);
  }

  function castShadow(u: number, v: number) {
    // 그림자는 판 위에 누워 있으므로 판 좌표에서 옮기면 원근이 저절로 맞는다
    const du = u - KING_HOME.u, dv = v - KING_HOME.v;
    const w = shadow.width / SOURCE, h = shadow.height / SOURCE;
    const corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => {
      const b = photoToBoard(SHADOW_AT.x + x, SHADOW_AT.y + y);
      return boardToPhoto(b.u + du, b.v + dv);
    });
    const xs = corners.map((c) => left + c.x * scale), ys = corners.map((c) => top + c.y * scale);
    const x1 = Math.min(width, Math.ceil(Math.max(...xs))), y1 = Math.min(height, Math.ceil(Math.max(...ys)));
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < y1; y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < x1; x++) {
      const p = y * width + x;
      if (!keep[p]) continue;
      const b = photoToBoard(photoX(x), photoY(y)), from = boardToPhoto(b.u - du, b.v - dv);
      const shade = sample(shadow.value, shadow.width, shadow.height, (from.x - SHADOW_AT.x) * SOURCE - .5, (from.y - SHADOW_AT.y) * SOURCE - .5, 1);
      if (shade < .99 && dark(base[p] * shade, x, y)) paint(out, p, colors.ink);
    }
  }

  function stand(u: number, v: number) {
    const foot = boardToPhoto(u, v), home = boardToPhoto(KING_HOME.u, KING_HOME.v);
    const size = depth(u, v) * scale; // 사진 한 점이 그림에서 차지하는 크기
    const x0 = Math.round(left + foot.x * scale + (KING_AT.x - home.x) * size), y0 = Math.round(top + foot.y * scale + (KING_AT.y - home.y) * size);
    const w = Math.ceil(king.width / SOURCE * size), h = Math.ceil(king.height / SOURCE * size);
    // 줄일 때 점이 거칠어지지 않게 한 점 안을 네 번 읽어 고른다
    const read = (data: Float32Array, x: number, y: number) => {
      let sum = 0;
      for (const oy of [.25, .75]) for (const ox of [.25, .75]) {
        sum += sample(data, king.width, king.height, (x + ox) / size * SOURCE - .5, (y + oy) / size * SOURCE - .5, 0);
      }
      return sum / 4;
    };
    const body = new Uint8Array((w + 2) * (h + 2));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (read(king.alpha!, x, y) > .5) body[(y + 1) * (w + 2) + x + 1] = 1;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      const px = x0 + x, py = y0 + y, i = (y + 1) * (w + 2) + x + 1;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      if (body[i]) {
        // 점무늬는 킹에 붙어 다닌다. 화면에 붙여 두면 움직일 때 몸이 지글거린다
        const tone = clamp01((read(king.value, x, y) - .26) / .5) ** 1.15;
        paint(out, py * width + px, tone > threshold(x, y) ? colors.light : colors.ink);
        continue;
      }
      let rim = false;
      for (let oy = -1; oy <= 1 && !rim; oy++) for (let ox = -1; ox <= 1; ox++) {
        const nx = x + 1 + ox, ny = y + 1 + oy;
        if (nx >= 0 && ny >= 0 && nx < w + 2 && ny < h + 2 && body[ny * (w + 2) + nx]) { rim = true; break; }
      }
      if (rim) paint(out, py * width + px, colors.ink);
    }
  }

  return {
    render(u, v) {
      out.set(still);
      castShadow(u, v);
      stand(u, v);
      return out;
    },
  };
}
