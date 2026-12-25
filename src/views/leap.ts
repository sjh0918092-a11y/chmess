// 개구리와 두꺼비가 움직이는 동안의 자세와 자리. 칸 하나가 CELL인 판 단위로 적는다.
export const CELL = 40;
/** high: 뒷다리를 뻗어 솟는 자세, low: 앞뒤로 길게 뻗은 자세 */
export type Pose = 'high' | 'low';
/** x: 도착 칸 가운데에서 떨어진 거리(뒤쪽이 음수), y: 발바닥에서 몸 중심까지의 높이 */
export interface LeapFrame { pose: Pose; x: number; y: number }

/** 앉았을 때 몸 중심의 높이 */
const SITTING = 16;
/** 뛰어넘을 때 가장 높은 곳. 뻗은 배가 앉은 상대의 머리(높이 31) 위로 지난다 */
const APEX = 52, APEX_X = -42;
/** 솟는 자세에서 길게 뻗은 자세로 바뀌는 자리 */
const STRETCH_X = -47;

/** 한 칸: 길게 뻗어 낮게 미끄러지듯 간다. */
export function hopFrames(): LeapFrame[] {
  const n = 7;
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return { pose: 'low', x: -34 + 26 * t, y: SITTING + 1 + 4 * Math.sin(Math.PI * t) };
  });
}

/** 두 칸: 뒷발로 땅을 차고 솟아(reach는 솟는 자세의 몸 중심에서 발끝까지) 상대 위에서 몸을 뻗었다가 내려앉는다. */
export function leapFrames(reach: number): LeapFrame[] {
  const n = 14, from = -66, to = -8;
  return Array.from({ length: n }, (_, i) => {
    const x = from + (to - from) * i / (n - 1);
    const low = x < APEX_X ? reach : SITTING, span = x < APEX_X ? from - APEX_X : -APEX_X;
    return { pose: x < STRETCH_X ? 'high' : 'low', x, y: APEX - (APEX - low) * ((x - APEX_X) / span) ** 2 };
  });
}
