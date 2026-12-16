// 브뤼셀 새싹: 십자(+)의 빈 팔 끝 두 개를 서로 닿지 않는 선으로 잇고, 그 선 가운데에 새 십자를 그린다.
// 판은 좌표 평면(SIZE×SIZE)이고 선은 꺾은선으로 저장한다. 수는 플레이어가 직접 그린 선이라 늘 열거할 수는 없으므로,
// moves()는 라플라스가 둘 수 있는 대표 선만 격자 길찾기로 만들어 돌려주고, 사람이 그린 선은 isLegal로 검사한다.
import type { GameFamily, Player } from '../core/types';

export interface BrusselsParams { crosses: number }
/** 십자의 팔: (x, y)는 십자 중심, (dx, dy)는 단위 방향, len은 길이. 끝은 중심 + 방향 × 길이 */
export interface BrusselsArm { c: number; x: number; y: number; dx: number; dy: number; len: number; used: boolean }
export interface BrusselsState {
  p: BrusselsParams;
  turn: Player;
  /** 지금까지 둔 수 */
  n: number;
  /** 십자 중심 */
  crosses: [number, number][];
  arms: BrusselsArm[];
  /** 그은 선(양 끝 팔 끝까지 포함한 꺾은선, [x0, y0, x1, y1, …]) */
  curves: number[][];
}
/** 팔 a의 끝에서 팔 b의 끝까지. path는 두 끝 사이를 지나는 점들(정수 좌표, [x0, y0, x1, y1, …]) */
export interface BrusselsMove { a: number; b: number; path: number[] }

export const SIZE = 480;
/** 처음 십자의 팔 길이, 새 십자의 팔 길이 후보(긴 것부터) */
export const ARM = 22;
const NEW_ARMS = [14, 11, 8, 6, 4, 3, 2.5];
/**
 * 팔 끝에서 곧게 뻗어 나오는 길이. 빈 팔 끝 앞의 이만큼은 다른 선이 지나지 못하게 비워 둔다(막힌 팔 끝이 생기지 않게).
 * 좁은 곳에 생긴 짧은 팔은 비워 둘 자리도 짧다
 */
const reach = (a: BrusselsArm) => Math.min(7, Math.max(2, a.len * 0.45));
/** 판 가장자리에서 띄울 거리. 바깥 영역이 판 안에서 끊기지 않게 한다 */
export const MARGIN = 10;
/** 선과 다른 선·팔 사이의 최소 거리 */
const STRICT = { gap: 2, tipGap: 6, arms: NEW_ARMS };
/** 넉넉한 규칙으로 그을 수 없을 때 쓰는 빠듯한 규칙(좁은 곳에서도 선을 그을 수 있게) */
const RELAXED = { gap: 0.8, tipGap: 2, arms: [...NEW_ARMS, 2, 1.5] };
let rules = STRICT;
const withRules = <T>(r: typeof STRICT, f: () => T): T => { const prev = rules; rules = r; try { return f(); } finally { rules = prev; } };
/** 빈 팔(끝 앞 비워 둘 자리까지)과의 최소 거리(rules.tipGap)는 팔 끝 주변이 비좁아져 막히지 않게 넉넉히 둔다 */

type Seg = [number, number, number, number];

export const armTip = (a: BrusselsArm): [number, number] => [a.x + a.dx * a.len, a.y + a.dy * a.len];

function segDist2(p: Seg, q: Seg): number {
  if (segsCross(p, q)) return 0;
  return Math.min(ptSeg2(p[0], p[1], q), ptSeg2(p[2], p[3], q), ptSeg2(q[0], q[1], p), ptSeg2(q[2], q[3], p));
}
function ptSeg2(x: number, y: number, s: Seg): number {
  const vx = s[2] - s[0], vy = s[3] - s[1];
  const l2 = vx * vx + vy * vy;
  let t = l2 ? ((x - s[0]) * vx + (y - s[1]) * vy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const ex = s[0] + vx * t - x, ey = s[1] + vy * t - y;
  return ex * ex + ey * ey;
}
function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  return Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
}
function segsCross(p: Seg, q: Seg): boolean {
  const o1 = orient(p[0], p[1], p[2], p[3], q[0], q[1]), o2 = orient(p[0], p[1], p[2], p[3], q[2], q[3]);
  const o3 = orient(q[0], q[1], q[2], q[3], p[0], p[1]), o4 = orient(q[0], q[1], q[2], q[3], p[2], p[3]);
  if (o1 !== o2 && o3 !== o4) return true;
  // 한 직선 위에 겹치는 경우는 거리 0으로 잡히므로 여기서는 일반 교차만 본다
  return false;
}

