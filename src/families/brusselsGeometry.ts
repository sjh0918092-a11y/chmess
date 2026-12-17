// 격자 해상도와 최소 간격에 의존하지 않는 브뤼셀 새싹의 기하.
// 기존 기보는 이전 배치로 복원하고, v: 3부터 팔 방향의 실제 여유로 길이를 정한다.
import { ARM, armTip, MARGIN, SIZE, type BrusselsArm, type BrusselsMove, type BrusselsState } from './brussels';

type Point = [number, number];
type Segment = [Point, Point];
// 판 좌표의 부동소수점 오차만 허용한다. 화면의 선 두께는 게임 규칙이 아니다.
const EPS = 1e-9;
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const inside = ([x, y]: Point) => x > MARGIN && y > MARGIN && x < SIZE - MARGIN && y < SIZE - MARGIN;
function pointDistance(p: Point, [a, b]: Segment): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return distance(p, [a[0] + dx * t, a[1] + dy * t]);
}
function segmentsTouch([a, b]: Segment, [c, d]: Segment): boolean {
  // 곡선은 선분 수가 많으므로, 닿을 수 없는 사각 범위는 거리 계산 전에 뺀다.
  if (Math.max(a[0], b[0]) + EPS < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) + EPS < Math.min(a[0], b[0])
    || Math.max(a[1], b[1]) + EPS < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) + EPS < Math.min(a[1], b[1])) return false;
  if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return true;
  return pointDistance(a, [c, d]) <= EPS || pointDistance(b, [c, d]) <= EPS
    || pointDistance(c, [a, b]) <= EPS || pointDistance(d, [a, b]) <= EPS;
}
function segments(path: number[]): Segment[] {
  const out: Segment[] = [];
  for (let i = 0; i + 3 < path.length; i += 2) out.push([[path[i], path[i + 1]], [path[i + 2], path[i + 3]]]);
  return out;
}
function obstacles(s: BrusselsState): Segment[] {
  return [...s.arms.map((a): Segment => [[a.x, a.y], armTip(a)]), ...s.curves.flatMap(segments)];
}

/** 팔 끝의 직진 거리도 주위의 실제 여유에 맞춘다. */
export function brusselsLead(s: BrusselsState, index: number): number {
  const a = s.arms[index], p = armTip(a);
  let room = Math.min(p[0] - MARGIN, p[1] - MARGIN, SIZE - MARGIN - p[0], SIZE - MARGIN - p[1]);
  obstacles(s).forEach((o, i) => { if (i !== index) room = Math.min(room, pointDistance(p, o)); });
  return Math.min(7, a.len * 0.45, room * 0.25);
}
const ahead = (a: BrusselsArm, lead: number): Point => {
  const p = armTip(a);
  return [p[0] + a.dx * lead, p[1] + a.dy * lead];
};

export function brusselsPath(s: BrusselsState, m: BrusselsMove): number[] {
  const pts: Point[] = [armTip(s.arms[m.a]), ahead(s.arms[m.a], brusselsLead(s, m.a))];
  for (let i = 0; i < m.path.length; i += 2) pts.push([m.path[i], m.path[i + 1]]);
  pts.push(ahead(s.arms[m.b], brusselsLead(s, m.b)), armTip(s.arms[m.b]));
  const clean: Point[] = [];
  for (const p of pts) {
    if (clean.length && distance(clean[clean.length - 1], p) <= EPS) continue;
    clean.push(p);
  }
  return clean.flat();
}

