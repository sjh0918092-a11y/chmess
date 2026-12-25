// 중독(독이 든 초콜릿): 남은 조각 하나를 골라, 그 조각을 왼쪽 아래 모서리로 하는 직사각형 안의 조각을 모두 먹는다.
// 왼쪽 아래 조각에 독이 있고, 독을 먹는 쪽이 진다.
import type { GameFamily, Player } from '../core/types';

export interface ChompParams { rows: number; cols: number }
/** heights[c]: c열에 아래에서부터 남은 조각 수. 왼쪽에서 오른쪽으로 늘지 않는다. */
export interface ChompState { p: ChompParams; heights: number[]; turn: Player }

/** 칸 번호(위 행부터, 왼쪽부터)를 열과 아래에서부터의 높이로 */
const place = (p: ChompParams, i: number) => ({ col: i % p.cols, y: p.rows - 1 - Math.floor(i / p.cols) });

export const chompPoison = (p: ChompParams) => (p.rows - 1) * p.cols;
export const chompHas = (s: ChompState, i: number) => { const { col, y } = place(s.p, i); return y < s.heights[col]; };
/** 이 칸을 고르면 먹히는 칸인가 */
export const chompBites = (p: ChompParams, pick: number, i: number) => {
  const a = place(p, pick), b = place(p, i);
  return b.col >= a.col && b.y >= a.y;
};

export const chomp: GameFamily<ChompState, number, ChompParams> = {
  id: 'chomp',
  init(p) {
    if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 1 || p.cols < 1)
      throw new Error('판 크기는 양의 정수여야 합니다');
    return { p, heights: Array(p.cols).fill(p.rows), turn: 0 };
  },
  key: (s) => `${s.turn}:${s.heights.join(',')}`,
  toMove: (s) => s.turn,
  moves(s) {
    if (chomp.outcome(s)) return [];
    const out: number[] = [];
    for (let i = 0; i < s.p.rows * s.p.cols; i++) if (chompHas(s, i)) out.push(i);
    return out;
  },
  play(s, m) {
    if (chomp.outcome(s) || !chompHas(s, m)) throw new Error('먹을 수 없는 조각입니다');
    const { col, y } = place(s.p, m);
    const heights = s.heights.map((h, c) => (c >= col ? Math.min(h, y) : h));
    return { p: s.p, heights, turn: (1 - s.turn) as Player };
  },
  // 독(왼쪽 아래)을 먹었으면 방금 먹은 쪽이 진다.
  outcome: (s) => (s.heights[0] === 0 ? { winner: s.turn } : null),
  effect: (_before, m) => ({ placed: [m], action: 'eat' }),
  label: (s, m) => String.fromCharCode(97 + m % s.p.cols) + String(s.p.rows - Math.floor(m / s.p.cols)),
};
