import type { Player } from '../core/types';
import { chocobreak, type ChocoBreakState } from '../families/chocobreak';
import { Solution, type Value } from './solution';

/**
 * 초콜릿 쪼개기 전용 계산. 한 번 쪼갤 때마다 조각이 정확히 1개 늘므로 남은 쪼개기 횟수는
 * (칸 수 − 조각 수)로 정해져 있고, 어떻게 두든 그만큼 두고 끝난다. 국면을 열거하지 않고 이 값의 홀짝으로 정한다.
 */
class ChocoBreakSolution extends Solution {
  constructor(cells: number) {
    super(chocobreak, new Map(), new Int8Array(0), new Int32Array(0), cells);
  }
  override value(raw: unknown): Value {
    const s = raw as ChocoBreakState;
    const left = s.p.rows * s.p.cols - s.pieces.length;
    const mover = s.turn;
    const winner = (left % 2 === 1 ? mover : 1 - mover) as Player;
    return { winner, depth: left };
  }
}

export function solveChocoBreak(start: ChocoBreakState): Solution {
  return new ChocoBreakSolution(start.p.rows * start.p.cols);
}
