import type { BrusselsMove, BrusselsState } from './brussels';
import { brusselsPath, checkBrusselsGeometry } from './brusselsGeometry';

type Point = [number, number];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const unit = (x: number, y: number): Point => {
  const len = Math.hypot(x, y) || 1;
  return [x / len, y / len];
};

function lineDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return distance(p, [a[0] + t * dx, a[1] + t * dy]);
}

/** 곡선을 촘촘한 꺾은선으로 바꿔 표시·충돌 검사·기보에 같은 좌표를 쓴다. */
function sample(a: Point, c1: Point, c2: Point, b: Point, tolerance: number, out: Point[], depth = 0) {
  if (depth >= 12 || Math.max(lineDistance(c1, a, b), lineDistance(c2, a, b)) <= tolerance) {
    out.push(b); return;
  }
  const p = midpoint(a, c1), q = midpoint(c1, c2), r = midpoint(c2, b);
  const u = midpoint(p, q), v = midpoint(q, r), m = midpoint(u, v);
  sample(a, p, u, m, tolerance, out, depth + 1);
  sample(m, v, r, b, tolerance, out, depth + 1);
}

/** 봇이 찾은 경로의 접선을 이어 부드럽게 만들되, 합법 수와 새 팔 길이를 유지한다. */
export function smoothBrusselsMove(s: BrusselsState, m: BrusselsMove): BrusselsMove {
  if (m.v !== 3) return m;
  const originalBar = checkBrusselsGeometry(s, m);
  if (!originalBar) return m;
  const path = brusselsPath(s, m), points: Point[] = [];
  // 팔 끝의 직진 구간은 그대로 두고 그 사이만 다듬는다.
  for (let i = 2; i < path.length - 2; i += 2) {
    const p: Point = [path[i], path[i + 1]];
    while (points.length > 1) {
      const a = points[points.length - 2], b = points[points.length - 1];
      const forward = (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1]);
      if (forward <= 0 || lineDistance(b, a, p) > 1e-8) break;
      points.pop();
    }
    points.push(p);
  }
  if (points.length < 2) return m;
  const tangents = points.map((p, i): Point => {
    if (i === 0) return [s.arms[m.a].dx, s.arms[m.a].dy];
    if (i === points.length - 1) return [-s.arms[m.b].dx, -s.arms[m.b].dy];
    const before = unit(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
    const after = unit(points[i + 1][0] - p[0], points[i + 1][1] - p[1]);
    return unit(before[0] + after[0], before[1] + after[1]);
  });
  const handles = points.map((p, i) => Math.min(
    i > 0 ? distance(p, points[i - 1]) : Infinity,
    i + 1 < points.length ? distance(p, points[i + 1]) : Infinity,
  ) / 3);
  for (const amount of [1, 0.5, 0.25, 0.125, 0.0625]) {
    const rounded: Point[] = [points[0]];
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1];
      const c1: Point = [a[0] + tangents[i][0] * handles[i] * amount, a[1] + tangents[i][1] * handles[i] * amount];
      const c2: Point = [b[0] - tangents[i + 1][0] * handles[i + 1] * amount, b[1] - tangents[i + 1][1] * handles[i + 1] * amount];
      const tolerance = Math.min(0.4, Math.min(handles[i], handles[i + 1]) / 8);
      sample(a, c1, c2, b, tolerance, rounded);
    }
    const candidate: BrusselsMove = { ...m, path: rounded.flat() };
    const bar = checkBrusselsGeometry(s, candidate);
    // 휘는 폭을 줄여도 그을 수 없거나 팔이 짧아지면 원래의 안전한 경로를 남긴다.
    if (bar && bar[4] >= originalBar[4] - 1e-9) return candidate;
  }
  return m;
}
