// 나뭇가지: 한 자리의 보석을 하나 이상 골라, 바로 이어진 아래 자리로 내린다. 0번은 뿌리고, 뿌리의 보석은 더 움직이지 않는다.
import type { GameFamily, Player } from '../core/types';

/** parent[i]는 i번 자리의 바로 아래 자리. 늘 더 작은 번호이고, 뿌리는 -1이다 */
export interface BranchesParams { nodes: [number, number][]; parent: number[]; gems: number[] }
export interface BranchesState { p: BranchesParams; gems: number[]; turn: Player; last: { to: number; count: number } | null }
export interface BranchesMove { from: number; count: number }

export const branches: GameFamily<BranchesState, BranchesMove, BranchesParams> = {
  id: 'branches',
  init(p) {
    if (p.parent.length !== p.nodes.length || p.gems.length !== p.nodes.length || p.parent.some((q, i) => (i ? q < 0 || q >= i : q !== -1))) throw new RangeError('자리마다 더 작은 번호의 아래 자리가 있어야 합니다');
    return { p, gems: [...p.gems], turn: 0, last: null };
  },
  key: (s) => `${s.turn}:${s.gems.join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => s.gems.flatMap((n, i) => (i ? Array.from({ length: n }, (_, k) => ({ from: i, count: k + 1 })) : [])),
  play(s, { from, count }) {
    if (from < 1 || !(count >= 1 && count <= s.gems[from])) throw new Error('옮길 수 없는 보석입니다');
    const gems = [...s.gems], to = s.p.parent[from];
    gems[from] -= count;
    gems[to] += count;
    return { p: s.p, gems, turn: (1 - s.turn) as Player, last: { to, count } };
  },
  outcome: (s) => (s.gems.some((n, i) => i > 0 && n > 0) ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [s.p.parent[m.from]], action: 'move', by: s.turn }),
  label: (_s, m) => `${m.from}:${m.count}`,
};