/** 팔 선분. 빈 팔은 끝 앞의 비워 둘 자리(LEAD)까지 늘려 잡는다 */
const armSeg = (a: BrusselsArm, extend = !a.used): Seg => {
  const l = a.len + (extend ? reach(a) : 0);
  return [a.x, a.y, a.x + a.dx * l, a.y + a.dy * l];
};

/** 국면의 장애물: 모든 팔과 모든 선. 이번에 이을 팔(own)은 늘리지 않는다. 팔은 번호를 붙여 둔다 */
type Obstacle = { seg: Seg; arm: number; gap: number };
function obstacles(s: BrusselsState, own: number[] = []): Obstacle[] {
  const out: Obstacle[] = s.arms.map((a, i) => {
    const tip = !a.used && !own.includes(i);
    return { seg: armSeg(a, tip), arm: i, gap: tip ? rules.tipGap : rules.gap };
  });
  for (const c of s.curves) for (let i = 0; i + 3 < c.length; i += 2) out.push({ seg: [c[i], c[i + 1], c[i + 2], c[i + 3]], arm: -1, gap: rules.gap });
  return out;
}

/** 팔 끝 → 곧게 뻗은 점 → 지나는 점들 → 곧게 뻗은 점 → 팔 끝 */
export function fullPath(s: BrusselsState, m: BrusselsMove): number[] {
  const A = s.arms[m.a], B = s.arms[m.b];
  const [ax, ay] = armTip(A), [bx, by] = armTip(B);
  const ra = reach(A), rb = reach(B);
  return [ax, ay, ax + A.dx * ra, ay + A.dy * ra, ...m.path, bx + B.dx * rb, by + B.dy * rb, bx, by];
}

const inside = (x: number, y: number) => x >= MARGIN && y >= MARGIN && x <= SIZE - MARGIN && y <= SIZE - MARGIN;

/** 새 십자 자리: [x, y, nx, ny, len]. 선 가운데에서 가까운 곳부터 팔 두 개가 들어갈 자리를 찾는다. 없으면 null */
/** final: 마지막 수라면 새 팔 끝으로 더 이을 일이 없으므로 팔 주변 여유를 따지지 않는다 */
function placeBar(path: number[], obs: Obstacle[], final = false): number[] | null {
  const segs: Seg[] = [];
  for (let i = 0; i + 3 < path.length; i += 2) segs.push([path[i], path[i + 1], path[i + 2], path[i + 3]]);
  const lens = segs.map((q) => Math.hypot(q[2] - q[0], q[3] - q[1]));
  const total = lens.reduce((x, y) => x + y, 0);
  const fracs = [0.5];
  for (let k = 1; k <= 10; k++) fracs.push(0.5 - k * 0.04, 0.5 + k * 0.04);
  const tipGap = final ? rules.gap : rules.tipGap;
  // 자리마다 들어가는 가장 긴 팔을 찾고, 팔이 길고 둘레가 넓은 자리를 고른다(좁은 틈에 십자가 박히지 않게)
  let best: number[] | null = null, bestScore = -Infinity;
  for (const f of fracs) {
    let t = total * f, k = 0;
    while (k < segs.length - 1 && t > lens[k]) { t -= lens[k]; k++; }
    // 꺾이는 점 바로 옆은 피한다
    if (lens[k] < 8 || t < 4 || t > lens[k] - 4) continue;
    const q = segs[k];
    const ux = (q[2] - q[0]) / lens[k], uy = (q[3] - q[1]) / lens[k];
    const x = q[0] + ux * t, y = q[1] + uy * t;
    const nx = -uy, ny = ux;
    for (const len of final ? [...rules.arms, 1.5] : rules.arms) {
      const l = final ? len : len + reach({ len } as BrusselsArm);
      const arms: Seg[] = [[x, y, x + nx * l, y + ny * l], [x, y, x - nx * l, y - ny * l]];
      let room = Infinity;
      for (const a of arms) {
        if (!inside(a[2], a[3])) { room = -1; break; }
        for (const o of obs) room = Math.min(room, segDist2(a, o.seg));
        segs.forEach((p, j) => { if (j !== k) room = Math.min(room, segDist2(a, p)); });
      }
      if (room < tipGap * tipGap) continue;
      const score = Math.min(len, 14) * 2 + Math.min(Math.sqrt(room), 30) - Math.abs(f - 0.5) * 4;
      if (score > bestScore) { bestScore = score; best = [x, y, nx, ny, len]; }
      break;
    }
  }
  return best;
}

