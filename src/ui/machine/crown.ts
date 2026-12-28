// 직각으로 만나는 두 축을 잇는 톱니: 굴대에 꿴 보통 톱니(피니언)와, 이가 옆면에 서 있는 크라운 톱니.
//
// 크라운 톱니의 이는 그리지 않고 깎는다. 피니언보다 이가 조금 두꺼운 칼을 제 자리에서 굴리며, 칼이 지나간 곳을 모두 파낸 나머지가 이다.
// 그래서 피니언과 겹치지 않고, 도는 내내 닿아 있다. 큰 톱니의 축은 보는 쪽(z)을, 굴대는 가로(x)를 향하고 원점은 두 축이 만나는 곳이다.
import { M } from './shapes';

export const PINION_TEETH = 18, PINION = M * PINION_TEETH / 2;
/** 이 끝과 이 뿌리의 높이(M), 압력각, 이의 두께(이 간격의 절반에 대한 비율). 칼은 뿌리 틈까지 파낸다 */
export const ADDENDUM = .95, DEDENDUM = 1.2, PRESSURE = 20 * Math.PI / 180, THICK = .47;
const CUTTER = { reach: DEDENDUM, thick: .5 }, REAL = { reach: ADDENDUM, thick: THICK };
/** 크라운 톱니 판의 앞면과 뒷면. 이의 골은 판을 뚫는다 */
const FRONT = -(PINION - ADDENDUM * M), BACK = -(PINION + .5 * M);
const { PI, abs, acos, atan2, cos, hypot, min, sin, tan } = Math;
const BASE = PINION * cos(PRESSURE), involute = (a: number) => tan(a) - a;

/** 피니언의 이가 반지름 r에서 차지하는 각도의 반(인벌류트) */
const half = (r: number, thick: number) => PI / PINION_TEETH * thick + involute(PRESSURE) - involute(acos(min(1, BASE / r)));

/** 크라운 톱니에서 피니언에 물리는 띠의 안팎 반지름. 안으로 가면 이뿌리가 파이고 밖으로 가면 이 끝이 뾰족해져서, 피치원 둘레만 쓴다 */
export const crownBand = (teeth: number) => ({ pitch: M * teeth / 2, inner: M * teeth / 2 * .95, outer: M * teeth / 2 * 1.2 });

/** 굴대가 turn만큼 돌았을 때, 굴대에서 y만큼 떨어진 곳에서 피니언의 뒤쪽 겉면이 있는 z. 닿지 않으면 0 */
function behind(y: number, turn: number, { reach, thick }: typeof CUTTER): number {
  const tip = PINION + reach * M, root = PINION - DEDENDUM * M, pitch = 2 * PI / PINION_TEETH;
  if (abs(y) >= tip) return 0;
  const inside = (q: number) => {
    const r = hypot(y, q);
    if (r <= root) return true;
    const a = atan2(y, q) + turn;
    return r <= tip && abs(a - pitch * Math.round(a / pitch)) < half(r, thick);
  };
  const start = Math.sqrt(tip * tip - y * y), step = .06 * M;
  let q = start;
  while (q > 0 && !inside(q)) q -= step;
  if (q <= 0) return 0;
  if (q === start) return -q;
  let far = q + step;
  for (let i = 0; i < 8; i++) { const mid = (q + far) / 2; if (inside(mid)) q = mid; else far = mid; }
  return -q;
}
/** 진짜 피니언의 뒤쪽 겉면 */
export const pinionBehind = (y: number, turn: number) => behind(y, turn, REAL);

const made = new Map<number, (r: number, angle: number) => number>();
/** 잇수가 teeth인 크라운 톱니의 겉면 높이 z(반지름, 각도). 각도 0은 골의 한가운데이고, 판이 뚫린 곳은 -Infinity다 */
export function crown(teeth: number): (r: number, angle: number) => number {
  if (!made.has(teeth)) made.set(teeth, carve(teeth)); // 레벨을 옮길 때마다 다시 깎지 않는다
  return made.get(teeth)!;
}
function carve(teeth: number): (r: number, angle: number) => number {
  const { inner, outer } = crownBand(teeth), pitch = 2 * PI / teeth, R = 6, A = 40, SWEEP = .5, STEPS = 80, TIP = PINION + CUTTER.reach * M;
  // 이 하나의 반쪽만 깎으면 나머지는 같다
  const cut = Array.from({ length: R + 1 }, (_, i) => Array.from({ length: A + 1 }, (_, j) => {
    const r = inner + (outer - inner) * i / R, angle = pitch / 2 * j / A;
    let z = FRONT;
    // 깊이 파는 가운데부터 바깥으로 훑는다. at은 이 점이 굴대에서 돌아가 있는 각도
    for (let k = 0; k <= STEPS; k++) for (const at of k ? [SWEEP * k / STEPS, -SWEEP * k / STEPS] : [0]) {
      if (r * cos(at) < inner - 1e-9) continue; // 피니언의 끝을 벗어났다
      if (hypot(r * sin(at), z) >= TIP) continue; // 이 끝도 이미 파인 데까지 닿지 않는다
      z = min(z, behind(r * sin(at), -(at - angle) * teeth / PINION_TEETH, CUTTER));
    }
    return z;
  }));
  return (r, angle) => {
    if (r < inner) return FRONT;
    const u = min(1, (r - inner) / (outer - inner)) * R, v = abs(angle - pitch * Math.round(angle / pitch)) / (pitch / 2) * A;
    const i = min(R - 1, Math.floor(u)), j = min(A - 1, Math.floor(v)), p = u - i, q = v - j;
    const z = (cut[i][j] * (1 - q) + cut[i][j + 1] * q) * (1 - p) + (cut[i + 1][j] * (1 - q) + cut[i + 1][j + 1] * q) * p;
    return z < BACK ? -Infinity : z;
  };
}
/** 겉면 높이를 0(뒷면)~1(앞면)로 */
export const relief = (z: number) => (z === -Infinity ? 0 : (z - BACK) / (FRONT - BACK));
