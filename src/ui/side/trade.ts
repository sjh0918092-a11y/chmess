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
/** 앞 테이프가 빨려 들어간 정도(0~1). k는 지난 시간의 비율이다. 천천히 끌리다가 끝에서 훅 사라진다 */
export const pullAt = (k: number) => Math.min(1, Math.max(0, k)) ** 2.4;
/** 새 테이프가 튀어나오는 동안과, 그 뒤 떨림 한 번(위에서 아래까지)의 길이(ms), 떨림의 수와 한 번마다 줄어드는 정도 */
const SPRING = { out: 110, sway: 55, count: 3, fade: .42 } as const;
export const PING_MS = SPRING.out + SPRING.sway * SPRING.count;
/** 새 테이프가 제자리에서 내려가 있는 거리. distance 아래에서 단숨에 튀어나와 bounce만큼 지나쳤다가 떨며 멎는다 */
export function pingAt(ms: number, distance: number, bounce: number): number {
  if (ms >= PING_MS) return 0;
  if (ms < SPRING.out) { const k = Math.max(0, ms) / SPRING.out; return distance - (distance + bounce) * (1 - (1 - k) ** 2); }
  const u = (ms - SPRING.out) / SPRING.sway;
  return -bounce * Math.cos(Math.PI * u) * SPRING.fade ** u;
}
