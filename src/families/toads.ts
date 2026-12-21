// 개구리와 두꺼비: 한 줄에서 선공의 개구리는 오른쪽으로만, 후공의 두꺼비는 왼쪽으로만 간다.
// 앞 칸이 비었으면 한 칸 가고, 앞에 상대가 하나 있고 그 너머가 비었으면 뛰어넘는다. 움직일 수 없는 쪽이 진다.
// 말마다 갈 수 있는 곳은 많아야 하나이므로, 수는 움직일 말이 있는 칸 번호다.
import type { GameFamily, Player } from '../core/types';

/** 왼쪽부터 T 선공(개구리), F 후공(두꺼비), . 빈칸. 처음엔 선공이 두꺼비라 글자가 이렇게 남았다 */
export interface ToadsParams { board: string }
export interface ToadsState { p: ToadsParams; cells: string; turn: Player; last: number }

/** 칸 i의 말이 갈 칸. 차례가 아니거나 막혔으면 -1 */
export function toadTarget(s: ToadsState, i: number): number {
  const me = s.turn === 0 ? 'T' : 'F', foe = s.turn === 0 ? 'F' : 'T', d = s.turn === 0 ? 1 : -1;
  if (s.cells[i] !== me) return -1;
  if (s.cells[i + d] === '.') return i + d;
  return s.cells[i + d] === foe && s.cells[i + 2 * d] === '.' ? i + 2 * d : -1;
}
const name = (i: number) => String.fromCharCode(97 + i);

export const toads: GameFamily<ToadsState, number, ToadsParams> = {
  id: 'toads',
  init(p) {
    if (!/^[TF.]{2,20}$/.test(p.board)) throw new Error('판은 T, F, .으로 된 2~20칸이어야 합니다');
    return { p, cells: p.board, turn: 0, last: -1 };
  },
  key: (s) => `${s.turn}:${s.cells}`,
  toMove: (s) => s.turn,
  moves: (s) => Array.from(s.cells, (_, i) => i).filter((i) => toadTarget(s, i) >= 0),
  play(s, m) {
    const to = toadTarget(s, m);
    if (to < 0) throw new Error('움직일 수 없는 말입니다');
    const cells = [...s.cells];
    cells[to] = cells[m];
    cells[m] = '.';
    return { p: s.p, cells: cells.join(''), turn: (1 - s.turn) as Player, last: to };
  },
  outcome: (s) => (toads.moves(s).length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [toadTarget(s, m)], action: 'move', by: s.turn }),
  label: (s, m) => `${name(m)}-${name(toadTarget(s, m))}`,
};
