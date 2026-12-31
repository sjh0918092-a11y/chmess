// 계단: 한 계단의 보석을 하나 이상 골라 바로 아래 계단으로 내린다. 0단은 바닥이고, 바닥의 보석은 더 움직이지 않는다.
import type { GameFamily, Player } from '../core/types';

/** 1단부터 위로, 계단마다 놓인 보석의 수 */
export interface StaircaseParams { steps: number[] }
/** gems는 바닥(0단)부터 적는다. last는 방금 내려온 보석의 계단과 수 */
export interface StaircaseState { gems: number[]; turn: Player; last: { to: number; count: number } | null }
export interface StaircaseMove { from: number; count: number }

export const staircase: GameFamily<StaircaseState, StaircaseMove, StaircaseParams> = {
  id: 'staircase',
  init(p) {
    if (!p.steps.length || p.steps.some((n) => !Number.isInteger(n) || n < 0)) throw new RangeError('계단마다 보석의 수를 적어야 합니다');
    return { gems: [0, ...p.steps], turn: 0, last: null };
  },
  key: (s) => `${s.turn}:${s.gems.join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => s.gems.flatMap((n, from) => (from ? Array.from({ length: n }, (_, i) => ({ from, count: i + 1 })) : [])),
  play(s, { from, count }) {
    if (from < 1 || !(count >= 1 && count <= s.gems[from])) throw new Error('옮길 수 없는 보석입니다');
    const gems = [...s.gems];
    gems[from] -= count;
    gems[from - 1] += count;
    return { gems, turn: (1 - s.turn) as Player, last: { to: from - 1, count } };
  },
  outcome: (s) => (s.gems.some((n, i) => i > 0 && n > 0) ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m.from - 1], action: 'move', by: s.turn }),
  label: (_s, m) => `${m.from}:${m.count}`,
};
