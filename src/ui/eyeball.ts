// 렌더한 눈알 표면(assets/eye/eye-map.webp)을 공에 입혀 아무 방향으로나 돌려 그린다.
// 표면과 빛은 art-source/eye/chmess_eye.py(블렌더 장면)와 같다. 그림의 한가운데가 동공이고, 가운데에서 잰 거리가 시선에서 벌어진 각도다.
import type { Gray } from './grayImage';

/** 그림의 가장자리가 나타내는 각도. 흰자는 90도 언저리에서 끝나고 그 뒤는 붉은 살이라 눈이 돌면 반대쪽에 드러난다 */
const EDGE = 140 * Math.PI / 180;
/** 뒤쪽의 붉은 살은 흑백으로 옮기면 새까매서 눈에 검은 테를 두른 것처럼 보인다. 이 각도부터 이만큼 밝힌다 */
const REAR = 84 * Math.PI / 180, FLESH = 2.1;
/** 젖은 막이 볼록한 범위와 높이(홍채보다 조금 넓다) */
const CORNEA = 37 * Math.PI / 180, BULGE = .085;
/** 빛이 오는 쪽(오른쪽 위)과 세기 */
const LIGHT = [.278, .278, .920], KEY = .60, AMBIENT = .065;
const SHINE = (() => { const h = [LIGHT[0], LIGHT[1], LIGHT[2] + 1], n = Math.hypot(...h); return h.map((v) => v / n); })();
const SHINE_SIZE = Math.cos(7 * Math.PI / 180);

/** 시선: 정면에서 기울어진 만큼(라디안)을 오른쪽·아래로 나눈 값. (0, 0)은 정면이다 */
export interface Gaze { x: number; y: number }
export const FRONT: Gaze = { x: 0, y: 0 };

/** 오른쪽으로 dx칸, 아래로 dy칸 떨어진 곳을 볼 때의 시선. 멀리 볼수록 더 기운다 */
export function gazeAt(dx: number, dy: number): Gaze {
  const d = Math.hypot(dx, dy);
  if (!d) return FRONT;
  const tilt = (32 + 14 * Math.min(1, (d - 1) / 4)) * Math.PI / 180;
  return { x: dx / d * tilt, y: dy / d * tilt };
}
export const between = (a: Gaze, b: Gaze, t: number): Gaze => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * 지름 size인 눈알의 밝기(0~1)를 채운다. 공 바깥은 -1.
 * roll은 눈마다 다른 핏줄이 보이게 시선을 축으로 돌려 놓는 각도다.
 */
export function paintEye(out: Float32Array, size: number, map: Gray, gaze: Gaze, roll: number) {
  const tilt = Math.hypot(gaze.x, gaze.y), ux = tilt ? gaze.x / tilt : 1, uy = tilt ? -gaze.y / tilt : 0; // 여기서부터 y는 위가 +
  const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  const half = size / 2, reach = map.width / 2 / EDGE;
  for (let row = 0, i = 0; row < size; row++) for (let col = 0; col < size; col++, i++) {
    const x = (col + .5 - half) / half, y = (half - row - .5) / half, d2 = x * x + y * y;
    if (d2 > 1) { out[i] = -1; continue; }
    const z = Math.sqrt(1 - d2);
    // 눈알을 거꾸로 돌려 이 점이 표면의 어디인지 찾는다. along은 시선이 기운 쪽, side는 도는 축 쪽
    const p = x * ux + y * uy, side = y * ux - x * uy, along = p * ct - z * st, front = z * ct + p * st;
    const angle = Math.acos(Math.max(-1, Math.min(1, front))), spread = angle < 1e-4 ? 1 : angle / Math.sqrt(Math.max(1e-6, 1 - front * front));
    const ex = along * ux - side * uy, ey = along * uy + side * ux;
    const mx = Math.min(map.width - 1, Math.max(0, Math.floor(map.width / 2 + (ex * cr - ey * sr) * spread * reach)));
    const my = Math.min(map.height - 1, Math.max(0, Math.floor(map.height / 2 - (ex * sr + ey * cr) * spread * reach)));
    const paint = map.value[my * map.width + mx] * (1 + (FLESH - 1) * Math.min(1, Math.max(0, (angle - REAR) / .14)));
    const lit = Math.max(0, x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]);
    let value = Math.pow(paint * paint * (KEY * lit + AMBIENT), 1 / 2.2);
    // 젖은 막에 비친 빛
    let nx = x, ny = y, nz = z;
    if (angle < CORNEA) {
      const k = angle / CORNEA, slope = 3 * BULGE * k / CORNEA * Math.sqrt(1 - k * k), s = Math.sqrt(Math.max(1e-6, 1 - front * front));
      const gx = st * ux, gy = st * uy; // 시선 방향. 거기서 멀어지는 쪽으로 면이 기운다
      nx += slope * (front * x - gx) / s; ny += slope * (front * y - gy) / s; nz += slope * (front * z - ct) / s;
      const n = Math.hypot(nx, ny, nz); nx /= n; ny /= n; nz /= n;
    }
    if (nx * SHINE[0] + ny * SHINE[1] + nz * SHINE[2] > SHINE_SIZE) value = 1;
    out[i] = value;
  }
}

/** 장면 하나의 길이(ms). 화면 주사율로 매끄럽게 움직이면 입체 모형 티가 나서, 도트로 그린 눈처럼 몇 장으로 끊는다 */
export const TICK = 80;
/** 장면마다 뜬 정도. 실금이 한 박자 머물다가 스윽 벌어진다 */
const LIDS = [.06, .06, .2, .42, .68, .9, 1];
export const lidsAt = (ms: number) => LIDS[Math.min(LIDS.length - 1, Math.max(0, Math.floor(ms / TICK)))];
export const OPEN_MS = TICK * (LIDS.length - 1);
/** 다른 눈이 돌아보는 데 걸리는 장면 수와, 돌기 시작한 지 ms 뒤에 돌아간 정도(0~1) */
const TURN = 4;
export const TURN_MS = TICK * TURN;
export const turnAt = (ms: number) => { const t = Math.min(TURN, Math.max(0, Math.floor(ms / TICK))) / TURN; return t * t * (3 - 2 * t); };

/** 뜨는 중인 눈꺼풀 틈. open은 0(감김)~1(다 뜸), x·y는 눈알 한가운데에서 잰 거리(반지름 = 1). 양 끝이 뾰족하다가 다 뜨면 눈알과 똑같이 둥글다 */
export const inSlit = (x: number, y: number, open: number) => open >= 1 || Math.abs(y) <= open * Math.max(0, 1 - x * x) ** (1 - open / 2);
