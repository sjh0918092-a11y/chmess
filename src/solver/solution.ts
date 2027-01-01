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

  /** 값을 아는 국면인가. 차례를 넘기면 처음에 푼 범위를 벗어날 수 있다. 홀짝으로 셈하는 계열은 모두 안다 */
  knows(s: unknown): boolean { return !this.index.size || this.index.has(this.family.key(s)); }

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

