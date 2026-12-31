// 런에 나올 수 있는 판의 목록. 판은 즉석에서 짓지 않고 여기 적힌 것 가운데서 뽑는다.
// 정답은 적지 않는다. 난이도는 scripts/rate.ts가 계산해 ratings.ts에 적어 둔다. 판을 더하거나 고치면 npm run rate를 다시 돌린다.
import type { Player } from '../core/types';
import type { CarsParams } from '../families/cars';
import type { HackenbushParams } from '../families/hackenbush';
import type { PhotonsParams } from '../families/photons';
import type { PinsParams } from '../families/pins';
import type { RobotsParams } from '../families/robots';
import type { StaircaseParams } from '../families/staircase';
import type { TakeawayParams } from '../families/takeaway';
import { levelById } from '../levels/levels';
import { ratings, tweaks } from './ratings';

export interface Board { family: string; params: unknown }
export interface RatedBoard extends Board { difficulty: number }

/** 판을 가리키는 이름. 기보와 난이도를 이 이름으로 찾는다 */
export const boardKey = (b: Board) => `run:${b.family}:${JSON.stringify(b.params)}`;

/** 고르게 나오게 하고 한 세트에 겹치지 않게 할 때 같은 게임으로 치는 단위. 세 무더기는 발치와 화면이 달라 따로 센다 */
export const kindOf = (b: Board): string =>
  b.family === 'twopiles' && (b.params as { piles: number[] }).piles.length === 3 ? 'threepiles' : b.family;

const teeth = (...sizes: number[][]): Board[] => sizes.map((piles) => ({ family: 'twopiles', params: { piles } }));
/** [세로, 가로] */
const grid = (family: string, ...sizes: [number, number][]): Board[] => sizes.map(([rows, cols]) => ({ family, params: { rows, cols } }));
/** [처음 개수, 한 번에 가져갈 수 있는 최대]. 열두 개면 손가락으로 나온다 */
const take = (misere: boolean, ...sizes: [number, number][]): Board[] =>
  sizes.map(([n, maxTake]) => ({ family: 'takeaway', params: { n, maxTake, ...(misere && { misere }) } satisfies TakeawayParams }));
const cuts = (...sizes: number[]): Board[] => sizes.map((n) => ({ family: 'polygon', params: { n } }));
const leaps = (...rows: string[]): Board[] => rows.map((board) => ({ family: 'toads', params: { board } }));
const stairs = (...sizes: number[][]): Board[] => sizes.map((steps) => ({ family: 'staircase', params: { steps } satisfies StaircaseParams }));
/** 도로는 가장 오른쪽 차가 선 칸까지다 */
const road = (...rows: number[][]): Board[] => rows.map((cars) => ({ family: 'cars', params: { length: cars[cars.length - 1] + 1, cars } satisfies CarsParams }));
const robotRow = (...rows: number[][]): Board[] => rows.map((robots) => ({ family: 'robots', params: { zones: robots[robots.length - 1], robots } satisfies RobotsParams }));
const pinRow = (...rows: string[]): Board[] => rows.map((row) => ({ family: 'pins', params: { row } satisfies PinsParams }));

/** 회로 셋. 지점은 왼쪽부터 적고 맨 끝이 출구다 */
type Circuit = Omit<PhotonsParams, 'photons'>;
const small: Circuit = { nodes: [[0, 1], [1, 0], [1, 2], [2, 1]], edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] };
const middle: Circuit = { nodes: [[0, 1], [1, 0], [1, 2], [2, 1], [3, 1]], edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] };
const large: Circuit = {
  nodes: [[0, 1], [1, 0], [1, 2], [2, 1], [3, 0], [3, 2], [4, 1]],
  edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [1, 4], [2, 3], [2, 5], [3, 4], [3, 5], [3, 6], [4, 6], [5, 6]],
};
const lights = (c: Circuit, ...rows: number[][]): Board[] => rows.map((photons) => ({ family: 'photons', params: { ...c, photons } }));
const book = (id: string): Board => { const { family, params } = levelById(id)!; return { family, params }; };

/** 땅에서 솟은 뼈 한 군데. 첫 점이 땅이다 */
type Stalk = { nodes: [number, number][]; edges: [number, number][] };
const line = (n: number): Stalk => ({
  nodes: Array.from({ length: n + 1 }, (_, i) => [0, i]), edges: Array.from({ length: n }, (_, i) => [i, i + 1]),
});
const fork: Stalk = { nodes: [[0, 0], [0, 1], [-0.7, 2], [0.7, 2]], edges: [[0, 1], [1, 2], [1, 3]] };
const tall: Stalk = { nodes: [[0, 0], [0, 1], [0, 2], [-0.7, 3], [0.7, 3]], edges: [[0, 1], [1, 2], [2, 3], [2, 4]] };
/** owners는 뼈 번호 차례대로 주인을 적은 것이다. B가 선공, W가 후공 */
const bones = (stalks: Stalk[], owners?: string): Board => {
  const nodes: [number, number][] = [], edges: [number, number][] = [];
  stalks.forEach((s, i) => {
    const base = nodes.length;
    nodes.push(...s.nodes.map(([x, y]): [number, number] => [Math.round((x + 1 + i * 3) * 10) / 10, y]));
    edges.push(...s.edges.map(([a, b]): [number, number] => [a + base, b + base]));
  });
  return { family: 'hackenbush', params: {
    nodes, edges, ...(owners && { owners: [...owners].map((c): Player => (c === 'B' ? 0 : 1)) }),
  } satisfies HackenbushParams };
};

