import type { GameFamily, Player } from '../core/types';

export interface KeyholeParams { rows: number; cols: number }
export interface KeyholeState { p: KeyholeParams; at: number; turn: Player }

export const keyhole: GameFamily<KeyholeState, number, KeyholeParams> = {
  id: 'keyhole',
  init(p) {
    if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 1 || p.cols < 1)
      throw new Error('판 크기는 양의 정수여야 합니다');
    return { p, at: (p.rows - 1) * p.cols, turn: 0 };
  },
  key: (s) => `${s.turn}:${s.at}`,
  toMove: (s) => s.turn,
  moves(s) {
    if (keyhole.outcome(s)) return [];
    const row = Math.floor(s.at / s.p.cols), col = s.at % s.p.cols;
    const moves: number[] = [];
    if (col + 1 < s.p.cols) moves.push(s.at + 1);
    if (row > 0) moves.push(s.at - s.p.cols);
    if (row > 0 && col + 1 < s.p.cols) moves.push(s.at - s.p.cols + 1);
    return moves;
  },
  play(s, at) {
    if (!keyhole.moves(s).includes(at)) throw new Error('옮길 수 없는 칸입니다');
    return { p: s.p, at, turn: (1 - s.turn) as Player };
  },
  outcome: (s) => s.at === s.p.cols - 1 ? { winner: (1 - s.turn) as Player } : null,
  effect: (_before, at) => ({ placed: [at], action: 'move' }),
  label: (s, at) => String.fromCharCode(97 + at % s.p.cols) + String(s.p.rows - Math.floor(at / s.p.cols)),
};
