// 런에 나올 수 있는 판의 목록. 판은 즉석에서 짓지 않고 여기 적힌 것 가운데서 뽑는다.
// 정답은 적지 않는다. 난이도는 scripts/rate.ts가 계산해 ratings.ts에 적어 둔다. 판을 더하거나 고치면 npm run rate를 다시 돌린다.
import type { Player } from '../core/types';
import type { BranchesParams } from '../families/branches';
import type { CarsParams } from '../families/cars';
import type { ChocobarParams } from '../families/chocobar';
import type { FlipRule, FlipsParams } from '../families/flips';
import type { HackenbushParams } from '../families/hackenbush';
import type { HeapsParams } from '../families/heaps';
import type { PhotonsParams } from '../families/photons';
import type { PinsParams } from '../families/pins';
import type { RobotsParams } from '../families/robots';
import type { StaircaseParams } from '../families/staircase';
import type { TakeawayParams } from '../families/takeaway';
import type { WelterParams } from '../families/welter';
import { levelById } from '../levels/levels';
import { ratings, tweaks } from './ratings';

export interface Board { family: string; params: unknown }
export interface RatedBoard extends Board { difficulty: number }

/** 판을 가리키는 이름. 기보와 난이도를 이 이름으로 찾는다 */
export const boardKey = (b: Board) => `run:${b.family}:${JSON.stringify(b.params)}`;

/**
 * 고르게 나오게 하고 한 세트에 겹치지 않게 할 때 같은 게임으로 치는 단위. 세 무더기는 발치와 화면이 달라 따로 센다.
 * 나뭇가지는 계단의 변형으로 친다. 겹치는 회로와 고리 있는 뼈는 계열이 같아 저절로 그렇게 된다
 */
export const kindOf = (b: Board): string => {
  if (b.family === 'twopiles') return (b.params as { piles: number[] }).piles.length === 3 ? 'threepiles' : 'twopiles';
  if (b.family === 'heaps') return (b.params as HeapsParams).unequal ? 'grundy' : 'lasker';
  if (b.family === 'flips') return `flips-${(b.params as FlipsParams).rule}`;
  return b.family === 'branches' ? 'staircase' : b.family;
};
/** 화면이 비슷해서 한 런에 하나만 나오게 할 때 묶는 이름 */
export const groupOf = (kind: string) => (kind.startsWith('flips-') ? 'flips' : kind);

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
const split = (unequal: boolean, ...rows: number[][]): Board[] => rows.map((heaps) => ({ family: 'heaps', params: { heaps, ...(unequal && { unequal }) } satisfies HeapsParams }));
const pass = (...rows: number[][]): Board[] => rows.map((pieces) => ({ family: 'welter', params: { length: pieces[pieces.length - 1] + 1, pieces } satisfies WelterParams }));
/** [세로, 가로, 표시한 행, 표시한 열] */
const bars = (...sizes: [number, number, number, number][]): Board[] => sizes.map(([rows, cols, r, c]) => ({ family: 'chocobar', params: { rows, cols, mark: [r, c] } satisfies ChocobarParams }));
/** [세로, 가로, 처음 켜진 칸들] */
const lamps = (rule: FlipRule, ...rows: [number, number, number[]][]): Board[] => rows.map(([r, cols, on]) => ({ family: 'flips', params: { rule, rows: r, cols, on } satisfies FlipsParams }));

/** 나무 셋. 0번이 뿌리다 */
type Tree = Omit<BranchesParams, 'gems'>;
const sapling: Tree = { nodes: [[1, 0], [0.4, 1], [1.6, 1], [0.4, 2]], parent: [-1, 0, 0, 1] };
const bush: Tree = { nodes: [[1.5, 0], [0.7, 1], [2.3, 1], [0.1, 2], [1.3, 2]], parent: [-1, 0, 0, 1, 1] };
const oak: Tree = { nodes: [[1.5, 0], [0.5, 1], [2.5, 1], [0, 2], [1, 2], [2.5, 2], [0, 3]], parent: [-1, 0, 0, 1, 1, 2, 3] };
const treeOf = (t: Tree, ...rows: number[][]): Board[] => rows.map((gems) => ({ family: 'branches', params: { ...t, gems: [0, ...gems] } satisfies BranchesParams }));
const wander = (c: Circuit, ...rows: number[][]): Board[] => rows.map((photons) => ({ family: 'photons', params: { ...c, photons, overlap: true } }));

