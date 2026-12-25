// 개구리와 두꺼비가 움직이는 동안의 자세와 자리. 칸 하나가 CELL인 판 단위로 적는다.
export const CELL = 40;
/** high: 뒷다리를 뻗어 솟는 자세(뛰어넘기), low: 앞뒤로 길게 뻗은 자세(한 칸 가기) */
export type Pose = 'high' | 'low';
/** x: 도착 칸 가운데에서 떨어진 거리(뒤쪽이 음수), y: 발바닥에서 몸 중심까지의 높이 */
export interface LeapFrame { pose: Pose; x: number; y: number }

/** 앉았을 때 몸 중심의 높이 */
const SITTING = 16;
/** 뛰어넘을 때 발이 땅에서 뜨는 높이. 뒷발도 앉은 상대(높이 31)의 머리 위로 지난다 */
const LIFT = 40;
/** 솟는 자세에서 몸 중심이 뒷발보다 앞서는 거리. 뒷발이 떠난 칸과 도착 칸을 딛게 한다 */
const LEAN = 14;

/** 한 칸: 길게 뻗어 낮게 미끄러지듯 간다. */
export function hopFrames(): LeapFrame[] {
  const n = 7;
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return { pose: 'low', x: -34 + 26 * t, y: SITTING + 1 + 4 * Math.sin(Math.PI * t) };
  });
}

/** 두 칸: 뒷발로 땅을 차고 솟아(reach는 솟는 자세의 몸 중심에서 발끝까지) 같은 자세로 상대를 넘어 뒷발부터 내려선다. */
export function leapFrames(reach: number): LeapFrame[] {
  const n = 16;
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return { pose: 'high', x: LEAN - 2 * CELL * (1 - t), y: reach + LIFT * 4 * t * (1 - t) };
  });
}