/** 이 수가 규칙에 맞으면 새 십자 자리를, 아니면 null을 돌려준다 */
export function brusselsCheck(s: BrusselsState, m: BrusselsMove): number[] | null {
  return withRules(STRICT, () => check(s, m)) ?? withRules(RELAXED, () => check(s, m));
}

function check(s: BrusselsState, m: BrusselsMove): number[] | null {
  if (!m || !Number.isInteger(m.a) || !Number.isInteger(m.b) || m.a === m.b || !Array.isArray(m.path)) return null;
  if (m.path.length % 2 || m.path.some((v) => !Number.isFinite(v))) return null;
  const A = s.arms[m.a], B = s.arms[m.b];
  if (!A || !B || A.used || B.used) return null;
  const path = fullPath(s, m);
  for (let i = 0; i < path.length; i += 2) if (!inside(path[i], path[i + 1])) return null;
  const segs: Seg[] = [];
  for (let i = 0; i + 3 < path.length; i += 2) {
    const q: Seg = [path[i], path[i + 1], path[i + 2], path[i + 3]];
    if (q[0] === q[2] && q[1] === q[3]) return null;
    segs.push(q);
  }
  // 자기 자신과 엇갈리거나 닿지 않기. 선을 따라 가까운 곳(꺾이는 점 언저리)은 원래 가까우므로 뺀다
  const at = [0];
  for (const q of segs) at.push(at[at.length - 1] + Math.hypot(q[2] - q[0], q[3] - q[1]));
  for (let i = 0; i < segs.length; i++)
    for (let j = i + 2; j < segs.length; j++) {
      const d2 = segDist2(segs[i], segs[j]);
      if (d2 < 1e-6 || (d2 < rules.gap * rules.gap && at[j] - at[i + 1] > rules.gap * 3)) return null;
    }
  // 다른 선·팔과 닿지 않기. 처음·마지막 선분은 자기 팔 끝에 붙으므로 그 팔과는 검사하지 않는다
  const obs = obstacles(s, [m.a, m.b]);
  const last = segs.length - 1;
  for (let i = 0; i < segs.length; i++) {
    for (const o of obs) {
      if ((i === 0 && o.arm === m.a) || (i === last && o.arm === m.b)) continue;
      if (segDist2(segs[i], o.seg) < o.gap * o.gap) return null;
    }
  }
  return placeBar(path, obs, s.n === 5 * s.p.crosses - 3);
}

const ARROWS = ['→', '↓', '←', '↑'];
export const armArrow = (a: BrusselsArm) => ARROWS[((Math.round(Math.atan2(a.dy, a.dx) / (Math.PI / 2)) % 4) + 4) % 4];
export const armName = (s: BrusselsState, i: number) => `${s.arms[i].c + 1}${armArrow(s.arms[i])}`;

/** 처음 십자들은 판 가운데 가로줄에 고르게 놓는다 */
function startCrosses(n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => [Math.round(SIZE * (i + 1) / (n + 1)), SIZE / 2] as [number, number]);
}

// ---------- 라플라스용 선 만들기: 격자 위 길찾기 ----------

const movesCache = new WeakMap<BrusselsState, BrusselsMove[]>();

/**
 * 단순한 선부터: 곧장 잇기, 한 번 꺾기, 두 팔 끝에서 곧게 나갔다가 잇기.
 * 짝마다 처음 맞는 선 하나만 쓴다
 */
