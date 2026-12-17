// 솔버 값을 바탕으로 매 차례 수를 고른다. 이전 대국 기록이나 가중치는 쓰지 않는다.
// - 이기는 국면: 가장 빨리 이기는 수 (반복 국면으로 빠져나가지 못하게)
// - 비기는 국면: 무승부를 유지하는 수 중 균등 무작위
// - 지는 국면: 가능한 수 중 균등 무작위. 단, 다른 수가 있으면 상대가 바로 다음 수로 이기는 수는 뺀다
// 무승부·필패에서는 바로 끝나는 수보다 계속 진행하는 수를 우선한다.
import type { AnyFamily, Player } from '../core/types';
import type { Solution } from '../solver/retrograde';

type Rng = () => number;

function pick<T>(xs: T[], rng: Rng): T {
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

export function chooseMove(family: AnyFamily, sol: Solution, s: unknown, rng: Rng = Math.random): unknown {
  const finish = (m: unknown) => family.refineBotMove ? family.refineBotMove(s, m) : m;
  const me = family.toMove(s) as Player;
  const options = family.moves(s).map((m) => {
    const next = family.play(s, m);
    return { m, next, v: sol.value(next) };
  });
  if (options.length === 0) throw new Error('둘 수 있는 수가 없습니다');
  const wins = options.filter((o) => o.v.winner === me);
  if (wins.length) {
    const fastest = bestBy(wins, (o) => -o.v.depth);
    return finish(pick(fastest, rng).m);
  }

  const draws = options.filter((o) => o.v.winner === -1);
  const choices = draws.length ? draws : options;
  // 직접 그리는 계열은 moves()가 전체 합법 수가 아니므로 종료를 outcome으로 판단한다.
  const ongoing = choices.filter((o) => !family.outcome(o.next) && (family.isLegal || family.moves(o.next).length > 0));
  const pool = ongoing.length ? ongoing : choices;
  if (draws.length) return finish(pick(pool, rng).m);
  // 필패: 상대에게 한 수 만에 이기는 수를 내주는 수(상대 최단 승리가 1수)는 대안이 있으면 피한다.
  const notImmediate = pool.filter((o) => o.v.depth > 1);
  return finish(pick(notImmediate.length ? notImmediate : pool, rng).m);
}
