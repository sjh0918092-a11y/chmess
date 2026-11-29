// 끈질긴 AI: 솔버 값을 바탕으로 수를 고른다.
// - 이기는 국면: 가장 빨리 이기는 수 (반복 국면으로 빠져나가지 못하게)
// - 비기는 국면: 상대가 지지 않는 응수의 비율이 가장 낮은 수 (실수를 유도)
// - 지는 국면: 상대가 이기는 응수가 가장 적은 수, 같으면 가장 오래 버티는 수
// 조건이 같은 수끼리는 무작위로 고른다 (수순 암기 방지).
import type { AnyFamily, Player } from '../core/types';
import type { Solution } from '../solver/retrograde';

type Rng = () => number;

export function pick<T>(xs: T[], rng: Rng = Math.random): T {
  return xs[Math.floor(rng() * xs.length)];
}

function bestBy<T>(xs: T[], score: (x: T) => number): T[] {
  let best = -Infinity; let out: T[] = [];
  for (const x of xs) {
    const v = score(x);
    if (v > best) { best = v; out = [x]; } else if (v === best) out.push(x);
  }
  return out;
}

export interface Candidates {
  /** 끈질긴 정책 기준 가장 좋은 수들 */
  best: unknown[];
  /** 결과(승/무/패)를 바꾸지 않는 수 전부. 증명 재대결에서 다른 갈래로 비틀 때 쓴다 */
  equal: unknown[];
}

export function candidates(family: AnyFamily, sol: Solution, s: unknown): Candidates {
  const me = family.toMove(s) as Player;
  const opp = (1 - me) as Player;
  const options = family.moves(s).map((m) => {
    const next = family.play(s, m);
    return { m, next, v: sol.value(next) };
  });
  if (options.length === 0) throw new Error('둘 수 있는 수가 없습니다');
  const ms = (xs: typeof options) => xs.map((o) => o.m);

  const wins = options.filter((o) => o.v.winner === me);
  if (wins.length) {
    const fastest = bestBy(wins, (o) => -o.v.depth);
    return { best: ms(fastest), equal: ms(fastest) };
  }

  const replies = (next: unknown, ok: (w: number) => boolean) => {
    let n = 0, total = 0;
    for (const r of family.moves(next)) {
      total++;
      if (ok(sol.value(family.play(next, r)).winner)) n++;
    }
    return { n, total };
  };

  const draws = options.filter((o) => o.v.winner === -1);
  if (draws.length) {
    const best = bestBy(draws, (o) => {
      if (family.outcome(o.next)) return -2; // 바로 끝나는 무승부는 실수할 여지가 없다
      const { n, total } = replies(o.next, (w) => w !== me);
      return -(n / total);
    });
    return { best: ms(best), equal: ms(draws) };
  }

  const alive = options.filter((o) => !family.outcome(o.next));
  const fewest = bestBy(options, (o) =>
    family.outcome(o.next) ? -Infinity : -replies(o.next, (w) => w === opp).n);
  const best = bestBy(fewest, (o) => o.v.depth);
  return { best: ms(best), equal: ms(alive.length ? alive : options) };
}

export function chooseMove(family: AnyFamily, sol: Solution, s: unknown, rng: Rng = Math.random): unknown {
  return pick(candidates(family, sol, s).best, rng);
}
