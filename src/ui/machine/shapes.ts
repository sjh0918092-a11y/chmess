// 톱니 기계의 부품 모양과 움직임. 그리는 일은 machine.ts가 한다. 길이의 단위는 layout.ts와 같다.
import { CONTACT, RACK_PHASE, RING } from './layout';

export type Point = readonly [number, number];
/** 부품 하나의 윤곽. 첫 줄이 바깥이고 나머지는 구멍이다 */
export type Outline = Point[][];

/** 이의 크기. 톱니의 반지름은 M × 잇수 ÷ 2다 */
export const M = .06;
export const PITCH = Math.PI * M;
/** 맨 뒤 톱니의 확대 배율 */
export const BACK_SCALE = .1 / M;
/** 탭 틀은 이 아홉 개만큼 움직인다 */
export const TRAVEL = 9 * PITCH;
/** 막대의 잇수와, 그중 틀보다 왼쪽에 있는 수. 두 톱니에 끝까지 물리게 하는 길이다 */
export const RACK_TEETH = 20, RACK_LEFT = 5;

const { PI, sin, cos, asin, sqrt } = Math;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const at = (r: number, t: number): Point => [r * cos(t), r * sin(t)];

/** 이 하나의 옆선: [피치선에서의 높이(M), 반쪽 폭(이 간격의 절반에 대한 비율)] */
const FLANK: readonly Point[] = [[-1.2, .72], [-.55, .60], [0, .47], [.55, .335], [.95, .21]];
const TOOTH = [...FLANK.map(([h, w]) => [h, -w] as const), ...[...FLANK].reverse()];

export const circle = (r: number, n = 32, c: Point = [0, 0]): Point[] => range(n).map((i) => { const [x, y] = at(r, 2 * PI * i / n); return [c[0] + x, c[1] + y]; });
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const arc = (r: number, a0: number, a1: number, n = 10) => range(n + 1).map((i) => at(r, a0 + (a1 - a0) * i / n));
/** 살 사이의 구멍 */
const spokeHoles = (n: number, r0: number, r1: number, gap: number) =>
  range(n).map((j) => { const a = 2 * PI * j / n + gap, b = 2 * PI * (j + 1) / n - gap; return [...arc(r1, a, b), ...arc(r0, b, a)]; });

export const gearRing = (z: number): Point[] => range(z).flatMap((i) => TOOTH.map(([h, w]) => at(M * z / 2 + h * M, PI / z * (2 * i + w))));

/** 톱니와 가운데 테. ring은 앞 고리(살이 굵다)인지를 뜻한다 */
export function gear(z: number, ring: boolean): { plate: Outline; hub: Outline } {
  const r = M * z / 2, root = r - 1.2 * M;
  const bore = circle(ring ? Math.max(.05, r * .13) : Math.max(.05, Math.min(.12, r * .13)));
  const drill = () => range(5).map((j) => circle(r * .155, 24, at(r * .52, 2 * PI * j / 5)));
  const open = ring
    ? z >= 17 ? spokeHoles(z < 22 ? 5 : 6, Math.max(.17, r * .36), root - .085, .096 / r) : z >= 12 ? drill() : []
    : z >= 17 ? spokeHoles(z < 24 ? 5 : z < 40 ? 6 : 8, Math.max(.17, r * .30), root - (z < 30 ? .085 : .14), .096 / r) : z >= 12 ? drill() : [];
  return { plate: [gearRing(z), ...open, bore], hub: [circle(Math.max(.105, r * .2)), bore] };
}

// ---------- 막대와 탭 틀 ----------
const [touchTeeth, touchX, touchY] = RING[CONTACT];
/** 막대의 피치선과 등 */
export const PITCH_LINE = touchY - M * touchTeeth / 2, RACK_BACK = PITCH_LINE - .20;
const firstTooth = touchX + RACK_PHASE * M / 2 + PITCH / 2;
/** 탭이 왼쪽일 때 틀 바로 위에 있는 이의 자리 */
export const RACK_X = firstTooth + Math.ceil((1.6 - firstTooth) / PITCH) * PITCH;
const BAR = .085;
/** 틀의 바깥 윤곽 [왼쪽, 아래, 오른쪽, 위] */
export const FRAME = [RACK_X - .06, RACK_BACK - .58, RACK_X + 1.66, RACK_BACK + .02] as const;

export function rackOutline(): Outline {
  const x0 = RACK_X - RACK_LEFT * PITCH;
  const top = range(RACK_TEETH).flatMap((i) => TOOTH.map(([h, w]): Point => [x0 + (i + w / 2) * PITCH, PITCH_LINE + h * M]));
  return [[...top, [top[top.length - 1][0] + .05, RACK_BACK], [top[0][0] - .05, RACK_BACK]]];
}
export const frameOutline = (): Outline => [rect(...FRAME), rect(FRAME[0] + BAR, FRAME[1] + BAR, FRAME[2] - BAR, FRAME[3] - BAR)];

/** 받침 폭의 반 */
export const BEARING = .06;
/** 굴대를 붙드는 받침. 위아래를 볼트로 박는다 */
export const bearingOutline = (): Outline => [rect(-BEARING, -.24, BEARING, .24), circle(.026, 16, [0, .17]), circle(.026, 16, [0, -.17])];

