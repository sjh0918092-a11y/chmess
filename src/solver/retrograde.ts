// 범용 솔버: 시작 국면에서 닿는 모든 국면을 열거한 뒤 후퇴 분석으로 값을 정한다.
// 순환(반복 국면)이 있어도 동작하며, 끝까지 결정되지 않는 국면은 무승부로 판정한다.
import type { AnyFamily } from '../core/types';
import { takeaway, type TakeawayState } from '../families/takeaway';
import { Solution } from './solution';
import { solveTakeaway } from './takeaway';
import { chocobreak, type ChocoBreakState } from '../families/chocobreak';
import { solveChocoBreak } from './chocobreak';
import { brussels, type BrusselsState } from '../families/brussels';
import { solveBrussels } from './brussels';
import { polygon, type PolygonState } from '../families/polygon';
import { solvePolygon } from './polygon';
export { Solution, type Value } from './solution';

export function solve(family: AnyFamily, start: unknown): Solution {
  if (family === takeaway && (start as TakeawayState).left > 256)
    return solveTakeaway(start as TakeawayState);
  // 큰 초콜릿은 조각 크기 묶음만 해도 국면이 너무 많다. 결과는 남은 쪼개기 횟수의 홀짝으로 정해진다.
  if (family === chocobreak) {
    const p = (start as ChocoBreakState).p;
    if (p.rows * p.cols > 48) return solveChocoBreak(start as ChocoBreakState);
  }
  // 브뤼셀 새싹은 선을 어디로 긋느냐에 따라 국면이 끝없이 많다. 결과는 남은 수의 홀짝으로 정해진다.
  if (family === brussels) return solveBrussels(start as BrusselsState);
  // 다각형 자르기도 대각선을 고르는 순서마다 국면이 갈라져 너무 많다. 결과는 남은 대각선 수(n − 3 − 그은 수)의 홀짝으로 정해진다.
  if (family === polygon) return solvePolygon(start as PolygonState);
  return solveRetrograde(family, start);
}

export function solveRetrograde(family: AnyFamily, start: unknown): Solution {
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
