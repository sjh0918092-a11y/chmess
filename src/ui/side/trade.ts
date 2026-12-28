// 수순 위의 단추를 갈아 끼우는 움직임. 그리는 일은 side.ts가 한다.
import { PLUNGE } from './paint';

/** 수순 위의 단추를 갈 때(ms): 시작하기 전, 들어가는 동안, 바닥에 머무는 동안, 튀어 오르는 동안, 지나쳤다가 제자리에 앉을 때까지.
 *  셋이 함께 움직이고, 다 뒤집힌 철판이 걸리는 때(TAB_KEYS가 1에 닿는 1초쯤)에 맞춰 튀어 오른다 */
export const TRADE = { wait: 100, down: 680, rest: 130, up: 90, settle: 70 } as const;
/** 하나만 갈릴 때 바닥에 머무는 동안(ms). 맞출 철판이 없어 짧다 */
export const REST_ALONE = 90;

/** t(ms)에 단추가 들어간 깊이(점). 모터가 끌고 가듯 고른 빠르기로 들어가고, 걸쇠가 풀린 듯 단숨에 올라와 한 점 지나쳤다가 앉는다 */
export function tradeAt(t: number, down: number, rest: number, from: number, to: number): number {
  if (t < down + rest) { const k = Math.min(1, Math.max(0, t / down)), soft = .12; return from + (PLUNGE - from) * (k < soft ? k * k / soft / 2 : k - soft / 2) / (1 - soft / 2); }
  const k = (t - down - rest) / TRADE.up;
  return k < 1 ? PLUNGE + (to - 1 - PLUNGE) * (1 - (1 - k) ** 2) : t < down + rest + TRADE.up + TRADE.settle ? to - 1 : to;
}

// ---------- 테이프 갈기 ----------
/** 테이프가 움직인 정도(0~1). k는 지난 시간의 비율이다. 천천히 움직이기 시작해 천천히 멎는다 */
export const reelAt = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
/** 양쪽 다 수순이 있을 때: 앞 테이프가 이만큼 들어가는 동안(비율)이 지나면, 새 테이프가 그 위를 덮으며 나오기 시작한다 */
export const OVERLAP = .5;
/** 새 테이프가 나오는 동안과, 지나친 만큼 돌아와 자리잡는 동안(ms) */
const PUSH = { out: 200, seat: 130 } as const;
export const PUSH_MS = PUSH.out + PUSH.seat;
/** 새 테이프가 제자리에서 내려가 있는 거리. distance 아래에서 단숨에 나와 past만큼 지나쳤다가 한 번만 자리를 잡는다. 여러 번 떨면 가벼워 보인다 */
export function pushAt(ms: number, distance: number, past: number): number {
  if (ms >= PUSH.out) return -past * (1 - reelAt((ms - PUSH.out) / PUSH.seat));
  return distance - (distance + past) * (1 - (1 - Math.max(0, ms) / PUSH.out) ** 2);
}
