// 진리와 영혼의 숫자 바퀴(header.ts)가 도는 셈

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

/** 상점의 드럼이 한 칸 넘어가는 장면들(NOTCH_FRAME ms마다 하나). 톱니에 천천히 밀려 오르다가, 고비를 넘으면 덜컥 떨어져 걸린다.
 *  모니터 속도대로 매끈하게 돌면 가벼워 보여서, 눈(eyeball.ts)처럼 장면을 끊는다 */
const NOTCH = [0, .041, .09, .143, .2, .258, .318, .38, .74, 1.05, .975, 1] as const;
export const NOTCH_FRAME = 80, NOTCH_MS = NOTCH_FRAME * (NOTCH.length - 1);
export const notchAt = (ms: number) => NOTCH[Math.min(NOTCH.length - 1, Math.max(0, Math.floor(ms / NOTCH_FRAME + 1e-6)))];
