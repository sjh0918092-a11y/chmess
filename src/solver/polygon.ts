import type { Player } from '../core/types';
import { polygon, type PolygonState } from '../families/polygon';
import { Solution, type Value } from './solution';

/**
 * 다각형 자르기 전용 계산. 엇갈리지 않는 대각선을 더 그을 수 없을 때까지 그으면 언제나 삼각분할이 되고,
 * 볼록 n각형의 삼각분할은 대각선이 n − 3개다. 그러니 어떻게 두든 n − 3수 만에 끝나며, 남은 수의 홀짝으로 정한다.
 */
class PolygonSolution extends Solution {
  constructor(total: number) {
    super(polygon, new Map(), new Int8Array(0), new Int32Array(0), total);
  }
  override value(raw: unknown): Value {
    const s = raw as PolygonState;
    const left = s.p.n - 3 - s.diags.length;
    const winner = (left % 2 === 1 ? s.turn : 1 - s.turn) as Player;
    return { winner, depth: left };
  }
}

export function solvePolygon(start: PolygonState): Solution {
  return new PolygonSolution(start.p.n - 3 - start.diags.length + 1);
}
