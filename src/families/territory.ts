// 편 가르기: 빈칸에 돌을 놓되, 상대 돌과 가로·세로로 맞닿는 칸에는 놓을 수 없다. 자기 돌과는 맞닿아도 된다.
import type { GameFamily, Player } from '../core/types';
import type { SpacingParams, SpacingState } from './spacing';

/** 놓인 돌을 화면에 그리는 방식이 따로따로와 같아 국면 모양을 함께 쓴다. */
export const territory: GameFamily<SpacingState, number, SpacingParams> = {
  id: 'territory',
  init(p) {
    if (p.rows * p.cols > 20) throw new RangeError('편 가르기는 20칸 이하의 판만 지원합니다');
    return { p, cells: new Int8Array(p.rows * p.cols).fill(-1), occupied: 0, turn: 0 };
  },
  // 따로따로와 달리 돌의 주인이 합법 수를 정한다.
  key: (s) => `${s.turn}:${Array.from(s.cells, (v) => v + 1).join('')}`,
  toMove: (s) => s.turn,
  moves(s) {
    const { rows, cols } = s.p;
    const foe = 1 - s.turn;
    const out: number[] = [];
    for (let i = 0; i < rows * cols; i++) {
      if (s.cells[i] !== -1) continue;
      const r = Math.floor(i / cols), c = i % cols;
      if (r > 0 && s.cells[i - cols] === foe) continue;
      if (r + 1 < rows && s.cells[i + cols] === foe) continue;
      if (c > 0 && s.cells[i - 1] === foe) continue;
      if (c + 1 < cols && s.cells[i + 1] === foe) continue;
      out.push(i);
    }
    return out;
  },
  play(s, m) {
    if (!territory.moves(s).includes(m)) throw new Error('놓을 수 없는 칸입니다');
    const cells = s.cells.slice();
    cells[m] = s.turn;
    return { p: s.p, cells, occupied: s.occupied | (1 << m), turn: (1 - s.turn) as Player };
  },
  outcome: (s) => (territory.moves(s).length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m], by: s.turn }),
  label: (s, m) => String.fromCharCode(97 + m % s.p.cols) + (s.p.rows - Math.floor(m / s.p.cols)),
};
