// 런의 판을 뽑는다. 자리마다 정해진 난이도에 가까운 판을 고르되, 한 런에 같은 판은 두 번 나오지 않고
// 한 세트에 같은 게임이 겹치지 않는다. 이기는 쪽은 솔버로 계산해 선공과 후공이 반반 나오게 한다.
import { getFamily } from '../families/registry';
import { solve } from '../solver/retrograde';
import { boards, kindOf, type Board, type RatedBoard } from './boards';
import { floorPlans } from './rules';

export type { Board } from './boards';
export interface Floor { sets: Board[][]; gate: Board }

type Rng = () => number;

export function shuffled<T>(xs: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const winners = new Map<Board, 0 | 1>();
function winnerOf(b: Board): 0 | 1 {
  let w = winners.get(b);
  if (w === undefined) {
    const family = getFamily(b.family), start = family.init(b.params);
    w = solve(family, start).value(start).winner as 0 | 1;
    winners.set(b, w);
  }
  return w;
}

/** 고를 수 있는 게임이 이만큼 모일 때까지 난이도의 폭을 넓힌다. 적으면 늘 같은 게임이 나온다 */
const CHOICES = 3;

/**
 * 난이도가 가까운 판들을 모으고, 이기는 쪽을 먼저 반반으로 정한 뒤 고른다.
 * 판이 많은 게임이 자주 나오지 않게 게임을 먼저 고르고 그 안에서 판을 고른다. times는 이번 런에 이미 나온 횟수로, 적은 게임이 먼저다.
 */
export function drawBoard(pool: readonly RatedBoard[], difficulty: number, times: ReadonlyMap<string, number> = new Map(), rng: Rng = Math.random): RatedBoard {
  const kinds = (bs: readonly RatedBoard[]) => new Set(bs.map(kindOf)), enough = Math.min(CHOICES, kinds(pool).size);
  let near: RatedBoard[] = [];
  for (let d = 0.5; kinds(near).size < enough; d += 0.5) near = pool.filter((b) => Math.abs(b.difficulty - difficulty) <= d);
  const winner = rng() < 0.5 ? 0 : 1, count = (kind: string) => times.get(kind) ?? 0;
  const order = shuffled([...kinds(near)], rng).sort((a, b) => count(a) - count(b))
    .flatMap((kind) => shuffled(near.filter((b) => kindOf(b) === kind), rng));
  // 푸는 데 시간이 걸리는 판이 있어, 앞에서부터 맞는 판이 나올 때까지만 푼다
  return order.find((b) => winnerOf(b) === winner) ?? order[0];
}

/** 한 런의 판을 모두 뽑는다. 어려운 판이 적으므로 아래층부터 채운다 */
export function drawFloors(rng: Rng = Math.random): Floor[] {
  const used = new Set<RatedBoard>(), times = new Map<string, number>();
  const draw = (difficulty: number, taken: string[], max = Infinity) => {
    const b = drawBoard(boards.filter((x) => !used.has(x) && !taken.includes(kindOf(x)) && x.difficulty <= max), difficulty, times, rng);
    used.add(b);
    times.set(kindOf(b), (times.get(kindOf(b)) ?? 0) + 1);
    return b;
  };
  const strip = ({ difficulty: _, ...b }: RatedBoard): Board => b;
  return [...floorPlans].reverse().map((plan) => {
    const gate = draw(plan.gate, []); // 이 층에서 가장 어려운 판이다
    const sets = Array.from({ length: plan.setCount }, () => {
      const set: RatedBoard[] = [];
      for (const difficulty of [...plan.set].reverse()) set.push(draw(difficulty, set.map(kindOf), gate.difficulty));
      return set.sort((a, b) => a.difficulty - b.difficulty).map(strip);
    });
    return { sets, gate: strip(gate) };
  }).reverse();
}
