// 나누기: 덩어리 하나를 둘로 나눈다. unequal이면 크기가 서로 다르게만 나눌 수 있고, 아니면 나누는 대신 원하는 만큼 덜어 내도 된다.
import type { GameFamily, Player } from '../core/types';

export interface HeapsParams { heaps: number[]; unequal?: boolean }
export interface HeapsState { p: HeapsParams; heaps: number[]; turn: Player; last: number[] }
/** heap번째 덩어리의 왼쪽 at개에서 끊는다. take면 오른쪽을 덜어 내고, 아니면 둘 다 남긴다 */
export interface HeapsMove { heap: number; at: number; take: boolean }

export const heaps: GameFamily<HeapsState, HeapsMove, HeapsParams> = {
  id: 'heaps',
  init(p) {
    if (!p.heaps.length || p.heaps.some((n) => !Number.isInteger(n) || n < 1)) throw new RangeError('덩어리의 크기는 1 이상이어야 합니다');
    return { p, heaps: [...p.heaps], turn: 0, last: [] };
  },
  // 덩어리의 순서는 승패와 상관없다
  key: (s) => `${s.turn}:${[...s.heaps].sort((a, b) => a - b).join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => s.heaps.flatMap((n, heap) => {
    const out: HeapsMove[] = [];
    for (let at = 0; at < n; at++) {
      if (!s.p.unequal) out.push({ heap, at, take: true });
      if (at && !(s.p.unequal && at * 2 === n)) out.push({ heap, at, take: false });
    }
    return out;
  }),
  play(s, m) {
    if (!heaps.moves(s).some((x) => x.heap === m.heap && x.at === m.at && x.take === m.take)) throw new Error('나눌 수 없는 자리입니다');
    const n = s.heaps[m.heap], parts = m.take ? (m.at ? [m.at] : []) : [m.at, n - m.at];
    return { p: s.p, heaps: [...s.heaps.slice(0, m.heap), ...parts, ...s.heaps.slice(m.heap + 1)], turn: (1 - s.turn) as Player, last: parts.map((_, i) => m.heap + i) };
  },
  outcome: (s) => (heaps.moves(s).length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ action: m.take ? 'take' : 'cut', by: s.turn }),
  label: (s, m) => (m.take ? `${s.heaps[m.heap]}-${s.heaps[m.heap] - m.at}` : `${s.heaps[m.heap]}:${m.at}/${s.heaps[m.heap] - m.at}`),
};
