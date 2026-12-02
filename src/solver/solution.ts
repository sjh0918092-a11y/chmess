import type { AnyFamily, Player, Verdict } from '../core/types';

export interface Value {
  /** -1 = 무승부, 0 = 선공 승, 1 = 후공 승 */
  winner: -1 | Player;
  /** 결정까지 남은 수 (최선 진행 기준). 무승부는 -1 */
  depth: number;
}

export class Solution {
  constructor(
    private family: AnyFamily,
    private index: Map<string, number>,
    private winner: Int8Array,
    private depth: Int32Array,
    readonly stateCount: number,
  ) {}

  value(s: unknown): Value {
    const i = this.index.get(this.family.key(s));
    if (i === undefined) throw new Error('솔버가 모르는 국면입니다');
    return { winner: this.winner[i] as Value['winner'], depth: this.depth[i] };
  }

  verdict(start: unknown): Verdict {
    const v = this.value(start);
    return v.winner === -1 ? 'DRAW' : v.winner === 0 ? 'FIRST' : 'SECOND';
  }
}