/** 고리가 있는 뼈: 땅에 두 발을 디딘 문, 위에 세모가 얹힌 줄기, 세모 지붕의 문 */
const gate: Stalk = { nodes: [[-0.7, 0], [-0.7, 1], [0.7, 1], [0.7, 0]], edges: [[0, 1], [1, 2], [2, 3]] };
const fan: Stalk = { nodes: [[0, 0], [0, 1], [-0.7, 2], [0.7, 2]], edges: [[0, 1], [1, 2], [1, 3], [2, 3]] };
const horn: Stalk = { nodes: [[-0.7, 0], [-0.7, 1], [0.7, 1], [0.7, 0], [0.9, 2]], edges: [[0, 1], [1, 2], [2, 3], [2, 4]] };
const book = (id: string): Board => { const { family, params } = levelById(id)!; return { family, params }; };

/** 땅에서 솟은 뼈 한 군데. 첫 점이 땅이다 */
type Stalk = { nodes: [number, number][]; edges: [number, number][] };
const line = (n: number): Stalk => ({
  nodes: Array.from({ length: n + 1 }, (_, i) => [0, i]), edges: Array.from({ length: n }, (_, i) => [i, i + 1]),
});
const fork: Stalk = { nodes: [[0, 0], [0, 1], [-0.7, 2], [0.7, 2]], edges: [[0, 1], [1, 2], [1, 3]] };
const tall: Stalk = { nodes: [[0, 0], [0, 1], [0, 2], [-0.7, 3], [0.7, 3]], edges: [[0, 1], [1, 2], [2, 3], [2, 4]] };
/** 한 그루짜리의 밑동 위에 얹는 가지들 */
const bough: Stalk = { nodes: [[0, 0], [-0.9, 1], [-1.9, 1.6], [-0.9, 2.2], [0.7, 1.1], [0.5, 2.3], [-0.3, 3.2], [1.3, 3.2], [1.9, 1.6]],
  edges: [[0, 1], [1, 2], [1, 3], [0, 4], [4, 5], [5, 6], [5, 7], [4, 8]] };
const crown: Stalk = { nodes: [[0, 0], [-1, 0.9], [-2, 1.6], [-1, 2.1], [0.1, 1.2], [0.1, 2.4], [-0.6, 3.4], [0.9, 3.3], [1.1, 0.9], [2.1, 1.5], [1.2, 2.1]],
  edges: [[0, 1], [1, 2], [1, 3], [0, 4], [4, 5], [5, 6], [5, 7], [0, 8], [8, 9], [8, 10]] };
const antler: Stalk = { nodes: [[0, 0], [-1, 0.9], [-2.1, 1.3], [-1.2, 2.1], [-1.9, 3], [0, 1.2], [0, 2.4], [-0.7, 3.4], [0.7, 3.4], [1, 0.9], [2.1, 1.3], [1.2, 2.1], [1.9, 3]],
  edges: [[0, 1], [1, 2], [1, 3], [3, 4], [0, 5], [5, 6], [6, 7], [6, 8], [0, 9], [9, 10], [9, 11], [11, 12]] };
const thicket: Stalk = { nodes: [[0, 0], [-1, 0.9], [-2.1, 1.3], [-1.2, 2.1], [-2, 2.9], [-0.7, 3.1], [0.3, 1.2], [0.2, 2.4], [0.7, 3.5], [1.3, 0.8], [1.4, 2], [2.4, 1.1], [2.1, 2.9]],
  edges: [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5], [0, 6], [6, 7], [7, 8], [0, 9], [9, 10], [9, 11], [10, 12]] };
const windswept: Stalk = { nodes: [[0, 0], [-1, 0.9], [-2.1, 1.3], [-1.2, 2.1], [0, 1.2], [-0.2, 2.4], [-1, 3.3], [0.4, 3.4], [1.2, 0.8], [1.8, 1.8], [1.7, 2.9], [1.1, 3.8], [2.5, 3.6]],
  edges: [[0, 1], [1, 2], [1, 3], [0, 4], [4, 5], [5, 6], [5, 7], [0, 8], [8, 9], [9, 10], [10, 11], [10, 12]] };
const ringed: Stalk = { nodes: [[0, 0], [-1, 1], [0, 2], [1, 1], [-2.1, 1.5], [2.1, 1.4], [2.4, 2.5], [0, 3.1], [-0.8, 4], [0.8, 4]],
  edges: [[0, 1], [1, 2], [2, 3], [0, 3], [1, 4], [3, 5], [5, 6], [2, 7], [7, 8], [7, 9]] };
const knotted: Stalk = { nodes: [[0, 0], [-1, 0.9], [-2, 1.6], [-1.1, 2.1], [0.3, 1.2], [-0.4, 2.9], [0.5, 2.4], [1.5, 3], [1.3, 0.8], [2.3, 1.4], [1.6, 2], [0.7, 3.6]],
  edges: [[0, 1], [1, 2], [1, 3], [3, 5], [0, 4], [4, 6], [6, 5], [6, 7], [0, 8], [8, 9], [8, 10], [6, 11]] };