/** 앞 고리의 톱니 i가 탭 값 tab(0=왼쪽, 1=오른쪽)에서 돌아가 있는 각도 */
export function ringAngle(i: number, tab: number): number {
  const [z, , , phase] = RING[i];
  return phase + (i % 2 === CONTACT % 2 ? 1 : -1) * TRAVEL / (M * z / 2) * tab;
}

// ---------- 크랭크와 탈진기 ----------
const CRANK = .56, ROD = 1.38, CRANK_START = .6;
const ESCAPE_TEETH = 24;
export const CRANK_WHEEL = 0, ESCAPE_WHEEL = 1; // MIDDLE의 번호

export const rodOutline = (): Outline => [
  [...range(13).map((i): Point => { const t = PI * i / 12; return [-.15 * sin(t), .15 * cos(t)]; }),
    ...range(13).map((i): Point => { const t = PI * i / 12; return [ROD + .12 * sin(t), -.12 * cos(t)]; })],
  circle(.06, 20), circle(.05, 20, [ROD, 0]),
];
export const pistonOutline = (): Outline => [rect(-.26, -.27, .34, .27), circle(.05, 20)];
export const guideOutline = (side: 1 | -1): Outline => [rect(.62, side * .36 - .06, 2.2, side * .36 + .06)];
export const escapeOutline = (): Outline => [
  range(ESCAPE_TEETH).flatMap((i) => ([[.50, 0], [.50, .45], [.66, .95], [.66, 1]] as const).map(([r, o]) => at(r, 2 * PI * (i + o) / ESCAPE_TEETH))),
  ...spokeHoles(5, .17, .40, .12), circle(.05, 24),
];
export const anchorOutline = (): Outline => [
  [[.12, .14], [-.12, .14], [-.2, -.02], [-.66, -.36], [-.70, -.72], [-.56, -.68], [-.50, -.42], [0, -.16], [.50, -.42], [.56, -.68], [.70, -.72], [.66, -.36], [.2, -.02]],
  circle(.05, 20),
];
/** 크랭크 핀의 자리(바퀴 중심에서), 막대의 기울기, 피스톤의 가로 자리 */
export function crank(turn: number): { x: number; y: number; tilt: number; piston: number } {
  const a = turn + CRANK_START, x = CRANK * cos(a), y = CRANK * sin(a);
  return { x, y, tilt: -asin(y / ROD), piston: x + sqrt(ROD * ROD - y * y) };
}
/** 갈고리의 기울기. 시계가 한 칸 갈 때마다 반대쪽으로 넘어간다 */
export const anchorTilt = (clock: number) => .10 * cos(PI * clock);

// ---------- 움직임 ----------
/** 30fps로 적은 값을 이어서 읽는다 */
const play = (keys: readonly number[], ms: number) => {
  const f = Math.max(0, ms) * .03, i = Math.floor(f);
  return i >= keys.length - 1 ? keys[keys.length - 1] : keys[i] + (keys[i + 1] - keys[i]) * (f - i);
};
/** 탭: 살짝 뒤로 당겼다가 조금 지나쳐서 제자리에 걸린다 */
const TAB_KEYS = [0, -.003, -.011, -.019, -.027, -.03, -.026, -.014, .006, .032, .065, .102, .145, .191, .242, .295, .35, .407, .465, .523, .581, .638, .693, .746, .797, .843, .886, .923, .956, .982, 1.002, 1.014, 1.018, 1.016, 1.012, 1.006, 1.002, 1];
/** 시계 한 칸 */
const TICK_KEYS = [0, .177, .565, .953, 1.13, 1.096, 1.034, 1];
export const TAB_MS = (TAB_KEYS.length - 1) / .03, TICK_MS = (TICK_KEYS.length - 1) / .03;
export const tabEase = (ms: number) => play(TAB_KEYS, ms);
/** 두 탭을 한 번에 건널 때의 막대. 같은 시간에 두 배를 가므로, 가운데에서 몰아 가면 한 장면에 이가 반 칸씩 밀려 멈춘 것처럼 보인다.
 *  한 탭 때와 같은 거리만큼 물러났다가(back), 고른 속도로 가서 조금 지나치고(over) 돌아온다. start와 stop은 가는 동안 속도를 올리고 내리는 몫이다.
 *  한 탭 때와 같은 때에 돌아서서 천천히 속도를 내야 첫 타격음(0.36초)보다 먼저 나가지 않는다 */
const FAR = { back: .015, over: .009, turn: 500 / 3, reach: 1140, start: .25, stop: .14 } as const;
export function farEase(ms: number): number {
  const { back, over, turn, reach, start, stop } = FAR, swing = (t: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;
  if (ms < turn) return 0 - back * swing(ms / turn);
  if (ms > reach) return 1 + over * (1 - swing((ms - reach) / (TAB_MS - reach)));
  const u = (ms - turn) / (reach - turn), speed = 1 / (1 - (start + stop) / 2);
  const gone = u < start ? speed * u * u / (2 * start) : u > 1 - stop ? 1 - speed * (1 - u) ** 2 / (2 * stop) : speed * (u - start / 2);
  return -back + (1 + back + over) * gone;
}
export const tickEase = (ms: number) => play(TICK_KEYS, ms);
