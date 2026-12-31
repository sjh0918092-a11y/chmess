// 추월: 말 하나를 왼쪽의 빈칸으로 옮긴다. 다른 말을 지나칠 수 있지만 겹칠 수는 없다.
import type { GameFamily, Player } from '../core/types';
import type { TokenMove, TokenState } from './tokens';

export interface WelterParams { length: number; pieces: number[] }

export const welter: GameFamily<TokenState, TokenMove, WelterParams> = {
  id: 'welter',
  init(p) {
    if (new Set(p.pieces).size !== p.pieces.length || p.pieces.some((x) => !Number.isInteger(x) || x < 0 || x >= p.length)) throw new RangeError('말은 판 안에 겹치지 않게 두어야 합니다');
    return { at: [...p.pieces].sort((a, b) => a - b), turn: 0, last: -1 };
  },
  key: (s) => `${s.turn}:${s.at.join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => s.at.flatMap((from) => Array.from({ length: from }, (_, k) => ({ from, to: from - k - 1 })).filter((m) => !s.at.includes(m.to))),
  play(s, { from, to }) {
    if (!s.at.includes(from) || to < 0 || to >= from || s.at.includes(to)) throw new Error('옮길 수 없는 칸입니다');
    return { at: s.at.map((x) => (x === from ? to : x)).sort((a, b) => a - b), turn: (1 - s.turn) as Player, last: to };
  },
  outcome: (s) => (welter.moves(s).length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m.to], action: 'move', by: s.turn }),
  label: (_s, m) => `${m.from + 1}-${m.to + 1}`,
};
