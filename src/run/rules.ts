// 런의 숫자를 모두 모아 둔 곳. 밸런스는 여기만 고친다. 정한 까닭은 docs/ROGUELIKE.md에 있다.
// 문제집의 영혼 값(store/progress.ts)과는 따로다.

export const RUN_SOUL_START = 10;
export const RUN_SOUL_MAX = 10;
export const RUN_SPAR_COST = 1;
export const RUN_FAIL_COST = 3;
/** 세트든 관문이든, 어느 층이든 같다 */
export const RUN_WIN_REWARD = 2;

/** 한 런에 나오는 게임의 종류. 1층의 판과 2층 세트의 판을 더한 수와 같아야 한다 */
export const RUN_KINDS = 10;

/** 한 런에 숨은 보너스가 0, 1, 2개 나올 확률. 나올 수 있는 층은 bonus로 정하고, 한 층에 하나까지다 */
export const BONUS_ODDS = [0.25, 0.5, 0.25];

export interface FloorPlan {
  /** 세트의 수 */
  setCount: number;
  /** 세트마다 차례로 나올 판의 난이도(1~10) */
  set: number[];
  gate: number;
  /** 숨은 보너스가 섞일 수 있는 층. 처음 보는 게임이 모두 나온 뒤여야 한다 */
  bonus?: boolean;
}

export const floorPlans: FloorPlan[] = [
  { setCount: 1, set: [1, 1, 2], gate: 3 },
  { setCount: 2, set: [3, 3, 4], gate: 5 },
  { setCount: 3, set: [5, 6, 7], gate: 7, bonus: true },
  { setCount: 1, set: [7, 8, 9], gate: 10, bonus: true },
];
