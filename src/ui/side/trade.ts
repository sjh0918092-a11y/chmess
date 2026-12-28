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
/** 앞 테이프가 들어간 정도(0~1). k는 지난 시간의 비율이다. 천천히 움직이기 시작해 천천히 멎는다 */
export const pullAt = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
/** 새 테이프가 나오는 시간(ms) */
export const PUSH_MS = 200;
/** 새 테이프가 나온 정도(0~1). 단숨에 밀려 나와 그 자리에 멎는다. 지나치거나 떨면 가벼워 보인다 */
export const pushAt = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 2;
