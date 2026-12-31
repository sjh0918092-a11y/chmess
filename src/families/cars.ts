// 간격: 한 줄에 선 자동차 하나를 왼쪽의 빈칸으로 원하는 만큼 옮긴다. 다른 자동차를 지나치거나 겹칠 수 없다.
import type { GameFamily, Player } from '../core/types';
import type { TokenMove, TokenState } from './tokens';

/** cars는 0부터 센 칸 번호를 왼쪽부터 적는다 */
export interface CarsParams { length: number; cars: number[] }

export const cars: GameFamily<TokenState, TokenMove, CarsParams> = {
  id: 'cars',
  init(p) {
    if (p.cars.some((c, i) => !Number.isInteger(c) || c <= (p.cars[i - 1] ?? -1) || c >= p.length)) throw new RangeError('자동차는 판 안에 겹치지 않게 왼쪽부터 적어야 합니다');
    return { at: [...p.cars], turn: 0, last: -1 };
  },
  key: (s) => `${s.turn}:${s.at.join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => s.at.flatMap((from, i) => {
    const wall = s.at[i - 1] ?? -1;
    return Array.from({ length: from - wall - 1 }, (_, k) => ({ from, to: from - k - 1 }));
  }),
  play(s, { from, to }) {
    const i = s.at.indexOf(from);
    if (i < 0 || to >= from || to <= (s.at[i - 1] ?? -1)) throw new Error('옮길 수 없는 칸입니다');
    return { at: s.at.map((c) => (c === from ? to : c)), turn: (1 - s.turn) as Player, last: to };
  },
  outcome: (s) => (s.at.some((c, i) => c !== i) ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m.to], action: 'move', by: s.turn }),
  label: (_s, m) => `${m.from + 1}-${m.to + 1}`,
};
