// 두 무더기에서 한 곳을 골라 원하는 개수만큼 줍는다.
import type { GameFamily, Outcome, Player } from '../core/types';

export interface TwoPilesParams { piles: [number, number] }
export interface TwoPilesState { p: TwoPilesParams; piles: [number, number]; turn: Player }
export interface TwoPilesMove { pile: 0 | 1; take: number }

export const twopiles: GameFamily<TwoPilesState, TwoPilesMove, TwoPilesParams> = {
  id: 'twopiles',
  init: (p) => ({ p, piles: [...p.piles], turn: 0 }),
  key: (s) => `${s.turn}:${s.piles.join(',')}`,
  toMove: (s) => s.turn,
  moves(s) {
    return ([0, 1] as const).flatMap((pile) =>
      Array.from({ length: s.piles[pile] }, (_, i) => ({ pile, take: i + 1 })));
  },
  play(s, m) {
    const piles: [number, number] = [...s.piles];
    piles[m.pile] -= m.take;
    return { p: s.p, piles, turn: (1 - s.turn) as Player };
  },
  outcome(s): Outcome | null {
    return s.piles.every((n) => n === 0) ? { winner: (1 - s.turn) as Player } : null;
  },
  label: (_s, m) => `${m.pile === 0 ? '왼쪽' : '오른쪽'} ${m.take}개`,
};