function simpleMoves(s: BrusselsState, deep = false): BrusselsMove[] {
  const free = s.arms.map((a, i) => ({ a, i })).filter(({ a }) => !a.used).map(({ a, i }) => {
    const [tx, ty] = armTip(a);
    const d = reach(a);
    return { i, a, px: tx + a.dx * d, py: ty + a.dy * d };
  });
  const out: BrusselsMove[] = [];
  const rnd = (v: number) => Math.round(v);
  for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++) {
    const A = free[x], B = free[y];
    const mx = (A.px + B.px) / 2, my = (A.py + B.py) / 2;
    const span = Math.hypot(A.px - B.px, A.py - B.py);
    const cands: number[][] = [[]];
    for (const L of [10, 20, 35]) cands.push([rnd(A.px + A.a.dx * L), rnd(A.py + A.a.dy * L), rnd(B.px + B.a.dx * L), rnd(B.py + B.a.dy * L)]);
    for (const R of [span * 0.3 + 10, span * 0.6 + 20, span + 35])
      for (let k = 0; k < 16; k++) {
        const t = (k * Math.PI) / 8;
        cands.push([rnd(mx + Math.cos(t) * R), rnd(my + Math.sin(t) * R)]);
      }
    let found = false;
    for (const path of cands) {
      const m = { a: A.i, b: B.i, path };
      if (brusselsCheck(s, m)) { out.push(m); found = true; break; }
    }
    if (found || !deep) continue;
    // 그래도 없으면 꺾는 점 한두 개를 판 위에 흩뿌려 찾는다(정해진 씨앗이라 같은 국면이면 같은 결과)
    let seed = 1 + s.n * 7919 + x * 131 + y;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 4000; t++) {
      const k = 1 + Math.floor(rand() * 2);
      const path: number[] = [];
      // 반은 두 팔 끝 언저리에서, 반은 판 전체에서 고른다
      for (let j = 0; j < k; j++) {
        if (t % 2) path.push(rnd(MARGIN + rand() * (SIZE - 2 * MARGIN)), rnd(MARGIN + rand() * (SIZE - 2 * MARGIN)));
        else {
          const R = 6 + rand() * (span + 60), th = rand() * Math.PI * 2;
          path.push(rnd(mx + Math.cos(th) * R), rnd(my + Math.sin(th) * R));
        }
      }
      const m = { a: A.i, b: B.i, path };
      if (brusselsCheck(s, m)) { out.push(m); break; }
    }
  }
  return out;
}

function botMoves(s: BrusselsState): BrusselsMove[] {
  // 넉넉한 간격부터 시도하고, 자리가 좁으면 격자를 잘게·간격을 좁혀 다시 찾는다
  for (const [cell, clear] of [[6, 14], [4, 8], [2, 4], [1, 2.5], [0.5, 2.05]] as const) {
    const out = gridMoves(s, cell, clear);
    if (out.length) return out;
  }
  const simple = simpleMoves(s);
  if (simple.length) return simple;
  // 넉넉한 규칙으로는 자리가 없으면 빠듯한 규칙으로 더 잘게 찾는다
  return withRules(RELAXED, () => {
    for (const [cell, clear] of [[1, 1.2], [0.5, 0.9]] as const) {
      const out = gridMoves(s, cell, clear);
      if (out.length) return out;
    }
    return simpleMoves(s, true);
  });
}

