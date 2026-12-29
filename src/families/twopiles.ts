// 무더기 두세 개 중 한 곳을 골라 원하는 개수만큼 줍는다. 저장한 기보가 이어지도록 계열 ID는 twopiles로 둔다.
import type { GameFamily, Outcome, Player } from '../core/types';

export interface TwoPilesParams { piles: number[] }
export interface TwoPilesState { p: TwoPilesParams; piles: number[]; turn: Player }
export interface TwoPilesMove { pile: number; take: number }

const NAMES: Record<number, string[]> = { 2: ['위턱', '아래턱'], 3: ['왼쪽', '가운데', '오른쪽'] };

/** 기보에 적는 무더기의 이름: 위(up)·아래(down), 왼쪽(left)·가운데(middle)·오른쪽(right) */
const MARKS: Record<number, string> = { 2: 'ud', 3: 'lmr' };

/** 두 무더기는 위턱·아래턱, 세 무더기는 왼쪽부터 */
export const pileName = (count: number, i: number): string => NAMES[count][i];

export const twopiles: GameFamily<TwoPilesState, TwoPilesMove, TwoPilesParams> = {
  id: 'twopiles',
  init(p) {
    if (!NAMES[p.piles.length]) throw new RangeError('무더기는 2~3개여야 합니다');
    return { p, piles: [...p.piles], turn: 0 };
  },
  key: (s) => `${s.turn}:${s.piles.join(',')}`,
  toMove: (s) => s.turn,
  moves(s) {
    return s.piles.flatMap((n, pile) => Array.from({ length: n }, (_, i) => ({ pile, take: i + 1 })));
  },
  play(s, m) {
    const piles = [...s.piles];
    piles[m.pile] -= m.take;
    return { p: s.p, piles, turn: (1 - s.turn) as Player };
  },
  outcome(s): Outcome | null {
    return s.piles.every((n) => n === 0) ? { winner: (1 - s.turn) as Player } : null;
  },
  label: (s, m) => `${MARKS[s.piles.length][m.pile]}${m.take}`,
};
