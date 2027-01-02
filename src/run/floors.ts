// 런의 판을 뽑는다. 자리마다 정해진 난이도에 가까운 판을 고르되, 한 런에 같은 판은 두 번 나오지 않고
// 한 세트에 같은 게임이 겹치지 않는다. 이기는 쪽은 솔버로 계산해 선공과 후공이 반반 나오게 한다.
//
// 작은 판에서 알아 가게 한다: 런마다 정한 수의 게임만 쓰고, 1층과 2층 세트에서 모두 쉬운 판으로 한 번씩 처음 나온다.
// 그 뒤로는 나온 게임만, 위층에서 나온 것보다 어려운 판으로 나온다. 숨은 보너스는 이 규칙 밖에서 섞인다.
import { getFamily } from '../families/registry';
import { solve } from '../solver/retrograde';
import { boardKey, boards, bonusBoards, groupOf, kindOf, type Board, type RatedBoard } from './boards';
import { BONUS_ODDS, FIRST_FLOOR, LAST_FLOOR, RUN_KINDS, floorPlans } from './rules';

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

/** 그 층(0부터)에 나올 수 있는 판인가 */
const allowed = (b: Board, floor: number) =>
  floor + 1 >= (FIRST_FLOOR[kindOf(b)] ?? 1) && floor + 1 <= (LAST_FLOOR[boardKey(b)] ?? LAST_FLOOR[kindOf(b)] ?? Infinity);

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
/** 그래도 자리의 난이도에서 이보다 멀어지지는 않는다 */
const REACH = 1.5;

/**
 * 난이도가 가까운 판들을 모으고, 이기는 쪽을 먼저 반반으로 정한 뒤 고른다.
 * 판이 많은 게임이 자주 나오지 않게 게임을 먼저 고르고 그 안에서 판을 고른다. 가까운 판이 없으면 undefined. times는 이번 런에 이미 나온 횟수로, 적은 게임이 먼저다.
 */
export function drawBoard(pool: readonly RatedBoard[], difficulty: number, times: ReadonlyMap<string, number> = new Map(), rng: Rng = Math.random): RatedBoard | undefined {
  const kinds = (bs: readonly RatedBoard[]) => new Set(bs.map(kindOf));
  let near: RatedBoard[] = [];
  for (let d = 0.5; d <= REACH && kinds(near).size < CHOICES; d += 0.5) near = pool.filter((b) => Math.abs(b.difficulty - difficulty) <= d);
  const winner = rng() < 0.5 ? 0 : 1, count = (kind: string) => times.get(kind) ?? 0;
  const order = shuffled([...kinds(near)], rng).sort((a, b) => count(a) - count(b))
    .flatMap((kind) => shuffled(near.filter((b) => kindOf(b) === kind), rng));
  // 푸는 데 시간이 걸리는 판이 있어, 앞에서부터 맞는 판이 나올 때까지만 푼다
  return order.find((b) => winnerOf(b) === winner) ?? order[0];
}

/** 이번 런에 나올 게임. 화면이 비슷한 게임은 묶음에서 하나만 뽑는다 */
function drawKinds(rng: Rng): Set<string> {
  const groups = new Map<string, Set<string>>();
  for (const kind of new Set(boards.map(kindOf))) groups.set(groupOf(kind), (groups.get(groupOf(kind)) ?? new Set()).add(kind));
  return new Set(shuffled([...groups.values()], rng).slice(0, RUN_KINDS).map((kinds) => shuffled([...kinds], rng)[0]));
}

/** 숨은 보너스를 끼울 자리 '층/세트/차례'와 판. 서로 다른 층, 서로 다른 게임이고, 이기는 쪽도 반반 정한다 */
function drawBonus(rng: Rng): Map<string, Board> {
  let roll = rng(), count = 0;
  while (count < BONUS_ODDS.length - 1 && roll >= BONUS_ODDS[count]) roll -= BONUS_ODDS[count++];
  const out = new Map<string, Board>(), taken = new Set<string>();
  for (const i of shuffled([...floorPlans.keys()].filter((i) => floorPlans[i].bonus), rng).slice(0, count)) {
    const plan = floorPlans[i], winner = rng() < 0.5 ? 0 : 1;
    // 판이 많은 게임이 자주 나오지 않게 게임부터 섞는다
    const pool = shuffled([...new Set(bonusBoards.map((b) => b.family))].filter((f) => !taken.has(f)), rng)
      .flatMap((f) => shuffled(bonusBoards.filter((b) => b.family === f), rng));
    const board = pool.find((b) => winnerOf(b) === winner)!;
    taken.add(board.family);
    out.set(`${i}/${Math.floor(rng() * plan.setCount)}/${Math.floor(rng() * plan.set.length)}`, board);
  }
  return out;
}