function gridMoves(s: BrusselsState, g: number, clear: number): BrusselsMove[] {
  const W = Math.floor(SIZE / g) + 1;
  const N = W * W;
  const cx = (i: number) => i * g;
  // 칸마다 몇 개의 장애물 띠에 덮였는지. 빈 팔이 덮은 칸은 따로 기억해 두었다가 그 팔에서 출발할 때 걷어 낸다
  const cover = new Uint8Array(N);
  const edge = MARGIN + clear * 0.5;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++)
    if (cx(x) < edge || cx(y) < edge || cx(x) > SIZE - edge || cx(y) > SIZE - edge) cover[y * W + x] = 1;
  const obs = obstacles(s);
  const r = clear + g * 0.75;
  const armCells = new Map<number, number[]>();
  for (const { seg, arm, gap } of obs) {
    const mine: number[] | null = arm >= 0 && !s.arms[arm].used ? [] : null;
    const r = clear + g * 0.75 + (gap - rules.gap);
    const x0 = Math.max(0, Math.floor((Math.min(seg[0], seg[2]) - r) / g)), x1 = Math.min(W - 1, Math.ceil((Math.max(seg[0], seg[2]) + r) / g));
    const y0 = Math.max(0, Math.floor((Math.min(seg[1], seg[3]) - r) / g)), y1 = Math.min(W - 1, Math.ceil((Math.max(seg[1], seg[3]) + r) / g));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      if (ptSeg2(cx(x), cx(y), seg) < r * r) {
        const c = y * W + x;
        if (cover[c] < 255) cover[c]++;
        // 출발할 때 걷어 낼 칸: 팔 자체에서 최소 거리보다 멀리 떨어진 칸만(길이 자기 팔에 붙어 가지 않게)
        if (mine && ptSeg2(cx(x), cx(y), armSeg(s.arms[arm], false)) >= (rules.gap + 0.2) ** 2) mine.push(c);
      }
    if (mine) armCells.set(arm, mine);
  }
  // 장애물에서 먼 칸일수록 싸게: 길이 통로 가운데로 지나가서 새 십자 자리가 넉넉하고 다음 길도 막지 않는다
  const dist = new Float32Array(N).fill(Infinity);
  const dq: number[] = [];
  for (let c = 0; c < N; c++) if (cover[c]) { dist[c] = 0; dq.push(c); }
  for (let q = 0; q < dq.length; q++) {
    const c = dq[q], x = c % W, y = (c - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
      const nc = ny * W + nx;
      if (dist[nc] > dist[c] + 1) { dist[nc] = dist[c] + 1; dq.push(nc); }
    }
  }
  const stepCost = new Float32Array(N);
  for (let c = 0; c < N; c++) stepCost[c] = g * (1 + 40 / (Math.max(dist[c], 1) * g + 2));

  // 빈 팔마다 곧게 뻗은 점(비워 둔 자리 끝)
  const free = s.arms.map((a, i) => ({ a, i })).filter(({ a }) => !a.used).map(({ a, i }) => {
    const [tx, ty] = armTip(a);
    const d = reach(a);
    const px = tx + a.dx * d, py = ty + a.dy * d;
    return { i, px, py, cell: Math.round(py / g) * W + Math.round(px / g) };
  });
  /** 중심 쪽을 좋아하는 최단 길(다익스트라). 덮인 칸은 지나지 않는다 */
  const search = (from: number, prev: Int32Array, best: Float64Array) => {
    prev.fill(-1);
    best.fill(Infinity);
    best[from] = 0;
    prev[from] = from;
    const heap = new Heap();
    heap.push(from, 0);
    while (heap.size) {
      const [c, d0] = heap.pop();
      if (d0 > best[c]) continue;
      const x = c % W, y = (c - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
        const nc = ny * W + nx;
        // 대각선은 양옆 칸이 모두 비어 있을 때만(장애물 모서리를 스치지 않게)
        if (cover[nc] || (dx && dy && (cover[y * W + nx] || cover[ny * W + x]))) continue;
        const nd = d0 + stepCost[nc] * (dx && dy ? Math.SQRT2 : 1);
        if (nd < best[nc]) { best[nc] = nd; prev[nc] = c; heap.push(nc, nd); }
      }
    }
  };
  /** prev를 따라 from까지 거슬러 올라간 칸들(도착 → 출발 순) */
  const trace = (prev: Int32Array, to: number, from: number) => {
    const cells: number[] = [];
    for (let c = to; ; c = prev[c]) { cells.push(c); if (c === from) break; }
    return cells;
  };
  /** cells 칸들을 r 띠로 덮는다(되돌릴 수 있게 덮은 칸을 돌려준다) */
  const coverAround = (pts: [number, number][], band: number) => {
    const touched: number[] = [];
    const R = Math.ceil(band / g) + 1;
    for (const [px, py] of pts) {
      const x = Math.round(px / g), y = Math.round(py / g);
      for (let yy = Math.max(0, y - R); yy <= Math.min(W - 1, y + R); yy++)
        for (let xx = Math.max(0, x - R); xx <= Math.min(W - 1, x + R); xx++) {
          const k = yy * W + xx;
          if (Math.hypot(cx(xx) - px, cx(yy) - py) <= band && cover[k] < 255) { cover[k]++; touched.push(k); }
        }
    }
    return touched;
  };
  const along = (x0: number, y0: number, x1: number, y1: number): [number, number][] => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / g));
    return Array.from({ length: n + 1 }, (_, k) => [x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n] as [number, number]);
  };
  /** 도착 팔 띠 바로 바깥에서 가장 싸게 닿은 칸 */
  const arrival = (best: Float64Array, dst: End) => {
    let end = -1;
    const gx = Math.round(dst.px / g), gy = Math.round(dst.py / g), R2 = Math.ceil(near / g);
    for (let y = Math.max(0, gy - R2); y <= Math.min(W - 1, gy + R2); y++)
      for (let x = Math.max(0, gx - R2); x <= Math.min(W - 1, gx + R2); x++) {
        const c = y * W + x;
        if (best[c] < Infinity && Math.hypot(cx(x) - dst.px, cx(y) - dst.py) <= near && (end < 0 || best[c] < best[end])) {
          const q: Seg = [dst.px, dst.py, cx(x), cx(y)];
          if (obs.every((o) => o.arm === dst.i || segDist2(q, o.seg) >= o.gap * o.gap)) end = c;
        }
      }
    return end;
  };
  type End = { i: number; px: number; py: number; cell: number };
  const toPath = (cells: number[], src: End, dst: End) => {
    const path: number[] = [];
    const far = (x: number, y: number, p: End) => Math.hypot(x - p.px, y - p.py) >= 1;
    for (const c of cells) {
      const x = cx(c % W), y = cx(Math.floor(c / W));
      if (far(x, y, src) && far(x, y, dst)) path.push(x, y);
    }
    return path;
  };
  /**
   * 곧장 가는 길에 새 십자 자리가 없을 때: 이 영역에서 넓은 곳 Q를 먼저 정하고,
   * Q를 곧게 지나는 짧은 토막(A–B)과 그 양옆 십자 자리를 비워 둔 채 출발점→A, B→도착점 길을 찾는다.
   * 출발점→A 길은 넉넉한 띠로 막아 B→도착점 길과 떨어지게 한다. prev·best에는 출발점에서 찾은 결과가 있다.
   */
  const viaRoom = (src: End, dst: End): BrusselsMove | null => {
    const cand: number[] = [];
    for (let c = 0; c < N; c++) if (best[c] < Infinity && dist[c] * g >= 4) cand.push(c);
    cand.sort((p, q) => dist[q] - dist[p]);
    const picks: number[] = [];
    for (const c of cand) {
      if (picks.length >= 3) break;
      if (picks.every((p) => Math.hypot((p % W) - (c % W), Math.floor(p / W) - Math.floor(c / W)) * g > 30)) picks.push(c);
    }
    for (const q of picks) {
      const qx = cx(q % W), qy = cx(Math.floor(q / W));
      const room = dist[q] * g + r;
      const rho = Math.min(10, Math.max(g * 2, room * 0.5));
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 4;
        const ux = Math.cos(ang), uy = Math.sin(ang);
        const ax = qx - ux * rho, ay = qy - uy * rho, bx = qx + ux * rho, by = qy + uy * rho;
        const arm = Math.max(2, Math.min(14, room - r - 2));
        // 가운데 토막과 십자 자리를 비워 둔다
        const hold = coverAround([...along(ax, ay, bx, by), ...along(qx - uy * arm, qy + ux * arm, qx + uy * arm, qy - ux * arm)], r);
        // 길은 띠 바깥의 A'·B'에서 이어 붙인다
        const out2 = r + g * 2;
        const aCell = Math.round((ay - uy * out2) / g) * W + Math.round((ax - ux * out2) / g);
        const bCell = Math.round((by + uy * out2) / g) * W + Math.round((bx + ux * out2) / g);
        if (aCell < 0 || bCell < 0 || aCell >= N || bCell >= N) { for (const t of hold) cover[t]--; continue; }
        // 끝점 A·B는 띠에서 꺼내 둔다
        const freeA = cover[aCell], freeB = cover[bCell];
        cover[aCell] = 0; cover[bCell] = 0;
        search(src.cell, prev2, best2);
        let leg1: number[] | null = best2[aCell] < Infinity ? trace(prev2, aCell, src.cell).reverse() : null;
        let m: BrusselsMove | null = null;
        if (leg1) {
          const block = coverAround(leg1.map((c) => [cx(c % W), cx(Math.floor(c / W))] as [number, number]), r + g);
          const saveB = cover[bCell];
          cover[bCell] = 0;
          search(bCell, prev2, best2);
          cover[bCell] = saveB;
          for (const t of block) cover[t]--;
          const end = arrival(best2, dst);
          if (end >= 0) {
            const leg2 = trace(prev2, end, bCell).reverse();
            m = straighten(s, src.i, dst.i, toPath([...leg1, ...leg2], src, dst), obs, clear * 0.6);
          }
        }
        cover[aCell] = freeA; cover[bCell] = freeB;
        for (const t of hold) cover[t]--;
        leg1 = null;
        if (m) return m;
      }
    }
    return null;
  };

  const out: BrusselsMove[] = [];
  const prev = new Int32Array(N);
  const best = new Float64Array(N);
  const prev2 = new Int32Array(N);
  const best2 = new Float64Array(N);
  const near = r + rules.tipGap + 14;
  /** 출발: 팔 끝의 곧게 뻗은 점에서 곧게 닿을 수 있는 가장 가까운 빈 칸 */
  const departure = (src: End) => {
    const gx = Math.round(src.px / g), gy = Math.round(src.py / g), R2 = Math.ceil(near / g);
    const cands: [number, number][] = [];
    for (let y = Math.max(0, gy - R2); y <= Math.min(W - 1, gy + R2); y++)
      for (let x = Math.max(0, gx - R2); x <= Math.min(W - 1, gx + R2); x++) {
        const c = y * W + x, d = Math.hypot(cx(x) - src.px, cx(y) - src.py);
        if (!cover[c] && d <= near) cands.push([c, d]);
      }
    cands.sort((p, q) => p[1] - q[1]);
    for (const [c] of cands) {
      const q: Seg = [src.px, src.py, cx(c % W), cx(Math.floor(c / W))];
      if (obs.every((o) => o.arm === src.i || segDist2(q, o.seg) >= o.gap * o.gap)) return c;
    }
    return -1;
  };
  const failed: [number, number][] = [];
  const withSource = (si: number, f: (src: End, start: number) => void) => {
    const src = free[si];
    const own = armCells.get(src.i) ?? [];
    for (const c of own) cover[c]--;
    const start = departure(src);
    if (start >= 0) f({ ...src, cell: start }, start);
    for (const c of own) cover[c]++;
  };
  for (let si = 0; si < free.length; si++) {
    withSource(si, (src, start) => {
      search(start, prev, best);
      for (let ti = si + 1; ti < free.length; ti++) {
        const dst = free[ti];
        const end = arrival(best, dst);
        if (end < 0) continue;
        const m = straighten(s, src.i, dst.i, toPath(trace(prev, end, start).reverse(), src, dst), obs, clear * 0.6);
        if (m) out.push(m); else failed.push([si, ti]);
      }
    });
  }
  // 둘 수가 하나도 없으면: 도착 팔 주변도 걷어 내고 짝마다 다시 찾는다(도착 팔 끝이 좁은 틈 안에 있을 때)
  if (!out.length) {
    for (let si = 0; si < free.length && !out.length; si++) for (let ti = si + 1; ti < free.length && !out.length; ti++) {
      const dst = free[ti];
      const dOwn = armCells.get(dst.i) ?? [];
      for (const c of dOwn) cover[c]--;
      const goal = departure(dst);
      if (goal >= 0) withSource(si, (src, start) => {
        search(start, prev, best);
        if (best[goal] === Infinity) return;
        const m = straighten(s, src.i, dst.i, toPath(trace(prev, goal, start).reverse(), src, dst), obs, clear * 0.6);
        if (m) out.push(m); else failed.push([si, ti]);
      });
      for (const c of dOwn) cover[c]++;
    }
  }
  // 그래도 없을 때만 넓은 곳을 들르는 길을 찾는다(느리다)
  for (const [si, ti] of out.length ? [] : failed) {
    let m: BrusselsMove | null = null;
    withSource(si, (src, start) => { search(start, prev, best); m = viaRoom(src, free[ti]); });
    if (m) { out.push(m); break; }
  }
  return out;
}