/** 닿거나 교차하는 선을 금지한다. 새 십자는 빈 원판 안에 들어가도록 줄인다. */
export function checkBrusselsGeometry(s: BrusselsState, m: BrusselsMove): number[] | null {
  if (!m || !Number.isInteger(m.a) || !Number.isInteger(m.b) || m.a === m.b || !Array.isArray(m.path)
    || m.path.length % 2 || m.path.some((v) => !Number.isFinite(v))) return null;
  const A = s.arms[m.a], B = s.arms[m.b];
  if (!A || !B || A.used || B.used) return null;
  const path = brusselsPath(s, m), lines = segments(path), obs = obstacles(s);
  if (lines.some(([a, b]) => !inside(a) || !inside(b))) return null;
  for (let i = 0; i < lines.length; i++) {
    const [a, b] = lines[i];
    if (distance(a, b) <= EPS) return null;
    // 이웃한 선분이 되짚어 가며 겹치는 것도 교차로 본다.
    if (i > 0) {
      const prev = lines[i - 1][0];
      if (pointDistance(b, [prev, a]) <= EPS || pointDistance(prev, [a, b]) <= EPS) return null;
    }
    for (let j = i + 2; j < lines.length; j++) if (segmentsTouch(lines[i], lines[j])) return null;
    for (let j = 0; j < obs.length; j++) {
      if ((i === 0 && j === m.a) || (i === lines.length - 1 && j === m.b)) continue;
      if (segmentsTouch(lines[i], obs[j])) return null;
    }
  }
  if (m.v === 3) return placeLongArms(lines, obs);
  // v: 2 기보의 십자 위치·팔 길이는 바꾸지 않는다.
  let best: number[] | null = null, bestScore = -Infinity;
  const total = lines.reduce((n, [a, b]) => n + distance(a, b), 0);
  let walked = 0;
  lines.forEach(([a, b], k) => {
    const len = distance(a, b);
    // 각 선분을 검사하므로 짧은 선분이 이어진 손그림에도 십자를 놓을 수 있다.
    for (const t of [0.5, 0.25, 0.75]) {
      const p: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      let room = Math.min(len * Math.min(t, 1 - t), p[0] - MARGIN, p[1] - MARGIN, SIZE - MARGIN - p[0], SIZE - MARGIN - p[1]);
      for (const o of obs) room = Math.min(room, pointDistance(p, o));
      lines.forEach((o, j) => { if (j !== k) room = Math.min(room, pointDistance(p, o)); });
      const arm = Math.min(14, room * 0.3);
      if (arm <= EPS * 32) continue;
      const score = arm * 2 - Math.abs((walked + len * t) / total - 0.5);
      if (score > bestScore) {
        bestScore = score;
        best = [p[0], p[1], -(b[1] - a[1]) / len, (b[0] - a[0]) / len, arm];
      }
    }
    walked += len;
  });
  return best;
}

/** p에서 양쪽 법선 방향으로 뻗을 때 이 선분과 처음 만나는 거리. */
function normalClearance(p: Point, nx: number, ny: number, [a, b]: Segment): number {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const ax = a[0] - p[0], ay = a[1] - p[1];
  const det = nx * vy - ny * vx;
  if (Math.abs(det) <= Number.EPSILON * Math.hypot(vx, vy) * 8) {
    if (Math.abs(ax * ny - ay * nx) > EPS) return Infinity;
    const ta = ax * nx + ay * ny, tb = (b[0] - p[0]) * nx + (b[1] - p[1]) * ny;
    return ta * tb <= 0 ? 0 : Math.min(Math.abs(ta), Math.abs(tb));
  }
  const u = (ax * ny - ay * nx) / det;
  return u >= 0 && u <= 1 ? Math.abs((ax * vy - ay * vx) / det) : Infinity;
}

/** 꺾은선의 짧은 조각에 묶이지 않고, 팔이 실제로 뻗는 방향의 공간을 쓴다. */
function placeLongArms(lines: Segment[], obs: Segment[]): number[] | null {
  let best: number[] | null = null, bestScore = -Infinity;
  const total = lines.reduce((sum, [a, b]) => sum + distance(a, b), 0);
  let walked = 0;
  lines.forEach(([a, b], k) => {
    const length = distance(a, b), nx = -(b[1] - a[1]) / length, ny = (b[0] - a[0]) / length;
    for (const t of [0.5, 0.25, 0.75]) {
      const p: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      let room = Math.min((p[0] - MARGIN) / Math.abs(nx), (SIZE - MARGIN - p[0]) / Math.abs(nx),
        (p[1] - MARGIN) / Math.abs(ny), (SIZE - MARGIN - p[1]) / Math.abs(ny));
      for (const o of obs) room = Math.min(room, normalClearance(p, nx, ny, o));
      lines.forEach((o, j) => { if (j !== k) room = Math.min(room, normalClearance(p, nx, ny, o)); });
      // 처음 팔과 같은 길이를 우선한다. 좁은 곳은 직진 여유(팔의 최대 45%)까지 남기고 줄인다.
      const arm = Math.min(ARM, room * 0.6);
      if (arm <= EPS * 32) continue;
      const score = arm * 2 - Math.abs((walked + length * t) / total - 0.5);
      if (score > bestScore) { bestScore = score; best = [p[0], p[1], nx, ny, arm]; }
    }
    walked += length;
  });
  return best;
}

interface Vertex { p: Point; out: number[] }
interface Edge { from: number; to: number; twin: number }

