// 가로 세로 도미노: 한쪽은 도미노를 가로로, 다른 쪽은 세로로만 놓는다. 보통 선공이 가로다. 놓을 자리가 없는 쪽이 진다.
// 칸 번호는 위 행부터 i = 행 × cols + 열. 수는 도미노가 덮는 두 칸 중 위쪽(세로)·왼쪽(가로) 칸 번호이고, 방향은 차례로 정해진다.
import type { GameFamily, Player } from '../core/types';

export interface DomineeringParams {
  rows: number;
  cols: number;
  /** 선공이 세로, 후공이 가로로 놓는다 */
  verticalFirst?: boolean;
}
export interface DomineeringState {
  p: DomineeringParams;
  /** 덮인 칸 비트 마스크 */
  filled: number;
  /** 놓인 도미노: [위·왼쪽 칸, 놓은 쪽] */
  pieces: [number, Player][];
  turn: Player;
}

/** 그 쪽이 가로로 놓는가 */
export const isHorizontal = (p: DomineeringParams, by: Player) => (by === 0) !== !!p.verticalFirst;

/** 수 m과 함께 덮는 다른 칸 */
export const partner = (p: DomineeringParams, by: Player, m: number) => (isHorizontal(p, by) ? m + 1 : m + p.cols);

export const cellLabel = (p: DomineeringParams, i: number) =>
  String.fromCharCode(97 + (i % p.cols)) + (p.rows - Math.floor(i / p.cols));

export function canPlace(s: DomineeringState, m: number, by: Player = s.turn): boolean {
  const { rows, cols } = s.p;
  if (!Number.isInteger(m) || m < 0 || m >= rows * cols) return false;
  if (isHorizontal(s.p, by) ? m % cols === cols - 1 : Math.floor(m / cols) === rows - 1) return false;
  const o = partner(s.p, by, m);
  return !(s.filled >> m & 1) && !(s.filled >> o & 1);
}

export const domineering: GameFamily<DomineeringState, number, DomineeringParams> = {
  id: 'domineering',
  init(p) {
    if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 1 || p.cols < 1)
      throw new Error('판 크기는 양의 정수여야 합니다');
    if (p.rows * p.cols > 30) throw new RangeError('가로 세로 도미노는 30칸 이하의 판만 지원합니다(비트 마스크)');
    return { p, filled: 0, pieces: [], turn: 0 };
  },
  key: (s) => `${s.turn}:${s.filled}`,
  toMove: (s) => s.turn,
  moves(s) {
    const out: number[] = [];
    for (let m = 0; m < s.p.rows * s.p.cols; m++) if (canPlace(s, m)) out.push(m);
    return out;
  },
  play(s, m) {
    if (!canPlace(s, m)) throw new Error('놓을 수 없는 자리입니다');
    const o = partner(s.p, s.turn, m);
    return { p: s.p, filled: s.filled | (1 << m) | (1 << o), pieces: [...s.pieces, [m, s.turn]], turn: (1 - s.turn) as Player };
  },
  outcome: (s) => (domineering.moves(s).length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m, partner(s.p, s.turn, m)], by: s.turn }),
  /** 가로는 왼쪽부터 'a1-b1', 세로는 아래부터 'a1-a2' */
  label: (s, m) => isHorizontal(s.p, s.turn)
    ? `${cellLabel(s.p, m)}-${cellLabel(s.p, m + 1)}`
    : `${cellLabel(s.p, m + s.p.cols)}-${cellLabel(s.p, m)}`,
};