/** 칸 번호 최소 힙 */
class Heap {
  private items: number[] = [];
  private keys: number[] = [];
  get size() { return this.items.length; }
  push(item: number, key: number) {
    const it = this.items, ks = this.keys;
    let i = it.length;
    it.push(item); ks.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (ks[p] <= key) break;
      it[i] = it[p]; ks[i] = ks[p]; i = p;
    }
    it[i] = item; ks[i] = key;
  }
  pop(): [number, number] {
    const it = this.items, ks = this.keys;
    const top: [number, number] = [it[0], ks[0]];
    const item = it.pop()!, key = ks.pop()!;
    if (it.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= it.length) break;
        if (c + 1 < it.length && ks[c + 1] < ks[c]) c++;
        if (ks[c] >= key) break;
        it[i] = it[c]; ks[i] = ks[c]; i = c;
      }
      it[i] = item; ks[i] = key;
    }
    return top;
  }
}

/** 격자 길을 당겨 곧게 편다. 결과가 규칙에 맞지 않으면 편 길 대신 원래 길을 쓴다 */
function straighten(s: BrusselsState, a: number, b: number, pts: number[], obs: Obstacle[], clear: number): BrusselsMove | null {
  const n = pts.length / 2;
  if (n < 2) return brusselsCheck(s, { a, b, path: pts }) ? { a, b, path: pts } : null;
  const ok = (i: number, j: number) => {
    const q: Seg = [pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]];
    return obs.every((o) => segDist2(q, o.seg) >= Math.max(clear, o.gap, 10) ** 2);
  };
  const keep = [0];
  for (let i = 0; i < n - 1;) {
    let j = n - 1;
    while (j > i + 1 && !ok(i, j)) j--;
    keep.push(j);
    i = j;
  }
  const dedupe = (xs: number[]) => {
    const r: number[] = [];
    for (let i = 0; i < xs.length; i += 2)
      if (!r.length || r[r.length - 2] !== xs[i] || r[r.length - 1] !== xs[i + 1]) r.push(xs[i], xs[i + 1]);
    return r;
  };
  for (const path of [dedupe(keep.flatMap((k) => [pts[k * 2], pts[k * 2 + 1]])), dedupe(pts)]) {
    const m = { a, b, path };
    if (brusselsCheck(s, m)) return m;
  }
  return null;
}

