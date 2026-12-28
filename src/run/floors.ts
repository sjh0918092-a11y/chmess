// 층마다 나올 수 있는 판의 목록. 판은 즉석에서 짓지 않고 여기 적힌 것 가운데서 뽑는다.
// 정답은 적지 않는다. 뽑을 때 솔버가 계산해 선공이 이기는 판과 후공이 이기는 판이 반반 나오게 한다.
import type { DomineeringParams } from '../families/domineering';
import { getFamily } from '../families/registry';
import type { SpacingParams } from '../families/spacing';
import type { TwoPilesParams } from '../families/twopiles';
import { solve } from '../solver/retrograde';

export interface Board { family: string; params: unknown }

const teeth = (...piles: [number, number][]): Board[] =>
  piles.map((p) => ({ family: 'twopiles', params: { piles: p } satisfies TwoPilesParams }));
/** [세로, 가로] */
const eyes = (...sizes: [number, number][]): Board[] =>
  sizes.map(([rows, cols]) => ({ family: 'spacing', params: { rows, cols } satisfies SpacingParams }));
/** [세로, 가로]. 선공이 가로로 묻으므로 3×4와 4×3은 다른 게임이다 */
const graves = (...sizes: [number, number][]): Board[] =>
  sizes.map(([rows, cols]) => ({ family: 'domineering', params: { rows, cols } satisfies DomineeringParams }));

/** 한 층은 게임 종류의 묶음이다. 묶음마다 판이 하나씩 나오고, 나오는 차례는 섞는다. */
export const floors: Board[][][] = [
  [
    teeth([2, 2], [3, 3], [4, 4], [2, 3], [3, 2], [2, 4], [4, 2], [3, 4], [4, 3]),
    eyes([3, 3], [2, 5], [3, 4], [4, 3]),
    // 3×4는 선공이 어디에 묻어도 거의 이겨서 넣지 않는다
    graves([3, 3], [2, 4], [4, 3], [2, 5]),
  ],
  [
    teeth([3, 3], [4, 4], [5, 5], [6, 6], [3, 5], [5, 3], [4, 6], [6, 4], [3, 6], [6, 3], [5, 6], [6, 5]),
    // 4×4는 후공이 아무렇게나 둬도 거의 이겨서 넣지 않는다
    eyes([3, 5], [5, 3], [3, 6], [4, 5], [5, 4]),
    graves([4, 4], [5, 4], [4, 5], [5, 3]),
  ],
];

type Rng = () => number;

export function shuffled<T>(xs: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 이기는 쪽을 먼저 반반으로 정하고, 그쪽이 이기는 판을 고른다 */
export function drawBoard(pool: readonly Board[], rng: Rng = Math.random): Board {
  const winner = rng() < 0.5 ? 0 : 1, boards = shuffled(pool, rng);
  return boards.find((b) => {
    const family = getFamily(b.family), start = family.init(b.params);
    return solve(family, start).value(start).winner === winner;
  }) ?? boards[0];
}

export const drawFloor = (floor: number, rng: Rng = Math.random): Board[] =>
  shuffled(floors[floor], rng).map((pool) => drawBoard(pool, rng));
