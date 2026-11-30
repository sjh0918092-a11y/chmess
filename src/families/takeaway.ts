// 돌 가져가기 계열: 돌 n개에서 번갈아 1~maxTake개를 가져간다.
// 기본은 마지막 돌을 가져가는 쪽이 승리, misere면 마지막 돌을 가져가는 쪽이 패배.
import type { GameFamily, Outcome, Player } from '../core/types';

export interface TakeawayParams {
  n: number;
  maxTake: number;
  misere?: boolean;
}

export interface TakeawayState {
  p: TakeawayParams;
  left: number;
  turn: Player;
}

export const takeaway: GameFamily<TakeawayState, number, TakeawayParams> = {
  id: 'takeaway',
  canDraw: false,

  init: (p) => ({ p, left: p.n, turn: 0 }),
  key: (s) => `${s.turn}:${s.left}`,
  toMove: (s) => s.turn,

  moves(s) {
    const out: number[] = [];
    for (let k = 1; k <= Math.min(s.p.maxTake, s.left); k++) out.push(k);
    return out;
  },

  play: (s, k) => ({ p: s.p, left: s.left - k, turn: (1 - s.turn) as Player }),

  outcome(s): Outcome | null {
    if (s.left > 0) return null;
    // 방금 둔 쪽(지금 차례가 아닌 쪽)이 마지막 돌을 가져갔다
    const last = (1 - s.turn) as Player;
    return { winner: s.p.misere ? s.turn : last };
  },

  effect: (before, k) => ({ action: 'take', by: before.turn, captured: Array.from({ length: k }, (_, i) => before.left - 1 - i) }),

  label: (_s, k) => `${k}개`,
};
