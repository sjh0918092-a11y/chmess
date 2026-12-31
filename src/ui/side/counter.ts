// 진리와 영혼의 숫자 바퀴(header.ts)와 상점의 드럼(shopConsole.ts)이 도는 셈
import { TAB_MS, tabEase } from '../machine/shapes';

/** 바퀴가 넘어가는 시간(ms) */
export const ROLL_MS = 520;
/** 바퀴가 돌아가 있는 자리. 살짝 지나쳤다가 걸린다 */
export function rollAt(from: number, to: number, t: number): number {
  const k = Math.min(1, Math.max(0, t / ROLL_MS)), over = 1.06;
  return from + (to - from) * (k < .85 ? over * (1 - (1 - k / .85) ** 3) : over - (over - 1) * (k - .85) / .15);
}
/** 두 자리 숫자 바퀴의 자리. 십의 자리는 일의 자리가 9에서 0으로 넘어가는 동안 함께 넘어간다 */
export function wheels(value: number): [number, number] {
  const v = Math.max(0, value), ones = v % 10;
  return [Math.floor(v / 10) + Math.max(0, ones - 9), ones];
}

/** 상점의 드럼이 한 칸 넘어간 양. 탭을 옮길 때의 톱니와 막대, 판과 같은 곡선이고, 톱니 기계처럼 초당 30장면이다 */
export const NOTCH_MS = TAB_MS;
export const notchAt = (ms: number) => tabEase(Math.floor(ms * .03 + 1e-6) / .03);