/** 뽑은 게임들로 한 런을 채워 본다. 쉬운 판이나 어려운 판이 모자라 채우지 못하면 null */
function tryFloors(bonus: ReadonlyMap<string, Board>, rng: Rng): Floor[] | null {
  const cast = drawKinds(rng), pool = boards.filter((b) => cast.has(kindOf(b)));
  const used = new Set<RatedBoard>(), times = new Map<string, number>();
  /** 위층까지 나온 게임마다 가장 어려웠던 난이도 */
  let seen = new Map<string, number>();
  const floors: Floor[] = [];
  const strip = ({ difficulty: _, ...b }: RatedBoard): Board => b;
  const draw = (difficulty: number, fits: (b: RatedBoard, kind: string) => boolean) => {
    const b = drawBoard(pool.filter((x) => !used.has(x) && allowed(x, floors.length) && fits(x, kindOf(x))), difficulty, times, rng);
    if (!b) return null;
    used.add(b);
    times.set(kindOf(b), (times.get(kindOf(b)) ?? 0) + 1);
    return b;
  };
  for (const [i, plan] of floorPlans.entries()) {
    const fresh = (kind: string) => !times.has(kind), harder = (b: RatedBoard, kind: string) => b.difficulty > (seen.get(kind) ?? Infinity);
    // 관문이 층에서 가장 어려운 판이라 먼저 뽑는다. 처음 나오는 게임이 관문이 되는 것은 1층뿐이다
    const gate = draw(plan.gate, i === 0 ? () => true : harder);
    if (!gate) return null;
    const sets: Board[][] = [];
    for (let n = 0; n < plan.setCount; n++) {
      const set: RatedBoard[] = [];
      for (let k = plan.set.length - 1; k >= 0; k--) {
        if (bonus.has(`${i}/${n}/${k}`)) continue;
        const b = draw(plan.set[k], (x, kind) => x.difficulty <= gate.difficulty && (i < 2 ? fresh(kind) : harder(x, kind) && !set.some((y) => kindOf(y) === kind)));
        if (!b) return null;
        set.push(b);
      }
      const rooms = set.sort((a, b) => a.difficulty - b.difficulty).map(strip);
      for (let k = 0; k < plan.set.length; k++) {
        const b = bonus.get(`${i}/${n}/${k}`);
        if (b) rooms.splice(k, 0, b);
      }
      sets.push(rooms);
    }
    floors.push({ sets, gate: strip(gate) });
    seen = new Map(seen);
    for (const b of used) seen.set(kindOf(b), Math.max(seen.get(kindOf(b)) ?? 0, b.difficulty));
  }
  return floors;
}

/** 그 판 대신 놓을, 난이도가 비슷한 다른 게임의 판. 이번 런에 나오는 게임 가운데서 고르고, 같은 세트의 게임과 겹치지 않는다 */
export function spareBoard(floors: readonly Floor[], floor: number, old: Board, rng: Rng = Math.random): Board | undefined {
  const all = floors.flatMap((f) => [...f.sets.flat(), f.gate]), used = new Set(all.map(boardKey)), cast = new Set(all.map(kindOf));
  const { sets, gate } = floors[floor], at = sets.find((s) => s.includes(old)), room = at ? at.indexOf(old) : -1;
  const near = new Set([old, ...(at ?? [])].map(kindOf));
  const difficulty = boards.find((b) => boardKey(b) === boardKey(old))?.difficulty ?? (old === gate ? floorPlans[floor].gate : floorPlans[floor].set[room]);
  const found = drawBoard(boards.filter((b) => cast.has(kindOf(b)) && !near.has(kindOf(b)) && !used.has(boardKey(b)) && allowed(b, floor)), difficulty, new Map(), rng);
  return found && { family: found.family, params: found.params };
}

/** 한 런의 판을 모두 뽑는다. 뽑은 게임으로 채워지지 않으면 게임부터 다시 뽑는다 */
export function drawFloors(rng: Rng = Math.random): Floor[] {
  const bonus = drawBonus(rng);
  for (;;) {
    const floors = tryFloors(bonus, rng);
    if (floors) return floors;
  }
}
