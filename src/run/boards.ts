// 런에 나올 수 있는 판의 목록. 판은 즉석에서 짓지 않고 여기 적힌 것 가운데서 뽑는다.
// 정답은 적지 않는다. 난이도는 임시로 손으로 매겼고, 계산한 값으로 바꿀 예정이다.
import type { DomineeringParams } from '../families/domineering';
import type { SpacingParams } from '../families/spacing';
import type { TwoPilesParams } from '../families/twopiles';
import { levelById } from '../levels/levels';

export interface Board {
  family: string;
  params: unknown;
  /** 문제집에서 가져온 판이면 그 레벨의 ID. 이름과 규칙을 거기서 읽는다 */
  level?: string;
}
export interface RatedBoard extends Board { difficulty: number }

const teeth = (difficulty: number, ...piles: [number, number][]): RatedBoard[] =>
  piles.map((p) => ({ family: 'twopiles', params: { piles: p } satisfies TwoPilesParams, difficulty }));
/** [세로, 가로] */
const eyes = (difficulty: number, ...sizes: [number, number][]): RatedBoard[] =>
  sizes.map(([rows, cols]) => ({ family: 'spacing', params: { rows, cols } satisfies SpacingParams, difficulty }));
/** [세로, 가로]. 선공이 가로로 묻으므로 3×4와 4×3은 다른 게임이다 */
const graves = (difficulty: number, ...sizes: [number, number][]): RatedBoard[] =>
  sizes.map(([rows, cols]) => ({ family: 'domineering', params: { rows, cols } satisfies DomineeringParams, difficulty }));
const book = (difficulty: number, id: string): RatedBoard => {
  const { family, params } = levelById(id)!;
  return { family, params, level: id, difficulty };
};

export const boards: RatedBoard[] = [
  ...teeth(1, [2, 2], [3, 3], [2, 3], [3, 2], [2, 4], [4, 2]),
  ...teeth(2, [4, 4], [3, 4], [4, 3], [3, 5], [5, 3]),
  ...teeth(3, [5, 5], [6, 6], [4, 6], [6, 4], [3, 6], [6, 3], [5, 6], [6, 5]),
  ...eyes(1, [3, 3]), ...eyes(2, [2, 5], [3, 4], [4, 3]),
  ...eyes(4, [3, 5], [5, 3]), ...eyes(5, [3, 6]), ...eyes(6, [4, 5], [5, 4]), ...eyes(7, [4, 6]),
  ...graves(1, [3, 3], [2, 4]), ...graves(2, [4, 3], [2, 5]),
  ...graves(3, [4, 4]), ...graves(4, [5, 3]), ...graves(6, [5, 4], [4, 5]),
  book(2, 'take-12'), book(3, 'chocobreak-4x6'), book(4, 'take-12-misere'), book(4, 'keyhole-5x5'),
  book(5, 'take-30000'), book(5, 'polygon-20'), book(5, 'three-piles-123'),
  book(6, 'chomp-4x6'), book(6, 'brussels-2'),
  book(7, 'keyhole-omni-4x4'), book(7, 'toads-3-3'),
  book(8, 'three-piles-345'), book(8, 'hackenbush-1'), book(9, 'hackenbush-owned'),
];