export const allBoards: Board[] = [
  // 발치
  ...teeth([2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [2, 3], [3, 2], [2, 4], [4, 2], [3, 4], [4, 3], [3, 5], [5, 3], [4, 6], [6, 4], [3, 6], [6, 3], [5, 6], [6, 5]),
  // 세 무더기
  ...teeth([1, 1, 2], [1, 2, 2], [1, 2, 3], [2, 2, 3], [1, 3, 4], [2, 3, 4], [1, 4, 5], [2, 4, 6], [3, 4, 5], [3, 5, 6]),
  // 개안, 매장
  ...grid('spacing', [2, 3], [3, 3], [2, 5], [3, 4], [4, 3], [3, 5], [5, 3], [3, 6], [4, 5], [5, 4], [4, 6], [5, 5]),
  ...grid('domineering', [3, 3], [2, 4], [4, 3], [2, 5], [4, 4], [5, 3], [3, 5], [5, 4], [4, 5], [6, 3], [3, 6]),
  // 절단과 돌 줍기. 뒤의 줄은 마지막 것을 가져가면 진다
  ...take(false, [12, 2], [12, 3], [12, 4], [12, 5], [5, 2], [6, 2], [7, 3], [9, 3], [10, 3], [10, 4], [15, 4], [20, 3], [21, 4], [24, 5]),
  ...take(true, [12, 2], [12, 3], [12, 4], [6, 2], [7, 3], [9, 3], [15, 3], [18, 4]),
  book('take-30000'),
  // 해체, 자르기, 새싹
  ...grid('chocobreak', [2, 2], [2, 3], [3, 3], [2, 5], [3, 4], [3, 5], [4, 4], [4, 5], [4, 6]),
  ...cuts(6, 7, 8, 9, 11, 14, 20),
  { family: 'brussels', params: { crosses: 1 } }, { family: 'brussels', params: { crosses: 2 } },
  // 수정, 착상. 판 그림이 4×4와 5×5뿐이다
  ...grid('keyhole', [4, 4], [5, 5]), { family: 'keyhole', params: { rows: 4, cols: 4, omni: true } },
  // 중독
  ...grid('chomp', [2, 3], [2, 4], [2, 5], [3, 3], [3, 4], [3, 5], [4, 4], [4, 5]),
  // 도약
  ...leaps('TT.FF', 'TT..FF', 'TT...FF', 'TTT.FFF', 'TTT..FFF', 'TTT...FFF', 'TT..FFF', 'TTT..FF', 'TTTT..FFFF'),
  // 계단, 간격, 볼링핀, 로봇, 회로. 화면은 임시다(views/draftView.ts)
  ...stairs([1, 1], [2, 1], [1, 2], [2, 2], [1, 1, 1], [2, 1, 2], [1, 2, 3], [3, 1, 2], [2, 3, 1], [1, 2, 1, 1], [2, 1, 3, 2], [2, 2, 1, 3]),
  ...road([1, 3], [2, 4], [1, 4], [0, 2, 5], [1, 3, 5], [2, 3, 6], [1, 4, 7], [1, 3, 6, 8], [2, 4, 5, 8], [1, 4, 6, 9], [2, 5, 7, 11], [2, 5, 7, 10]),
  ...pinRow('III', 'II.I', 'II.II', 'IIII', 'IIIII', 'III.I', 'III.III', 'IIII.I', 'IIIIII', 'IIII.III', 'IIIII.II', 'IIIIIII', 'IIIII.IIII', 'IIIIIIII'),
  ...robotRow([1, 2], [2, 3], [1, 2, 3], [1, 2, 4], [2, 4, 5], [1, 4, 5], [2, 4, 6], [2, 4, 7], [3, 5, 6], [1, 3, 5, 7], [2, 3, 5, 7], [2, 4, 6, 8]),
  ...lights(small, [0, 1], [0, 2], [1, 2], [0, 1, 2]),
  ...lights(middle, [0, 1], [0, 3], [0, 1, 2], [1, 2, 3], [0, 1, 2, 3]),
  ...lights(large, [0, 1], [0, 1, 2], [0, 2, 3], [0, 1, 4], [1, 2, 3, 5], [0, 1, 2, 3], [0, 1, 2, 3, 4, 5]),
  // 골절. 뼈 그림이 열 가지라 열 개까지만 쓴다
  bones([line(1), line(2)]), bones([line(2), line(2)]), bones([fork, line(1)]), bones([fork, line(2)]), bones([line(1), line(2), line(3)]),
  bones([fork, line(3)]), bones([fork, line(2), line(2)]), bones([tall, line(2), fork]), book('hackenbush-1'),
  // 골절 2: 뼈마다 주인이 있다
  bones([line(2), line(2)], 'BWWB'), bones([line(3), line(2)], 'BWWWB'), bones([fork, line(2)], 'BWWWB'), bones([fork, line(3)], 'WBBBWW'),
  bones([fork, fork, line(1)], 'BWBWBWB'), bones([tall, line(2), fork], 'WBBWBWWBB'), book('hackenbush-owned'),
];

/** 난이도(1~10)를 붙인다. 계산한 값에 손으로 적은 보정을 더한다 */
const rated = (b: Board): RatedBoard => {
  const key = boardKey(b);
  return { ...b, difficulty: Math.max(1, Math.min(10, (ratings[key] ?? NaN) + (tweaks[key] ?? 0) + (tweaks[kindOf(b)] ?? 0))) };
};
export const boards: RatedBoard[] = allBoards.map(rated);