/** 화분 하나에 밑동 하나로 선 한 그루. 밑동을 부러뜨려 첫 수에 이기지 못하게, 마지막 뼈를 떨어뜨리면 진다 */
const single = (top: Stalk): Board => {
  const { family, params } = bones([{ nodes: [[0, 0], ...top.nodes.map(([x, y]): [number, number] => [x, Math.round((y + 1) * 10) / 10])], edges: [[0, 1], ...top.edges.map(([a, b]): [number, number] => [a + 1, b + 1])] }]);
  return { family, params: { ...(params as HackenbushParams), misere: true } satisfies HackenbushParams };
};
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
  // 수정, 착상. 판 그림이 4×4와 5×5뿐이다
  ...grid('keyhole', [4, 4], [5, 5]), { family: 'keyhole', params: { rows: 4, cols: 4, omni: true } },
  // 중독
  ...grid('chomp', [2, 2], [2, 3], [2, 4], [2, 5], [3, 3], [3, 4], [3, 5], [4, 4], [4, 5]),
  // 도약
  ...leaps('TT.FF', 'TT..FF', 'TT...FF', 'TTT.FFF', 'TTT..FFF', 'TTT...FFF', 'TT..FFF', 'TTT..FF', 'TTTT..FFFF'),
  // 계단, 간격, 콘, 로봇, 회로. 콘 말고는 화면이 임시다(views/draftView.ts)
  ...stairs([1, 1], [2, 1], [1, 2], [2, 2], [1, 1, 1], [2, 1, 2], [1, 2, 3], [3, 1, 2], [2, 3, 1], [1, 2, 1, 1], [2, 1, 3, 2], [2, 2, 1, 3]),
  ...road([1, 3], [2, 4], [1, 4], [0, 2, 5], [1, 3, 5], [2, 3, 6], [1, 4, 7], [1, 3, 6, 8], [2, 4, 5, 8], [1, 4, 6, 9], [2, 5, 7, 11], [2, 5, 7, 10]),
  ...pinRow('III', 'II.I', 'II.II', 'IIII', 'IIIII', 'III.I', 'III.III', 'IIII.I', 'IIIIII', 'IIII.III', 'IIIII.II', 'IIIIIII', 'IIIII.IIII', 'IIIIIIII'),
  ...robotRow([1, 2], [2, 3], [1, 2, 3], [1, 2, 4], [2, 4, 5], [1, 4, 5], [2, 4, 6], [2, 4, 7], [3, 5, 6], [1, 3, 5, 7], [2, 3, 5, 7], [2, 4, 6, 8]),
  ...lights(small, [0, 1], [0, 2], [1, 2], [0, 1, 2]),
  ...lights(middle, [0, 1], [0, 3], [0, 1, 2], [1, 2, 3], [0, 1, 2, 3]),
  ...lights(large, [0, 1], [0, 1, 2], [0, 2, 3], [0, 1, 4], [1, 2, 3, 5], [0, 1, 2, 3], [0, 1, 2, 3, 4, 5]),
  // 골절. 뼈 그림이 열 가지라 열 개까지만 쓴다.
  bones([line(1), line(2)]), bones([line(2), line(2)]), bones([fork, line(1)]), bones([fork, line(2)]), bones([line(1), line(2), line(3)]),
  bones([fork, line(3)]), bones([fork, line(2), line(2)]), bones([tall, line(2), fork]), book('hackenbush-1'),
  // 골절 2: 뼈마다 주인이 있다
  bones([line(2), line(2)], 'BWWB'), bones([line(3), line(2)], 'BWWWB'), bones([fork, line(2)], 'BWWWB'), bones([fork, line(3)], 'WBBBWW'),
  bones([fork, fork, line(1)], 'BWBWBWB'), bones([tall, line(2), fork], 'WBBWBWWBB'), book('hackenbush-owned'),
  // 골절 3: 고리가 있다
  bones([gate, line(1)]), bones([gate, line(2)]), bones([fan, line(1)]), bones([fan, line(2)]), bones([fan, gate, line(2)]), bones([fan, horn, line(2)]),
  // 골절 4: 한 그루. 뼈가 열셋까지라 그림 몇 개가 되풀이된다
  ...[bough, crown, antler, thicket, windswept, ringed, knotted].map(single),
  // 아래는 문제집 시험 장의 게임이다. 화면은 임시다(views/trialView.ts)
  ...split(false, [1, 2], [2, 2], [1, 3], [3, 3], [2, 4], [1, 2, 3], [1, 3, 4], [3, 4, 5], [2, 4, 6]),
  ...split(true, [4], [5], [6], [7], [8], [3, 5], [10], [5, 6], [5, 8], [6, 8], [7, 8]),
  ...pass([1, 2], [1, 3], [2, 3], [0, 1, 4], [1, 2, 4], [1, 3, 5], [2, 3, 5], [2, 4, 7], [2, 5, 8], [1, 3, 6, 8], [2, 3, 6, 7]),
  ...bars([2, 3, 0, 1], [3, 3, 1, 1], [3, 4, 1, 1], [3, 5, 1, 2], [4, 4, 1, 2], [4, 5, 1, 2], [5, 5, 1, 2], [5, 6, 1, 2], [6, 7, 2, 4]),
  ...lamps('triple', [1, 4, [0, 2]], [1, 4, [1, 2, 3]], [1, 5, [1, 4]], [1, 5, [0, 1, 2, 4]], [1, 6, [2, 3, 5]], [1, 6, [0, 2, 3, 5]], [1, 7, [1, 3, 4, 6]], [1, 8, [0, 3, 5, 7]],
    [1, 5, [0, 1, 2, 3]], [1, 6, [0, 1, 4, 5]], [1, 6, [2, 3, 4, 5]], [1, 7, [0, 3, 5, 6]], [1, 8, [1, 2, 4, 7]]),
  ...lamps('run', [1, 3, [0, 2]], [1, 4, [1, 3]], [1, 4, [0, 1, 3]], [1, 5, [1, 2, 4]], [1, 6, [2, 5]], [1, 6, [1, 3, 5]], [1, 7, [2, 3, 6]], [1, 8, [1, 2, 5, 7]],
    [1, 5, [0, 4]], [1, 5, [2, 4]], [1, 6, [0, 1, 4, 5]], [1, 7, [2, 6]], [1, 8, [0, 2, 4, 6]]),
  ...lamps('pair', [1, 4, [1, 3]], [1, 4, [1, 2, 3]], [1, 5, [2, 4]], [1, 6, [1, 3, 5]], [1, 6, [2, 3, 5]], [1, 7, [3, 4, 6]], [1, 8, [3, 5, 7]], [1, 8, [1, 2, 5, 7]],
    [1, 5, [1, 2, 3]], [1, 6, [1, 4, 5]], [1, 7, [2, 4, 6]], [1, 7, [3, 5, 6]], [1, 8, [1, 2, 4, 7]]),
  ...lamps('corners', [3, 3, [4, 8]], [3, 3, [5, 7]], [3, 4, [6, 9]], [3, 4, [6, 11]], [3, 5, [8, 14]], [4, 4, [6, 9, 15]], [4, 5, [13, 16]], [4, 5, [12, 19]],
    [3, 4, [5, 11]], [4, 4, [5, 14]], [4, 4, [7, 9, 14]], [4, 4, [5, 13, 15]], [4, 5, [6, 16, 18]], [4, 5, [9, 14, 19]]),
  ...treeOf(sapling, [1, 1, 1], [1, 2, 1], [2, 1, 2]), ...treeOf(bush, [1, 1, 1, 1], [2, 1, 1, 2], [1, 3, 2, 1]), ...treeOf(oak, [1, 2, 1, 1, 0, 1], [2, 1, 1, 2, 1, 2]),
  ...wander(small, [0, 1], [0, 0], [0, 1, 1], [0, 1, 2]), ...wander(middle, [0, 1], [0, 0, 1], [1, 2, 3]), ...wander(large, [0, 1], [0, 2, 3, 5], [0, 0, 1, 3]),
];

/**
 * 숨은 보너스. 아래층의 세트에 보통 판처럼 섞여 나온다. 겉으로는 아무 표시도 하지 않고 영혼도 똑같이 오간다.
 * 수를 다 읽어서는 못 풀 만큼 큰 판만 둔다. 난이도를 매기지 않고, 한 런에 나오는 게임의 수에도 세지 않는다
 */
export const bonusBoards: Board[] = [
  ...grid('chocobreak', [4, 5], [4, 6], [3, 7], [5, 5], [4, 7], [5, 6]),
  ...cuts(13, 14, 15, 16, 17, 18, 19, 20),
  { family: 'brussels', params: { crosses: 2 } },
];

/** 난이도(1~10)를 붙인다. 계산한 값에 손으로 적은 보정을 더한다 */
const rated = (b: Board): RatedBoard => {
  const key = boardKey(b);
  return { ...b, difficulty: Math.max(1, Math.min(10, (ratings[key] ?? NaN) + (tweaks[key] ?? 0) + (tweaks[kindOf(b)] ?? 0))) };
};
export const boards: RatedBoard[] = allBoards.map(rated);
