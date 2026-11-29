// 범용 솔버: 시작 국면에서 닿는 모든 국면을 열거한 뒤 후퇴 분석으로 값을 정한다.
// 순환(반복 국면)이 있어도 동작하며, 끝까지 결정되지 않는 국면은 무승부로 판정한다.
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

export function solve(family: AnyFamily, start: unknown): Solution {
  const index = new Map<string, number>();
  const states: unknown[] = [];
  const children: number[][] = [];

  // 1) 열거
  const add = (s: unknown) => {
    const k = family.key(s);
    let i = index.get(k);
    if (i === undefined) { i = states.length; index.set(k, i); states.push(s); }
    return i;
  };
  add(start);
  for (let i = 0; i < states.length; i++) {
    const s = states[i];
    const ch: number[] = [];
    if (!family.outcome(s)) for (const m of family.moves(s)) ch.push(add(family.play(s, m)));
    children.push(ch);
  }

  const n = states.length;
  const preds: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) for (const c of children[i]) preds[c].push(i);

  // 2) 후퇴 분석
  const winner = new Int8Array(n).fill(-2); // -2 = 미정
  const depth = new Int32Array(n).fill(-1);
  const remaining = new Int32Array(n);
  const mover = new Int8Array(n);
  const queue: number[] = [];

  for (let i = 0; i < n; i++) {
    const s = states[i];
    mover[i] = family.toMove(s);
    remaining[i] = children[i].length;
    const o = family.outcome(s);
    if (o) {
      if ('winner' in o) { winner[i] = o.winner; depth[i] = 0; queue.push(i); }
      else winner[i] = -1;
    } else if (children[i].length === 0) {
      winner[i] = -1; // 둘 곳이 없는데 결과 규칙이 없으면 무승부
    }
  }

  for (let q = 0; q < queue.length; q++) {
    const c = queue[q];
    for (const p of preds[c]) {
      if (winner[p] !== -2) continue;
      if (winner[c] === mover[p]) {
        winner[p] = mover[p]; depth[p] = depth[c] + 1; queue.push(p);
      } else if (--remaining[p] === 0) {
        winner[p] = 1 - mover[p]; depth[p] = depth[c] + 1; queue.push(p);
      }
    }
  }
  for (let i = 0; i < n; i++) if (winner[i] === -2) winner[i] = -1;

  return new Solution(family, index, winner, depth, n);
}
