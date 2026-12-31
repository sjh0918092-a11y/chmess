// 탭의 막대를 미는 톱니 다섯. 막대에 물리는 셋(A, B, C) 사이에 중간 톱니가 하나씩 있어, 셋은 같은 쪽으로 돌고 중간 톱니는 거꾸로 돈다.
// 막대가 A에서 빠져나가도 A는 중간 톱니에 물려 계속 돈다. 단위와 원점은 layout.ts와 같다.
import { M, PITCH, PITCH_LINE, RACK_LEFT, RACK_X, TRAVEL } from './shapes';

export interface Cog { teeth: number; x: number; y: number; /** 탭이 왼쪽일 때의 각도 */ phase: number; /** 막대에 물렸으면 1, 거꾸로 도는 중간 톱니면 -1 */ way: 1 | -1 }

const { PI, atan2, sqrt } = Math;
const radius = (teeth: number) => M * teeth / 2;
/** 막대의 이는 톱니의 골에 온다 */
const onRack = (teeth: number, x: number): Cog => ({ teeth, x, y: PITCH_LINE + radius(teeth), phase: -PI / 2 + (RACK_X - RACK_LEFT * PITCH + PITCH / 2 - x) / radius(teeth), way: 1 });
/** a와 이가 맞물리는 각도 */
function meshed(a: Cog, teeth: number, x: number, y: number): number {
  const toward = atan2(y - a.y, x - a.x);
  return toward + PI - ((a.phase - toward) * radius(a.teeth) / PITCH + .5) * PITCH / radius(teeth);
}

/** 첫 톱니의 자리와, [중간 톱니의 잇수, 막대 위의 높이, 다음 톱니의 잇수] */
const FIRST = [15, 1.39] as const, NEXT = [[13, .56, 11], [12, .53, 14]] as const;
/** 탭이 셋이면 막대가 더 멀리 가므로 톱니도 그 끝까지 이어 놓는다 */
const FURTHER = [[13, .55, 12], [11, .5, 15]] as const;

/** 중간 톱니의 높이를 조금씩 바꿔 가며, 양쪽 톱니와 이가 함께 맞는 자리를 푼다 */
const mesh = (from: readonly Cog[], more: readonly (readonly [number, number, number])[]): readonly Cog[] => more.reduce<readonly Cog[]>((made, [teeth, height, next]) => {
  const a = made[made.length - 1], near = radius(a.teeth) + radius(teeth), far = radius(teeth) + radius(next);
  const place = (h: number) => {
    const y = PITCH_LINE + h, x = a.x + sqrt(near ** 2 - (y - a.y) ** 2), b = onRack(next, x + sqrt(far ** 2 - (y - PITCH_LINE - radius(next)) ** 2));
    const phase = meshed(a, teeth, x, y), off = (phase - meshed(b, teeth, x, y)) * radius(teeth) / PITCH;
    return { idler: { teeth, x, y, phase, way: -1 } as Cog, b, off: off - Math.round(off) };
  };
  // 이 하나 안에서 어긋남이 0을 지나는 곳을 좁혀 간다
  for (let step = 0; step < 200; step++) for (const side of [1, -1]) {
    let low = height + side * step * .001, high = low + side * .001;
    const from = place(low).off, to = place(high).off;
    if (from * to > 0 || Math.abs(from - to) > .5) continue;
    for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (place(mid).off * from > 0) low = mid; else high = mid; }
    const { idler, b } = place(low);
    return [...made, idler, b];
  }
  throw new Error('탭의 톱니가 맞물리는 자리가 없다');
}, from);
export const TRAIN = mesh([onRack(FIRST[0], FIRST[1])], NEXT);
export const LONG_TRAIN = mesh(TRAIN, FURTHER);

/** 탭 값 tab(0=왼쪽, 1=오른쪽)에서 톱니가 돌아가 있는 각도 */
export const cogAngle = ({ teeth, phase, way }: Cog, tab: number) => phase + way * TRAVEL * tab / radius(teeth);