/** 선을 평면 그래프로 만든다. 새 십자 중심에서는 그 위를 지나는 선도 나눈다. */
function graph(s: BrusselsState) {
  const vertices: Vertex[] = [], edges: Edge[] = [], ids = new Map<string, number>();
  const vertex = (p: Point) => {
    const key = p.join(',');
    let id = ids.get(key);
    if (id === undefined) { id = vertices.length; vertices.push({ p, out: [] }); ids.set(key, id); }
    return id;
  };
  const add = (a: Point, b: Point) => {
    if (distance(a, b) <= EPS) return;
    const u = vertex(a), v = vertex(b), i = edges.length;
    edges.push({ from: u, to: v, twin: i + 1 }, { from: v, to: u, twin: i });
    vertices[u].out.push(i); vertices[v].out.push(i + 1);
  };
  for (const a of s.arms) add([a.x, a.y], armTip(a));
  s.curves.forEach((path, i) => {
    const lines = segments(path), centre = s.crosses[s.p.crosses + i];
    let at = 0;
    for (let k = 1; k < lines.length; k++) if (pointDistance(centre, lines[k]) < pointDistance(centre, lines[at])) at = k;
    lines.forEach(([a, b], k) => {
      if (k === at) { add(a, centre); add(centre, b); } else add(a, b);
    });
  });
  const angle = (e: number) => {
    const { from, to } = edges[e], a = vertices[from].p, b = vertices[to].p;
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  for (const v of vertices) v.out.sort((a, b) => angle(a) - angle(b));
  return { vertices, edges, angle };
}

/**
 * 장애물 꼭짓점의 각 영역 쪽에 점을 놓고, 서로 보이는 점끼리 잇는다.
 * 격자 전체를 잘게 나누지 않고 경계에서 띄운 거리만 줄여 좁은 통로도 찾는다.
 * 바깥 영역이 공통인 경우처럼 서로 떨어진 연결 성분 사이도 이을 수 있다.
 */
export function brusselsBoundaryMoves(s: BrusselsState): BrusselsMove[] {
  const { vertices, edges, angle } = graph(s), obs = obstacles(s);
  const free = s.arms.flatMap((a, i) => a.used ? [] : [{ i, p: ahead(a, brusselsLead(s, i)) }]);
  for (let offset = 12; offset > EPS * 64; offset *= 0.5) {
    const points: Point[] = free.map((a) => a.p);
    for (const e of edges) {
      const v = vertices[e.to];
      if (v.out.length < 2) continue;
      const back = v.out.indexOf(e.twin), next = v.out[(back + v.out.length - 1) % v.out.length];
      const a = angle(e.twin), b = angle(next);
      const wedge = (a - b + Math.PI * 2) % (Math.PI * 2);
      const radius = offset / Math.sin(wedge / 2), direction = a - wedge / 2;
      const p: Point = [v.p[0] + Math.cos(direction) * radius, v.p[1] + Math.sin(direction) * radius];
      if (inside(p) && obs.every((o) => pointDistance(p, o) > EPS)) points.push(p);
    }
    const adj: { to: number; cost: number }[][] = points.map(() => []);
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      const cost = distance(points[i], points[j]);
      if (cost <= EPS || obs.some((o) => segmentsTouch([points[i], points[j]], o))) continue;
      adj[i].push({ to: j, cost }); adj[j].push({ to: i, cost });
    }
    const out: BrusselsMove[] = [];
    for (let source = 0; source < free.length - 1; source++) {
      const dist = points.map(() => Infinity), prev = points.map(() => -1), visited = new Set<number>();
      dist[source] = 0;
      for (;;) {
        let at = -1;
        for (let i = 0; i < points.length; i++) if (!visited.has(i) && dist[i] < Infinity && (at < 0 || dist[i] < dist[at])) at = i;
        if (at < 0) break;
        visited.add(at);
        for (const edge of adj[at]) if (dist[edge.to] > dist[at] + edge.cost) {
          dist[edge.to] = dist[at] + edge.cost; prev[edge.to] = at;
        }
      }
      for (let target = source + 1; target < free.length; target++) {
        if (!Number.isFinite(dist[target])) continue;
        const path: Point[] = [];
        for (let k = target; k !== source; k = prev[k]) path.push(points[k]);
        path.push(points[source]); path.reverse();
        const m: BrusselsMove = { v: 3, a: free[source].i, b: free[target].i, path: path.flat() };
        if (checkBrusselsGeometry(s, m)) out.push(m);
      }
    }
    if (out.length) return out;
  }
  return [];
}
