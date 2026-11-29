// 해설용 분석: 최선 첫수(값을 유지하는 수)를 찾는다.
import type { AnyFamily } from '../core/types';
import type { Solution } from './retrograde';

export function keyMoves(family: AnyFamily, sol: Solution, s: unknown): { moves: unknown[]; all: boolean } {
  const target = sol.value(s).winner;
  const all = family.moves(s);
  const moves = all.filter((m) => sol.value(family.play(s, m)).winner === target);
  return { moves, all: moves.length === all.length };
}
