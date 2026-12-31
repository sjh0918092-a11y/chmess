// 자리마다 하나씩 놓인 말을 옮기는 계열(자동차, 로봇, 광자)이 함께 쓰는 국면과, 만나면 둘 다 사라지는 옮기기.
import type { Player } from '../core/types';

/** at은 말이 있는 자리의 번호를 작은 것부터 적은 것이다 */
export interface TokenState { at: number[]; turn: Player; last: number }
export interface TokenMove { from: number; to: number }

/** 말 하나를 옮긴다. 이미 말이 있으면 둘 다 사라지고, 나가는 자리(exit)에 닿으면 그 말만 사라진다 */
export function collide(s: TokenState, { from, to }: TokenMove, exit: number): TokenState {
  const rest = s.at.filter((x) => x !== from);
  const at = to === exit ? rest : rest.includes(to) ? rest.filter((x) => x !== to) : [...rest, to].sort((a, b) => a - b);
  return { at, turn: (1 - s.turn) as Player, last: to };
}
