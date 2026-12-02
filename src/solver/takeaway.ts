import type { Player } from '../core/types';
import { takeaway, type TakeawayState } from '../families/takeaway';
import { Solution } from './solution';

// 돌이 줄어드는 순서대로 계산한다. 전체 착수 그래프를 만들지 않는다.
// 이동 구간의 깊이 최솟값·최댓값을 단조 큐로 유지해 시간과 메모리를 O(n)으로 제한한다.
export function solveTakeaway(start: TakeawayState): Solution {
  const n = start.left, limit = start.p.maxTake;
  if (!Number.isInteger(n) || n < 0 || !Number.isInteger(limit) || limit < 1)
    throw new Error('돌 개수와 가져갈 개수를 확인해 주세요');
  const win = new Uint8Array(n + 1);
  const depth = new Int32Array(n + 1);
  win[0] = start.p.misere ? 1 : 0;
  const losing = new Int32Array(n + 1), winning = new Int32Array(n + 1);
  let loHead = 0, loTail = 0, hiHead = 0, hiTail = 0;
  for (let left = 1; left <= n; left++) {
    const child = left - 1;
    if (!win[child]) {
      while (loTail > loHead && depth[losing[loTail - 1]] >= depth[child]) loTail--;
      losing[loTail++] = child;
    } else {
      while (hiTail > hiHead && depth[winning[hiTail - 1]] <= depth[child]) hiTail--;
      winning[hiTail++] = child;
    }
    const first = left - limit;
    while (loHead < loTail && losing[loHead] < first) loHead++;
    while (hiHead < hiTail && winning[hiHead] < first) hiHead++;
    const canWin = loHead < loTail;
    win[left] = canWin ? 1 : 0;
    depth[left] = 1 + depth[canWin ? losing[loHead] : winning[hiHead]];
  }

  // 모든 잔여 개수와 양쪽 차례를 저장해 연구·연습의 모든 합법 수에 응답한다.
  const count = (n + 1) * 2;
  const index = new Map<string, number>();
  const winners = new Int8Array(count), depths = new Int32Array(count);
  for (let left = 0; left <= n; left++) {
    for (const turn of [0, 1] as const) {
      const i = left * 2 + turn;
      index.set(takeaway.key({ p: start.p, left, turn }), i);
      winners[i] = (win[left] ? turn : 1 - turn) as Player;
      depths[i] = depth[left];
    }
  }
  return new Solution(takeaway, index, winners, depths, count);
}
