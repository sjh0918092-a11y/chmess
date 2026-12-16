import type { Player } from '../core/types';
import { brussels, type BrusselsState } from '../families/brussels';
import { Solution, type Value } from './solution';

/**
 * 브뤼셀 새싹 전용 계산. 십자가 n개면 어떻게 두든 정확히 5n − 2수 만에 끝난다
 * (빈 팔 수는 늘 4n으로 같고, 오일러 공식으로 끝나는 국면의 수가 정해진다). 남은 수의 홀짝으로 정한다.
 */
class BrusselsSolution extends Solution {
  constructor(total: number) {
    super(brussels, new Map(), new Int8Array(0), new Int32Array(0), total);
  }
  override value(raw: unknown): Value {
    const s = raw as BrusselsState;
    const left = 5 * s.p.crosses - 2 - s.n;
    const winner = (left % 2 === 1 ? s.turn : 1 - s.turn) as Player;
    return { winner, depth: left };
  }
}

export function solveBrussels(start: BrusselsState): Solution {
  return new BrusselsSolution(5 * start.p.crosses - 2 - start.n + 1);
}