/** 이 수로 생길 새 십자의 두 빈 팔(끝 앞 자리까지)이 다른 것과 얼마나 떨어지는지 */
function barRoom(s: BrusselsState, m: BrusselsMove): number {
  const next = brussels.play(s, m);
  const own = [next.arms.length - 2, next.arms.length - 1];
  const obs = obstacles(next).filter((o) => !own.includes(o.arm));
  const path = next.curves[next.curves.length - 1];
  let best = Infinity;
  for (const i of own) {
    const seg = armSeg(next.arms[i], true);
    for (const o of obs) best = Math.min(best, Math.sqrt(segDist2(seg, o.seg)));
    for (let k = 0; k + 3 < path.length; k += 2) {
      const q: Seg = [path[k], path[k + 1], path[k + 2], path[k + 3]];
      // 십자가 걸친 선분은 빼고(자기 중심을 지나므로)
      if (ptSeg2(next.arms[i].x, next.arms[i].y, q) < 0.01) continue;
      best = Math.min(best, Math.sqrt(segDist2(seg, q)));
    }
  }
  return best;
}

export const brussels: GameFamily<BrusselsState, BrusselsMove, BrusselsParams> & {
  isLegal(s: BrusselsState, m: BrusselsMove): boolean;
} = {
  id: 'brussels',
  init(p) {
    if (!Number.isInteger(p.crosses) || p.crosses < 1) throw new Error('십자 수는 양의 정수여야 합니다');
    const crosses = startCrosses(p.crosses);
    const arms: BrusselsArm[] = [];
    crosses.forEach(([x, y], c) => {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) arms.push({ c, x, y, dx, dy, len: ARM, used: false });
    });
    return { p, turn: 0, n: 0, crosses, arms, curves: [] };
  },
  key: (s) => `${s.turn}:${JSON.stringify(s.curves)}`,
  toMove: (s) => s.turn,
  moves(s) {
    if (this.outcome(s)) return [];
    let m = movesCache.get(s);
    if (!m) {
      m = botMoves(s);
      // 라플라스는 새 십자 둘레가 넉넉한 선을 고른다(판이 너무 빨리 비좁아지지 않게)
      const room = new Map(m.map((x) => [x, barRoom(s, x)]));
      for (const need of [24, 16, 10]) {
        const roomy = m.filter((x) => room.get(x)! >= need);
        if (roomy.length) { m = roomy; break; }
      }
      movesCache.set(s, m);
    }
    return m;
  },
  isLegal: (s, m) => !brussels.outcome(s) && !!brusselsCheck(s, m),
  play(s, m) {
    const bar = brusselsCheck(s, m);
    if (!bar) throw new Error('그을 수 없는 선입니다');
    const [x, y, nx, ny, len] = bar;
    const c = s.crosses.length;
    const arms = s.arms.map((a, i) => (i === m.a || i === m.b ? { ...a, used: true } : a));
    arms.push({ c, x, y, dx: nx, dy: ny, len, used: false }, { c, x, y, dx: -nx, dy: -ny, len, used: false });
    return {
      p: s.p, turn: (1 - s.turn) as Player, n: s.n + 1,
      crosses: [...s.crosses, [x, y]], arms, curves: [...s.curves, fullPath(s, m)],
    };
  },
  // 판이 어떻게 그려지든 끝나는 수는 십자 수로 정해진다(5n − 2수). 더 그을 수 없는 쪽이 진다
  outcome: (s) => (s.n >= 5 * s.p.crosses - 2 ? { winner: (1 - s.turn) as Player } : null),
  effect: (before) => ({ action: 'draw', by: before.turn }),
  label: (s, m) => `${armName(s, m.a)}-${armName(s, m.b)}`,
};
