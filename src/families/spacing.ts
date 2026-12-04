// 빈칸에 놓되, 이미 놓인 돌과 가로·세로로 맞닿을 수 없다.
import type { GameFamily, Outcome, Player } from '../core/types';

export interface SpacingParams { rows: number; cols: number; preset?: number[] }
export interface SpacingState {
  p: SpacingParams;
  cells: Int8Array;
  occupied: number;
  turn: Player;
}

export const spacing: GameFamily<SpacingState, number, SpacingParams> = {
  id: 'spacing',
  init(p) {
    if (p.rows * p.cols > 32)
      throw new RangeError('따로따로는 32비트 점유 마스크를 사용하므로 32칸 이하의 판만 지원합니다. 33칸 이상에서는 국면 키가 충돌합니다.');
    const cells = new Int8Array(p.rows * p.cols).fill(-1);
    let occupied = 0;
    for (const i of p.preset ?? []) { cells[i] = 0; occupied |= 1 << i; }
    return { p, cells, occupied, turn: 0 };
  },
  // 돌의 주인은 합법 수와 승패에 영향을 주지 않는다.
  key: (s) => `${s.turn}:${s.occupied}`,
  toMove: (s) => s.turn,
  moves(s) {
    const out: number[] = [];
    const { rows, cols } = s.p;
    for (let i = 0; i < rows * cols; i++) {
      if (s.cells[i] !== -1) continue;
      const r = Math.floor(i / cols), c = i % cols;
      if (r > 0 && s.cells[i - cols] !== -1) continue;
      if (r + 1 < rows && s.cells[i + cols] !== -1) continue;
      if (c > 0 && s.cells[i - 1] !== -1) continue;
      if (c + 1 < cols && s.cells[i + 1] !== -1) continue;
      out.push(i);
    }
    return out;
  },
  play(s, m) {
    const cells = s.cells.slice();
    cells[m] = s.turn;
    return { p: s.p, cells, occupied: s.occupied | (1 << m), turn: (1 - s.turn) as Player };
  },
  outcome(s): Outcome | null {
    return spacing.moves(s).length ? null : { winner: (1 - s.turn) as Player };
  },
  effect: (s, m) => ({ placed: [m], by: s.turn }),
  label: (s, m) => String.fromCharCode(97 + m % s.p.cols) + (s.p.rows - Math.floor(m / s.p.cols)),
};
